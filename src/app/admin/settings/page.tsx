import { createClient } from "@/lib/supabase/server";
import { ActionForm, SubmitButton } from "@/components/action-form";
import { updateSettingsAction } from "../actions";

export default async function AdminSettings() {
  const supabase = await createClient();
  const { data: s } = await supabase.from("settings").select("*").eq("id", 1).single();

  return (
    <div className="max-w-2xl space-y-5">
      <h1 className="page-title">설정</h1>
      <ActionForm action={updateSettingsAction} className="card space-y-4">
        <div>
          <label className="label" htmlFor="cbh">자동 마감 기준</label>
          <div className="flex items-center gap-2 text-sm">
            상담 시작
            <input id="cbh" type="number" name="close_before_hours" min={0} max={720}
              defaultValue={s?.close_before_hours ?? 24} className="input !w-24" required />
            시간 전부터 신청 불가
          </div>
          <p className="mt-1 text-xs text-slate-500">0으로 두면 상담 시작 직전까지 신청할 수 있어요.</p>
        </div>
        <div>
          <label className="label" htmlFor="notice">예약 페이지 안내 문구</label>
          <textarea id="notice" name="notice" rows={4} maxLength={1000} defaultValue={s?.notice ?? ""} className="input" />
        </div>
        <SubmitButton>저장</SubmitButton>
      </ActionForm>
    </div>
  );
}
