import Link from "next/link";
import { redirect } from "next/navigation";
import { requireUser } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { ActionForm, SubmitButton } from "@/components/action-form";
import { StatusBadge } from "@/components/status-badge";
import { slotLabel } from "@/lib/format";
import type { ReservationRow } from "@/lib/types";
import { cancelAction, changePasswordAction, updateProfileAction } from "./actions";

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
  const upcoming = rows.filter((r) => (r.slots?.starts_at ?? "") > now && ["pending", "approved"].includes(r.status));
  const others = rows.filter((r) => !upcoming.includes(r));

  return (
    <div className="space-y-8">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="page-title">내 예약</h1>
        <Link href="/reserve" className="btn-primary">+ 새 상담 신청</Link>
      </div>

      {booked && (
        <div className="rounded-lg border border-emerald-200 bg-emerald-50 p-4 text-sm text-emerald-800">
          상담 신청이 접수되었습니다. 선생님이 승인하면 상태가 <b>확정</b>으로 바뀝니다.
        </div>
      )}

      <section className="space-y-3">
        <h2 className="font-semibold">다가오는 상담</h2>
        {upcoming.length === 0 && <p className="card text-sm text-slate-500">예정된 상담이 없습니다.</p>}
        {upcoming.map((r) => (
          <div key={r.id} className="card flex flex-wrap items-start justify-between gap-4">
            <div className="space-y-1">
              <div className="flex items-center gap-2">
                <StatusBadge status={r.status} />
                <span className="font-semibold">{r.slots && slotLabel(r.slots.starts_at, r.slots.ends_at)}</span>
              </div>
              <div className="text-sm text-slate-600">
                {r.counseling_types?.name} · {r.method}
              </div>
              <p className="whitespace-pre-line text-sm text-slate-500">{r.purpose}</p>
            </div>
            <ActionForm action={cancelAction} confirmMessage="이 상담 신청을 취소할까요?" hideMessage>
              <input type="hidden" name="id" value={r.id} />
              <SubmitButton className="btn-danger">신청 취소</SubmitButton>
            </ActionForm>
          </div>
        ))}
      </section>

      {others.length > 0 && (
        <section className="space-y-3">
          <h2 className="font-semibold">지난 기록</h2>
          <div className="card overflow-x-auto p-0">
            <table className="table-base">
              <thead>
                <tr><th>일시</th><th>유형</th><th>방식</th><th>상태</th></tr>
              </thead>
              <tbody>
                {others.map((r) => (
                  <tr key={r.id}>
                    <td className="whitespace-nowrap">{r.slots && slotLabel(r.slots.starts_at, r.slots.ends_at)}</td>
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
        <ActionForm action={updateProfileAction} className="card space-y-3">
          <h2 className="font-semibold">내 정보</h2>
          <div className="text-sm text-slate-600">학번: {me.student_no}</div>
          <div>
            <label className="label" htmlFor="name">이름</label>
            <input id="name" name="name" defaultValue={me.name} className="input" required />
          </div>
          <div>
            <label className="label" htmlFor="phone">연락처</label>
            <input id="phone" name="phone" defaultValue={me.phone} className="input" required />
          </div>
          <SubmitButton className="btn-secondary">저장</SubmitButton>
        </ActionForm>
        <ActionForm action={changePasswordAction} className="card space-y-3" resetOnSuccess>
          <h2 className="font-semibold">비밀번호 변경</h2>
          <div>
            <label className="label" htmlFor="pw">새 비밀번호</label>
            <input id="pw" name="password" type="password" minLength={6} className="input" autoComplete="new-password" required />
          </div>
          <div>
            <label className="label" htmlFor="pw2">새 비밀번호 확인</label>
            <input id="pw2" name="password2" type="password" minLength={6} className="input" autoComplete="new-password" required />
          </div>
          <SubmitButton className="btn-secondary">변경</SubmitButton>
        </ActionForm>
      </section>
    </div>
  );
}
