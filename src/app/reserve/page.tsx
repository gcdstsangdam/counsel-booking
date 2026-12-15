import Link from "next/link";
import { redirect } from "next/navigation";
import { requireUser } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { ActionForm, SubmitButton } from "@/components/action-form";
import {
  METHODS, WEEKDAYS, addDays, kstDateKey, kstDateLabel, kstMidnightISO, kstTime,
  parseDateKey, parseMonth, shiftMonth, weekday,
} from "@/lib/format";
import type { CounselingType, SlotAvailability } from "@/lib/types";
import { bookAction } from "./actions";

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

  // 날짜별로 묶기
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

  // 달력 칸 계산
  const first = `${month}-01`;
  const daysInMonth = Number(addDays(`${shiftMonth(month, 1)}-01`, -1).slice(8));
  const cells: (string | null)[] = [
    ...Array(weekday(first)).fill(null),
    ...Array.from({ length: daysInMonth }, (_, i) => addDays(first, i)),
  ];

  return (
    <div className="space-y-6">
      <div>
        <h1 className="page-title">상담 예약하기</h1>
        {settings?.notice && <p className="mt-2 whitespace-pre-line text-sm text-slate-600">{settings.notice}</p>}
        {settings && settings.close_before_hours > 0 && (
          <p className="mt-1 text-xs text-slate-500">
            ※ 상담 시작 {settings.close_before_hours}시간 전에 신청이 마감됩니다.
          </p>
        )}
      </div>

      <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.1fr)]">
        {/* 달력 */}
        <section className="card">
          <div className="mb-4 flex items-center justify-between">
            <Link href={`/reserve?month=${shiftMonth(month, -1)}`} className="btn-sm" aria-label="이전 달">◀</Link>
            <h2 className="text-lg font-semibold">
              {Number(month.slice(0, 4))}년 {Number(month.slice(5))}월
            </h2>
            <Link href={`/reserve?month=${shiftMonth(month, 1)}`} className="btn-sm" aria-label="다음 달">▶</Link>
          </div>
          <div className="grid grid-cols-7 gap-1 text-center text-xs text-slate-500">
            {WEEKDAYS.map((w, i) => (
              <div key={w} className={i === 0 ? "text-rose-500" : i === 6 ? "text-brand-600" : ""}>{w}</div>
            ))}
          </div>
          <div className="mt-1 grid grid-cols-7 gap-1">
            {cells.map((d, i) => {
              if (!d) return <div key={`b${i}`} />;
              const list = byDate.get(d) ?? [];
              const open = list.filter((s) => s.is_bookable).length;
              const past = d < today;
              const isSel = d === selected;
              const base = "flex aspect-square flex-col items-center justify-center rounded-lg text-sm transition";
              const style = isSel
                ? "bg-brand-600 text-white font-semibold"
                : open > 0 && !past
                  ? "bg-brand-50 text-brand-700 font-semibold hover:bg-brand-100"
                  : list.length > 0
                    ? "bg-slate-100 text-slate-400"
                    : "text-slate-300";
              const content = (
                <>
                  <span>{Number(d.slice(8))}</span>
                  {list.length > 0 && (
                    <span className="text-[10px] leading-tight">{open > 0 && !past ? `${open}개` : "마감"}</span>
                  )}
                </>
              );
              return list.length > 0 ? (
                <Link key={d} href={`/reserve?month=${month}&date=${d}`} className={`${base} ${style}`}>
                  {content}
                </Link>
              ) : (
                <div key={d} className={`${base} ${style}`}>{content}</div>
              );
            })}
          </div>
          <p className="mt-3 text-xs text-slate-500">
            <span className="mr-1 inline-block h-2.5 w-2.5 rounded bg-brand-100 align-middle" /> 예약 가능
            <span className="ml-3 mr-1 inline-block h-2.5 w-2.5 rounded bg-slate-200 align-middle" /> 마감
          </p>
        </section>

        {/* 시간 선택 + 신청서 */}
        <section className="card">
          {!selected ? (
            <p className="py-10 text-center text-sm text-slate-500">
              이번 달에는 예약 가능한 시간이 없습니다.
              <br />
              다음 달을 확인해 보세요.
            </p>
          ) : (
            <ActionForm action={bookAction} className="space-y-5">
              <div>
                <h2 className="mb-3 font-semibold">{kstDateLabel(`${selected}T12:00:00+09:00`)} 상담 시간</h2>
                {daySlots.length === 0 ? (
                  <p className="text-sm text-slate-500">이 날짜에는 상담 시간이 없습니다.</p>
                ) : (
                  <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
                    {daySlots.map((s) => {
                      const left = s.capacity - s.booked;
                      const disabled = !s.is_bookable || s.my_reserved;
                      return (
                        <label
                          key={s.id}
                          className={`flex cursor-pointer flex-col rounded-lg border px-3 py-2 text-sm transition has-[:checked]:border-brand-600 has-[:checked]:bg-brand-50 ${
                            disabled ? "cursor-not-allowed border-slate-200 bg-slate-50 text-slate-400" : "border-slate-300 hover:border-brand-500"
                          }`}
                        >
                          <span className="flex items-center gap-2">
                            <input type="radio" name="slot_id" value={s.id} disabled={disabled} required className="accent-brand-600" />
                            <span className="font-semibold">{kstTime(s.starts_at)}~{kstTime(s.ends_at)}</span>
                          </span>
                          <span className="mt-0.5 pl-5 text-xs">
                            {s.my_reserved
                              ? "신청함"
                              : s.is_bookable
                                ? s.capacity > 1 ? `${left}/${s.capacity}자리 남음` : "예약 가능"
                                : "마감"}
                          </span>
                          {s.note && <span className="pl-5 text-xs text-slate-500">{s.note}</span>}
                        </label>
                      );
                    })}
                  </div>
                )}
              </div>

              <div className="grid gap-4 sm:grid-cols-2">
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
                  <div className="flex gap-3 pt-2 text-sm">
                    {METHODS.map((m, i) => (
                      <label key={m} className="flex items-center gap-1.5">
                        <input type="radio" name="method" value={m} defaultChecked={i === 0} className="accent-brand-600" />
                        {m}
                      </label>
                    ))}
                  </div>
                </div>
              </div>

              <div>
                <label className="label" htmlFor="purpose">상담 목적</label>
                <textarea
                  id="purpose" name="purpose" rows={5} maxLength={2000} required className="input"
                  placeholder="어떤 이야기를 나누고 싶은지 자유롭게 적어 주세요."
                />
              </div>

              <SubmitButton className="btn-primary w-full">상담 신청하기</SubmitButton>
            </ActionForm>
          )}
        </section>
      </div>
    </div>
  );
}
