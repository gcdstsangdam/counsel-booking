import "server-only";
import { createClient } from "./supabase/server";
import { kstMidnightISO, addDays, parseDateKey } from "./format";
import type { ReservationRow, ReservationStatus } from "./types";

export type AdminReservation = ReservationRow & { student_id: string };

export type ReservationFilter = { status?: string; from?: string; to?: string; q?: string };

const STATUSES: ReservationStatus[] = ["pending", "approved", "rejected", "cancelled", "completed", "no_show"];

/** 관리자용 예약 목록 (상담 일시 오름차순) */
export async function fetchReservations(f: ReservationFilter): Promise<AdminReservation[]> {
  const supabase = await createClient();
  let query = supabase
    .from("reservations")
    .select(
      "id, student_id, status, method, purpose, admin_memo, created_at, slots!inner(starts_at, ends_at), profiles(student_no, name, phone), counseling_types(name)",
    );
  if (f.status && STATUSES.includes(f.status as ReservationStatus)) query = query.eq("status", f.status);
  const from = parseDateKey(f.from);
  const to = parseDateKey(f.to);
  if (from) query = query.gte("slots.starts_at", kstMidnightISO(from));
  if (to) query = query.lt("slots.starts_at", kstMidnightISO(addDays(to, 1)));

  const { data, error } = await query.limit(2000);
  if (error) throw error;
  let rows = (data ?? []) as unknown as AdminReservation[];
  const q = f.q?.trim().toLowerCase();
  if (q) {
    rows = rows.filter(
      (r) => r.profiles?.name.toLowerCase().includes(q) || r.profiles?.student_no.toLowerCase().includes(q),
    );
  }
  return rows.sort((a, b) => (a.slots?.starts_at ?? "").localeCompare(b.slots?.starts_at ?? ""));
}
