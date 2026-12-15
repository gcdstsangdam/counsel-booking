import type { Metadata } from "next";
import Link from "next/link";
import { getProfile } from "@/lib/auth";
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
        <header className="border-b border-slate-200 bg-white">
          <div className="mx-auto flex max-w-5xl flex-wrap items-center gap-x-6 gap-y-2 px-4 py-3">
            <Link href="/" className="text-lg font-bold text-brand-700">
              상담 예약
            </Link>
            <nav className="flex flex-1 flex-wrap items-center gap-4 text-sm">
              {profile?.role === "student" && (
                <>
                  <Link href="/reserve" className="hover:text-brand-600">예약하기</Link>
                  <Link href="/my" className="hover:text-brand-600">내 예약</Link>
                </>
              )}
              {profile?.role === "admin" && (
                <Link href="/admin" className="hover:text-brand-600">관리자 페이지</Link>
              )}
            </nav>
            <div className="flex items-center gap-3 text-sm">
              {profile ? (
                <>
                  <span className="text-slate-600">
                    {profile.name}
                    {profile.role === "student" && ` (${profile.student_no})`}
                  </span>
                  <form action={logoutAction}>
                    <button className="btn-sm">로그아웃</button>
                  </form>
                </>
              ) : (
                <>
                  <Link href="/login" className="hover:text-brand-600">로그인</Link>
                  <Link href="/signup" className="btn-primary !py-1.5">회원가입</Link>
                </>
              )}
            </div>
          </div>
        </header>
        <main className="mx-auto w-full max-w-5xl flex-1 px-4 py-8">{children}</main>
        <footer className="py-6 text-center text-xs text-slate-400">상담 예약 시스템</footer>
      </body>
    </html>
  );
}
