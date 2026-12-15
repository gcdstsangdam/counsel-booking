import { CalendarHeart } from "lucide-react";

/** 로그인·회원가입 공통 틀 */
export function AuthCard({
  title,
  desc,
  children,
  footer,
}: {
  title: string;
  desc: string;
  children: React.ReactNode;
  footer: React.ReactNode;
}) {
  return (
    <div className="mx-auto w-full max-w-md py-4">
      <div className="mb-6 text-center">
        <span className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-brand-50 text-brand-600">
          <CalendarHeart size={24} />
        </span>
        <h1 className="mt-4 text-2xl font-bold tracking-tight">{title}</h1>
        <p className="mt-1 text-sm text-slate-500">{desc}</p>
      </div>
      <div className="card p-6 sm:p-8">{children}</div>
      <div className="mt-6 text-center text-sm text-slate-500">{footer}</div>
    </div>
  );
}
