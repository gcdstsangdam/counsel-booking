import { PGlite } from "@electric-sql/pglite";
import { readFileSync } from "node:fs";

const schemaPath = process.argv[2] ?? new URL("./schema.sql", import.meta.url);
const db = new PGlite();

// --- Supabase 환경 흉내 ---
await db.exec(`
  create role anon nologin; create role authenticated nologin; create role service_role nologin bypassrls;
  create schema auth;
  create table auth.users (id uuid primary key default gen_random_uuid(), email text, raw_user_meta_data jsonb);
  create function auth.uid() returns uuid language sql stable as $$
    select nullif(current_setting('request.jwt.claim.sub', true), '')::uuid $$;
  grant usage on schema auth to anon, authenticated;
  grant execute on function auth.uid() to anon, authenticated;
  grant usage on schema public to anon, authenticated;
`);
const schema = readFileSync(schemaPath, "utf8");
await db.exec(schema);
await db.exec(schema); // 두 번 실행해도 안전한지
console.log("✓ 스키마 2회 실행 OK");

const results = [];
const check = (name, cond) => { results.push([name, cond]); console.log(cond ? "✓" : "✗", name); };

async function as(uid, fn) {
  await db.exec(`reset role; select set_config('request.jwt.claim.sub', '${uid ?? ""}', false);`);
  await db.exec(uid ? "set role authenticated" : "set role anon");
  try { return await fn(); } finally { await db.exec("reset role"); }
}
async function tryq(sql, params) {
  try { return { rows: (await db.query(sql, params)).rows }; } catch (e) { return { error: e.message }; }
}

// 사용자 생성 (트리거로 profiles 생성)
const mk = async (sno, name) => (await db.query(
  `insert into auth.users (email, raw_user_meta_data) values ($1, $2) returning id`,
  [`${sno}@x.com`, { student_no: sno, name, phone: "010-0000-0000" }])).rows[0].id;
const admin = await mk("admin", "관리자");
const s1 = await mk("20301", "김학생");
const s2 = await mk("20302", "이학생");
const s3 = await mk("20303", "박학생");
await db.exec(`update public.profiles set role='admin' where student_no='admin'`);
check("트리거로 프로필 생성", (await db.query(`select count(*)::int c from profiles`)).rows[0].c === 4);
check("기본 상담유형 5개", (await db.query(`select count(*)::int c from counseling_types`)).rows[0].c === 5);

// 학생은 시간대 생성 불가
const g0 = await as(s1, () => tryq(`select generate_slots(current_date+3, current_date+3, array[0,1,2,3,4,5,6], '15:00', '17:00', 30, 1)`));
check("학생 generate_slots 거부", !!g0.error);

// 관리자 생성: 3일 뒤 15~17시 30분 → 4개, 겹침 재생성 0개
const g1 = await as(admin, () => tryq(`select generate_slots(current_date+3, current_date+3, array[0,1,2,3,4,5,6], '15:00', '17:00', 30, 1) n`));
check("관리자 시간대 4개 생성", g1.rows?.[0]?.n === 4);
const g2 = await as(admin, () => tryq(`select generate_slots(current_date+3, current_date+3, array[0,1,2,3,4,5,6], '15:00', '17:00', 30, 1) n`));
check("겹치는 시간대 건너뜀", g2.rows?.[0]?.n === 0);
const firstSlot = (await db.query(`select id, to_char(starts_at at time zone 'Asia/Seoul','HH24:MI') t from slots order by starts_at limit 1`)).rows[0];
check("서울 시간 15:00 으로 저장", firstSlot.t === "15:00");
const slotA = firstSlot.id;

// 학생 직접 slots insert 불가 (RLS)
const ins = await as(s1, () => tryq(`insert into slots (starts_at, ends_at) values (now()+interval '5 day', now()+interval '5 day 30 min')`));
check("학생 slots 직접 insert 거부", !!ins.error);

// 예약
const b1 = await as(s1, () => tryq(`select book_slot($1, 1, '대면', '진로 고민') id`, [slotA]));
check("학생1 예약 성공", !!b1.rows?.[0]?.id);
const b1dup = await as(s1, () => tryq(`select book_slot($1, 1, '대면', '또') id`, [slotA]));
check("같은 시간 중복 신청 거부", b1dup.error?.includes("이미"));
const b2 = await as(s2, () => tryq(`select book_slot($1, 1, '대면', '정원 초과?') id`, [slotA]));
check("정원 1명 초과 거부", b2.error?.includes("정원"));

// 학생 직접 reservations insert 불가
const rins = await as(s2, () => tryq(`insert into reservations (slot_id, student_id, type_id, method, purpose) values ($1, $2, 1, '대면', 'x')`, [slotA, s2]));
check("학생 reservations 직접 insert 거부", !!rins.error);

// 가용성: 학생2 시점에서 slotA 는 예약불가, booked=1
const av = await as(s2, () => tryq(`select * from slot_availability(now(), now()+interval '10 day') where id=$1`, [slotA]));
check("slot_availability booked=1, 예약불가", av.rows?.[0]?.booked === 1 && av.rows?.[0]?.is_bookable === false);
const avMine = await as(s1, () => tryq(`select my_reserved from slot_availability(now(), now()+interval '10 day') where id=$1`, [slotA]));
check("본인 예약 표시(my_reserved)", avMine.rows?.[0]?.my_reserved === true);
const avAnon = await as(null, () => tryq(`select * from slot_availability(now(), now()+interval '10 day')`));
check("비로그인 slot_availability 거부", !!avAnon.error);

