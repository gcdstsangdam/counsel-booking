import { Suspense } from "react";
import { CalendarClock, ClipboardList, LayoutDashboard, ListOrdered, NotebookPen, Settings, Tags, Users } from "lucide-react";
import { requireAdmin } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { NavLink } from "@/components/nav-link";
import { addDays, kstDateKey } from "@/lib/format";
import { SideCalendar } from "./side-calendar";

const NAV = [
  { href: "/admin", label: "대시보드", icon: LayoutDashboard, exact: true },
  { href: "/admin/reservations", label: "예약 관리", icon: ClipboardList },
  { href: "/admin/visits", label: "방문록", icon: NotebookPen },
  { href: "/admin/slots", label: "시간대 관리", icon: CalendarClock },
  { href: "/admin/periods", label: "교시 관리", icon: ListOrdered },
  { href: "/admin/types", label: "상담 유형", icon: Tags },
  { href: "/admin/students", label: "학생 관리", icon: Users },
  { href: "/admin/settings", label: "설정·백업", icon: Settings },
];

export default async function AdminLayout({ children }: LayoutProps<"/admin">) {
  await requireAdmin();
  // 달력에 점을 찍을 방문록 날짜 (앞뒤 1년)
  const today = kstDateKey(new Date());
  const supabase = await createClient();
  const { data } = await supabase.from("visit_logs").select("log_date")
    .gte("log_date", addDays(today, -366)).lte("log_date", addDays(today, 366)).limit(5000);
  const logDates = [...new Set((data ?? []).map((r) => r.log_date as string))];

  return (
    <div className="grid items-start gap-6 lg:grid-cols-[230px_minmax(0,1fr)]">
      <aside className="lg:sticky lg:top-24">
        <p className="mb-2 hidden px-3 text-xs font-semibold tracking-wide text-slate-400 lg:block">관리자 메뉴</p>
        <nav className="-mx-4 flex gap-1 overflow-x-auto px-4 pb-1 lg:mx-0 lg:flex-col lg:px-0">
          {NAV.map(({ href, label, icon: Icon, exact }) => (
            <NavLink key={href} href={href} exact={exact} variant="side">
              <Icon size={17} /> {label}
            </NavLink>
          ))}
        </nav>
        <Suspense>
          <SideCalendar today={today} logDates={logDates} />
        </Suspense>
      </aside>
      <div className="min-w-0 space-y-6">{children}</div>
    </div>
  );
}
