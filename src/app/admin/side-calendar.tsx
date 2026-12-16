"use client";

import Link from "next/link";
import { useState } from "react";
import { usePathname, useSearchParams } from "next/navigation";
import { ChevronLeft, ChevronRight, NotebookPen } from "lucide-react";

const WEEK = ["일", "월", "화", "수", "목", "금", "토"];

function shift(month: string, n: number) {
  const [y, m] = month.split("-").map(Number);
  return new Date(Date.UTC(y, m - 1 + n, 1)).toISOString().slice(0, 7);
}

/** 관리자 왼쪽 메뉴 아래의 작은 달력. 날짜를 누르면 그날 방문록으로 이동 */
export function SideCalendar({ today, logDates }: { today: string; logDates: string[] }) {
  const path = usePathname();
  const params = useSearchParams();
  const selected = path === "/admin/visits" ? (params.get("date") ?? today) : null;
  const [month, setMonth] = useState((selected ?? today).slice(0, 7));
  const hasLog = new Set(logDates);

  const [y, m] = month.split("-").map(Number);
  const first = new Date(Date.UTC(y, m - 1, 1)).getUTCDay();
  const days = new Date(Date.UTC(y, m, 0)).getUTCDate();
  const cells: (string | null)[] = [
    ...Array<null>(first).fill(null),
    ...Array.from({ length: days }, (_, i) => `${month}-${String(i + 1).padStart(2, "0")}`),
  ];

  return (
    <div className="card mt-4 hidden p-3 lg:block">
      <div className="mb-2 flex items-center justify-between">
        <Link href={`/admin/visits?date=${today}`} className="flex items-center gap-1.5 text-sm font-semibold hover:text-brand-700">
          <NotebookPen size={15} /> 방문록
        </Link>
        <div className="flex items-center">
          <button type="button" onClick={() => setMonth(shift(month, -1))} className="rounded p-1 text-slate-500 hover:bg-slate-100" aria-label="이전 달">
            <ChevronLeft size={15} />
          </button>
          <span className="w-14 text-center text-xs font-medium tabular-nums">{y}. {m}.</span>
          <button type="button" onClick={() => setMonth(shift(month, 1))} className="rounded p-1 text-slate-500 hover:bg-slate-100" aria-label="다음 달">
            <ChevronRight size={15} />
          </button>
        </div>
      </div>
      <div className="grid grid-cols-7 text-center text-[11px] text-slate-400">
        {WEEK.map((w, i) => (
          <span key={w} className={i === 0 ? "text-rose-400" : i === 6 ? "text-sky-500" : ""}>{w}</span>
        ))}
      </div>
      <div className="mt-1 grid grid-cols-7 gap-y-0.5 text-center text-xs">
        {cells.map((d, i) =>
          d ? (
            <Link
              key={d}
              href={`/admin/visits?date=${d}`}
              className={`relative mx-auto flex h-7 w-7 items-center justify-center rounded-full tabular-nums transition ${
                d === selected
                  ? "bg-brand-600 font-semibold text-white"
                  : d === today
                    ? "font-semibold text-brand-700 ring-1 ring-brand-300"
                    : "text-slate-700 hover:bg-slate-100"
              }`}
              aria-label={`${d} 방문록${hasLog.has(d) ? " (기록 있음)" : ""}`}
            >
              {Number(d.slice(8))}
              {hasLog.has(d) && (
                <span className={`absolute bottom-0.5 h-1 w-1 rounded-full ${d === selected ? "bg-white" : "bg-emerald-500"}`} />
              )}
            </Link>
          ) : (
            <span key={`e${i}`} />
          ),
        )}
      </div>
    </div>
  );
}