// RLS: 학생2는 학생1 예약을 못 봄, 관리자는 봄
const see2 = await as(s2, () => tryq(`select count(*)::int c from reservations`));
check("학생은 남의 예약 안 보임", see2.rows?.[0]?.c === 0);
const seeA = await as(admin, () => tryq(`select count(*)::int c from reservations`));
check("관리자는 전체 예약 보임", seeA.rows?.[0]?.c === 1);
const seeP = await as(s2, () => tryq(`select count(*)::int c from profiles`));
check("학생은 자기 프로필만 보임", seeP.rows?.[0]?.c === 1);

// 학생 역할 변경 시도 불가
const esc = await as(s2, () => tryq(`update profiles set role='admin' where id=$1`, [s2]));
check("학생 role 변경 거부", !!esc.error);
const nm = await as(s2, () => tryq(`update profiles set name='이름바꿈' where id=$1`, [s2]));
check("학생 이름 변경 허용", !nm.error);
// 학생이 예약 상태 직접 변경 불가
const upd = await as(s1, () => tryq(`update reservations set status='approved' returning id`));
check("학생 예약 상태 직접 변경 불가", !!upd.error || upd.rows.length === 0);

// 취소 후 자리 다시 열림 → 학생2 예약 가능
const c1 = await as(s1, () => tryq(`select cancel_my_reservation($1)`, [b1.rows[0].id]));
check("학생1 취소 성공", !c1.error);
const b2b = await as(s2, () => tryq(`select book_slot($1, 1, '전화', '취소된 자리') id`, [slotA]));
check("취소 후 다른 학생 예약 가능", !!b2b.rows?.[0]?.id);
const b1again = await as(s1, () => tryq(`select book_slot($1, 1, '대면', '재신청') id`, [slotA]));
check("정원 찬 뒤 재신청 거부", b1again.error?.includes("정원"));

// 수동 마감
const slotB = (await db.query(`select id from slots order by starts_at offset 1 limit 1`)).rows[0].id;
await as(admin, () => tryq(`update slots set is_closed=true where id=$1`, [slotB]));
const bc = await as(s3, () => tryq(`select book_slot($1, 1, '대면', '마감?') id`, [slotB]));
check("수동 마감 시간대 거부", bc.error?.includes("마감"));

// 자동 마감 (시작 N시간 전)
await db.exec(`update settings set close_before_hours = 200`);
const slotC = (await db.query(`select id from slots order by starts_at offset 2 limit 1`)).rows[0].id;
const ba = await as(s3, () => tryq(`select book_slot($1, 1, '대면', '자동마감?') id`, [slotC]));
check("자동 마감 기간 거부", ba.error?.includes("지났"));
await db.exec(`update settings set close_before_hours = 24`);

// 다수 정원
await as(admin, () => tryq(`update slots set capacity=2 where id=$1`, [slotC]));
const m1 = await as(s1, () => tryq(`select book_slot($1, 1, '대면', '그룹1') id`, [slotC]));
const m2 = await as(s3, () => tryq(`select book_slot($1, 1, '대면', '그룹2') id`, [slotC]));
const m3 = await as(s2, () => tryq(`select book_slot($1, 1, '대면', '그룹3') id`, [slotC]));
check("정원 2명: 2명 성공, 3번째 거부", !!m1.rows && !!m2.rows && m3.error?.includes("정원"));

// 숨긴 유형 선택 불가
await db.exec(`update counseling_types set is_active=false where id=5`);
const slotD = (await db.query(`select id from slots order by starts_at offset 3 limit 1`)).rows[0].id;
const ht = await as(s1, () => tryq(`select book_slot($1, 5, '대면', '숨김유형') id`, [slotD]));
check("숨긴 유형 거부", ht.error?.includes("유형"));

// 예약 있는 시간대 삭제 불가 (FK)
const del = await as(admin, () => tryq(`delete from slots where id=$1`, [slotA]));
check("예약 있는 시간대 삭제 거부", !!del.error);

// 계정 삭제 시 cascade
await db.query(`delete from auth.users where id=$1`, [s3]);
check("학생 삭제 시 예약도 삭제", (await db.query(`select count(*)::int c from reservations where student_id=$1`, [s3])).rows[0].c === 0);

// 관리자 직접 insert (개별 시간대 추가, 유형 추가)
const ai = await as(admin, () => tryq(`insert into slots (starts_at, ends_at) values (now()+interval '5 day', now()+interval '5 day 30 min') returning id`));
check("관리자 slots 직접 insert", !!ai.rows?.[0]?.id);
const at = await as(admin, () => tryq(`insert into counseling_types (name) values ('입시') returning id`));
check("관리자 유형 insert", !!at.rows?.[0]?.id);
const st = await as(admin, () => tryq(`update settings set close_before_hours=12 returning id`));
check("관리자 설정 수정", st.rows?.length === 1);
const ss = await as(s1, () => tryq(`update settings set close_before_hours=0 returning id`));
check("학생 설정 수정 불가", !!ss.error || ss.rows.length === 0);
// service_role (관리자 생성 스크립트) 이 profiles 를 읽고 수정할 수 있는지
await db.exec("set role service_role");
const sr = await tryq(`update profiles set role='admin' where student_no='admin' returning id`);
await db.exec("reset role");
check("service_role profiles 수정 가능", sr.rows?.length === 1);
// ping
const p = await as(null, () => tryq(`select ping() v`));
check("비로그인 ping 허용", p.rows?.[0]?.v === "ok");

const failed = results.filter(([, ok]) => !ok);
console.log(`\n${results.length - failed.length}/${results.length} 통과`);
process.exit(failed.length ? 1 : 0);
