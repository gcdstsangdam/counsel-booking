import { createClient } from "@/lib/supabase/server";
import { ActionForm, SubmitButton } from "@/components/action-form";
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
    <div className="space-y-5">
      <h1 className="page-title">학생 관리</h1>
      <form method="get" className="flex max-w-md gap-2">
        <input name="q" defaultValue={query} placeholder="이름 또는 학번" className="input" />
        <button className="btn-primary whitespace-nowrap">검색</button>
      </form>
      <p className="text-sm text-slate-500">
        총 {students.length}명 · 비밀번호를 잊은 학생은 여기서 새 비밀번호로 초기화한 뒤 알려 주세요.
      </p>

      <div className="card overflow-x-auto p-0">
        <table className="table-base">
          <thead>
            <tr><th>학번</th><th>이름</th><th>연락처</th><th>신청 수</th><th>가입일</th><th>비밀번호 초기화</th><th></th></tr>
          </thead>
          <tbody>
            {students.map((s) => (
              <tr key={s.id}>
                <td className="font-medium">{s.student_no}</td>
                <td>{s.name}</td>
                <td className="whitespace-nowrap">{s.phone}</td>
                <td className="tabular-nums">{s.reservations[0]?.count ?? 0}</td>
                <td className="whitespace-nowrap">{kstDateKey(s.created_at)}</td>
                <td>
                  <ActionForm action={resetPasswordAction} className="flex items-center gap-1" hideMessage={false} resetOnSuccess>
                    <input name="password" type="text" minLength={6} placeholder="새 비밀번호" className="input !w-32 !py-1" required autoComplete="off" />
                    <input type="hidden" name="id" value={s.id} />
                    <SubmitButton className="btn-sm" pendingText="…">초기화</SubmitButton>
                  </ActionForm>
                </td>
                <td>
                  <ActionForm
                    action={deleteStudentAction}
                    confirmMessage={`${s.name}(${s.student_no}) 계정과 모든 상담 기록을 삭제합니다. 되돌릴 수 없어요. 계속할까요?`}
                    hideMessage
                  >
                    <input type="hidden" name="id" value={s.id} />
                    <SubmitButton className="btn-sm !text-rose-600" pendingText="…">계정 삭제</SubmitButton>
                  </ActionForm>
                </td>
              </tr>
            ))}
            {students.length === 0 && (
              <tr><td colSpan={7} className="py-6 text-center text-slate-500">학생이 없습니다.</td></tr>
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
