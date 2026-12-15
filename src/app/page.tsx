import Link from "next/link";
import { ArrowRight, CalendarDays, CheckCircle2, MessageSquareText } from "lucide-react";
import { getProfile } from "@/lib/auth";

const STEPS = [
  { icon: CalendarDays, title: "시간 선택", desc: "달력에서 예약 가능한 날짜와 시간을 고릅니다." },
  { icon: MessageSquareText, title: "신청서 작성", desc: "상담 유형·방식과 이야기하고 싶은 내용을 적어요." },
  { icon: CheckCircle2, title: "승인 후 확정", desc: "선생님이 승인하면 예약이 확정으로 바뀝니다." },
];

export default async function Home() {
  const profile = await getProfile();

  return (
    <div className="mx-auto max-w-4xl space-y-10">
      <section className="relative overflow-hidden rounded-3xl bg-gradient-to-br from-brand-600 to-indigo-500 px-6 py-14 text-center text-white sm:px-12 sm:py-20">
        <div className="pointer-events-none absolute -top-24 -right-24 h-72 w-72 rounded-full bg-white/10 blur-2xl" />
        <div className="pointer-events-none absolute -bottom-28 -left-20 h-72 w-72 rounded-full bg-white/10 blur-2xl" />
        <p className="relative text-sm font-medium text-white/80">학생 상담 예약</p>
        <h1 className="relative mt-3 text-3xl font-bold tracking-tight sm:text-4xl">
          고민이 있다면,
          <br className="sm:hidden" /> 편하게 신청하세요
        </h1>
        <p className="relative mx-auto mt-4 max-w-md text-sm leading-relaxed text-white/85 sm:text-base">
          원하는 시간을 골라 상담을 신청하면
          <br />
          선생님이 확인 후 예약을 확정해 드려요.
        </p>
        <div className="relative mt-8 flex flex-wrap justify-center gap-3">
          {!profile && (
            <>
              <Link href="/login" className="btn h-11 bg-white px-6 text-brand-700 hover:bg-brand-50">
                로그인하고 예약하기 <ArrowRight size={16} />
              </Link>
              <Link href="/signup" className="btn h-11 border border-white/40 px-6 text-white hover:bg-white/10">
                처음이라면 회원가입
              </Link>
            </>
          )}
          {profile?.role === "student" && (
            <>
              <Link href="/reserve" className="btn h-11 bg-white px-6 text-brand-700 hover:bg-brand-50">
                상담 예약하기 <ArrowRight size={16} />
              </Link>
              <Link href="/my" className="btn h-11 border border-white/40 px-6 text-white hover:bg-white/10">
                내 예약 보기
              </Link>
            </>
          )}
          {profile?.role === "admin" && (
            <Link href="/admin" className="btn h-11 bg-white px-6 text-brand-700 hover:bg-brand-50">
              관리자 페이지로 <ArrowRight size={16} />
            </Link>
          )}
        </div>
      </section>

      <ol className="grid gap-4 sm:grid-cols-3">
        {STEPS.map(({ icon: Icon, title, desc }, i) => (
          <li key={title} className="card">
            <div className="flex items-center gap-3">
              <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-brand-50 text-brand-600">
                <Icon size={20} />
              </span>
              <span className="text-xs font-semibold text-brand-600">STEP {i + 1}</span>
            </div>
            <div className="mt-4 font-semibold">{title}</div>
            <p className="mt-1 text-sm leading-relaxed text-slate-500">{desc}</p>
          </li>
        ))}
      </ol>
    </div>
  );
}
