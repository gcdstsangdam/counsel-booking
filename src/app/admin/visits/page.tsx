import Link from "next/link";
import { ChevronLeft, ChevronRight, NotebookPen, Trash2 } from "lucide-react";
import { createClient } from "@/lib/supabase/server";
import { fetchReservations, whoName, whoNo } from "@/lib/admin-queries";
import { addDays, kstDateKey, kstDateLabel, kstTime, parseDateKey, periodName } from "@/lib/format";
import { ActionForm, SubmitButton } from "@/components/action-form";
import { StatusBadge } from "@/components/status-badge";
import { addVisitLogAction, updateVisitLogAction } from "../actions";

type VisitLog = { id: number; log_date: string; visitor: string; content: string; created_at: string; updated_at: string };

export default async function VisitsPage({ searchParams }: PageProps<"/admin/visits">) {
  const sp = await searchParams;
  const today = kstDateKey(new Date());
  const date = parseDateKey(typeof sp.date === "string" ? sp.date : undefined) ?? today;

  const supabase = await createClient();
  const [{ data }, reservations] = await Promise.all([
    supabase.from("visit_logs").select("*").eq("log_date", date).order("created_at"),
    fetchReservations({ from: date, to: date }),
  ]);
  const logs = (data ?? []) as VisitLog[];
  const label = kstDateLabel(`${date}T12:00:00+09:00`);

  return (
    <>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="flex items-center gap-2 text-2xl font-bold tracking-tight">
            <NotebookPen size={22} className="text-brand-600" /> 방문록
          </h1>
          <p className="mt-1 text-sm text-slate-500">날짜별로 상담실 방문 내용을 기록해요. 관리자만 볼 수 있어요.</p>
        </div>
        <div className="flex items-center gap-1">
          <Link href={`/admin/visits?date=${addDays(date, -1)}`} className="btn-ghost h-9 px-2" aria-label="전날">
            <ChevronLeft size={16} />
          </Link>
          <span className="min-w-36 text-center font-semibold tabular-nums">{label}</span>
          <Link href={`/admin/visits?date=${addDays(date, 1)}`} className="btn-ghost h-9 px-2" aria-label="다음날">
            <ChevronRight size={16} />
          </Link>
          {date !== today && (
            <Link href={`/admin/visits?date=${today}`} className="btn-secondary ml-1 h-9 px-3 text-sm">오늘</Link>
          )}
        </div>
      </div>

      {/* 다른 날짜로 바로 이동 (작은 화면에는 왼쪽 달력이 없어서) */}
      <form action="/admin/visits" className="flex items-center gap-2 lg:hidden">
        <input type="date" name="date" defaultValue={date} className="input h-9 w-auto" />
        <button className="btn-secondary h-9 px-3 text-sm">이동</button>
      </form>

      <section className="card">
        <h2 className="font-semibold">새 기록</h2>
        <ActionForm action={addVisitLogAction} resetOnSuccess className="mt-3 space-y-3">
          <input type="hidden" name="log_date" value={date} />
          <input name="visitor" maxLength={50} placeholder="방문자 (예: 30101 홍길동, 학부모 상담 등)" className="input" />
          <textarea name="content" required maxLength={5000} rows={4} placeholder="방문 내용, 상담 내용, 후속 조치 등을 적어 두세요." className="input min-h-28 py-2" />
          <div className="flex justify-end">
            <SubmitButton pendingText="저장 중…">기록하기</SubmitButton>
          </div>
        </ActionForm>
      </section>

      <section className="space-y-3">
        <h2 className="font-semibold">
          이날의 기록 <span className="text-slate-400">{logs.length}</span>
        </h2>
        {logs.length === 0 && (
          <p className="rounded-2xl border border-dashed border-slate-200 py-8 text-center text-sm text-slate-400">
            아직 이날의 기록이 없어요.
          </p>
        )}
        {logs.map((l) => (
          <ActionForm key={`${l.id}-${l.updated_at}`} action={updateVisitLogAction} className="card space-y-2">
            <input type="hidden" name="id" value={l.id} />
            <div className="flex items-center gap-2">
              <input name="visitor" defaultValue={l.visitor} maxLength={50} placeholder="방문자" className="input h-9 flex-1 font-medium" />
              <span className="shrink-0 text-xs text-slate-400">{kstTime(l.created_at)} 작성</span>
            </div>
            <textarea name="content" defaultValue={l.content} required maxLength={5000} rows={4} className="input min-h-24 py-2" />
            <div className="flex justify-end gap-2">
              <SubmitButton name="intent" value="delete" className="btn-ghost h-9 px-3 text-rose-600" pendingText="…">
                <Trash2 size={15} /> 삭제
              </SubmitButton>
              <SubmitButton name="intent" value="save" className="btn-secondary h-9 px-4" pendingText="저장 중…">
                저장
              </SubmitButton>
            </div>
          </ActionForm>
        ))}
      </section>

      <section className="card">
        <h2 className="font-semibold">
          이날의 상담 <span className="text-slate-400">{reservations.length}</span>
        </h2>
        {reservations.length === 0 ? (
          <p className="mt-2 text-sm text-slate-400">이날 잡힌 상담이 없어요.</p>
        ) : (
          <ul className="mt-3 divide-y divide-slate-100">
            {reservations.map((r) => (
              <li key={r.id} className="flex flex-wrap items-center gap-x-3 gap-y-1 py-2 text-sm">
                <span className="w-20 shrink-0 font-medium">{periodName(r.slots)}</span>
                <span>{whoName(r)}</span>
                <span className="text-slate-400">{whoNo(r)}</span>
                {r.source === "walkin" && <span className="text-xs text-slate-500">방문</span>}
                <span className="ml-auto"><StatusBadge status={r.status} /></span>
              </li>
            ))}
          </ul>
        )}
      </section>
    </>
  );
}
