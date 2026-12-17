import { Download, FileSpreadsheet, KeyRound, Settings2 } from "lucide-react";
import { createClient } from "@/lib/supabase/server";
import { ActionForm, SubmitButton } from "@/components/action-form";
import { PageHeader } from "@/components/page-header";
import { updateSettingsAction } from "../actions";
import { changeMyPasswordAction } from "../../password-actions";

const BACKUPS = [
  ["reservations", "전체 상담 기록", "모든 예약 · 상태 · 상담 목적 · 메모"],
  ["students", "학생 목록", "학번 · 이름 · 상담 횟수"],
  ["slots", "상담 시간대", "날짜·교시별 시간대와 신청 현황"],
  ["types", "상담 유형", "유형 목록과 사용 여부"],
  ["visits", "방문록", "날짜별 방문 기록 전체"],
] as const;

export default async function AdminSettings() {
  const supabase = await createClient();
  const { data: s } = await supabase.from("settings").select("*").eq("id", 1).single();

  return (
    <div className="max-w-3xl space-y-6">
      <PageHeader title="설정 · 백업" />

      <ActionForm action={changeMyPasswordAction} resetOnSuccess className="card space-y-4">
        <h2 className="section-title flex items-center gap-2"><KeyRound size={18} className="text-slate-400" /> 관리자 비밀번호 변경</h2>
        <div>
          <label className="label" htmlFor="cur-pw">현재 비밀번호</label>
          <input id="cur-pw" name="current_password" type="password" className="input" autoComplete="current-password" required />
        </div>
        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <label className="label" htmlFor="new-pw">새 비밀번호</label>
            <input id="new-pw" name="password" type="password" minLength={8} maxLength={72} className="input" autoComplete="new-password" required />
          </div>
          <div>
            <label className="label" htmlFor="new-pw2">새 비밀번호 확인</label>
            <input id="new-pw2" name="password2" type="password" minLength={8} maxLength={72} className="input" autoComplete="new-password" required />
          </div>
        </div>
        <p className="text-xs text-slate-500">8자 이상. 숫자만 나열한 비밀번호(00000000, 12345678 등)는 쓸 수 없어요.</p>
        <SubmitButton className="btn-secondary" pendingText="확인 중…">비밀번호 변경</SubmitButton>
      </ActionForm>

      <ActionForm action={updateSettingsAction} className="card space-y-5">
        <h2 className="section-title flex items-center gap-2"><Settings2 size={18} className="text-slate-400" /> 예약 설정</h2>
        <div>
          <label className="label" htmlFor="cbh">자동 마감 기준</label>
          <div className="flex flex-wrap items-center gap-2 text-sm text-slate-600">
            상담일
            <input id="cbh" type="number" name="close_before_days" min={0} max={30}
              defaultValue={s?.close_before_days ?? 1} className="input w-20 text-center" required />
            일 전까지만 신청을 받아요.
          </div>
          <p className="hint">1이면 전날까지, 0이면 당일에도 신청할 수 있어요.</p>
        </div>
        <div>
          <label className="label" htmlFor="notice">예약 페이지 안내 문구</label>
          <textarea id="notice" name="notice" rows={4} maxLength={1000} defaultValue={s?.notice ?? ""} className="input" />
        </div>
        <div className="flex justify-end border-t border-slate-100 pt-4">
          <SubmitButton>저장</SubmitButton>
        </div>
      </ActionForm>

      <section id="backup" className="card scroll-mt-24 space-y-4">
        <div>
          <h2 className="section-title flex items-center gap-2"><FileSpreadsheet size={18} className="text-slate-400" /> 데이터 백업 (CSV)</h2>
          <p className="mt-1 text-sm text-slate-500">
            지금까지 쌓인 데이터를 기간 제한 없이 모두 내려받아요. 엑셀에서 바로 열 수 있어요.
            무료 플랜은 자동 백업이 없으니 <b className="text-slate-700">학기마다 한 번씩</b> 받아 두세요.
          </p>
        </div>
        <div className="grid gap-2 sm:grid-cols-2">
          {BACKUPS.map(([kind, title, desc]) => (
            <a
              key={kind}
              href={`/admin/export/${kind}`}
              className="group flex items-center justify-between gap-3 rounded-xl border border-slate-200 px-4 py-3.5 transition hover:border-brand-300 hover:bg-brand-50/50"
            >
              <span>
                <span className="block text-sm font-semibold">{title}</span>
                <span className="block text-xs text-slate-500">{desc}</span>
              </span>
              <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-slate-100 text-slate-500 transition group-hover:bg-brand-600 group-hover:text-white">
                <Download size={16} />
              </span>
            </a>
          ))}
        </div>
      </section>
    </div>
  );
}
