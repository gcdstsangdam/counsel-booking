import { Search, UserX } from "lucide-react";
import { createClient } from "@/lib/supabase/server";
import { ActionForm, SubmitButton } from "@/components/action-form";
import { PageHeader } from "@/components/page-header";
import { kstDateKey } from "@/lib/format";
import { deleteStudentAction, resetPasswordAction } from "../actions";

type StudentRow = {
  id: string; student_no: string; name: string; phone: string; created_at: string;
  reservations: { count: number }[];
};

export default async function AdminStudents({ searchParams }: PageProps<"/admin/students">) {
  const { q } = await searchParams;
  const query = typeof q === "string" ? q.trim() : "";
  const supabase = await createClient();
  let req = supabase
    .from("profiles")
    .select("id, student_no, name, phone, created_at, reservations(count)")
    .eq("role", "student")
    .order("student_no");
  if (query) {
    const safe = query.replace(/[%,()*]/g, "");
    req = req.or(`name.ilike.%${safe}%,student_no.ilike.%${safe}%`);
  }
  const { data } = await req;
  const students = (data ?? []) as unknown as StudentRow[];

  return (
    <>
      <PageHeader title="학생 관리" desc="비밀번호를 잊은 학생은 새 비밀번호로 초기화한 뒤 알려 주세요." />

      <form method="get" className="flex max-w-md gap-2">
        <div className="relative flex-1">
          <Search size={16} className="pointer-events-none absolute top-1/2 left-3 -translate-y-1/2 text-slate-400" />
          <input name="q" defaultValue={query} placeholder="이름 또는 학번" className="input pl-9" />
        </div>
        <button className="btn-primary">검색</button>
      </form>

      <p className="text-sm text-slate-500">총 <b className="text-slate-800">{students.length}</b>명</p>

      {students.length === 0 ? (
        <p className="empty">{query ? "검색 결과가 없어요." : "아직 가입한 학생이 없어요."}</p>
      ) : (
        <div className="card overflow-x-auto p-0">
          <table className="table-base">
            <thead>
              <tr><th>학번</th><th>이름</th><th>연락처</th><th>신청</th><th>가입일</th><th>비밀번호 초기화</th><th></th></tr>
            </thead>
            <tbody>
              {students.map((s) => (
                <tr key={s.id}>
                  <td className="font-semibold tabular-nums">{s.student_no}</td>
                  <td>{s.name}</td>
                  <td className="whitespace-nowrap tabular-nums text-slate-600">{s.phone}</td>
                  <td className="tabular-nums">{s.reservations[0]?.count ?? 0}회</td>
                  <td className="whitespace-nowrap text-slate-500 tabular-nums">{kstDateKey(s.created_at)}</td>
                  <td>
                    <ActionForm action={resetPasswordAction} className="flex items-center gap-1.5" resetOnSuccess>
                      <input name="password" type="text" minLength={6} placeholder="새 비밀번호" className="input h-8 w-32 rounded-lg text-xs" required autoComplete="off" />
                      <input type="hidden" name="id" value={s.id} />
                      <SubmitButton className="btn-sm" pendingText="…">초기화</SubmitButton>
                    </ActionForm>
                  </td>
                  <td className="text-right">
                    <ActionForm
                      action={deleteStudentAction}
                      confirmMessage={`${s.name}(${s.student_no}) 계정과 모든 상담 기록을 삭제합니다. 되돌릴 수 없어요. 계속할까요?`}
                      hideMessage
                    >
                      <input type="hidden" name="id" value={s.id} />
                      <SubmitButton className="btn-sm text-rose-600" pendingText="…"><UserX size={13} /> 삭제</SubmitButton>
                    </ActionForm>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </>
  );
}
