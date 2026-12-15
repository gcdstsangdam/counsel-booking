import { NextResponse } from "next/server";
import { kstDateKey } from "./format";

/** CSV 한 칸 (엑셀 수식 주입 방지 + 따옴표 이스케이프) */
export function csvCell(v: unknown): string {
  let s = String(v ?? "");
  if (/^[=+\-@]/.test(s)) s = `'${s}`;
  return `"${s.replace(/"/g, '""')}"`;
}

/** 엑셀에서 한글이 깨지지 않는 CSV 다운로드 응답 */
export function csvResponse(name: string, header: string[], rows: unknown[][]): NextResponse {
  const csv = "﻿" + [header, ...rows].map((r) => r.map(csvCell).join(",")).join("\r\n");
  const filename = encodeURIComponent(`${name}_${kstDateKey(new Date())}.csv`);
  return new NextResponse(csv, {
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename*=UTF-8''${filename}`,
      "Cache-Control": "no-store",
    },
  });
}
