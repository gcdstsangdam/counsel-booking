import Link from "next/link";
import { Download, Search } from "lucide-react";
import { fetchPeriods, fetchReservations } from "@/lib/admin-queries";
import { createClient } from "@/lib/supabase/server";
import { STATUS_LABEL, kstDateKey } from "@/lib/format";
import { PageHeader } from "@/components/page-header";
import type { CounselingType, ReservationStatus } from "@/lib/types";
import { ReservationTable } from "../reservation-table";
import { WalkinForm } from "../walkin-form";

export default async function AdminReservations({ searchParams }: PageProps<"/admin/reservations">) {
  const sp = await searchParams;
  const get = (k: string) => (typeof sp[k] === "string" ? (sp[k] as string) : "");
  const filter = {
    status: get("status"),
    // 처음 열면 오늘 이후 예약을 보여줌
    from: "from" in sp ? get("from") : kstDateKey(new Date()),
    to: get("to"),
    q: get("q"),
  };
  const supabase = await createClient();
  const [rows, periods, { data: typeData }] = await Promise.all([
    fetchReservations(filter),
    fetchPeriods(),
    supabase.from("counseling_types").select("*").eq("is_active", true).order("sort_order"),
  ]);
  const types = (typeData ?? []) as CounselingType[];
  const qs = new URLSearchParams(filter).toString();
  const statusTabs: [string, string][] = [["", "전체"], ...(Object.entries(STATUS_LABEL) as [ReservationStatus, string][])];

  return (
    <>
      <PageHeader title="예약 관리" desc="상태를 바꾸고, 시간을 옮기고, 메모를 남길 수 있어요. 메모는 학생에게 보이지 않아요.">
        <a href={`/admin/reservations/export?${qs}`} className="btn-secondary"><Download size={16} /> 현재 목록 CSV</a>
      </PageHeader>

      <WalkinForm periods={periods.filter((p) => p.is_active)} types={types} defaultDate={kstDateKey(new Date())} />

      <div className="flex gap-1 overflow-x-auto rounded-xl bg-slate-100 p-1">
        {statusTabs.map(([s, label]) => {
          const p = new URLSearchParams({ ...filter, status: s }).toString();
          const active = filter.status === s;
          return (
            <Link
              key={s || "all"}
              href={`/admin/reservations?${p}`}
              className={`rounded-lg px-3 py-1.5 text-sm whitespace-nowrap transition ${active ? "bg-white font-semibold text-slate-900 shadow-sm" : "text-slate-500 hover:text-slate-800"}`}
            >
              {label}
            </Link>
          );
        })}
      </div>

      <form className="card flex flex-wrap items-end gap-3 p-4" method="get">
        <input type="hidden" name="status" value={filter.status} />
        <div>
          <label className="label text-xs" htmlFor="from">시작일</label>
          <input id="from" type="date" name="from" defaultValue={filter.from} className="input" />
        </div>
        <div>
          <label className="label text-xs" htmlFor="to">종료일</label>
          <input id="to" type="date" name="to" defaultValue={filter.to} className="input" />
        </div>
        <div className="min-w-48 flex-1">
          <label className="label text-xs" htmlFor="q">이름 / 학번</label>
          <div className="relative">
            <Search size={16} className="pointer-events-none absolute top-1/2 left-3 -translate-y-1/2 text-slate-400" />
            <input id="q" name="q" defaultValue={filter.q} className="input pl-9" placeholder="검색" />
          </div>
        </div>
        <button className="btn-primary">조회</button>
        <Link href={`/admin/reservations?from=&status=${filter.status}`} className="btn-ghost">전체 기간</Link>
      </form>

      <p className="text-sm text-slate-500">총 <b className="text-slate-800">{rows.length}</b>건</p>
      <ReservationTable rows={rows} periods={periods} />
    </>
  );
}
