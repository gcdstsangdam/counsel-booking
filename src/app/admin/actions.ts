"use server";

import { refresh } from "next/cache";
import { requireAdmin } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import type { ActionState, ReservationStatus } from "@/lib/types";

const fail = (message: string): ActionState => ({ ok: false, message });
const done = (message: string): ActionState => {
  refresh();
  return { ok: true, message, at: Date.now() };
};
const str = (fd: FormData, k: string) => String(fd.get(k) ?? "").trim();
const num = (fd: FormData, k: string) => Number(fd.get(k));

// ---------- 예약 ----------
const STATUSES: ReservationStatus[] = ["pending", "approved", "rejected", "cancelled", "completed", "no_show"];

export async function updateReservationAction(_: ActionState, fd: FormData): Promise<ActionState> {
  await requireAdmin();
  const status = str(fd, "status") as ReservationStatus;
  if (!STATUSES.includes(status)) return fail("상태가 올바르지 않습니다.");
  const patch: { status: ReservationStatus; admin_memo?: string } = { status };
  if (fd.has("admin_memo")) patch.admin_memo = str(fd, "admin_memo").slice(0, 2000);
  const supabase = await createClient();
  const { error } = await supabase.from("reservations").update(patch).eq("id", num(fd, "id"));
  if (error) return fail("저장에 실패했습니다.");
  return done("저장됨");
}

// ---------- 시간대 ----------
export async function generateSlotsAction(_: ActionState, fd: FormData): Promise<ActionState> {
  await requireAdmin();
  const weekdays = fd.getAll("weekdays").map(Number).filter((n) => n >= 0 && n <= 6);
  if (weekdays.length === 0) return fail("요일을 하나 이상 선택하세요.");
  const minutes = num(fd, "minutes");
  const capacity = num(fd, "capacity");
  if (!(minutes >= 5 && minutes <= 480)) return fail("상담 시간은 5~480분이어야 합니다.");
  if (!(capacity >= 1 && capacity <= 100)) return fail("정원은 1~100명이어야 합니다.");
  if (str(fd, "start_time") >= str(fd, "end_time")) return fail("종료 시각이 시작 시각보다 늦어야 합니다.");

  const supabase = await createClient();
  const { data, error } = await supabase.rpc("generate_slots", {
    p_start_date: str(fd, "start_date"),
    p_end_date: str(fd, "end_date"),
    p_weekdays: weekdays,
    p_start_time: str(fd, "start_time"),
    p_end_time: str(fd, "end_time"),
    p_minutes: minutes,
    p_capacity: capacity,
    p_note: str(fd, "note"),
  });
  if (error) return fail(error.code === "P0001" ? error.message : "생성에 실패했습니다. 입력값을 확인하세요.");
  return done(data === 0 ? "새로 만든 시간대가 없습니다. (이미 있거나 조건에 맞는 날이 없음)" : `시간대 ${data}개를 만들었습니다.`);
}

export async function addSlotAction(_: ActionState, fd: FormData): Promise<ActionState> {
  await requireAdmin();
  const date = str(fd, "date");
  const time = str(fd, "time");
  const minutes = num(fd, "minutes");
  const capacity = num(fd, "capacity");
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date) || !/^\d{2}:\d{2}$/.test(time)) return fail("날짜와 시각을 입력하세요.");
  if (!(minutes >= 5 && minutes <= 480)) return fail("상담 시간은 5~480분이어야 합니다.");
  if (!(capacity >= 1 && capacity <= 100)) return fail("정원은 1~100명이어야 합니다.");
  const start = new Date(`${date}T${time}:00+09:00`);
  const end = new Date(start.getTime() + minutes * 60_000);

  const supabase = await createClient();
  const { count } = await supabase
    .from("slots").select("id", { count: "exact", head: true })
    .lt("starts_at", end.toISOString()).gt("ends_at", start.toISOString());
  if (count) return fail("이미 겹치는 시간대가 있습니다.");
  const { error } = await supabase.from("slots").insert({
    starts_at: start.toISOString(), ends_at: end.toISOString(), capacity, note: str(fd, "note"),
  });
  if (error) return fail("추가에 실패했습니다.");
  return done("시간대를 추가했습니다.");
}

export async function updateSlotAction(_: ActionState, fd: FormData): Promise<ActionState> {
  await requireAdmin();
  const intent = str(fd, "intent");
  const id = num(fd, "id");
  const supabase = await createClient();

  if (intent === "delete") {
    const { error } = await supabase.from("slots").delete().eq("id", id);
    if (error?.code === "23503") return fail("신청 기록이 있어 삭제할 수 없어요. 마감 처리하세요.");
    if (error) return fail("삭제에 실패했습니다.");
    return done("삭제됨");
  }
  if (intent === "close" || intent === "open") {
    const { error } = await supabase.from("slots").update({ is_closed: intent === "close" }).eq("id", id);
    if (error) return fail("변경에 실패했습니다.");
    return done(intent === "close" ? "마감됨" : "다시 열림");
  }
  if (intent === "capacity") {
    const capacity = num(fd, "capacity");
    if (!(capacity >= 1 && capacity <= 100)) return fail("정원 1~100");
    const { error } = await supabase.from("slots").update({ capacity }).eq("id", id);
    if (error) return fail("변경 실패");
    return done("저장됨");
  }
  return fail("알 수 없는 요청");
}

