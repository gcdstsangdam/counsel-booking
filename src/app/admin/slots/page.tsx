import Link from "next/link";
import { createClient } from "@/lib/supabase/server";
import { ActionForm, SubmitButton } from "@/components/action-form";
import {
  WEEKDAYS, addDays, kstDateKey, kstDateLabel, kstMidnightISO, kstTime, parseDateKey, weekday,
} from "@/lib/format";
import { addSlotAction, bulkSlotsAction, generateSlotsAction, updateSlotAction } from "../actions";

type SlotWithRes = {
  id: number; starts_at: string; ends_at: string; capacity: number; is_closed: boolean; note: string;
  reservations: { id: number; status: string; profiles: { name: string; student_no: string } | null }[];
};

export default async function AdminSlots({ searchParams }: PageProps<"/admin/slots">) {
  const sp = await searchParams;
  const today = kstDateKey(new Date());
  const base = parseDateKey(typeof sp.week === "string" ? sp.week : undefined) ?? today;
  const monday = addDays(base, -((weekday(base) + 6) % 7)); // 월요일 시작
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

  return (
    <div className="space-y-6">
      <h1 className="page-title">시간대 관리</h1>

      <div className="grid gap-4 lg:grid-cols-[1.4fr_1fr]">
        {/* 반복 생성 */}
        <ActionForm action={generateSlotsAction} className="card space-y-3">
          <h2 className="font-semibold">반복 일정으로 한 번에 만들기</h2>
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
            <div className="flex flex-wrap gap-2">
              {WEEKDAYS.map((w, i) => (
                <label key={w} className="flex cursor-pointer items-center gap-1 rounded-md border border-slate-300 px-2.5 py-1 text-sm has-[:checked]:border-brand-600 has-[:checked]:bg-brand-50">
                  <input type="checkbox" name="weekdays" value={i} defaultChecked={i >= 1 && i <= 5} className="accent-brand-600" />
                  {w}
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
            <label className="label" htmlFor="g-note">메모 (학생에게 보임, 선택)</label>
            <input id="g-note" name="note" placeholder="예: 3층 상담실" className="input" />
          </div>
          <p className="text-xs text-slate-500">예) 15:00~17:00, 30분 → 15:00, 15:30, 16:00, 16:30 네 칸이 생겨요. 이미 겹치는 시간대는 건너뜁니다.</p>
          <SubmitButton>시간대 만들기</SubmitButton>
        </ActionForm>

        {/* 개별 추가 */}
        <ActionForm action={addSlotAction} className="card space-y-3">
          <h2 className="font-semibold">시간대 하나 추가</h2>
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
            <label className="label" htmlFor="a-n">메모 (선택)</label>
            <input id="a-n" name="note" className="input" />
          </div>
          <SubmitButton>추가</SubmitButton>
        </ActionForm>
      </div>

      {/* 주간 목록 */}
      <section className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <Link href={`/admin/slots?week=${addDays(monday, -7)}`} className="btn-sm">◀ 이전 주</Link>
            <h2 className="font-semibold">
              {kstDateLabel(`${monday}T12:00:00+09:00`)} ~ {kstDateLabel(`${sunday}T12:00:00+09:00`)}
            </h2>
            <Link href={`/admin/slots?week=${addDays(monday, 7)}`} className="btn-sm">다음 주 ▶</Link>
            <Link href="/admin/slots" className="btn-sm">이번 주</Link>
          </div>
          {slots.length > 0 && (
            <div className="flex gap-2">
              <ActionForm action={bulkSlotsAction} confirmMessage="이 주의 모든 시간대를 마감할까요?" hideMessage>
                <input type="hidden" name="from" value={from} />
                <input type="hidden" name="to" value={to} />
                <SubmitButton name="intent" value="close_all" className="btn-sm">이 주 전체 마감</SubmitButton>
              </ActionForm>
              <ActionForm action={bulkSlotsAction} confirmMessage="신청이 없는 시간대를 모두 삭제할까요?" hideMessage>
                <input type="hidden" name="from" value={from} />
                <input type="hidden" name="to" value={to} />
                <SubmitButton name="intent" value="delete_empty" className="btn-sm">빈 시간대 삭제</SubmitButton>
              </ActionForm>
            </div>
          )}
        </div>

        <div className="space-y-3">
          {days.map((d) => {
            const list = slots.filter((s) => kstDateKey(s.starts_at) === d);
            if (list.length === 0) return null;
            return (
              <div key={d} className="card p-0">
                <div className="border-b border-slate-100 px-5 py-2.5 font-semibold">{kstDateLabel(`${d}T12:00:00+09:00`)}</div>
                <ul className="divide-y divide-slate-100">
                  {list.map((s) => {
                    const active = s.reservations.filter((r) => ["pending", "approved"].includes(r.status));
                    const full = active.length >= s.capacity;
                    const autoClosed = new Date(s.starts_at).getTime() - closeMs <= now;
                    const state = s.is_closed ? "수동 마감" : full ? "정원 마감" : autoClosed ? "기간 마감" : "예약 가능";
                    return (
                      <li key={s.id} className="flex flex-wrap items-center gap-x-4 gap-y-2 px-5 py-3 text-sm">
                        <span className="w-28 font-semibold tabular-nums">{kstTime(s.starts_at)}~{kstTime(s.ends_at)}</span>
                        <span className={`w-20 rounded-full px-2 py-0.5 text-center text-xs ${state === "예약 가능" ? "bg-emerald-100 text-emerald-800" : "bg-slate-200 text-slate-600"}`}>
                          {state}
                        </span>
                        <span className="w-16 tabular-nums">{active.length}/{s.capacity}명</span>
                        <span className="min-w-32 flex-1 text-slate-600">
                          {active.map((r) => `${r.profiles?.name}(${r.status === "pending" ? "대기" : "확정"})`).join(", ") || "-"}
                          {s.note && <span className="ml-2 text-xs text-slate-400">· {s.note}</span>}
                        </span>
                        <ActionForm action={updateSlotAction} className="flex items-center gap-1" hideMessage>
                          <input type="hidden" name="id" value={s.id} />
                          <input type="number" name="capacity" defaultValue={s.capacity} min={1} max={100} className="input !w-16 !py-1" aria-label="정원" />
                          <SubmitButton name="intent" value="capacity" className="btn-sm" pendingText="…">정원 저장</SubmitButton>
                        </ActionForm>
                        <ActionForm action={updateSlotAction} hideMessage>
                          <input type="hidden" name="id" value={s.id} />
                          <SubmitButton name="intent" value={s.is_closed ? "open" : "close"} className="btn-sm" pendingText="…">
                            {s.is_closed ? "다시 열기" : "마감하기"}
                          </SubmitButton>
                        </ActionForm>
                        <ActionForm action={updateSlotAction} confirmMessage="이 시간대를 삭제할까요?" hideMessage>
                          <input type="hidden" name="id" value={s.id} />
                          <SubmitButton name="intent" value="delete" className="btn-sm !text-rose-600" pendingText="…">삭제</SubmitButton>
                        </ActionForm>
                      </li>
                    );
                  })}
                </ul>
              </div>
            );
          })}
          {slots.length === 0 && <p className="card text-sm text-slate-500">이 주에는 시간대가 없습니다. 위에서 만들어 보세요.</p>}
        </div>
      </section>
    </div>
  );
}
