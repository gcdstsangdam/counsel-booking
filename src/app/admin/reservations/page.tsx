import { fetchReservations } from "@/lib/admin-queries";
import { STATUS_LABEL, kstDateKey } from "@/lib/format";
import type { ReservationStatus } from "@/lib/types";
import { ReservationTable } from "../reservation-table";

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
  const rows = await fetchReservations(filter);
  const qs = new URLSearchParams(filter).toString();

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="page-title">예약 관리</h1>
        <a href={`/admin/reservations/export?${qs}`} className="btn-secondary">엑셀(CSV) 내려받기</a>
      </div>

      <form className="card flex flex-wrap items-end gap-3" method="get">
        <div>
          <label className="label" htmlFor="status">상태</label>
          <select id="status" name="status" defaultValue={filter.status} className="input">
            <option value="">전체</option>
            {(Object.keys(STATUS_LABEL) as ReservationStatus[]).map((s) => (
              <option key={s} value={s}>{STATUS_LABEL[s]}</option>
            ))}
          </select>
        </div>
        <div>
          <label className="label" htmlFor="from">시작일</label>
          <input id="from" type="date" name="from" defaultValue={filter.from} className="input" />
        </div>
        <div>
          <label className="label" htmlFor="to">종료일</label>
          <input id="to" type="date" name="to" defaultValue={filter.to} className="input" />
        </div>
        <div className="min-w-40 flex-1">
          <label className="label" htmlFor="q">이름/학번 검색</label>
          <input id="q" name="q" defaultValue={filter.q} className="input" />
        </div>
        <button className="btn-primary">조회</button>
        <a href="/admin/reservations?from=" className="btn-secondary">전체 기간</a>
      </form>

      <p className="text-sm text-slate-500">총 {rows.length}건</p>
      <ReservationTable rows={rows} />
    </div>
  );
}
