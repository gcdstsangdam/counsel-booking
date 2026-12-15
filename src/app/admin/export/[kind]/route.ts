import { NextResponse, type NextRequest } from "next/server";
import { getProfile } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { csvResponse } from "@/lib/csv";
import { STATUS_LABEL, kstDateKey, kstTime } from "@/lib/format";
import type { ReservationStatus } from "@/lib/types";

const stamp = (iso: string | null | undefined) => (iso ? `${kstDateKey(iso)} ${kstTime(iso)}` : "");

/** Supabase 는 한 번에 최대 1000줄만 주므로, 끝까지 나눠서 모두 가져옴 */
async function fetchAll<T>(build: (from: number, to: number) => PromiseLike<{ data: unknown; error: unknown }>) {
  const PAGE = 1000;
  const all: T[] = [];
  for (let from = 0; ; from += PAGE) {
    const { data, error } = await build(from, from + PAGE - 1);
    if (error) throw error;
    const rows = (data ?? []) as T[];
    all.push(...rows);
    if (rows.length < PAGE) return all;
  }
}

type Res = {
  id: number; status: ReservationStatus; method: string; purpose: string; admin_memo: string;
  created_at: string; updated_at: string;
  slots: { starts_at: string; ends_at: string } | null;
  profiles: { student_no: string; name: string; phone: string } | null;
  counseling_types: { name: string } | null;
};

/** 전체 데이터 백업: /admin/export/reservations | students | slots | types */
export async function GET(_req: NextRequest, ctx: RouteContext<"/admin/export/[kind]">) {
  const me = await getProfile();
  if (me?.role !== "admin") return new NextResponse("Forbidden", { status: 403 });
  const { kind } = await ctx.params;
  const supabase = await createClient();

  if (kind === "reservations") {
    const rows = await fetchAll<Res>((a, b) =>
      supabase.from("reservations")
        .select("id, status, method, purpose, admin_memo, created_at, updated_at, slots(starts_at, ends_at), profiles(student_no, name, phone), counseling_types(name)")
        .order("id").range(a, b),
    );
    rows.sort((x, y) => (x.slots?.starts_at ?? "").localeCompare(y.slots?.starts_at ?? ""));
    return csvResponse(
      "전체_상담기록",
      ["예약번호", "상담날짜", "시작", "종료", "학번", "이름", "연락처", "상담유형", "상담방식", "상담목적", "상태", "관리자메모", "신청일시", "최종수정"],
      rows.map((r) => [
        r.id, r.slots ? kstDateKey(r.slots.starts_at) : "", r.slots ? kstTime(r.slots.starts_at) : "",
        r.slots ? kstTime(r.slots.ends_at) : "", r.profiles?.student_no ?? "(삭제된 학생)", r.profiles?.name,
        r.profiles?.phone, r.counseling_types?.name, r.method, r.purpose, STATUS_LABEL[r.status],
        r.admin_memo, stamp(r.created_at), stamp(r.updated_at),
      ]),
    );
  }

  if (kind === "students") {
    type S = { student_no: string; name: string; phone: string; created_at: string; reservations: { status: string }[] };
    const rows = await fetchAll<S>((a, b) =>
      supabase.from("profiles").select("student_no, name, phone, created_at, reservations(status)")
        .eq("role", "student").order("student_no").range(a, b),
    );
    const n = (r: S, s: string) => r.reservations.filter((x) => x.status === s).length;
    return csvResponse(
      "학생목록",
      ["학번", "이름", "연락처", "가입일", "총 신청", "확정", "완료", "불참", "취소"],
      rows.map((r) => [
        r.student_no, r.name, r.phone, kstDateKey(r.created_at), r.reservations.length,
        n(r, "approved"), n(r, "completed"), n(r, "no_show"), n(r, "cancelled"),
      ]),
    );
  }

  if (kind === "slots") {
    type Sl = { id: number; starts_at: string; ends_at: string; capacity: number; is_closed: boolean; note: string; reservations: { status: string }[] };
    const rows = await fetchAll<Sl>((a, b) =>
      supabase.from("slots").select("id, starts_at, ends_at, capacity, is_closed, note, reservations(status)")
        .order("starts_at").range(a, b),
    );
    return csvResponse(
      "상담시간대",
      ["번호", "날짜", "시작", "종료", "정원", "신청(대기+확정)", "수동마감", "메모"],
      rows.map((r) => [
        r.id, kstDateKey(r.starts_at), kstTime(r.starts_at), kstTime(r.ends_at), r.capacity,
        r.reservations.filter((x) => x.status === "pending" || x.status === "approved").length,
        r.is_closed ? "예" : "", r.note,
      ]),
    );
  }

  if (kind === "types") {
    const { data } = await supabase.from("counseling_types").select("id, name, sort_order, is_active").order("sort_order");
    return csvResponse(
      "상담유형",
      ["번호", "이름", "순서", "사용중"],
      (data ?? []).map((t) => [t.id, t.name, t.sort_order, t.is_active ? "예" : "숨김"]),
    );
  }

  return new NextResponse("Not found", { status: 404 });
}
