"use server";

import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { loginEmail } from "@/lib/auth";
import type { ActionState } from "@/lib/types";

const ID_RE = /^[0-9A-Za-z_-]{3,20}$/;
const PHONE_RE = /^[0-9-]{9,14}$/;

function safeNext(v: FormDataEntryValue | null): string {
  const s = typeof v === "string" ? v : "";
  return s.startsWith("/") && !s.startsWith("//") ? s : "";
}

export async function loginAction(_: ActionState, fd: FormData): Promise<ActionState> {
  const id = String(fd.get("student_no") ?? "").trim();
  const password = String(fd.get("password") ?? "");
  if (!id || !password) return { ok: false, message: "학번과 비밀번호를 입력하세요." };

  const supabase = await createClient();
  const { error } = await supabase.auth.signInWithPassword({ email: loginEmail(id), password });
  if (error) return { ok: false, message: "학번 또는 비밀번호가 올바르지 않습니다." };

  const { data: claims } = await supabase.auth.getClaims();
  const { data: profile } = await supabase
    .from("profiles").select("role").eq("id", claims?.claims?.sub ?? "").single();

  redirect(safeNext(fd.get("next")) || (profile?.role === "admin" ? "/admin" : "/reserve"));
}

export async function signupAction(_: ActionState, fd: FormData): Promise<ActionState> {
  const studentNo = String(fd.get("student_no") ?? "").trim().toLowerCase();
  const name = String(fd.get("name") ?? "").trim();
  const phone = String(fd.get("phone") ?? "").trim();
  const password = String(fd.get("password") ?? "");
  const password2 = String(fd.get("password2") ?? "");

  if (!ID_RE.test(studentNo)) return { ok: false, message: "학번은 영문/숫자 3~20자로 입력하세요." };
  if (studentNo === "admin") return { ok: false, message: "사용할 수 없는 학번입니다." };
  if (name.length < 1 || name.length > 30) return { ok: false, message: "이름을 입력하세요." };
  if (!PHONE_RE.test(phone)) return { ok: false, message: "연락처를 숫자와 - 로 입력하세요. (예: 010-1234-5678)" };
  if (password.length < 6) return { ok: false, message: "비밀번호는 6자 이상이어야 합니다." };
  if (password !== password2) return { ok: false, message: "비밀번호 확인이 일치하지 않습니다." };
  if (fd.get("agree") !== "on") return { ok: false, message: "개인정보 수집·이용에 동의해야 가입할 수 있습니다." };

  const admin = createAdminClient();
  const { error } = await admin.auth.admin.createUser({
    email: loginEmail(studentNo),
    password,
    email_confirm: true,
    user_metadata: { student_no: studentNo, name, phone },
  });
  if (error) {
    if (/already|registered|exists/i.test(error.message)) {
      return { ok: false, message: "이미 가입된 학번입니다. 비밀번호를 잊었다면 상담 선생님께 문의하세요." };
    }
    console.error("signup error", error);
    return { ok: false, message: "가입 중 오류가 발생했습니다. 잠시 후 다시 시도하세요." };
  }

  const supabase = await createClient();
  await supabase.auth.signInWithPassword({ email: loginEmail(studentNo), password });
  redirect("/reserve");
}

export async function logoutAction() {
  const supabase = await createClient();
  await supabase.auth.signOut();
  redirect("/");
}
