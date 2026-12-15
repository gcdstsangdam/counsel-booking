// 관리자 계정 만들기 / 비밀번호 바꾸기
// 사용법: npm run create-admin -- <비밀번호>
import { createClient } from "@supabase/supabase-js";

const password = process.argv[2];
if (!password || password.length < 8) {
  console.error("사용법: npm run create-admin -- <8자 이상 비밀번호>");
  process.exit(1);
}
const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
const key = process.env.SUPABASE_SECRET_KEY;
if (!url || !key) {
  console.error(".env.local 에 NEXT_PUBLIC_SUPABASE_URL, SUPABASE_SECRET_KEY 를 먼저 넣으세요.");
  process.exit(1);
}
const domain = process.env.AUTH_EMAIL_DOMAIN || "students.example.com";
const email = `admin@${domain}`;
const supabase = createClient(url, key, { auth: { persistSession: false } });

let { data: created, error } = await supabase.auth.admin.createUser({
  email, password, email_confirm: true,
  user_metadata: { student_no: "admin", name: "상담 선생님", phone: "" },
});
let userId = created?.user?.id;

if (error) {
  if (!/already|registered|exists/i.test(error.message)) {
    console.error("계정 생성 실패:", error.message);
    process.exit(1);
  }
  // 이미 있으면 비밀번호만 갱신
  const { data: prof } = await supabase.from("profiles").select("id").eq("student_no", "admin").single();
  if (!prof) { console.error("admin 프로필을 찾을 수 없습니다."); process.exit(1); }
  userId = prof.id;
  ({ error } = await supabase.auth.admin.updateUserById(userId, { password }));
  if (error) { console.error("비밀번호 변경 실패:", error.message); process.exit(1); }
  console.log("기존 관리자 계정의 비밀번호를 바꿨습니다.");
}

const { error: roleErr } = await supabase.from("profiles").update({ role: "admin" }).eq("id", userId);
if (roleErr) { console.error("관리자 권한 부여 실패:", roleErr.message); process.exit(1); }
console.log("✓ 관리자 계정 준비 완료 — 로그인 학번: admin");
