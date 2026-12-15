import Link from "next/link";
import { requireAdmin } from "@/lib/auth";

const NAV = [
  ["/admin", "대시보드"],
  ["/admin/reservations", "예약 관리"],
  ["/admin/slots", "시간대 관리"],
  ["/admin/types", "상담 유형"],
  ["/admin/students", "학생 관리"],
  ["/admin/settings", "설정"],
] as const;

export default async function AdminLayout({ children }: LayoutProps<"/admin">) {
  await requireAdmin();
  return (
    <div className="space-y-6">
      <nav className="flex flex-wrap gap-1 rounded-xl border border-slate-200 bg-white p-1 text-sm">
        {NAV.map(([href, label]) => (
          <Link key={href} href={href} className="rounded-lg px-3 py-1.5 text-slate-600 hover:bg-brand-50 hover:text-brand-700">
            {label}
          </Link>
        ))}
      </nav>
      {children}
    </div>
  );
}
