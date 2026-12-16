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
const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;
/** DB 함수가 낸 한국어 오류(P0001)는 그대로 보여주고, 나머지는 일반 문구로 */
const rpcFail = (error: { code?: string; message: string }, fallback: string) =>
  fail(error.code === "P0001" ? error.message : fallback);

// ---------- 예약 ----------
const STATUSES: ReservationStatus[] = ["pending", "approved", "completed", "no_show"];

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

/** 거절·삭제: 기록을 남기지 않고 지움 */
export async function deleteReservationAction(_: ActionState, fd: FormData): Promise<ActionState> {
  await requireAdmin();
  const supabase = await createClient();
  const { error } = await supabase.from("reservations").delete().eq("id", num(fd, "id"));
  if (error) return fail("삭제에 실패했습니다.");
  return done("삭제됨");
}

export async function moveReservationAction(_: ActionState, fd: FormData): Promise<ActionState> {
  await requireAdmin();
  const date = str(fd, "date");
  if (!DATE_RE.test(date)) return fail("날짜를 고르세요.");
  const supabase = await createClient();
  const { error } = await supabase.rpc("admin_move_reservation", {
    p_id: num(fd, "id"), p_date: date, p_period_id: num(fd, "period_id"),
  });
  if (error) return rpcFail(error, "옮기기에 실패했습니다.");
  return done("옮겼습니다.");
}

export async function addWalkinAction(_: ActionState, fd: FormData): Promise<ActionState> {
  await requireAdmin();
  const date = str(fd, "date");
  if (!DATE_RE.test(date)) return fail("날짜를 고르세요.");
  const supabase = await createClient();
  const { error } = await supabase.rpc("admin_add_walkin", {
    p_date: date,
    p_period_id: num(fd, "period_id"),
    p_student_no: str(fd, "student_no").slice(0, 20),
    p_name: str(fd, "name").slice(0, 30),
    p_type_id: num(fd, "type_id"),
    p_purpose: str(fd, "purpose"),
    p_status: str(fd, "status"),
  });
  if (error) return rpcFail(error, "등록에 실패했습니다.");
  return done("방문 학생을 등록했습니다.");
}

// ---------- 시간대 ----------
export async function generateSlotsAction(_: ActionState, fd: FormData): Promise<ActionState> {
  await requireAdmin();
  const weekdays = fd.getAll("weekdays").map(Number).filter((n) => n >= 0 && n <= 6);
  const periodIds = fd.getAll("period_ids").map(Number).filter((n) => n > 0);
  const capacity = num(fd, "capacity");
  const start = str(fd, "start_date");
  const end = str(fd, "end_date") || start;
  if (!DATE_RE.test(start) || !DATE_RE.test(end)) return fail("날짜를 고르세요.");
  if (periodIds.length === 0) return fail("교시를 하나 이상 선택하세요.");
  if (weekdays.length === 0) return fail("요일을 하나 이상 선택하세요.");
  if (!(capacity >= 1 && capacity <= 100)) return fail("정원은 1~100명이어야 합니다.");

  const supabase = await createClient();
  const { data, error } = await supabase.rpc("generate_slots", {
    p_start_date: start,
    p_end_date: end,
    p_weekdays: weekdays,
    p_period_ids: periodIds,
    p_capacity: capacity,
    p_note: str(fd, "note"),
  });
  if (error) return rpcFail(error, "생성에 실패했습니다. 입력값을 확인하세요.");
  return done(data === 0 ? "새로 만든 시간대가 없습니다. (이미 있거나 조건에 맞는 날이 없음)" : `시간대 ${data}개를 만들었습니다.`);
}

