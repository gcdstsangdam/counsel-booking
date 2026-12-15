import Link from "next/link";
import { redirect } from "next/navigation";
import { getProfile } from "@/lib/auth";
import { ActionForm, SubmitButton } from "@/components/action-form";
import { loginAction } from "../auth-actions";

export default async function LoginPage({ searchParams }: PageProps<"/login">) {
  if (await getProfile()) redirect("/");
  const { next } = await searchParams;

  return (
    <div className="mx-auto max-w-sm">
      <h1 className="page-title mb-6 text-center">로그인</h1>
      <ActionForm action={loginAction} className="card space-y-4">
        <input type="hidden" name="next" value={typeof next === "string" ? next : ""} />
        <div>
          <label className="label" htmlFor="student_no">학번</label>
          <input id="student_no" name="student_no" className="input" autoComplete="username" required />
        </div>
        <div>
          <label className="label" htmlFor="password">비밀번호</label>
          <input id="password" name="password" type="password" className="input" autoComplete="current-password" required />
        </div>
        <SubmitButton className="btn-primary w-full">로그인</SubmitButton>
      </ActionForm>
      <p className="mt-4 text-center text-sm text-slate-600">
        계정이 없나요? <Link href="/signup" className="font-medium text-brand-600">회원가입</Link>
        <br />
        비밀번호를 잊었다면 상담 선생님께 초기화를 요청하세요.
      </p>
    </div>
  );
}