export async function bulkSlotsAction(_: ActionState, fd: FormData): Promise<ActionState> {
  await requireAdmin();
  const intent = str(fd, "intent");
  const from = str(fd, "from");
  const to = str(fd, "to");
  const supabase = await createClient();

  if (intent === "close_all") {
    const { error } = await supabase.from("slots").update({ is_closed: true })
      .gte("starts_at", from).lt("starts_at", to);
    if (error) return fail("실패했습니다.");
    return done("이 주의 시간대를 모두 마감했습니다.");
  }
  if (intent === "delete_empty") {
    const { data } = await supabase.from("slots").select("id, reservations(id)")
      .gte("starts_at", from).lt("starts_at", to);
    const ids = (data ?? []).filter((s) => (s.reservations as unknown[]).length === 0).map((s) => s.id);
    if (ids.length === 0) return fail("삭제할 빈 시간대가 없습니다.");
    const { error } = await supabase.from("slots").delete().in("id", ids);
    if (error) return fail("실패했습니다.");
    return done(`빈 시간대 ${ids.length}개를 삭제했습니다.`);
  }
  return fail("알 수 없는 요청");
}

// ---------- 상담 유형 ----------
export async function addTypeAction(_: ActionState, fd: FormData): Promise<ActionState> {
  await requireAdmin();
  const name = str(fd, "name");
  if (!name || name.length > 30) return fail("유형 이름을 1~30자로 입력하세요.");
  const supabase = await createClient();
  const { data: last } = await supabase.from("counseling_types").select("sort_order")
    .order("sort_order", { ascending: false }).limit(1).maybeSingle();
  const { error } = await supabase.from("counseling_types").insert({ name, sort_order: (last?.sort_order ?? 0) + 1 });
  if (error) return fail("추가에 실패했습니다.");
  return done(`'${name}' 유형을 추가했습니다.`);
}

export async function updateTypeAction(_: ActionState, fd: FormData): Promise<ActionState> {
  await requireAdmin();
  const id = num(fd, "id");
  const intent = str(fd, "intent");
  const supabase = await createClient();

  if (intent === "delete") {
    const { error } = await supabase.from("counseling_types").delete().eq("id", id);
    if (error?.code === "23503") return fail("이 유형으로 신청된 기록이 있어 삭제할 수 없어요. 숨김 처리하세요.");
    if (error) return fail("삭제 실패");
    return done("삭제됨");
  }
  if (intent === "toggle") {
    const { error } = await supabase.from("counseling_types")
      .update({ is_active: str(fd, "is_active") !== "true" }).eq("id", id);
    if (error) return fail("변경 실패");
    return done("변경됨");
  }
  const name = str(fd, "name");
  const sort = num(fd, "sort_order");
  if (!name || name.length > 30) return fail("이름 1~30자");
  const { error } = await supabase.from("counseling_types")
    .update({ name, sort_order: Number.isFinite(sort) ? sort : 0 }).eq("id", id);
  if (error) return fail("저장 실패");
  return done("저장됨");
}

// ---------- 학생 ----------
export async function resetPasswordAction(_: ActionState, fd: FormData): Promise<ActionState> {
  await requireAdmin();
  const password = str(fd, "password");
  if (password.length < 6) return fail("새 비밀번호는 6자 이상");
  const id = str(fd, "id");
  const supabase = await createClient();
  const { data: target } = await supabase.from("profiles").select("role").eq("id", id).single();
  if (target?.role !== "student") return fail("학생 계정만 초기화할 수 있습니다.");
  const { error } = await createAdminClient().auth.admin.updateUserById(id, { password });
  if (error) return fail("초기화 실패");
  return { ok: true, message: "초기화 완료" };
}

export async function deleteStudentAction(_: ActionState, fd: FormData): Promise<ActionState> {
  await requireAdmin();
  const id = str(fd, "id");
  const supabase = await createClient();
  const { data: target } = await supabase.from("profiles").select("role").eq("id", id).single();
  if (target?.role !== "student") return fail("학생 계정만 삭제할 수 있습니다.");
  const { error } = await createAdminClient().auth.admin.deleteUser(id);
  if (error) return fail("삭제 실패");
  return done("삭제됨");
}

// ---------- 설정 ----------
export async function updateSettingsAction(_: ActionState, fd: FormData): Promise<ActionState> {
  await requireAdmin();
  const hours = num(fd, "close_before_hours");
  if (!(Number.isInteger(hours) && hours >= 0 && hours <= 720)) return fail("마감 기준은 0~720시간 사이 정수로 입력하세요.");
  const supabase = await createClient();
  const { error } = await supabase.from("settings")
    .update({ close_before_hours: hours, notice: str(fd, "notice").slice(0, 1000), updated_at: new Date().toISOString() })
    .eq("id", 1);
  if (error) return fail("저장에 실패했습니다.");
  return done("설정을 저장했습니다.");
}
