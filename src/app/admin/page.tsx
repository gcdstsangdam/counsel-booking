import Link from "next/link";
import { createClient } from "@/lib/supabase/server";
import { fetchReservations } from "@/lib/admin-queries";
import { addDays, kstDateKey, kstTime } from "@/lib/format";
import { StatusBadge } from "@/components/status-badge";
import { ReservationTable } from "./reservation-table";

export default async function AdminDashboard() {
  const today = kstDateKey(new Date());
  const supabase = await createClient();
  const [pending, todayRows, { count: studentCount }, { count: openSlots }] = await Promise.all([
    fetchReservations({ status: "pending", from: today }),
    fetchReservations({ from: today, to: today }),
    supabase.from("profiles").select("id", { count: "exact", head: true }).eq("role", "student"),
    supabase.from("slots").select("id", { count: "exact", head: true })
      .eq("is_closed", false).gte("starts_at", new Date().toISOString())
      .lt("starts_at", new Date(`${addDays(today, 14)}T00:00:00+09:00`).toISOString()),
  ]);
  const todayActive = todayRows.filter((r) => ["approved", "pending", "completed"].includes(r.status));

  const stats = [
    ["승인 대기", pending.length, "/admin/reservations?status=pending"],
    ["오늘 상담", todayActive.length, `/admin/reservations?from=${today}&to=${today}`],
    ["2주 내 열린 시간대", openSlots ?? 0, "/admin/slots"],
    ["가입 학생", studentCount ?? 0, "/admin/students"],
  ] as const;

  return (
    <div className="space-y-8">
      <h1 className="page-title">대시보드</h1>

      <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
        {stats.map(([label, value, href]) => (
          <Link key={label} href={href} className="card transition hover:border-brand-500">
            <div className="text-sm text-slate-500">{label}</div>
            <div className="mt-1 text-3xl font-bold tabular-nums">{value}</div>
          </Link>
        ))}
      </div>

      <section className="space-y-3">
        <h2 className="text-lg font-semibold">오늘 일정</h2>
        {todayActive.length === 0 ? (
          <p className="card text-sm text-slate-500">오늘 예정된 상담이 없습니다.</p>
        ) : (
          <ul className="card divide-y divide-slate-100 p-0">
            {todayActive.map((r) => (
              <li key={r.id} className="flex flex-wrap items-center gap-3 px-5 py-3 text-sm">
                <span className="w-28 font-semibold tabular-nums">
                  {r.slots && `${kstTime(r.slots.starts_at)}~${kstTime(r.slots.ends_at)}`}
                </span>
                <span>{r.profiles?.name} ({r.profiles?.student_no})</span>
                <span className="text-slate-500">{r.counseling_types?.name} · {r.method}</span>
                <StatusBadge status={r.status} />
              </li>
            ))}
          </ul>
        )}
      </section>

      <section className="space-y-3">
        <h2 className="text-lg font-semibold">승인 대기 중인 신청</h2>
        <ReservationTable rows={pending} compact />
      </section>
    </div>
  );
}
