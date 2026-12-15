import Link from "next/link";
import { createClient } from "@/lib/supabase/server";
import { fetchReservations } from "@/lib/admin-queries";
import {
  STATUS_STYLE, WEEKDAYS, addDays, kstDateKey, kstDateLabel, kstMidnightISO, kstTime,
  parseDateKey, parseMonth, shiftMonth, weekday,
} from "@/lib/format";
import { ReservationTable } from "./reservation-table";

// 달력에 표시할 상태 (거절·취소는 상세 목록에서만 보임)
const SHOWN = ["pending", "approved", "completed", "no_show"];

export default async function AdminDashboard({ searchParams }: PageProps<"/admin">) {
  const sp = await searchParams;
  const today = kstDateKey(new Date());
  const month = parseMonth(typeof sp.month === "string" ? sp.month : undefined);
  const monthStart = `${month}-01`;
  const nextMonthStart = `${shiftMonth(month, 1)}-01`;
  const monthEnd = addDays(nextMonthStart, -1);
  const requested = parseDateKey(typeof sp.date === "string" ? sp.date : undefined);
  const selected = requested && requested.startsWith(month) ? requested : today.startsWith(month) ? today : null;

  const supabase = await createClient();
  const [monthRows, pending, { data: slotData }, { count: studentCount }] = await Promise.all([
    fetchReservations({ from: monthStart, to: monthEnd }),
    fetchReservations({ status: "pending", from: today }),
    supabase.from("slots").select("starts_at, capacity, is_closed")
      .gte("starts_at", kstMidnightISO(monthStart)).lt("starts_at", kstMidnightISO(nextMonthStart)),
    supabase.from("profiles").select("id", { count: "exact", head: true }).eq("role", "student"),
  ]);

  // 날짜별 묶기
  const resByDay = new Map<string, typeof monthRows>();
  for (const r of monthRows) {
    if (!r.slots) continue;
    const k = kstDateKey(r.slots.starts_at);
    resByDay.set(k, [...(resByDay.get(k) ?? []), r]);
  }
  const slotsByDay = new Map<string, number>();
  for (const s of slotData ?? []) {
    const k = kstDateKey(s.starts_at);
    slotsByDay.set(k, (slotsByDay.get(k) ?? 0) + 1);
  }

  const todayActive = (resByDay.get(today) ?? []).filter((r) => SHOWN.includes(r.status));
  const monthActive = monthRows.filter((r) => SHOWN.includes(r.status));
  const selectedRows = selected ? resByDay.get(selected) ?? [] : [];

  const cells: (string | null)[] = [
    ...Array(weekday(monthStart)).fill(null),
    ...Array.from({ length: Number(monthEnd.slice(8)) }, (_, i) => addDays(monthStart, i)),
  ];

  const stats = [
    ["승인 대기", pending.length, "/admin/reservations?status=pending"],
    ["오늘 상담", todayActive.length, `/admin?month=${today.slice(0, 7)}&date=${today}`],
    [`${Number(month.slice(5))}월 상담`, monthActive.length, `/admin/reservations?from=${monthStart}&to=${monthEnd}`],
    ["가입 학생", studentCount ?? 0, "/admin/students"],
  ] as const;

  return (
    <div className="space-y-8">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="page-title">대시보드</h1>
        <Link href="/admin/settings#backup" className="btn-secondary">전체 데이터 백업 (CSV)</Link>
      </div>

      <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
        {stats.map(([label, value, href]) => (
          <Link key={label} href={href} className="card transition hover:border-brand-500">
            <div className="text-sm text-slate-500">{label}</div>
            <div className="mt-1 text-3xl font-bold tabular-nums">{value}</div>
          </Link>
        ))}
      </div>

      {/* 상담 일정 달력 */}
      <section className="card p-0">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 px-5 py-3">
          <div className="flex items-center gap-2">
            <Link href={`/admin?month=${shiftMonth(month, -1)}`} className="btn-sm" aria-label="이전 달">◀</Link>
            <h2 className="min-w-28 text-center text-lg font-semibold">
              {Number(month.slice(0, 4))}년 {Number(month.slice(5))}월
            </h2>
            <Link href={`/admin?month=${shiftMonth(month, 1)}`} className="btn-sm" aria-label="다음 달">▶</Link>
            <Link href="/admin" className="btn-sm">오늘</Link>
          </div>
          <div className="flex flex-wrap gap-2 text-xs">
            {(["pending", "approved", "completed"] as const).map((s) => (
              <span key={s} className={`rounded-full px-2 py-0.5 ${STATUS_STYLE[s]}`}>
                {s === "pending" ? "승인 대기" : s === "approved" ? "확정" : "완료"}
              </span>
            ))}
          </div>
        </div>

        <div className="grid grid-cols-7 border-b border-slate-100 text-center text-xs text-slate-500">
          {WEEKDAYS.map((w, i) => (
            <div key={w} className={`py-2 ${i === 0 ? "text-rose-500" : i === 6 ? "text-brand-600" : ""}`}>{w}</div>
          ))}
        </div>
        <div className="grid grid-cols-7">
          {cells.map((d, i) => {
            if (!d) return <div key={`b${i}`} className="min-h-20 border-b border-r border-slate-100 bg-slate-50/50 sm:min-h-28" />;
            const list = (resByDay.get(d) ?? []).filter((r) => SHOWN.includes(r.status));
            const slots = slotsByDay.get(d) ?? 0;
            const isToday = d === today;
            const isSel = d === selected;
            return (
              <Link
                key={d}
                href={`/admin?month=${month}&date=${d}`}
                className={`group min-h-20 border-b border-r border-slate-100 p-1.5 text-left transition hover:bg-brand-50 sm:min-h-28 ${isSel ? "bg-brand-50 ring-2 ring-inset ring-brand-500" : ""}`}
              >
                <div className="flex items-center justify-between">
                  <span
                    className={`inline-flex h-6 w-6 items-center justify-center rounded-full text-xs ${
                      isToday ? "bg-brand-600 font-bold text-white" : weekday(d) === 0 ? "text-rose-500" : "text-slate-700"
                    }`}
                  >
                    {Number(d.slice(8))}
                  </span>
                  {slots > 0 && <span className="hidden text-[10px] text-slate-400 sm:inline">시간대 {slots}</span>}
                </div>
                {/* 작은 화면: 건수만 */}
                {list.length > 0 && (
                  <div className="mt-1 text-center text-xs font-semibold text-brand-700 sm:hidden">{list.length}건</div>
                )}
                {/* 큰 화면: 시간 + 이름 */}
                <ul className="mt-1 hidden space-y-0.5 sm:block">
                  {list.slice(0, 3).map((r) => (
                    <li key={r.id} className={`truncate rounded px-1 py-0.5 text-[11px] leading-tight ${STATUS_STYLE[r.status]}`}>
                      {r.slots && kstTime(r.slots.starts_at)} {r.profiles?.name}
                    </li>
                  ))}
                  {list.length > 3 && <li className="px-1 text-[11px] text-slate-500">+{list.length - 3}건 더</li>}
                </ul>
              </Link>
            );
          })}
        </div>
      </section>

      {/* 선택한 날짜 상세 */}
      {selected && (
        <section className="space-y-3">
          <h2 className="text-lg font-semibold">
            {kstDateLabel(`${selected}T12:00:00+09:00`)} 상담 ({selectedRows.length}건)
          </h2>
          <ReservationTable rows={selectedRows} />
        </section>
      )}

      <section className="space-y-3">
        <h2 className="text-lg font-semibold">승인 대기 중인 신청</h2>
        <ReservationTable rows={pending} compact />
      </section>
    </div>
  );
}
