import Image from "next/image";
import Link from "next/link";
import { ArrowRight, CalendarDays, CheckCircle2, MessageSquareText } from "lucide-react";
import { getProfile } from "@/lib/auth";

const STEPS = [
  { icon: CalendarDays, title: "교시 선택", desc: "달력에서 날짜를 고르고 열린 교시를 선택해요." },
  { icon: MessageSquareText, title: "신청서 작성", desc: "상담 유형·방식과 이야기하고 싶은 내용을 적어요." },
  { icon: CheckCircle2, title: "승인 후 확정", desc: "선생님이 승인하면 예약이 확정으로 바뀝니다." },
];

export default async function Home() {
  const profile = await getProfile();

  return (
    <div className="mx-auto max-w-4xl space-y-10">
      <section className="relative overflow-hidden rounded-3xl border border-slate-200/80 bg-white px-6 py-12 text-center sm:px-12 sm:py-16">
        <div className="flex items-end justify-center gap-2">
          <Image src="/logos/wee.png" alt="Wee" width={980} height={354} priority className="h-14 w-auto sm:h-20" />
          <span className="pb-1 text-lg font-bold text-slate-700 sm:text-xl">클래스</span>
        </div>
        <p className="mt-4 text-sm font-medium text-slate-500">거창대성고등학교 상담 예약</p>
        <h1 className="relative mt-2 text-3xl font-bold tracking-tight text-slate-900 sm:text-4xl">
          고민이 있다면,
          <br className="sm:hidden" /> 편하게 신청하세요
        </h1>
        <p className="relative mx-auto mt-4 max-w-md text-sm leading-relaxed text-slate-500 sm:text-base">
          원하는 날짜와 교시를 골라 신청하면
          <br />
          선생님이 확인 후 예약을 확정해 드려요.
        </p>
        <div className="relative mt-8 flex flex-wrap justify-center gap-3">
          {!profile && (
            <>
              <Link href="/login" className="btn-primary h-11 px-6">
                로그인하고 예약하기 <ArrowRight size={16} />
              </Link>
              <Link href="/signup" className="btn-secondary h-11 px-6">
                처음이라면 회원가입
              </Link>
            </>
          )}
          {profile?.role === "student" && (
            <>
              <Link href="/reserve" className="btn-primary h-11 px-6">
                상담 예약하기 <ArrowRight size={16} />
              </Link>
              <Link href="/my" className="btn-secondary h-11 px-6">
                내 예약 보기
              </Link>
            </>
          )}
          {profile?.role === "admin" && (
            <Link href="/admin" className="btn-primary h-11 px-6">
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
