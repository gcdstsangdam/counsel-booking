import type { ReservationStatus, SlotRef } from "./types";

export const TZ = "Asia/Seoul";

export const STATUS_LABEL: Record<ReservationStatus, string> = {
  pending: "승인 대기",
  approved: "확정",
  completed: "상담 완료",
  no_show: "불참",
};

export const STATUS_STYLE: Record<ReservationStatus, string> = {
  // 달력 칸 안의 작은 일정 표시용
  pending: "border-l-2 border-amber-400 bg-amber-50 text-amber-800",
  approved: "border-l-2 border-emerald-500 bg-emerald-50 text-emerald-800",
  completed: "border-l-2 border-sky-500 bg-sky-50 text-sky-800",
  no_show: "border-l-2 border-slate-300 bg-slate-100 text-slate-500",
};

export const METHODS = ["대면", "전화", "온라인"] as const;
export const WEEKDAYS = ["일", "월", "화", "수", "목", "금", "토"];

/** 서울 시간 기준 'YYYY-MM-DD' */
export function kstDateKey(d: string | Date): string {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: TZ, year: "numeric", month: "2-digit", day: "2-digit",
  }).format(new Date(d));
}

/** 서울 시간 기준 'HH:mm' */
export function kstTime(d: string | Date): string {
  return new Intl.DateTimeFormat("ko-KR", {
    timeZone: TZ, hour: "2-digit", minute: "2-digit", hourCycle: "h23",
  }).format(new Date(d));
}

/** 예: 2026. 12. 17.(목) */
export function kstDateLabel(d: string | Date): string {
  return new Intl.DateTimeFormat("ko-KR", {
    timeZone: TZ, year: "numeric", month: "2-digit", day: "2-digit", weekday: "short",
  }).format(new Date(d));
}

/** 'YYYY-MM-DD' → 예: 12. 17.(목) */
export function dateLabel(dateKey: string): string {
  return new Intl.DateTimeFormat("ko-KR", {
    timeZone: TZ, month: "2-digit", day: "2-digit", weekday: "short",
  }).format(new Date(`${dateKey}T12:00:00+09:00`));
}

/** 시간대의 교시 이름 (예전 방식 시간대는 메모에 적힌 시각) */
export function periodName(s: SlotRef | null | undefined): string {
  return s?.periods?.name ?? s?.note ?? "";
}

/** 예: 12. 17.(목) 3교시 */
export function slotLabel(s: SlotRef | null | undefined): string {
  return s ? `${dateLabel(s.slot_date)} ${periodName(s)}` : "";
}

/** 날짜 → 교시 순서로 정렬 */
export function bySlot(a: { slots: SlotRef | null }, b: { slots: SlotRef | null }): number {
  return (a.slots?.slot_date ?? "").localeCompare(b.slots?.slot_date ?? "")
    || (a.slots?.periods?.sort_order ?? 999) - (b.slots?.periods?.sort_order ?? 999);
}

/** 'YYYY-MM-DD' (서울) 의 0시를 ISO 문자열로 */
export function kstMidnightISO(dateKey: string): string {
  return new Date(`${dateKey}T00:00:00+09:00`).toISOString();
}

/** dateKey 에 n일 더하기 */
export function addDays(dateKey: string, n: number): string {
  const d = new Date(`${dateKey}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
}

/** 'YYYY-MM' 형식 검사 후 반환, 아니면 이번 달 */
export function parseMonth(v: string | undefined): string {
  if (v && /^\d{4}-(0[1-9]|1[0-2])$/.test(v)) return v;
  return kstDateKey(new Date()).slice(0, 7);
}

export function parseDateKey(v: string | undefined): string | null {
  return v && /^\d{4}-\d{2}-\d{2}$/.test(v) && !isNaN(Date.parse(v)) ? v : null;
}

export function shiftMonth(month: string, n: number): string {
  const [y, m] = month.split("-").map(Number);
  const d = new Date(Date.UTC(y, m - 1 + n, 1));
  return d.toISOString().slice(0, 7);
}

/** dateKey 의 요일 (0=일) */
export function weekday(dateKey: string): number {
  return new Date(`${dateKey}T00:00:00Z`).getUTCDay();
}
