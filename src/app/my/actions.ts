"use server";

import { refresh } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { requireUser } from "@/lib/auth";
import type { ActionState } from "@/lib/types";

export async function cancelAction(_: ActionState, fd: FormData): Promise<ActionState> {
  await requireUser();
  const supabase = await createClient();
  const { error } = await supabase.rpc("cancel_my_reservation", { p_id: Number(fd.get("id")) });
  if (error) return { ok: false, message: error.code === "P0001" ? error.message : "취소에 실패했습니다." };
  refresh();
  return { ok: true, message: "취소되었습니다." };
}

export async function changePasswordAction(_: ActionState, fd: FormData): Promise<ActionState> {
  await requireUser();
  const password = String(fd.get("password") ?? "");
  if (password.length < 6) return { ok: false, message: "비밀번호는 6자 이상이어야 합니다." };
  if (password !== String(fd.get("password2") ?? "")) return { ok: false, message: "비밀번호 확인이 일치하지 않습니다." };
  const supabase = await createClient();
  const { error } = await supabase.auth.updateUser({ password });
  if (error) return { ok: false, message: "변경에 실패했습니다. (이전과 같은 비밀번호는 쓸 수 없어요)" };
  return { ok: true, message: "비밀번호가 변경되었습니다." };
}

export async function updateProfileAction(_: ActionState, fd: FormData): Promise<ActionState> {
  const me = await requireUser();
  const name = String(fd.get("name") ?? "").trim();
  const phone = String(fd.get("phone") ?? "").trim();
  if (!name || name.length > 30) return { ok: false, message: "이름을 확인하세요." };
  if (!/^[0-9-]{9,14}$/.test(phone)) return { ok: false, message: "연락처를 확인하세요." };
  const supabase = await createClient();
  const { error } = await supabase.from("profiles").update({ name, phone }).eq("id", me.id);
  if (error) return { ok: false, message: "저장에 실패했습니다." };
  refresh();
  return { ok: true, message: "저장되었습니다." };
}
