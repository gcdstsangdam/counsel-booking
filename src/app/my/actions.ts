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

export async function updateProfileAction(_: ActionState, fd: FormData): Promise<ActionState> {
  const me = await requireUser();
  const name = String(fd.get("name") ?? "").trim();
  if (!name || name.length > 30) return { ok: false, message: "이름을 확인하세요." };
  const supabase = await createClient();
  const { error } = await supabase.from("profiles").update({ name }).eq("id", me.id);
  if (error) return { ok: false, message: "저장에 실패했습니다." };
  refresh();
  return { ok: true, message: "저장되었습니다." };
}
