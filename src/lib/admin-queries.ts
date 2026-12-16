import "server-only";
import { createClient } from "./supabase/server";
import { bySlot, parseDateKey } from "./format";
import type { Period, ReservationRow, ReservationStatus } from "./types";

export type AdminReservation = ReservationRow & {
  student_id: string | null;
  guest_student_no: string;
  guest_name: string;
  profiles: { student_no: string; name: string } | null;
};

export type ReservationFilter = { status?: string; from?: string; to?: string; q?: string };

const STATUSES: ReservationStatus[] = ["pending", "approved", "completed", "no_show"];

export const RESERVATION_COLUMNS =
  "id, student_id, guest_student_no, guest_name, source, status, method, purpose, admin_memo, created_at, slots!inner(slot_date, note, periods(name, sort_order)), profiles(student_no, name), counseling_types(name)";

/** 학생 이름·학번 (미가입 방문 학생은 직접 입력한 값) */
export const whoName = (r: AdminReservation) => r.profiles?.name ?? (r.guest_name || "(이름 없음)");
export const whoNo = (r: AdminReservation) => r.profiles?.student_no ?? r.guest_student_no;

/** 관리자용 예약 목록 (날짜 → 교시 순) */
export async function fetchReservations(f: ReservationFilter): Promise<AdminReservation[]> {
  const supabase = await createClient();
  let query = supabase.from("reservations").select(RESERVATION_COLUMNS);
  if (f.status && STATUSES.includes(f.status as ReservationStatus)) query = query.eq("status", f.status);
  const from = parseDateKey(f.from);
  const to = parseDateKey(f.to);
  if (from) query = query.gte("slots.slot_date", from);
  if (to) query = query.lte("slots.slot_date", to);

  const { data, error } = await query.limit(2000);
  if (error) throw error;
  let rows = (data ?? []) as unknown as AdminReservation[];
  const q = f.q?.trim().toLowerCase();
  if (q) rows = rows.filter((r) => whoName(r).toLowerCase().includes(q) || whoNo(r).toLowerCase().includes(q));
  return rows.sort(bySlot);
}

/** 교시 목록 (activeOnly = 숨긴 교시 제외) */
export async function fetchPeriods(activeOnly = false): Promise<Period[]> {
  const supabase = await createClient();
  let query = supabase.from("periods").select("id, name, sort_order, is_active").order("sort_order").order("id");
  if (activeOnly) query = query.eq("is_active", true);
  const { data } = await query;
  return (data ?? []) as Period[];
}
