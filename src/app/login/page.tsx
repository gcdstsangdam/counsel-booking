import Link from "next/link";
import { redirect } from "next/navigation";
import { getProfile } from "@/lib/auth";
import { ActionForm, SubmitButton } from "@/components/action-form";
import { AuthCard } from "@/components/auth-card";
import { loginAction } from "../auth-actions";

export default async function LoginPage({ searchParams }: PageProps<"/login">) {
  if (await getProfile()) redirect("/");
  const { next } = await searchParams;

  return (
    <AuthCard
      title="로그인"
      desc="학번과 비밀번호를 입력하세요."
      footer={
        <>
          계정이 없나요?{" "}
          <Link href="/signup" className="font-semibold text-brand-600 hover:underline">회원가입</Link>
          <p className="mt-2 text-xs text-slate-400">비밀번호를 잊었다면 상담 선생님께 초기화를 요청하세요.</p>
        </>
      }
    >
      <ActionForm action={loginAction} className="space-y-4">
        <input type="hidden" name="next" value={typeof next === "string" ? next : ""} />
        <div>
          <label className="label" htmlFor="student_no">학번</label>
          <input id="student_no" name="student_no" className="input h-11" autoComplete="username" required autoFocus />
        </div>
        <div>
          <label className="label" htmlFor="password">비밀번호</label>
          <input id="password" name="password" type="password" className="input h-11" autoComplete="current-password" required />
        </div>
        <SubmitButton className="btn-primary h-11 w-full">로그인</SubmitButton>
      </ActionForm>
    </AuthCard>
  );
}
