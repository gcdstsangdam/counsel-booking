import { NextResponse, type NextRequest } from "next/server";
import { getProfile } from "@/lib/auth";
import { fetchReservations } from "@/lib/admin-queries";
import { csvResponse } from "@/lib/csv";
import { STATUS_LABEL, kstDateKey, kstTime } from "@/lib/format";

/** 예약 관리 화면의 현재 필터 그대로 CSV 내려받기 */
export async function GET(req: NextRequest) {
  const me = await getProfile();
  if (me?.role !== "admin") return new NextResponse("Forbidden", { status: 403 });

  const p = req.nextUrl.searchParams;
  const rows = await fetchReservations({
    status: p.get("status") ?? "", from: p.get("from") ?? "", to: p.get("to") ?? "", q: p.get("q") ?? "",
  });

  return csvResponse(
    "상담예약",
    ["날짜", "시작", "종료", "학번", "이름", "연락처", "상담유형", "상담방식", "상담목적", "상태", "관리자메모", "신청일시"],
    rows.map((r) => [
      r.slots ? kstDateKey(r.slots.starts_at) : "",
      r.slots ? kstTime(r.slots.starts_at) : "",
      r.slots ? kstTime(r.slots.ends_at) : "",
      r.profiles?.student_no, r.profiles?.name, r.profiles?.phone,
      r.counseling_types?.name, r.method, r.purpose, STATUS_LABEL[r.status], r.admin_memo,
      `${kstDateKey(r.created_at)} ${kstTime(r.created_at)}`,
    ]),
  );
}
