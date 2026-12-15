import Link from "next/link";
import { CalendarDays, ChevronLeft, ChevronRight, Download, Hourglass, Sun, Users } from "lucide-react";
import { createClient } from "@/lib/supabase/server";
import { fetchReservations } from "@/lib/admin-queries";
import {
  STATUS_STYLE, WEEKDAYS, addDays, kstDateKey, kstDateLabel, kstMidnightISO, kstTime,
  parseDateKey, parseMonth, shiftMonth, weekday,
} from "@/lib/format";
import { PageHeader } from "@/components/page-header";
import { ReservationTable } from "./reservation-table";

// 실제로 진행되는 상담 (통계·개수용). 거절·취소도 달력에는 취소선으로 함께 표시
const SHOWN = ["pending", "approved", "completed", "no_show"];
const byActiveFirst = (a: { status: string }, b: { status: string }) =>
  Number(!SHOWN.includes(a.status)) - Number(!SHOWN.includes(b.status));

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
    supabase.from("slots").select("starts_at")
      .gte("starts_at", kstMidnightISO(monthStart)).lt("starts_at", kstMidnightISO(nextMonthStart)),
    supabase.from("profiles").select("id", { count: "exact", head: true }).eq("role", "student"),
  ]);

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
  while (cells.length % 7) cells.push(null);

  const stats = [
    { label: "승인 대기", value: pending.length, href: "/admin/reservations?status=pending", icon: Hourglass, tone: "bg-amber-50 text-amber-600" },
    { label: "오늘 상담", value: todayActive.length, href: `/admin?month=${today.slice(0, 7)}&date=${today}`, icon: Sun, tone: "bg-emerald-50 text-emerald-600" },
    { label: `${Number(month.slice(5))}월 상담`, value: monthActive.length, href: `/admin/reservations?from=${monthStart}&to=${monthEnd}`, icon: CalendarDays, tone: "bg-brand-50 text-brand-600" },
    { label: "가입 학생", value: studentCount ?? 0, href: "/admin/students", icon: Users, tone: "bg-sky-50 text-sky-600" },
  ];

  return (
    <>
      <PageHeader title="대시보드" desc={`오늘은 ${kstDateLabel(new Date())}이에요.`}>
        <Link href="/admin/settings#backup" className="btn-secondary"><Download size={16} /> 전체 데이터 백업</Link>
      </PageHeader>

      <div className="grid grid-cols-2 gap-3 xl:grid-cols-4">
        {stats.map(({ label, value, href, icon: Icon, tone }) => (
          <Link key={label} href={href} className="card flex items-center gap-4 transition hover:border-brand-200 hover:shadow-md">
            <span className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-xl ${tone}`}>
              <Icon size={20} />
            </span>
            <span>
              <span className="block text-xs text-slate-500">{label}</span>
              <span className="block text-2xl font-bold tabular-nums">{value}</span>
            </span>
          </Link>
        ))}
      </div>

      {/* 상담 일정 달력 */}
      <section className="card overflow-hidden p-0">
        <div className="card-header flex-wrap">
          <div className="flex items-center gap-2">
            <Link href={`/admin?month=${shiftMonth(month, -1)}`} className="btn-icon" aria-label="이전 달"><ChevronLeft size={18} /></Link>
            <h2 className="min-w-28 text-center text-lg font-bold">
              {Number(month.slice(0, 4))}. {Number(month.slice(5))}월
            </h2>
            <Link href={`/admin?month=${shiftMonth(month, 1)}`} className="btn-icon" aria-label="다음 달"><ChevronRight size={18} /></Link>
            <Link href="/admin" className="btn-sm h-9 rounded-xl px-3">오늘</Link>
          </div>
          <div className="flex flex-wrap gap-3 text-xs text-slate-500">
            <span className="flex items-center gap-1.5"><span className="h-2 w-2 rounded-full bg-amber-400" />승인 대기</span>
            <span className="flex items-center gap-1.5"><span className="h-2 w-2 rounded-full bg-emerald-500" />확정</span>
            <span className="flex items-center gap-1.5"><span className="h-2 w-2 rounded-full bg-sky-500" />완료</span>
            <span className="flex items-center gap-1.5"><span className="h-2 w-2 rounded-full bg-rose-300" /><s>거절</s></span>
            <span className="flex items-center gap-1.5"><span className="h-2 w-2 rounded-full bg-slate-300" /><s>취소</s></span>
          </div>
        </div>

        <div className="grid grid-cols-7 border-b border-slate-100 bg-slate-50/60 text-center text-xs font-medium text-slate-400">
          {WEEKDAYS.map((w, i) => (
            <div key={w} className={`py-2 ${i === 0 ? "text-rose-400" : i === 6 ? "text-brand-500" : ""}`}>{w}</div>
          ))}
        </div>
        <div className="grid grid-cols-7">
          {cells.map((d, i) => {
            const edge = (i + 1) % 7 === 0 ? "" : "border-r";
            if (!d) return <div key={`b${i}`} className={`min-h-16 border-b border-slate-100 bg-slate-50/40 sm:min-h-28 ${edge}`} />;
            const all = [...(resByDay.get(d) ?? [])].sort(byActiveFirst);
            const list = all.filter((r) => SHOWN.includes(r.status));
            const slots = slotsByDay.get(d) ?? 0;
            const isToday = d === today;
            const isSel = d === selected;
            return (
              <Link
                key={d}
                href={`/admin?month=${month}&date=${d}`}
                className={`group min-h-16 border-b border-slate-100 p-1.5 transition sm:min-h-28 ${edge} ${isSel ? "bg-brand-50/70" : "hover:bg-slate-50"}`}
              >
                <div className="flex items-center justify-between">
                  <span
                    className={`inline-flex h-6 min-w-6 items-center justify-center rounded-full px-1 text-xs font-medium ${
                      isToday ? "bg-brand-600 text-white" : isSel ? "text-brand-700" : weekday(d) === 0 ? "text-rose-400" : "text-slate-600"
                    }`}
                  >
                    {Number(d.slice(8))}
                  </span>
                  {slots > 0 && <span className="hidden text-[10px] text-slate-400 sm:inline">{slots}칸</span>}
                </div>
                {list.length > 0 && (
                  <div className="mt-1 flex justify-center sm:hidden">
                    <span className="rounded-full bg-brand-600 px-1.5 text-[10px] font-semibold text-white">{list.length}</span>
                  </div>
                )}
                <ul className="mt-1 hidden space-y-0.5 sm:block">
                  {all.slice(0, 3).map((r) => (
                    <li key={r.id} className={`truncate rounded px-1.5 py-0.5 text-[11px] leading-tight ${STATUS_STYLE[r.status]}`}>
                      <span className="tabular-nums">{r.slots && kstTime(r.slots.starts_at)}</span> {r.profiles?.name}
                    </li>
                  ))}
                  {all.length > 3 && <li className="px-1.5 text-[11px] font-medium text-slate-400">+{all.length - 3}건</li>}
                </ul>
              </Link>
            );
          })}
        </div>
      </section>

      {selected && (
        <section className="space-y-3">
          <h2 className="section-title">
            {kstDateLabel(`${selected}T12:00:00+09:00`)} <span className="text-slate-400">{selectedRows.length}건</span>
          </h2>
          <ReservationTable rows={selectedRows} emptyText="이 날짜에는 상담 신청이 없어요." />
        </section>
      )}

      <section className="space-y-3">
        <h2 className="section-title">승인 대기 <span className="text-slate-400">{pending.length}건</span></h2>
        <ReservationTable rows={pending} compact emptyText="승인을 기다리는 신청이 없어요." />
      </section>
    </>
  );
}
