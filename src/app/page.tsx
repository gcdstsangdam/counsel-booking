import Link from "next/link";
import { getProfile } from "@/lib/auth";

export default async function Home() {
  const profile = await getProfile();

  return (
    <div className="mx-auto max-w-2xl space-y-8 py-6 text-center">
      <div className="space-y-3">
        <h1 className="text-3xl font-bold tracking-tight">학생 상담 예약</h1>
        <p className="text-slate-600">
          원하는 날짜와 시간을 골라 상담을 신청하세요.
          <br />
          상담 선생님이 승인하면 예약이 확정됩니다.
        </p>
      </div>

      <div className="flex justify-center gap-3">
        {!profile && (
          <>
            <Link href="/login" className="btn-primary px-6 py-3 text-base">로그인</Link>
            <Link href="/signup" className="btn-secondary px-6 py-3 text-base">처음이라면 회원가입</Link>
          </>
        )}
        {profile?.role === "student" && (
          <>
            <Link href="/reserve" className="btn-primary px-6 py-3 text-base">상담 예약하기</Link>
            <Link href="/my" className="btn-secondary px-6 py-3 text-base">내 예약 보기</Link>
          </>
        )}
        {profile?.role === "admin" && (
          <Link href="/admin" className="btn-primary px-6 py-3 text-base">관리자 페이지로</Link>
        )}
      </div>

      <ol className="grid gap-3 text-left sm:grid-cols-3">
        {[
          ["1", "시간 선택", "달력에서 예약 가능한 시간을 고릅니다."],
          ["2", "신청서 작성", "상담 유형·방식·목적을 적어 신청합니다."],
          ["3", "승인 후 확정", "선생님이 승인하면 '확정'으로 바뀝니다."],
        ].map(([n, t, d]) => (
          <li key={n} className="card">
            <div className="mb-1 text-sm font-bold text-brand-600">STEP {n}</div>
            <div className="font-semibold">{t}</div>
            <div className="mt-1 text-sm text-slate-600">{d}</div>
          </li>
        ))}
      </ol>
    </div>
  );
}
