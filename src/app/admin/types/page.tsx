import { createClient } from "@/lib/supabase/server";
import { ActionForm, SubmitButton } from "@/components/action-form";
import type { CounselingType } from "@/lib/types";
import { addTypeAction, updateTypeAction } from "../actions";

export default async function AdminTypes() {
  const supabase = await createClient();
  const { data } = await supabase.from("counseling_types").select("*").order("sort_order").order("id");
  const types = (data ?? []) as CounselingType[];

  return (
    <div className="max-w-3xl space-y-5">
      <h1 className="page-title">상담 유형</h1>
      <p className="text-sm text-slate-600">
        학생이 신청할 때 고르는 목록입니다. 순서 숫자가 작을수록 위에 보여요.
        이미 신청 기록이 있는 유형은 삭제 대신 <b>숨김</b> 처리하세요.
      </p>

      <ActionForm action={addTypeAction} className="card flex flex-wrap items-end gap-3" resetOnSuccess>
        <div className="flex-1">
          <label className="label" htmlFor="new-type">새 유형 이름</label>
          <input id="new-type" name="name" className="input" placeholder="예: 대학 입시" required />
        </div>
        <SubmitButton>추가</SubmitButton>
      </ActionForm>

      <ul className="card divide-y divide-slate-100 p-0">
        {types.map((t) => (
          <li key={t.id} className="flex flex-wrap items-center gap-3 px-5 py-3">
            <ActionForm action={updateTypeAction} className="flex flex-1 flex-wrap items-center gap-2" hideMessage>
              <input type="hidden" name="id" value={t.id} />
              <input type="number" name="sort_order" defaultValue={t.sort_order} className="input !w-16 !py-1" aria-label="순서" />
              <input name="name" defaultValue={t.name} className="input !w-48 !py-1" aria-label="이름" required />
              <SubmitButton name="intent" value="save" className="btn-sm" pendingText="…">저장</SubmitButton>
            </ActionForm>
            {!t.is_active && <span className="rounded-full bg-slate-200 px-2 py-0.5 text-xs text-slate-600">숨김</span>}
            <ActionForm action={updateTypeAction} hideMessage>
              <input type="hidden" name="id" value={t.id} />
              <input type="hidden" name="is_active" value={String(t.is_active)} />
              <SubmitButton name="intent" value="toggle" className="btn-sm" pendingText="…">
                {t.is_active ? "숨기기" : "다시 보이기"}
              </SubmitButton>
            </ActionForm>
            <ActionForm action={updateTypeAction} confirmMessage={`'${t.name}' 유형을 삭제할까요?`} hideMessage>
              <input type="hidden" name="id" value={t.id} />
              <SubmitButton name="intent" value="delete" className="btn-sm !text-rose-600" pendingText="…">삭제</SubmitButton>
            </ActionForm>
          </li>
        ))}
      </ul>
    </div>
  );
}
