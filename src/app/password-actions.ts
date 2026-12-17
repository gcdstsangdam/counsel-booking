"use server";

import { createClient as createPlainClient } from "@supabase/supabase-js";
import { requireUser } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import type { ActionState } from "@/lib/types";

const fail = (message: string): ActionState => ({ ok: false, message });

/**
 * 내 비밀번호 변경 (학생·관리자 공통). 현재 비밀번호가 맞아야 바꿀 수 있어요.
 * 비밀번호는 Supabase Auth 가 bcrypt 해시로만 저장하므로 원문은 어디에도 남지 않습니다.
 */
export async function changeMyPasswordAction(_: ActionState, fd: FormData): Promise<ActionState> {
  const me = await requireUser();
  const current = String(fd.get("current_password") ?? "");
  const password = String(fd.get("password") ?? "");
  const password2 = String(fd.get("password2") ?? "");
  const min = me.role === "admin" ? 8 : 6;

  if (!current) return fail("현재 비밀번호를 입력하세요.");
  if (password.length < min) return fail(`새 비밀번호는 ${min}자 이상이어야 합니다.`);
  if (password.length > 72) return fail("새 비밀번호는 72자까지 쓸 수 있습니다.");
  if (password !== password2) return fail("새 비밀번호 확인이 일치하지 않습니다.");
  if (password === current) return fail("지금과 다른 비밀번호를 입력하세요.");
  if (me.role === "admin" && /^(.)\1+$|^0?123456789?0?$|^password/i.test(password)) {
    return fail("너무 쉬운 비밀번호예요. 다른 비밀번호를 입력하세요.");
  }

  const supabase = await createClient();
  const { data: claims } = await supabase.auth.getClaims();
  const email = claims?.claims?.email;
  if (!email || claims?.claims?.sub !== me.id) return fail("다시 로그인한 뒤 시도하세요.");

  // 현재 비밀번호 확인: 세션 쿠키를 건드리지 않는 별도 클라이언트로 로그인해 봄
  const probe = createPlainClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY!,
    { auth: { autoRefreshToken: false, persistSession: false } },
  );
  const { data: signed, error: signErr } = await probe.auth.signInWithPassword({ email, password: current });
  if (signErr || signed.user?.id !== me.id) return fail("현재 비밀번호가 올바르지 않습니다.");
  await probe.auth.signOut({ scope: "local" });

  const { error } = await createAdminClient().auth.admin.updateUserById(me.id, { password });
  if (error) {
    console.error("password change error", error.message);
    return fail("변경에 실패했습니다. 잠시 후 다시 시도하세요.");
  }
  return { ok: true, message: "비밀번호가 변경되었습니다. 다음 로그인부터 새 비밀번호를 쓰세요." };
}
