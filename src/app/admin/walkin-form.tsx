import { UserPlus } from "lucide-react";
import { ActionForm, SubmitButton } from "@/components/action-form";
import type { CounselingType, Period } from "@/lib/types";
import { addWalkinAction } from "./actions";

/** 관리자가 직접 방문한(또는 방문할) 학생을 등록하는 폼 */
export function WalkinForm({
  periods,
  types,
  defaultDate,
}: {
  periods: Period[];
  types: CounselingType[];
  defaultDate: string;
}) {
  return (
    <ActionForm action={addWalkinAction} className="card space-y-4" resetOnSuccess>
      <div>
        <h2 className="section-title flex items-center gap-2"><UserPlus size={18} className="text-violet-500" /> 방문 학생 등록</h2>
        <p className="mt-1 text-xs text-slate-500">예약 없이 찾아온 학생을 기록해요. 가입하지 않은 학생도 학번·이름만으로 등록돼요.</p>
      </div>
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <div>
          <label className="label" htmlFor="w-date">날짜</label>
          <input id="w-date" type="date" name="date" defaultValue={defaultDate} className="input" required />
        </div>
        <div>
          <label className="label" htmlFor="w-period">교시</label>
          <select id="w-period" name="period_id" className="input" required defaultValue="">
            <option value="" disabled>선택하세요</option>
            {periods.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
          </select>
        </div>
        <div>
          <label className="label" htmlFor="w-no">학번</label>
          <input id="w-no" name="student_no" className="input" placeholder="예: 20301" />
        </div>
        <div>
          <label className="label" htmlFor="w-name">이름</label>
          <input id="w-name" name="name" className="input" placeholder="가입한 학번이면 생략 가능" />
        </div>
      </div>
      <div className="grid gap-3 sm:grid-cols-[minmax(0,1fr)_minmax(0,1fr)_minmax(0,2fr)]">
        <div>
          <label className="label" htmlFor="w-type">상담 유형</label>
          <select id="w-type" name="type_id" className="input" required defaultValue={types[0]?.id}>
            {types.map((t) => <option key={t.id} value={t.id}>{t.name}</option>)}
          </select>
        </div>
        <div>
          <label className="label" htmlFor="w-status">상태</label>
          <select id="w-status" name="status" className="input" defaultValue="completed">
            <option value="completed">상담 완료</option>
            <option value="approved">확정 (방문 예정)</option>
          </select>
        </div>
        <div>
          <label className="label" htmlFor="w-purpose">상담 내용 <span className="font-normal text-slate-400">(선택)</span></label>
          <input id="w-purpose" name="purpose" className="input" maxLength={2000} />
        </div>
      </div>
      <div className="flex justify-end border-t border-slate-100 pt-4">
        <SubmitButton><UserPlus size={16} /> 등록</SubmitButton>
      </div>
    </ActionForm>
  );
}
