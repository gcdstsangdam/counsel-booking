"use server";

import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { requireUser } from "@/lib/auth";
import { METHODS } from "@/lib/format";
import type { ActionState } from "@/lib/types";

export async function bookAction(_: ActionState, fd: FormData): Promise<ActionState> {
  await requireUser();
  const slotId = Number(fd.get("slot_id"));
  const typeId = Number(fd.get("type_id"));
  const method = String(fd.get("method") ?? "");
  const purpose = String(fd.get("purpose") ?? "").trim();

  if (!slotId) return { ok: false, message: "상담 시간을 선택하세요." };
  if (!typeId) return { ok: false, message: "상담 유형을 선택하세요." };
  if (!(METHODS as readonly string[]).includes(method)) return { ok: false, message: "상담 방식을 선택하세요." };
  if (purpose.length < 5) return { ok: false, message: "상담 목적을 5자 이상 적어 주세요." };
  if (purpose.length > 2000) return { ok: false, message: "상담 목적은 2000자 이내로 적어 주세요." };

  const supabase = await createClient();
  const { error } = await supabase.rpc("book_slot", {
    p_slot_id: slotId, p_type_id: typeId, p_method: method, p_purpose: purpose,
  });
  if (error) {
    if (error.code === "23505") return { ok: false, message: "이미 이 시간대에 신청했습니다." };
    // DB 함수에서 raise 한 한국어 메시지는 그대로 보여줌
    if (error.code === "P0001") return { ok: false, message: error.message };
    console.error("book error", error);
    return { ok: false, message: "신청 중 오류가 발생했습니다. 다시 시도하세요." };
  }
  redirect("/my?booked=1");
}
