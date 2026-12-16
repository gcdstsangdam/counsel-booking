import { CalendarClock, ClipboardList, LayoutDashboard, ListOrdered, Settings, Tags, Users } from "lucide-react";
import { requireAdmin } from "@/lib/auth";
import { NavLink } from "@/components/nav-link";

const NAV = [
  { href: "/admin", label: "대시보드", icon: LayoutDashboard, exact: true },
  { href: "/admin/reservations", label: "예약 관리", icon: ClipboardList },
  { href: "/admin/slots", label: "시간대 관리", icon: CalendarClock },
  { href: "/admin/periods", label: "교시 관리", icon: ListOrdered },
  { href: "/admin/types", label: "상담 유형", icon: Tags },
  { href: "/admin/students", label: "학생 관리", icon: Users },
  { href: "/admin/settings", label: "설정·백업", icon: Settings },
];

export default async function AdminLayout({ children }: LayoutProps<"/admin">) {
  await requireAdmin();
  return (
    <div className="grid items-start gap-6 lg:grid-cols-[200px_minmax(0,1fr)]">
      <aside className="lg:sticky lg:top-24">
        <p className="mb-2 hidden px-3 text-xs font-semibold tracking-wide text-slate-400 lg:block">관리자 메뉴</p>
        <nav className="-mx-4 flex gap-1 overflow-x-auto px-4 pb-1 lg:mx-0 lg:flex-col lg:px-0">
          {NAV.map(({ href, label, icon: Icon, exact }) => (
            <NavLink key={href} href={href} exact={exact} variant="side">
              <Icon size={17} /> {label}
            </NavLink>
          ))}
        </nav>
      </aside>
      <div className="min-w-0 space-y-6">{children}</div>
    </div>
  );
}
