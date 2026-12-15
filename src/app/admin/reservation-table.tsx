import { Check, X } from "lucide-react";
import { ActionForm, SubmitButton } from "@/components/action-form";
import { StatusBadge } from "@/components/status-badge";
import { STATUS_LABEL, slotLabel } from "@/lib/format";
import type { AdminReservation } from "@/lib/admin-queries";
import type { ReservationStatus } from "@/lib/types";
import { updateReservationAction } from "./actions";

/** 관리자 예약 표: compact = 승인/거절 버튼만, 기본 = 상태 변경 + 메모 */
export function ReservationTable({
  rows,
  compact = false,
  emptyText = "해당하는 예약이 없어요.",
}: {
  rows: AdminReservation[];
  compact?: boolean;
  emptyText?: string;
}) {
  if (rows.length === 0) return <p className="empty">{emptyText}</p>;

  return (
    <div className="card overflow-x-auto p-0">
      <table className="table-base">
        <thead>
          <tr>
            <th>상담 일시</th>
            <th>학생</th>
            <th>유형 · 방식</th>
            <th className="min-w-56">상담 목적</th>
            <th>상태</th>
            <th className={compact ? "" : "min-w-60"}>{compact ? "" : "처리 · 메모"}</th>
          </tr>
        </thead>
        <tbody>
          {rows.map((r) => (
            <tr key={r.id}>
              <td className="font-medium whitespace-nowrap tabular-nums">
                {r.slots && slotLabel(r.slots.starts_at, r.slots.ends_at)}
              </td>
              <td className="whitespace-nowrap">
                <div className="font-medium">{r.profiles?.name ?? "(삭제된 학생)"}</div>
                <div className="text-xs text-slate-400">{r.profiles?.student_no} · {r.profiles?.phone}</div>
              </td>
              <td className="whitespace-nowrap text-slate-600">
                {r.counseling_types?.name}
                <div className="text-xs text-slate-400">{r.method}</div>
              </td>
              <td className="whitespace-pre-line text-slate-600">{r.purpose}</td>
              <td><StatusBadge status={r.status} /></td>
              <td>
                {compact ? (
                  <ActionForm action={updateReservationAction} className="flex justify-end gap-1.5" hideMessage>
                    <input type="hidden" name="id" value={r.id} />
                    <SubmitButton name="status" value="approved" className="btn-primary h-8 rounded-lg px-3 text-xs" pendingText="…">
                      <Check size={14} /> 승인
                    </SubmitButton>
                    <SubmitButton name="status" value="rejected" className="btn-sm h-8 text-rose-600" pendingText="…">
                      <X size={14} /> 거절
                    </SubmitButton>
                  </ActionForm>
                ) : (
                  <ActionForm action={updateReservationAction} className="space-y-1.5" hideMessage>
                    <input type="hidden" name="id" value={r.id} />
                    <div className="flex gap-1.5">
                      <select name="status" defaultValue={r.status} className="input h-8 rounded-lg px-2 text-xs">
                        {(Object.keys(STATUS_LABEL) as ReservationStatus[]).map((s) => (
                          <option key={s} value={s}>{STATUS_LABEL[s]}</option>
                        ))}
                      </select>
                      <SubmitButton className="btn-sm h-8" pendingText="…">저장</SubmitButton>
                    </div>
                    <textarea
                      name="admin_memo" defaultValue={r.admin_memo} rows={2} className="input rounded-lg text-xs"
                      placeholder="메모 (학생에게 보이지 않음)"
                    />
                  </ActionForm>
                )}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