export async function updateSlotAction(_: ActionState, fd: FormData): Promise<ActionState> {
  await requireAdmin();
  const intent = str(fd, "intent");
  const id = num(fd, "id");
  const supabase = await createClient();

  if (intent === "delete") {
    const { error } = await supabase.from("slots").delete().eq("id", id);
    if (error?.code === "23503") return fail("예약이 있어 삭제할 수 없어요. 예약을 옮기거나 지운 뒤 삭제하세요.");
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
  if (!DATE_RE.test(from) || !DATE_RE.test(to)) return fail("기간이 올바르지 않습니다.");
  const supabase = await createClient();

  if (intent === "close_all") {
    const { error } = await supabase.from("slots").update({ is_closed: true })
      .gte("slot_date", from).lte("slot_date", to);
    if (error) return fail("실패했습니다.");
    return done("이 주의 시간대를 모두 마감했습니다.");
  }
  if (intent === "delete_empty") {
    const { data } = await supabase.from("slots").select("id, reservations(id)")
      .gte("slot_date", from).lte("slot_date", to);
    const ids = (data ?? []).filter((s) => (s.reservations as unknown[]).length === 0).map((s) => s.id);
    if (ids.length === 0) return fail("삭제할 빈 시간대가 없습니다.");
    const { error } = await supabase.from("slots").delete().in("id", ids);
    if (error) return fail("실패했습니다.");
    return done(`빈 시간대 ${ids.length}개를 삭제했습니다.`);
  }
  return fail("알 수 없는 요청");
}

// ---------- 교시 ----------
export async function addPeriodAction(_: ActionState, fd: FormData): Promise<ActionState> {
  await requireAdmin();
  const name = str(fd, "name");
  if (!name || name.length > 30) return fail("교시 이름을 1~30자로 입력하세요.");
  const supabase = await createClient();
  const { data: last } = await supabase.from("periods").select("sort_order")
    .order("sort_order", { ascending: false }).limit(1).maybeSingle();
  const { error } = await supabase.from("periods").insert({ name, sort_order: (last?.sort_order ?? 0) + 1 });
  if (error?.code === "23505") return fail("같은 이름의 교시가 이미 있어요.");
  if (error) return fail("추가에 실패했습니다.");
  return done(`'${name}'을(를) 추가했습니다.`);
}

export async function updatePeriodAction(_: ActionState, fd: FormData): Promise<ActionState> {
  await requireAdmin();
  const id = num(fd, "id");
  const intent = str(fd, "intent");
  const supabase = await createClient();

  if (intent === "delete") {
    const { error } = await supabase.from("periods").delete().eq("id", id);
    if (error?.code === "23503") return fail("이 교시로 만든 시간대가 있어 삭제할 수 없어요. 숨기기를 사용하세요.");
    if (error) return fail("삭제 실패");
    return done("삭제됨");
  }
  if (intent === "toggle") {
    const { error } = await supabase.from("periods")
      .update({ is_active: str(fd, "is_active") !== "true" }).eq("id", id);
    if (error) return fail("변경 실패");
    return done("변경됨");
  }
  const name = str(fd, "name");
  const sort = num(fd, "sort_order");
  if (!name || name.length > 30) return fail("이름 1~30자");
  const { error } = await supabase.from("periods")
    .update({ name, sort_order: Number.isFinite(sort) ? sort : 0 }).eq("id", id);
  if (error?.code === "23505") return fail("같은 이름의 교시가 이미 있어요.");
  if (error) return fail("저장 실패");
  return done("저장됨");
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
  const days = num(fd, "close_before_days");
  if (!(Number.isInteger(days) && days >= 0 && days <= 30)) return fail("마감 기준은 0~30일 사이 정수로 입력하세요.");
  const supabase = await createClient();
  const { error } = await supabase.from("settings")
    .update({ close_before_days: days, notice: str(fd, "notice").slice(0, 1000), updated_at: new Date().toISOString() })
    .eq("id", 1);
  if (error) return fail("저장에 실패했습니다.");
  return done("설정을 저장했습니다.");
}

// ---------- 방문록 ----------
export async function addVisitLogAction(_: ActionState, fd: FormData): Promise<ActionState> {
  await requireAdmin();
  const date = str(fd, "log_date");
  if (!DATE_RE.test(date)) return fail("날짜가 올바르지 않습니다.");
  const visitor = str(fd, "visitor");
  const content = str(fd, "content");
  if (!content) return fail("내용을 입력하세요.");
  if (visitor.length > 50) return fail("방문자는 50자까지 쓸 수 있어요.");
  if (content.length > 5000) return fail("내용은 5000자까지 쓸 수 있어요.");
  const supabase = await createClient();
  const { error } = await supabase.from("visit_logs").insert({ log_date: date, visitor, content });
  if (error) return fail("저장에 실패했습니다.");
  return done("기록했습니다.");
}

export async function updateVisitLogAction(_: ActionState, fd: FormData): Promise<ActionState> {
  await requireAdmin();
  const id = num(fd, "id");
  const supabase = await createClient();
  if (str(fd, "intent") === "delete") {
    const { error } = await supabase.from("visit_logs").delete().eq("id", id);
    if (error) return fail("삭제에 실패했습니다.");
    return done("삭제됨");
  }
  const visitor = str(fd, "visitor");
  const content = str(fd, "content");
  if (!content) return fail("내용을 입력하세요.");
  if (visitor.length > 50 || content.length > 5000) return fail("글자 수가 너무 많아요.");
  const { error } = await supabase.from("visit_logs").update({ visitor, content }).eq("id", id);
  if (error) return fail("저장에 실패했습니다.");
  return done("저장됨");
}
