import Link from "next/link";
import { redirect } from "next/navigation";
import { getProfile } from "@/lib/auth";
import { ActionForm, SubmitButton } from "@/components/action-form";
import { signupAction } from "../auth-actions";

export default async function SignupPage() {
  if (await getProfile()) redirect("/");

  return (
    <div className="mx-auto max-w-sm">
      <h1 className="page-title mb-6 text-center">회원가입</h1>
      <ActionForm action={signupAction} className="card space-y-4">
        <div>
          <label className="label" htmlFor="student_no">학번</label>
          <input id="student_no" name="student_no" className="input" placeholder="예: 20301" autoComplete="username" required />
          <p className="mt-1 text-xs text-slate-500">로그인 아이디로 사용됩니다.</p>
        </div>
        <div>
          <label className="label" htmlFor="name">이름</label>
          <input id="name" name="name" className="input" autoComplete="name" required />
        </div>
        <div>
          <label className="label" htmlFor="phone">연락처</label>
          <input id="phone" name="phone" type="tel" className="input" placeholder="010-1234-5678" autoComplete="tel" required />
        </div>
        <div>
          <label className="label" htmlFor="password">비밀번호 (6자 이상)</label>
          <input id="password" name="password" type="password" className="input" autoComplete="new-password" minLength={6} required />
        </div>
        <div>
          <label className="label" htmlFor="password2">비밀번호 확인</label>
          <input id="password2" name="password2" type="password" className="input" autoComplete="new-password" minLength={6} required />
        </div>
        <div className="rounded-lg bg-slate-50 p-3 text-xs leading-relaxed text-slate-600">
          <b>개인정보 수집·이용 안내</b>
          <br />· 수집 항목: 학번, 이름, 연락처, 상담 신청 내용
          <br />· 이용 목적: 상담 예약 확인 및 연락
          <br />· 보관 기간: 졸업 또는 탈퇴 요청 시까지 (요청 시 즉시 삭제)
          <label className="mt-2 flex items-center gap-2 text-sm text-slate-800">
            <input type="checkbox" name="agree" required /> 위 내용에 동의합니다.
          </label>
        </div>
        <SubmitButton className="btn-primary w-full">가입하기</SubmitButton>
      </ActionForm>
      <p className="mt-4 text-center text-sm text-slate-600">
        이미 계정이 있나요? <Link href="/login" className="font-medium text-brand-600">로그인</Link>
      </p>
    </div>
  );
}
