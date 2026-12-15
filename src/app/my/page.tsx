import Link from "next/link";
import { redirect } from "next/navigation";
import { CalendarPlus, CheckCircle2, KeyRound, UserRound } from "lucide-react";
import { requireUser } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { ActionForm, SubmitButton } from "@/components/action-form";
import { PageHeader } from "@/components/page-header";
import { StatusBadge } from "@/components/status-badge";
import { TZ, kstTime, slotLabel } from "@/lib/format";
import type { ReservationRow } from "@/lib/types";
import { cancelAction, changePasswordAction, updateProfileAction } from "./actions";

function DateBlock({ iso }: { iso: string }) {
  const d = new Date(iso);
  const part = (o: Intl.DateTimeFormatOptions) => new Intl.DateTimeFormat("ko-KR", { timeZone: TZ, ...o }).format(d);
  return (
    <div className="flex w-16 shrink-0 flex-col items-center justify-center rounded-xl bg-brand-50 py-2 text-brand-700">
      <span className="text-xs font-medium">{part({ month: "long" })}</span>
      <span className="text-2xl leading-tight font-bold">{part({ day: "numeric" }).replace("일", "")}</span>
      <span className="text-xs">{part({ weekday: "short" })}</span>
    </div>
  );
}

export default async function MyPage({ searchParams }: PageProps<"/my">) {
  const me = await requireUser();
  if (me.role === "admin") redirect("/admin");
  const { booked } = await searchParams;

  const supabase = await createClient();
  const { data } = await supabase
    .from("reservations")
    .select("id, status, method, purpose, admin_memo, created_at, slots(starts_at, ends_at), counseling_types(name)")
    .eq("student_id", me.id)
    .order("created_at", { ascending: false });
  const rows = ((data ?? []) as unknown as ReservationRow[]).sort(
    (a, b) => (b.slots?.starts_at ?? "").localeCompare(a.slots?.starts_at ?? ""),
  );
  const now = new Date().toISOString();
  const upcoming = rows
    .filter((r) => (r.slots?.starts_at ?? "") > now && ["pending", "approved"].includes(r.status))
    .reverse();
  const others = rows.filter((r) => !upcoming.includes(r));

  return (
    <div className="space-y-8">
      <PageHeader title="내 예약" desc={`${me.name}님의 상담 신청 내역이에요.`}>
        <Link href="/reserve" className="btn-primary"><CalendarPlus size={16} /> 새 상담 신청</Link>
      </PageHeader>

      {booked && (
        <div className="flex items-start gap-3 rounded-2xl border border-emerald-200 bg-emerald-50 p-4 text-sm text-emerald-800">
          <CheckCircle2 size={18} className="mt-0.5 shrink-0" />
          <p>상담 신청이 접수되었어요. 선생님이 승인하면 상태가 <b>확정</b>으로 바뀝니다.</p>
        </div>
      )}

      <section className="space-y-3">
        <h2 className="section-title">다가오는 상담 <span className="text-slate-400">{upcoming.length}</span></h2>
        {upcoming.length === 0 ? (
          <div className="empty">
            예정된 상담이 없어요.
            <Link href="/reserve" className="font-semibold text-brand-600 hover:underline">상담 신청하러 가기</Link>
          </div>
        ) : (
          <div className="grid gap-3 md:grid-cols-2">
            {upcoming.map((r) => (
              <div key={r.id} className="card flex gap-4">
                {r.slots && <DateBlock iso={r.slots.starts_at} />}
                <div className="min-w-0 flex-1 space-y-1.5">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-semibold tabular-nums">
                      {r.slots && `${kstTime(r.slots.starts_at)}~${kstTime(r.slots.ends_at)}`}
                    </span>
                    <StatusBadge status={r.status} />
                  </div>
                  <div className="text-sm text-slate-500">{r.counseling_types?.name} · {r.method}</div>
                  <p className="line-clamp-2 text-sm text-slate-600">{r.purpose}</p>
                  <ActionForm action={cancelAction} confirmMessage="이 상담 신청을 취소할까요?" hideMessage className="pt-1">
                    <input type="hidden" name="id" value={r.id} />
                    <SubmitButton className="text-xs font-medium text-rose-500 hover:underline" pendingText="취소 중…">신청 취소</SubmitButton>
                  </ActionForm>
                </div>
              </div>
            ))}
          </div>
        )}
      </section>

      {others.length > 0 && (
        <section className="space-y-3">
          <h2 className="section-title">지난 기록</h2>
          <div className="card overflow-x-auto p-0">
            <table className="table-base">
              <thead>
                <tr><th>일시</th><th>유형</th><th>방식</th><th>상태</th></tr>
              </thead>
              <tbody>
                {others.map((r) => (
                  <tr key={r.id}>
                    <td className="whitespace-nowrap tabular-nums">{r.slots && slotLabel(r.slots.starts_at, r.slots.ends_at)}</td>
                    <td>{r.counseling_types?.name}</td>
                    <td>{r.method}</td>
                    <td><StatusBadge status={r.status} /></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      )}

      <section className="grid gap-4 md:grid-cols-2">
        <ActionForm action={updateProfileAction} className="card space-y-4">
          <h2 className="section-title flex items-center gap-2"><UserRound size={18} className="text-slate-400" /> 내 정보</h2>
          <div className="text-sm text-slate-500">학번 <span className="font-medium text-slate-800">{me.student_no}</span></div>
          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label className="label" htmlFor="name">이름</label>
              <input id="name" name="name" defaultValue={me.name} className="input" required />
            </div>
            <div>
              <label className="label" htmlFor="phone">연락처</label>
              <input id="phone" name="phone" defaultValue={me.phone} className="input" required />
            </div>
          </div>
          <SubmitButton className="btn-secondary">저장</SubmitButton>
        </ActionForm>
        <ActionForm action={changePasswordAction} className="card space-y-4" resetOnSuccess>
          <h2 className="section-title flex items-center gap-2"><KeyRound size={18} className="text-slate-400" /> 비밀번호 변경</h2>
          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label className="label" htmlFor="pw">새 비밀번호</label>
              <input id="pw" name="password" type="password" minLength={6} className="input" autoComplete="new-password" required />
            </div>
            <div>
              <label className="label" htmlFor="pw2">확인</label>
              <input id="pw2" name="password2" type="password" minLength={6} className="input" autoComplete="new-password" required />
            </div>
          </div>
          <SubmitButton className="btn-secondary">변경</SubmitButton>
        </ActionForm>
      </section>
    </div>
  );
}
