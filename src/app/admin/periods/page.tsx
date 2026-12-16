import { Eye, EyeOff, Plus, Trash2 } from "lucide-react";
import { createClient } from "@/lib/supabase/server";
import { ActionForm, SubmitButton } from "@/components/action-form";
import { PageHeader } from "@/components/page-header";
import type { Period } from "@/lib/types";
import { addPeriodAction, updatePeriodAction } from "../actions";

export default async function AdminPeriods() {
  const supabase = await createClient();
  const { data } = await supabase.from("periods").select("*").order("sort_order").order("id");
  const periods = (data ?? []) as Period[];

  return (
    <div className="max-w-3xl space-y-6">
      <PageHeader
        title="교시 관리"
        desc="시간대를 만들 때 고르는 교시 목록이에요. 순서 숫자가 작을수록 앞에 보여요."
      />

      <ActionForm action={addPeriodAction} className="card flex flex-wrap items-end gap-3" resetOnSuccess>
        <div className="min-w-48 flex-1">
          <label className="label" htmlFor="new-type">새 교시</label>
          <input id="new-type" name="name" className="input" placeholder="예: 방과후" required />
        </div>
        <SubmitButton><Plus size={16} /> 추가</SubmitButton>
      </ActionForm>

      <div className="card overflow-hidden p-0">
        <div className="grid grid-cols-[64px_1fr_auto] gap-3 border-b border-slate-100 bg-slate-50/70 px-5 py-2.5 text-xs font-medium text-slate-500">
          <span>순서</span><span>이름</span><span>관리</span>
        </div>
        <ul className="divide-y divide-slate-100">
          {periods.map((t) => (
            <li key={t.id} className={`flex flex-wrap items-center gap-2 px-5 py-3 ${t.is_active ? "" : "bg-slate-50/60"}`}>
              <ActionForm action={updatePeriodAction} className="flex flex-1 flex-wrap items-center gap-2" hideMessage>
                <input type="hidden" name="id" value={t.id} />
                <input type="number" name="sort_order" defaultValue={t.sort_order} className="input h-9 w-16 px-2 text-center" aria-label="순서" />
                <input name="name" defaultValue={t.name} className={`input h-9 max-w-60 flex-1 ${t.is_active ? "" : "text-slate-400"}`} aria-label="이름" required />
                {!t.is_active && <span className="rounded-full bg-slate-200 px-2 py-0.5 text-xs text-slate-500">숨김</span>}
                <SubmitButton name="intent" value="save" className="btn-sm" pendingText="…">저장</SubmitButton>
              </ActionForm>
              <div className="flex gap-1.5">
                <ActionForm action={updatePeriodAction} hideMessage>
                  <input type="hidden" name="id" value={t.id} />
                  <input type="hidden" name="is_active" value={String(t.is_active)} />
                  <SubmitButton name="intent" value="toggle" className="btn-sm" pendingText="…">
                    {t.is_active ? <><EyeOff size={13} /> 숨기기</> : <><Eye size={13} /> 보이기</>}
                  </SubmitButton>
                </ActionForm>
                <ActionForm action={updatePeriodAction} confirmMessage={`'${t.name}' 교시를 삭제할까요?`} hideMessage>
                  <input type="hidden" name="id" value={t.id} />
                  <SubmitButton name="intent" value="delete" className="btn-sm text-rose-600" pendingText="…">
                    <Trash2 size={13} /><span className="sr-only">삭제</span>
                  </SubmitButton>
                </ActionForm>
              </div>
            </li>
          ))}
        </ul>
      </div>
      <p className="text-xs text-slate-500">이미 시간대를 만든 교시는 삭제할 수 없어요. 대신 숨기면 새 시간대를 만들 때 목록에서만 빠져요.</p>
    </div>
  );
}
