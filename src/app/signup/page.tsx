import Link from "next/link";
import { redirect } from "next/navigation";
import { ShieldCheck } from "lucide-react";
import { getProfile } from "@/lib/auth";
import { ActionForm, SubmitButton } from "@/components/action-form";
import { AuthCard } from "@/components/auth-card";
import { signupAction } from "../auth-actions";

export default async function SignupPage() {
  if (await getProfile()) redirect("/");

  return (
    <AuthCard
      title="회원가입"
      desc="학번으로 가입하고 바로 상담을 신청할 수 있어요."
      footer={
        <>
          이미 계정이 있나요?{" "}
          <Link href="/login" className="font-semibold text-brand-600 hover:underline">로그인</Link>
        </>
      }
    >
      <ActionForm action={signupAction} className="space-y-4">
        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <label className="label" htmlFor="student_no">학번</label>
            <input id="student_no" name="student_no" className="input" placeholder="예: 20301" autoComplete="username" required />
          </div>
          <div>
            <label className="label" htmlFor="name">이름</label>
            <input id="name" name="name" className="input" autoComplete="name" required />
          </div>
        </div>
        <div>
          <label className="label" htmlFor="phone">연락처</label>
          <input id="phone" name="phone" type="tel" className="input" placeholder="010-1234-5678" autoComplete="tel" required />
        </div>
        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <label className="label" htmlFor="password">비밀번호</label>
            <input id="password" name="password" type="password" className="input" placeholder="6자 이상" autoComplete="new-password" minLength={6} required />
          </div>
          <div>
            <label className="label" htmlFor="password2">비밀번호 확인</label>
            <input id="password2" name="password2" type="password" className="input" autoComplete="new-password" minLength={6} required />
          </div>
        </div>

        <div className="rounded-xl bg-slate-50 p-4 text-xs leading-relaxed text-slate-600">
          <div className="mb-1.5 flex items-center gap-1.5 font-semibold text-slate-700">
            <ShieldCheck size={14} /> 개인정보 수집·이용 안내
          </div>
          <ul className="space-y-0.5">
            <li>· 수집 항목: 학번, 이름, 연락처, 상담 신청 내용</li>
            <li>· 이용 목적: 상담 예약 확인 및 연락</li>
            <li>· 보관 기간: 졸업 또는 탈퇴 요청 시까지 (요청 시 즉시 삭제)</li>
          </ul>
          <label className="mt-3 flex cursor-pointer items-center gap-2 text-sm font-medium text-slate-800">
            <input type="checkbox" name="agree" required className="h-4 w-4 accent-brand-600" />
            위 내용에 동의합니다.
          </label>
        </div>
        <SubmitButton className="btn-primary h-11 w-full">가입하기</SubmitButton>
      </ActionForm>
    </AuthCard>
  );
}
