import { ActionForm, SubmitButton } from "@/components/action-form";
import { StatusBadge } from "@/components/status-badge";
import { STATUS_LABEL, slotLabel } from "@/lib/format";
import type { AdminReservation } from "@/lib/admin-queries";
import type { ReservationStatus } from "@/lib/types";
import { updateReservationAction } from "./actions";

/** 관리자 예약 표: 승인/거절 빠른 버튼 + 상태·메모 수정 */
export function ReservationTable({ rows, compact = false }: { rows: AdminReservation[]; compact?: boolean }) {
  if (rows.length === 0) return <p className="card text-sm text-slate-500">해당하는 예약이 없습니다.</p>;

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
            <th className="min-w-64">{compact ? "처리" : "상태 변경 · 관리자 메모"}</th>
          </tr>
        </thead>
        <tbody>
          {rows.map((r) => (
            <tr key={r.id}>
              <td className="whitespace-nowrap">{r.slots && slotLabel(r.slots.starts_at, r.slots.ends_at)}</td>
              <td className="whitespace-nowrap">
                <div className="font-medium">{r.profiles?.name}</div>
                <div className="text-xs text-slate-500">{r.profiles?.student_no} · {r.profiles?.phone}</div>
              </td>
              <td className="whitespace-nowrap">{r.counseling_types?.name} · {r.method}</td>
              <td className="whitespace-pre-line text-slate-700">{r.purpose}</td>
              <td><StatusBadge status={r.status} /></td>
              <td>
                {compact ? (
                  <ActionForm action={updateReservationAction} className="flex gap-2" hideMessage>
                    <input type="hidden" name="id" value={r.id} />
                    <SubmitButton name="status" value="approved" className="btn-primary !px-3 !py-1.5" pendingText="…">승인</SubmitButton>
                    <SubmitButton name="status" value="rejected" className="btn-danger" pendingText="…">거절</SubmitButton>
                  </ActionForm>
                ) : (
                  <ActionForm action={updateReservationAction} className="space-y-1.5" hideMessage>
                    <input type="hidden" name="id" value={r.id} />
                    <div className="flex gap-2">
                      <select name="status" defaultValue={r.status} className="input !py-1">
                        {(Object.keys(STATUS_LABEL) as ReservationStatus[]).map((s) => (
                          <option key={s} value={s}>{STATUS_LABEL[s]}</option>
                        ))}
                      </select>
                      <SubmitButton className="btn-sm whitespace-nowrap" pendingText="…">저장</SubmitButton>
                    </div>
                    <textarea
                      name="admin_memo" defaultValue={r.admin_memo} rows={2} className="input !py-1 text-xs"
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
