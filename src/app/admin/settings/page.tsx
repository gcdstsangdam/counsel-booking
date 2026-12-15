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

      <section id="backup" className="card scroll-mt-6 space-y-4">
        <div>
          <h2 className="font-semibold">데이터 백업 (CSV)</h2>
          <p className="mt-1 text-sm text-slate-600">
            지금까지 쌓인 데이터를 기간 제한 없이 모두 내려받아요. 엑셀에서 바로 열 수 있어요.
            무료 플랜은 자동 백업이 없으니 <b>학기마다 한 번씩</b> 받아 두세요.
          </p>
        </div>
        <div className="grid gap-2 sm:grid-cols-2">
          {[
            ["reservations", "전체 상담 기록", "모든 예약·상태·상담 목적·메모"],
            ["students", "학생 목록", "학번·이름·연락처·상담 횟수"],
            ["slots", "상담 시간대", "만든 시간대와 신청 현황"],
            ["types", "상담 유형", "유형 목록과 사용 여부"],
          ].map(([kind, title, desc]) => (
            <a
              key={kind}
              href={`/admin/export/${kind}`}
              className="flex items-center justify-between gap-3 rounded-xl border border-slate-200 px-4 py-3 transition hover:border-brand-500 hover:bg-brand-50"
            >
              <span>
                <span className="block text-sm font-semibold">{title}</span>
                <span className="block text-xs text-slate-500">{desc}</span>
              </span>
              <span className="text-sm text-brand-600">⬇ CSV</span>
            </a>
          ))}
        </div>
      </section>
    </div>
  );
}
