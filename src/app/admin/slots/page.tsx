import Link from "next/link";
import { CalendarPlus, ChevronLeft, ChevronRight, Lock, Plus, Repeat, Trash2, Unlock } from "lucide-react";
import { createClient } from "@/lib/supabase/server";
import { ActionForm, SubmitButton } from "@/components/action-form";
import { PageHeader } from "@/components/page-header";
import {
  WEEKDAYS, addDays, kstDateKey, kstDateLabel, kstMidnightISO, kstTime, parseDateKey, weekday,
} from "@/lib/format";
import { addSlotAction, bulkSlotsAction, generateSlotsAction, updateSlotAction } from "../actions";

type SlotWithRes = {
  id: number; starts_at: string; ends_at: string; capacity: number; is_closed: boolean; note: string;
  reservations: { id: number; status: string; profiles: { name: string; student_no: string } | null }[];
};

const STATE_TONE: Record<string, string> = {
  "예약 가능": "bg-emerald-50 text-emerald-700 ring-emerald-200",
  "정원 마감": "bg-brand-50 text-brand-700 ring-brand-200",
  "기간 마감": "bg-slate-100 text-slate-500 ring-slate-200",
  "수동 마감": "bg-rose-50 text-rose-600 ring-rose-200",
};

export default async function AdminSlots({ searchParams }: PageProps<"/admin/slots">) {
  const sp = await searchParams;
  const today = kstDateKey(new Date());
  const base = parseDateKey(typeof sp.week === "string" ? sp.week : undefined) ?? today;
  const monday = addDays(base, -((weekday(base) + 6) % 7));
  const sunday = addDays(monday, 6);
  const from = kstMidnightISO(monday);
  const to = kstMidnightISO(addDays(monday, 7));

  const supabase = await createClient();
  const [{ data }, { data: settings }] = await Promise.all([
    supabase.from("slots")
      .select("id, starts_at, ends_at, capacity, is_closed, note, reservations(id, status, profiles(name, student_no))")
      .gte("starts_at", from).lt("starts_at", to).order("starts_at"),
    supabase.from("settings").select("close_before_hours").eq("id", 1).single(),
  ]);
  const slots = (data ?? []) as unknown as SlotWithRes[];
  const days = Array.from({ length: 7 }, (_, i) => addDays(monday, i));
  const closeMs = (settings?.close_before_hours ?? 0) * 3600_000;
  const now = new Date().getTime(); // 서버에서 요청마다 한 번 계산
  const short = (d: string) => kstDateLabel(`${d}T12:00:00+09:00`).replace(/^\d{4}\. /, "");

  return (
    <>
      <PageHeader title="시간대 관리" desc="학생이 신청할 수 있는 상담 시간을 만들고 마감해요." />

      <div className="grid items-start gap-4 xl:grid-cols-[minmax(0,1.5fr)_minmax(0,1fr)]">
        {/* 반복 생성 */}
        <ActionForm action={generateSlotsAction} className="card space-y-4">
          <h2 className="section-title flex items-center gap-2"><Repeat size={18} className="text-brand-500" /> 반복 일정으로 한 번에 만들기</h2>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="label" htmlFor="g-sd">시작일</label>
              <input id="g-sd" type="date" name="start_date" defaultValue={today} className="input" required />
            </div>
            <div>
              <label className="label" htmlFor="g-ed">종료일</label>
              <input id="g-ed" type="date" name="end_date" defaultValue={addDays(today, 27)} className="input" required />
            </div>
          </div>
          <div>
            <span className="label">요일</span>
            <div className="flex flex-wrap gap-1.5">
              {WEEKDAYS.map((w, i) => (
                <label key={w} className="cursor-pointer">
                  <input type="checkbox" name="weekdays" value={i} defaultChecked={i >= 1 && i <= 5} className="peer sr-only" />
                  <span className="flex h-9 w-9 items-center justify-center rounded-xl border border-slate-200 text-sm text-slate-600 transition peer-checked:border-brand-600 peer-checked:bg-brand-600 peer-checked:font-semibold peer-checked:text-white">
                    {w}
                  </span>
                </label>
              ))}
            </div>
          </div>
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            <div>
              <label className="label" htmlFor="g-st">시작 시각</label>
              <input id="g-st" type="time" name="start_time" defaultValue="15:00" step={300} className="input" required />
            </div>
            <div>
              <label className="label" htmlFor="g-et">종료 시각</label>
              <input id="g-et" type="time" name="end_time" defaultValue="17:00" step={300} className="input" required />
            </div>
            <div>
              <label className="label" htmlFor="g-min">상담 시간(분)</label>
              <input id="g-min" type="number" name="minutes" defaultValue={30} min={5} max={480} className="input" required />
            </div>
            <div>
              <label className="label" htmlFor="g-cap">정원(명)</label>
              <input id="g-cap" type="number" name="capacity" defaultValue={1} min={1} max={100} className="input" required />
            </div>
          </div>
          <div>
            <label className="label" htmlFor="g-note">장소·메모 <span className="font-normal text-slate-400">(학생에게 보임, 선택)</span></label>
            <input id="g-note" name="note" placeholder="예: 3층 상담실" className="input" />
          </div>
          <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-100 pt-4">
            <p className="text-xs text-slate-500">예) 15:00~17:00, 30분 → 4칸 생성 · 겹치는 시간대는 건너뜀</p>
            <SubmitButton><CalendarPlus size={16} /> 시간대 만들기</SubmitButton>
          </div>
        </ActionForm>

        {/* 개별 추가 */}
        <ActionForm action={addSlotAction} className="card space-y-4">
          <h2 className="section-title flex items-center gap-2"><Plus size={18} className="text-brand-500" /> 시간대 하나 추가</h2>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="label" htmlFor="a-d">날짜</label>
              <input id="a-d" type="date" name="date" defaultValue={today} className="input" required />
            </div>
            <div>
              <label className="label" htmlFor="a-t">시작 시각</label>
              <input id="a-t" type="time" name="time" defaultValue="15:00" step={300} className="input" required />
            </div>
            <div>
              <label className="label" htmlFor="a-m">상담 시간(분)</label>
              <input id="a-m" type="number" name="minutes" defaultValue={30} min={5} max={480} className="input" required />
            </div>
            <div>
              <label className="label" htmlFor="a-c">정원(명)</label>
              <input id="a-c" type="number" name="capacity" defaultValue={1} min={1} max={100} className="input" required />
            </div>
          </div>
          <div>
            <label className="label" htmlFor="a-n">장소·메모 <span className="font-normal text-slate-400">(선택)</span></label>
            <input id="a-n" name="note" className="input" />
          </div>
          <div className="flex justify-end border-t border-slate-100 pt-4">
            <SubmitButton className="btn-secondary">추가</SubmitButton>
          </div>
        </ActionForm>
      </div>

      {/* 주간 목록 */}
      <section className="card overflow-hidden p-0">
        <div className="card-header flex-wrap">
          <div className="flex items-center gap-2">
            <Link href={`/admin/slots?week=${addDays(monday, -7)}`} className="btn-icon" aria-label="이전 주"><ChevronLeft size={18} /></Link>
            <h2 className="text-center font-bold">{short(monday)} ~ {short(sunday)}</h2>
            <Link href={`/admin/slots?week=${addDays(monday, 7)}`} className="btn-icon" aria-label="다음 주"><ChevronRight size={18} /></Link>
            <Link href="/admin/slots" className="btn-sm h-9 rounded-xl px-3">이번 주</Link>
          </div>
          {slots.length > 0 && (
            <div className="flex gap-1.5">
              <ActionForm action={bulkSlotsAction} confirmMessage="이 주의 모든 시간대를 마감할까요?" hideMessage>
                <input type="hidden" name="from" value={from} />
                <input type="hidden" name="to" value={to} />
                <SubmitButton name="intent" value="close_all" className="btn-sm"><Lock size={13} /> 이 주 전체 마감</SubmitButton>
              </ActionForm>
              <ActionForm action={bulkSlotsAction} confirmMessage="신청이 없는 시간대를 모두 삭제할까요?" hideMessage>
                <input type="hidden" name="from" value={from} />
                <input type="hidden" name="to" value={to} />
                <SubmitButton name="intent" value="delete_empty" className="btn-sm text-rose-600"><Trash2 size={13} /> 빈 시간대 삭제</SubmitButton>
              </ActionForm>
            </div>
          )}
        </div>

        {slots.length === 0 ? (
          <p className="px-5 py-12 text-center text-sm text-slate-500">이 주에는 시간대가 없어요. 위에서 만들어 보세요.</p>
        ) : (
          days.map((d) => {
            const list = slots.filter((s) => kstDateKey(s.starts_at) === d);
            if (list.length === 0) return null;
            return (
              <div key={d} className="border-b border-slate-100 last:border-b-0">
                <div className="bg-slate-50/70 px-5 py-2 text-xs font-semibold text-slate-500">{short(d)}</div>
                <ul className="divide-y divide-slate-100">
                  {list.map((s) => {
                    const active = s.reservations.filter((r) => ["pending", "approved"].includes(r.status));
                    const dropped = s.reservations.filter((r) => ["rejected", "cancelled"].includes(r.status));
                    const full = active.length >= s.capacity;
                    const autoClosed = new Date(s.starts_at).getTime() - closeMs <= now;
                    const state = s.is_closed ? "수동 마감" : full ? "정원 마감" : autoClosed ? "기간 마감" : "예약 가능";
                    return (
                      <li key={s.id} className="flex flex-wrap items-center gap-x-4 gap-y-2 px-5 py-3 text-sm">
                        <span className="w-24 font-semibold tabular-nums">{kstTime(s.starts_at)}~{kstTime(s.ends_at)}</span>
                        <span className={`w-20 rounded-full py-0.5 text-center text-xs font-medium ring-1 ring-inset ${STATE_TONE[state]}`}>{state}</span>
                        <span className="w-14 text-slate-500 tabular-nums">{active.length}/{s.capacity}명</span>
                        <span className="min-w-32 flex-1 truncate text-slate-600">
                          {active.map((r) => `${r.profiles?.name}${r.status === "pending" ? "(대기)" : ""}`).join(", ") || (dropped.length === 0 && <span className="text-slate-300">신청 없음</span>)}
                          {dropped.length > 0 && (
                            <span className="ml-2 text-xs text-slate-400">
                              {dropped.map((r) => (
                                <s key={r.id} className="mr-1.5">{r.profiles?.name ?? "(삭제된 학생)"}({r.status === "rejected" ? "거절" : "취소"})</s>
                              ))}
                            </span>
                          )}
                          {s.note && <span className="ml-2 text-xs text-slate-400">· {s.note}</span>}
                        </span>
                        <div className="flex items-center gap-1.5">
                          <ActionForm action={updateSlotAction} className="flex items-center gap-1" hideMessage>
                            <input type="hidden" name="id" value={s.id} />
                            <input type="number" name="capacity" defaultValue={s.capacity} min={1} max={100} className="input h-8 w-14 rounded-lg px-2 text-xs" aria-label="정원" />
                            <SubmitButton name="intent" value="capacity" className="btn-sm" pendingText="…">정원</SubmitButton>
                          </ActionForm>
                          <ActionForm action={updateSlotAction} hideMessage>
                            <input type="hidden" name="id" value={s.id} />
                            <SubmitButton name="intent" value={s.is_closed ? "open" : "close"} className="btn-sm" pendingText="…">
                              {s.is_closed ? <><Unlock size={13} /> 열기</> : <><Lock size={13} /> 마감</>}
                            </SubmitButton>
                          </ActionForm>
                          <ActionForm action={updateSlotAction} confirmMessage="이 시간대를 삭제할까요?" hideMessage>
                            <input type="hidden" name="id" value={s.id} />
                            <SubmitButton name="intent" value="delete" className="btn-sm text-rose-600" pendingText="…">
                              <Trash2 size={13} /><span className="sr-only">삭제</span>
                            </SubmitButton>
                          </ActionForm>
                        </div>
                      </li>
                    );
                  })}
                </ul>
              </div>
            );
          })
        )}
      </section>
    </>
  );
}
