import Link from "next/link";
import { CalendarPlus, ChevronLeft, ChevronRight, Lock, Trash2, Unlock } from "lucide-react";
import { createClient } from "@/lib/supabase/server";
import { fetchPeriods } from "@/lib/admin-queries";
import { ActionForm, SubmitButton } from "@/components/action-form";
import { PageHeader } from "@/components/page-header";
import { WEEKDAYS, addDays, dateLabel, kstDateKey, parseDateKey, weekday } from "@/lib/format";
import { bulkSlotsAction, generateSlotsAction, updateSlotAction } from "../actions";

type SlotWithRes = {
  id: number; slot_date: string; capacity: number; is_closed: boolean; note: string;
  periods: { name: string; sort_order: number } | null;
  reservations: {
    id: number; status: string; guest_name: string; source: string;
    profiles: { name: string } | null;
  }[];
};

const STATE_TONE: Record<string, string> = {
  "예약 가능": "bg-emerald-50 text-emerald-700 ring-emerald-200",
  "정원 마감": "bg-brand-50 text-brand-700 ring-brand-200",
  "기간 마감": "bg-slate-100 text-slate-500 ring-slate-200",
  "수동 마감": "bg-rose-50 text-rose-600 ring-rose-200",
};

/** 체크박스를 버튼처럼 보이게 (켜면 파란색) */
const TOGGLE =
  "flex h-9 items-center justify-center rounded-xl border border-slate-200 px-3 text-sm text-slate-600 transition select-none peer-checked:border-brand-600 peer-checked:bg-brand-600 peer-checked:font-semibold peer-checked:text-white peer-focus-visible:ring-4 peer-focus-visible:ring-brand-100";

