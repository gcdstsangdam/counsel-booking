import { NextResponse, type NextRequest } from "next/server";
import { getProfile } from "@/lib/auth";
import { fetchReservations } from "@/lib/admin-queries";
import { csvResponse } from "@/lib/csv";
import { STATUS_LABEL, kstDateKey, kstTime, periodName } from "@/lib/format";
import { whoName, whoNo } from "@/lib/admin-queries";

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
    ["날짜", "교시", "학번", "이름", "구분", "상담유형", "상담방식", "상담목적", "상태", "관리자메모", "등록일시"],
    rows.map((r) => [
      r.slots?.slot_date ?? "",
      periodName(r.slots),
      whoNo(r), whoName(r), r.source === "walkin" ? "방문" : "예약",
      r.counseling_types?.name, r.method, r.purpose, STATUS_LABEL[r.status], r.admin_memo,
      `${kstDateKey(r.created_at)} ${kstTime(r.created_at)}`,
    ]),
  );
}
