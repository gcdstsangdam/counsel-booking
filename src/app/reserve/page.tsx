import Link from "next/link";
import { redirect } from "next/navigation";
import { CalendarX2, ChevronLeft, ChevronRight, Clock, Info } from "lucide-react";
import { requireUser } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { ActionForm, SubmitButton } from "@/components/action-form";
import { PageHeader } from "@/components/page-header";
import {
  METHODS, WEEKDAYS, addDays, kstDateKey, kstDateLabel, kstMidnightISO, kstTime,
  parseDateKey, parseMonth, shiftMonth, weekday,
} from "@/lib/format";
import type { CounselingType, SlotAvailability } from "@/lib/types";
import { bookAction } from "./actions";

function Step({ n, title, children }: { n: number; title: string; children?: React.ReactNode }) {
  return (
    <div className="mb-4 flex items-center justify-between gap-2">
      <h2 className="flex items-center gap-2 text-base font-semibold">
        <span className="flex h-6 w-6 items-center justify-center rounded-full bg-brand-600 text-xs font-bold text-white">{n}</span>
        {title}
      </h2>
      {children}
    </div>
  );
}

export default async function ReservePage({ searchParams }: PageProps<"/reserve">) {
  const profile = await requireUser();
  if (profile.role === "admin") redirect("/admin/slots");

  const sp = await searchParams;
  const month = parseMonth(typeof sp.month === "string" ? sp.month : undefined);
  const today = kstDateKey(new Date());

  const supabase = await createClient();
  const [{ data: slotsData }, { data: typesData }, { data: settings }] = await Promise.all([
    supabase.rpc("slot_availability", {
      p_from: kstMidnightISO(`${month}-01`),
      p_to: kstMidnightISO(`${shiftMonth(month, 1)}-01`),
    }),
    supabase.from("counseling_types").select("*").eq("is_active", true).order("sort_order").order("id"),
    supabase.from("settings").select("notice, close_before_hours").eq("id", 1).single(),
  ]);
  const slots = (slotsData ?? []) as SlotAvailability[];
  const types = (typesData ?? []) as CounselingType[];

  const byDate = new Map<string, SlotAvailability[]>();
  for (const s of slots) {
    const k = kstDateKey(s.starts_at);
    byDate.set(k, [...(byDate.get(k) ?? []), s]);
  }

  const requested = parseDateKey(typeof sp.date === "string" ? sp.date : undefined);
  const selected =
    requested && requested.startsWith(month)
      ? requested
      : [...byDate.keys()].sort().find((k) => k >= today && byDate.get(k)!.some((s) => s.is_bookable)) ?? null;
  const daySlots = selected ? byDate.get(selected) ?? [] : [];

  const first = `${month}-01`;
  const daysInMonth = Number(addDays(`${shiftMonth(month, 1)}-01`, -1).slice(8));
  const cells: (string | null)[] = [
    ...Array(weekday(first)).fill(null),
    ...Array.from({ length: daysInMonth }, (_, i) => addDays(first, i)),
  ];

  return (
    <div className="space-y-6">
      <PageHeader title="상담 예약하기" desc="날짜와 시간을 고르고 신청서를 작성해 주세요." />

      {(settings?.notice || (settings?.close_before_hours ?? 0) > 0) && (
        <div className="flex gap-3 rounded-2xl border border-brand-100 bg-brand-50/60 p-4 text-sm text-slate-700">
          <Info size={18} className="mt-0.5 shrink-0 text-brand-600" />
          <div className="space-y-1">
            {settings?.notice && <p className="whitespace-pre-line">{settings.notice}</p>}
            {settings && settings.close_before_hours > 0 && (
              <p className="text-xs text-slate-500">상담 시작 {settings.close_before_hours}시간 전에 신청이 마감됩니다.</p>
            )}
          </div>
        </div>
      )}

      <div className="grid items-start gap-6 lg:grid-cols-[400px_minmax(0,1fr)]">
        {/* 1. 날짜 */}
        <section className="card lg:sticky lg:top-24">
          <Step n={1} title="날짜 선택" />
          <div className="mb-3 flex items-center justify-between">
            <Link href={`/reserve?month=${shiftMonth(month, -1)}`} className="btn-icon" aria-label="이전 달">
              <ChevronLeft size={18} />
            </Link>
            <span className="font-semibold">
              {Number(month.slice(0, 4))}년 {Number(month.slice(5))}월
            </span>
            <Link href={`/reserve?month=${shiftMonth(month, 1)}`} className="btn-icon" aria-label="다음 달">
              <ChevronRight size={18} />
            </Link>
          </div>
          <div className="grid grid-cols-7 text-center text-xs font-medium text-slate-400">
            {WEEKDAYS.map((w, i) => (
              <div key={w} className={`py-1.5 ${i === 0 ? "text-rose-400" : i === 6 ? "text-brand-500" : ""}`}>{w}</div>
            ))}
          </div>
          <div className="grid grid-cols-7 gap-1">
            {cells.map((d, i) => {
              if (!d) return <div key={`b${i}`} />;
              const list = byDate.get(d) ?? [];
              const open = list.filter((s) => s.is_bookable).length;
              const past = d < today;
              const isSel = d === selected;
              const available = open > 0 && !past;
              const cls = isSel
                ? "bg-brand-600 text-white shadow-sm"
                : available
                  ? "bg-brand-50 text-brand-700 hover:bg-brand-100"
                  : list.length > 0
                    ? "text-slate-400 hover:bg-slate-50"
                    : "text-slate-300";
              const inner = (
                <>
                  <span className={`text-sm ${available || isSel ? "font-semibold" : ""} ${d === today && !isSel ? "underline underline-offset-4" : ""}`}>
                    {Number(d.slice(8))}
                  </span>
                  <span className={`mt-0.5 h-1.5 w-1.5 rounded-full ${available ? (isSel ? "bg-white" : "bg-brand-500") : list.length > 0 ? "bg-slate-300" : "bg-transparent"}`} />
                </>
              );
              return list.length > 0 ? (
                <Link key={d} href={`/reserve?month=${month}&date=${d}#times`} className={`flex aspect-square flex-col items-center justify-center rounded-xl transition ${cls}`}>
                  {inner}
                </Link>
              ) : (
                <div key={d} className={`flex aspect-square flex-col items-center justify-center rounded-xl ${cls}`}>{inner}</div>
              );
            })}
          </div>
          <div className="mt-4 flex gap-4 border-t border-slate-100 pt-3 text-xs text-slate-500">
            <span className="flex items-center gap-1.5"><span className="h-1.5 w-1.5 rounded-full bg-brand-500" /> 예약 가능</span>
            <span className="flex items-center gap-1.5"><span className="h-1.5 w-1.5 rounded-full bg-slate-300" /> 마감</span>
          </div>
        </section>

        {/* 2~3. 시간 + 신청서 */}
        <section id="times" className="card scroll-mt-20">
          {!selected ? (
            <div className="flex flex-col items-center gap-3 py-16 text-center text-sm text-slate-500">
              <CalendarX2 size={36} className="text-slate-300" />
              <p>
                이번 달에는 예약 가능한 시간이 없어요.
                <br />
                다음 달을 확인해 보세요.
              </p>
              <Link href={`/reserve?month=${shiftMonth(month, 1)}`} className="btn-secondary mt-2">
                다음 달 보기 <ChevronRight size={16} />
              </Link>
            </div>
          ) : (
            <ActionForm action={bookAction} className="space-y-8">
              <div>
                <Step n={2} title="시간 선택">
                  <span className="text-sm text-slate-500">{kstDateLabel(`${selected}T12:00:00+09:00`)}</span>
                </Step>
                {daySlots.length === 0 ? (
                  <p className="empty">이 날짜에는 상담 시간이 없어요.</p>
                ) : (
                  <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
                    {daySlots.map((s) => {
                      const left = s.capacity - s.booked;
                      const disabled = !s.is_bookable || s.my_reserved;
                      return (
                        <label
                          key={s.id}
                          className={`relative flex flex-col rounded-xl border px-3.5 py-3 transition ${
                            disabled
                              ? "cursor-not-allowed border-slate-100 bg-slate-50 text-slate-400"
                              : "cursor-pointer border-slate-200 hover:border-brand-400 has-[:checked]:border-brand-600 has-[:checked]:bg-brand-50 has-[:checked]:ring-2 has-[:checked]:ring-brand-100"
                          }`}
                        >
                          <input type="radio" name="slot_id" value={s.id} disabled={disabled} required className="sr-only" />
                          <span className="flex items-center gap-1.5 font-semibold tabular-nums">
                            <Clock size={14} className={disabled ? "text-slate-300" : "text-brand-500"} />
                            {kstTime(s.starts_at)}~{kstTime(s.ends_at)}
                          </span>
                          <span className="mt-1 text-xs">
                            {s.my_reserved
                              ? "이미 신청함"
                              : s.is_bookable
                                ? s.capacity > 1 ? `${left}/${s.capacity}자리 남음` : "예약 가능"
                                : "마감"}
                          </span>
                          {s.note && <span className="mt-0.5 truncate text-xs text-slate-400">{s.note}</span>}
                        </label>
                      );
                    })}
                  </div>
                )}
              </div>

              <div className="space-y-5">
                <Step n={3} title="신청서 작성" />
                <div className="grid gap-5 sm:grid-cols-2">
                  <div>
                    <label className="label" htmlFor="type_id">상담 유형</label>
                    <select id="type_id" name="type_id" className="input" required defaultValue="">
                      <option value="" disabled>선택하세요</option>
                      {types.map((t) => (
                        <option key={t.id} value={t.id}>{t.name}</option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <span className="label">상담 방식</span>
                    <div className="grid grid-cols-3 gap-1 rounded-xl bg-slate-100 p-1">
                      {METHODS.map((m, i) => (
                        <label key={m} className="cursor-pointer">
                          <input type="radio" name="method" value={m} defaultChecked={i === 0} className="peer sr-only" />
                          <span className="block rounded-lg py-1.5 text-center text-sm text-slate-600 transition peer-checked:bg-white peer-checked:font-semibold peer-checked:text-brand-700 peer-checked:shadow-sm">
                            {m}
                          </span>
                        </label>
                      ))}
                    </div>
                  </div>
                </div>
                <div>
                  <label className="label" htmlFor="purpose">상담 목적</label>
                  <textarea
                    id="purpose" name="purpose" rows={5} maxLength={2000} required className="input"
                    placeholder="어떤 이야기를 나누고 싶은지 자유롭게 적어 주세요. 선생님만 볼 수 있어요."
                  />
                </div>
              </div>

              <SubmitButton className="btn-primary h-12 w-full text-base">상담 신청하기</SubmitButton>
            </ActionForm>
          )}
        </section>
      </div>
    </div>
  );
}
