import { ArrowRightLeft, Check, Trash2, X } from "lucide-react";
import { ActionForm, SubmitButton } from "@/components/action-form";
import { StatusBadge } from "@/components/status-badge";
import { STATUS_LABEL, slotLabel } from "@/lib/format";
import { whoName, whoNo, type AdminReservation } from "@/lib/admin-queries";
import type { Period, ReservationStatus } from "@/lib/types";
import { deleteReservationAction, moveReservationAction, updateReservationAction } from "./actions";

/** 관리자 예약 표: compact = 승인/거절 버튼만, 기본 = 상태 변경 + 메모 + 옮기기·삭제 */
export function ReservationTable({
  rows,
  periods = [],
  compact = false,
  emptyText = "해당하는 예약이 없어요.",
}: {
  rows: AdminReservation[];
  periods?: Period[];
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
            <th className={compact ? "" : "min-w-64"}>{compact ? "" : "처리 · 메모"}</th>
          </tr>
        </thead>
        <tbody>
          {rows.map((r) => (
            <tr key={r.id}>
              <td className="font-medium whitespace-nowrap">{slotLabel(r.slots)}</td>
              <td className="whitespace-nowrap">
                <div className="flex items-center gap-1.5 font-medium">
                  {whoName(r)}
                  {r.source === "walkin" && (
                    <span className="rounded-md bg-violet-50 px-1.5 py-0.5 text-[11px] font-medium text-violet-700 ring-1 ring-violet-200 ring-inset">방문</span>
                  )}
                </div>
                <div className="text-xs text-slate-400">{whoNo(r) || (r.student_id ? "" : "미가입")}</div>
              </td>
              <td className="whitespace-nowrap text-slate-600">
                {r.counseling_types?.name}
                <div className="text-xs text-slate-400">{r.method}</div>
              </td>
              <td className="whitespace-pre-line text-slate-600">{r.purpose || <span className="text-slate-300">-</span>}</td>
              <td><StatusBadge status={r.status} /></td>
              <td>
                {compact ? (
                  <div className="flex justify-end gap-1.5">
                    <ActionForm action={updateReservationAction} hideMessage>
                      <input type="hidden" name="id" value={r.id} />
                      <SubmitButton name="status" value="approved" className="btn-primary h-8 rounded-lg px-3 text-xs" pendingText="…">
                        <Check size={14} /> 승인
                      </SubmitButton>
                    </ActionForm>
                    <ActionForm action={deleteReservationAction} confirmMessage="거절하면 이 신청이 삭제돼요. 거절할까요?" hideMessage>
                      <input type="hidden" name="id" value={r.id} />
                      <SubmitButton className="btn-sm h-8 text-rose-600" pendingText="…"><X size={14} /> 거절</SubmitButton>
                    </ActionForm>
                  </div>
                ) : (
                  <div className="space-y-2">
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
                    <div className="flex items-start gap-1.5">
                      <details className="group flex-1">
                        <summary className="btn-sm h-8 w-full cursor-pointer list-none [&::-webkit-details-marker]:hidden">
                          <ArrowRightLeft size={13} /> 시간 옮기기
                        </summary>
                        <ActionForm action={moveReservationAction} className="mt-1.5 space-y-1.5 rounded-lg bg-slate-50 p-2">
                          <input type="hidden" name="id" value={r.id} />
                          <input type="date" name="date" defaultValue={r.slots?.slot_date} className="input h-8 rounded-lg px-2 text-xs" required aria-label="옮길 날짜" />
                          <div className="flex gap-1.5">
                            <select name="period_id" className="input h-8 rounded-lg px-2 text-xs" required aria-label="옮길 교시" defaultValue="">
                              <option value="" disabled>교시 선택</option>
                              {periods.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
                            </select>
                            <SubmitButton className="btn-primary h-8 rounded-lg px-3 text-xs" pendingText="…">옮기기</SubmitButton>
                          </div>
                        </ActionForm>
                      </details>
                      <ActionForm action={deleteReservationAction} confirmMessage="이 예약을 삭제할까요? 기록이 남지 않아요." hideMessage>
                        <input type="hidden" name="id" value={r.id} />
                        <SubmitButton className="btn-sm h-8 text-rose-600" pendingText="…">
                          <Trash2 size={13} /><span className="sr-only">삭제</span>
                        </SubmitButton>
                      </ActionForm>
                    </div>
                  </div>
                )}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