export default async function AdminSlots({ searchParams }: PageProps<"/admin/slots">) {
  const sp = await searchParams;
  const today = kstDateKey(new Date());
  const base = parseDateKey(typeof sp.week === "string" ? sp.week : undefined) ?? today;
  const monday = addDays(base, -((weekday(base) + 6) % 7));
  const sunday = addDays(monday, 6);

  const supabase = await createClient();
  const [{ data }, { data: settings }, periods] = await Promise.all([
    supabase.from("slots")
      .select("id, slot_date, capacity, is_closed, note, periods(name, sort_order), reservations(id, status, guest_name, source, profiles(name))")
      .gte("slot_date", monday).lte("slot_date", sunday),
    supabase.from("settings").select("close_before_days").eq("id", 1).single(),
    fetchPeriods(true),
  ]);
  const slots = ((data ?? []) as unknown as SlotWithRes[]).sort(
    (a, b) => a.slot_date.localeCompare(b.slot_date) || (a.periods?.sort_order ?? 999) - (b.periods?.sort_order ?? 999),
  );
  const days = Array.from({ length: 7 }, (_, i) => addDays(monday, i));
  const firstOpenDay = addDays(today, settings?.close_before_days ?? 0); // 이 날짜부터 신청 가능

  return (
    <>
      <PageHeader title="시간대 관리" desc="날짜와 교시를 골라 학생이 신청할 수 있는 시간을 열고 마감해요." />

      {/* 생성 */}
      <ActionForm action={generateSlotsAction} className="card space-y-5">
        <h2 className="section-title flex items-center gap-2"><CalendarPlus size={18} className="text-brand-500" /> 시간대 열기</h2>

        <div>
          <div className="mb-1.5 flex items-center justify-between">
            <span className="label mb-0">교시</span>
            <Link href="/admin/periods" className="text-xs font-medium text-brand-600 hover:underline">교시 목록 수정</Link>
          </div>
          {periods.length === 0 ? (
            <p className="text-sm text-slate-500">교시가 없어요. 교시 관리에서 추가하세요.</p>
          ) : (
            <div className="flex flex-wrap gap-1.5">
              {periods.map((p) => (
                <label key={p.id} className="cursor-pointer">
                  <input type="checkbox" name="period_ids" value={p.id} className="peer sr-only" />
                  <span className={TOGGLE}>{p.name}</span>
                </label>
              ))}
            </div>
          )}
        </div>

        <div className="grid gap-4 md:grid-cols-[minmax(0,1fr)_auto]">
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="label" htmlFor="g-sd">시작일</label>
              <input id="g-sd" type="date" name="start_date" defaultValue={today} className="input" required />
            </div>
            <div>
              <label className="label" htmlFor="g-ed">종료일 <span className="font-normal text-slate-400">(하루면 비워 두기)</span></label>
              <input id="g-ed" type="date" name="end_date" className="input" />
            </div>
          </div>
          <div>
            <span className="label">요일</span>
            <div className="flex flex-wrap gap-1.5">
              {WEEKDAYS.map((w, i) => (
                <label key={w} className="cursor-pointer">
                  <input type="checkbox" name="weekdays" value={i} defaultChecked={i >= 1 && i <= 5} className="peer sr-only" />
                  <span className={`${TOGGLE} w-9 px-0`}>{w}</span>
                </label>
              ))}
            </div>
          </div>
        </div>

        <div className="grid gap-3 sm:grid-cols-[120px_minmax(0,1fr)]">
          <div>
            <label className="label" htmlFor="g-cap">정원(명)</label>
            <input id="g-cap" type="number" name="capacity" defaultValue={1} min={1} max={100} className="input" required />
          </div>
          <div>
            <label className="label" htmlFor="g-note">장소·메모 <span className="font-normal text-slate-400">(학생에게 보임, 선택)</span></label>
            <input id="g-note" name="note" placeholder="예: 3층 상담실" className="input" />
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-100 pt-4">
          <p className="text-xs text-slate-500">고른 기간의 고른 요일마다, 켠 교시가 모두 만들어져요. 이미 있는 교시는 건너뜀.</p>
          <SubmitButton><CalendarPlus size={16} /> 시간대 만들기</SubmitButton>
        </div>
      </ActionForm>

      {/* 주간 목록 */}
      <section className="card overflow-hidden p-0">
        <div className="card-header flex-wrap">
          <div className="flex items-center gap-2">
            <Link href={`/admin/slots?week=${addDays(monday, -7)}`} className="btn-icon" aria-label="이전 주"><ChevronLeft size={18} /></Link>
            <h2 className="text-center font-bold">{dateLabel(monday)} ~ {dateLabel(sunday)}</h2>
            <Link href={`/admin/slots?week=${addDays(monday, 7)}`} className="btn-icon" aria-label="다음 주"><ChevronRight size={18} /></Link>
            <Link href="/admin/slots" className="btn-sm h-9 rounded-xl px-3">이번 주</Link>
          </div>
          {slots.length > 0 && (
            <div className="flex gap-1.5">
              <ActionForm action={bulkSlotsAction} confirmMessage="이 주의 모든 시간대를 마감할까요?" hideMessage>
                <input type="hidden" name="from" value={monday} />
                <input type="hidden" name="to" value={sunday} />
                <SubmitButton name="intent" value="close_all" className="btn-sm"><Lock size={13} /> 이 주 전체 마감</SubmitButton>
              </ActionForm>
              <ActionForm action={bulkSlotsAction} confirmMessage="신청이 없는 시간대를 모두 삭제할까요?" hideMessage>
                <input type="hidden" name="from" value={monday} />
                <input type="hidden" name="to" value={sunday} />
                <SubmitButton name="intent" value="delete_empty" className="btn-sm text-rose-600"><Trash2 size={13} /> 빈 시간대 삭제</SubmitButton>
              </ActionForm>
            </div>
          )}
        </div>

        {slots.length === 0 ? (
          <p className="px-5 py-12 text-center text-sm text-slate-500">이 주에는 시간대가 없어요. 위에서 만들어 보세요.</p>
        ) : (
          days.map((d) => {
            const list = slots.filter((s) => s.slot_date === d);
            if (list.length === 0) return null;
            return (
              <div key={d} className="border-b border-slate-100 last:border-b-0">
                <div className="bg-slate-50/70 px-5 py-2 text-xs font-semibold text-slate-500">{dateLabel(d)}</div>
                <ul className="divide-y divide-slate-100">
                  {list.map((s) => {
                    const active = s.reservations.filter((r) => ["pending", "approved"].includes(r.status));
                    const others = s.reservations.filter((r) => !["pending", "approved"].includes(r.status));
                    const full = active.length >= s.capacity;
                    const state = s.is_closed ? "수동 마감" : full ? "정원 마감" : d < firstOpenDay ? "기간 마감" : "예약 가능";
                    const who = (r: SlotWithRes["reservations"][number]) =>
                      `${r.profiles?.name ?? r.guest_name}${r.source === "walkin" ? "(방문)" : r.status === "pending" ? "(대기)" : ""}`;
                    return (
                      <li key={s.id} className="flex flex-wrap items-center gap-x-4 gap-y-2 px-5 py-3 text-sm">
                        <span className="w-24 font-semibold">{s.periods?.name ?? s.note}</span>
                        <span className={`w-20 rounded-full py-0.5 text-center text-xs font-medium ring-1 ring-inset ${STATE_TONE[state]}`}>{state}</span>
                        <span className="w-14 text-slate-500 tabular-nums">{active.length}/{s.capacity}명</span>
                        <span className="min-w-32 flex-1 truncate text-slate-600">
                          {[...active, ...others].map(who).join(", ") || <span className="text-slate-300">신청 없음</span>}
                          {s.periods && s.note && <span className="ml-2 text-xs text-slate-400">· {s.note}</span>}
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
