import type { Metadata } from "next";
import Link from "next/link";
import { CalendarHeart, LogOut } from "lucide-react";
import { getProfile } from "@/lib/auth";
import { NavLink } from "@/components/nav-link";
import { logoutAction } from "./auth-actions";
import "./globals.css";

export const metadata: Metadata = {
  title: "상담 예약",
  description: "학생 상담 예약 시스템",
};

export default async function RootLayout({ children }: LayoutProps<"/">) {
  const profile = await getProfile();

  return (
    <html lang="ko" className="h-full antialiased">
      <head>
        <link
          rel="stylesheet"
          href="https://cdn.jsdelivr.net/gh/orioncactus/pretendard@v1.3.9/dist/web/variable/pretendardvariable-dynamic-subset.min.css"
        />
      </head>
      <body className="flex min-h-full flex-col">
        <header className="sticky top-0 z-30 border-b border-slate-200/80 bg-white/85 backdrop-blur">
          <div className="mx-auto flex h-16 max-w-6xl items-center gap-4 px-4 sm:px-6">
            <Link href="/" className="flex shrink-0 items-center gap-2">
              <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-brand-600 text-white">
                <CalendarHeart size={18} />
              </span>
              <span className="text-[15px] font-bold tracking-tight">상담 예약</span>
            </Link>

            <nav className="flex min-w-0 flex-1 items-center gap-1 overflow-x-auto">
              {profile?.role === "student" && (
                <>
                  <NavLink href="/reserve">예약하기</NavLink>
                  <NavLink href="/my">내 예약</NavLink>
                </>
              )}
              {profile?.role === "admin" && <NavLink href="/admin">관리자 페이지</NavLink>}
            </nav>

            <div className="flex shrink-0 items-center gap-2">
              {profile ? (
                <>
                  <span className="hidden items-center gap-2 sm:flex">
                    <span className="flex h-8 w-8 items-center justify-center rounded-full bg-slate-100 text-xs font-semibold text-slate-600">
                      {profile.name.slice(0, 1)}
                    </span>
                    <span className="text-sm">
                      <span className="font-medium">{profile.name}</span>
                      <span className="ml-1 text-slate-400">
                        {profile.role === "admin" ? "관리자" : profile.student_no}
                      </span>
                    </span>
                  </span>
                  <form action={logoutAction}>
                    <button className="btn-ghost h-9 px-3" title="로그아웃">
                      <LogOut size={16} />
                      <span className="hidden sm:inline">로그아웃</span>
                    </button>
                  </form>
                </>
              ) : (
                <>
                  <Link href="/login" className="btn-ghost h-9 px-3">로그인</Link>
                  <Link href="/signup" className="btn-primary h-9 px-3">회원가입</Link>
                </>
              )}
            </div>
          </div>
        </header>

        <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-8 sm:px-6 sm:py-10">{children}</main>

        <footer className="border-t border-slate-200/80 py-8 text-center text-base font-medium text-slate-500">
          made by. 61st 이현준
        </footer>
      </body>
    </html>
  );
}
