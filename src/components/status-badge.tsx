import { STATUS_LABEL } from "@/lib/format";
import type { ReservationStatus } from "@/lib/types";

const TONE: Record<ReservationStatus, string> = {
  pending: "bg-amber-50 text-amber-700 ring-amber-200",
  approved: "bg-emerald-50 text-emerald-700 ring-emerald-200",
  completed: "bg-sky-50 text-sky-700 ring-sky-200",
  rejected: "bg-rose-50 text-rose-600 ring-rose-200",
  cancelled: "bg-slate-100 text-slate-500 ring-slate-200",
  no_show: "bg-slate-100 text-slate-500 ring-slate-200",
};
const DOT: Record<ReservationStatus, string> = {
  pending: "bg-amber-500",
  approved: "bg-emerald-500",
  completed: "bg-sky-500",
  rejected: "bg-rose-500",
  cancelled: "bg-slate-400",
  no_show: "bg-slate-400",
};

export function StatusBadge({ status }: { status: ReservationStatus }) {
  return (
    <span className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-xs font-medium whitespace-nowrap ring-1 ring-inset ${TONE[status]}`}>
      <span className={`h-1.5 w-1.5 rounded-full ${DOT[status]}`} />
      {STATUS_LABEL[status]}
    </span>
  );
}
