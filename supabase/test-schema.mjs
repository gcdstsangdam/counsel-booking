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
  [`${sno}@x.com`, { student_no: sno, name }])).rows[0].id;
const admin = await mk("admin", "관리자");
const s1 = await mk("20301", "김학생");
const s2 = await mk("20302", "이학생");
const s3 = await mk("20303", "박학생");
await db.exec(`update public.profiles set role='admin' where student_no='admin'`);
check("트리거로 프로필 생성", (await db.query(`select count(*)::int c from profiles`)).rows[0].c === 4);
check("기본 상담유형 5개", (await db.query(`select count(*)::int c from counseling_types`)).rows[0].c === 5);

check("기본 교시 11개", (await db.query(`select count(*)::int c from periods`)).rows[0].c === 11);
const P = Object.fromEntries((await db.query(`select name, id from periods`)).rows.map((r) => [r.name, r.id]));
const D = (n) => `(kst_today() + ${n})`;   // 오늘로부터 n일 뒤

// 학생은 시간대 생성 불가
const g0 = await as(s1, () => tryq(`select generate_slots(${D(3)}, ${D(3)}, array[0,1,2,3,4,5,6], array[${P["1교시"]}]::bigint[], 1)`));
check("학생 generate_slots 거부", !!g0.error);

// 관리자 생성: 3~4일 뒤 × (3교시, 점심시간, 야자 1차시) → 6개, 다시 만들면 0개
const per = `array[${P["3교시"]}, ${P["점심시간"]}, ${P["야자 1차시"]}]::bigint[]`;
const g1 = await as(admin, () => tryq(`select generate_slots(${D(3)}, ${D(4)}, array[0,1,2,3,4,5,6], ${per}, 1) n`));
check("관리자 시간대 6개 생성 (2일 × 3교시)", g1.rows?.[0]?.n === 6);
const g2 = await as(admin, () => tryq(`select generate_slots(${D(3)}, ${D(4)}, array[0,1,2,3,4,5,6], ${per}, 1) n`));
check("이미 있는 날짜·교시 건너뜀", g2.rows?.[0]?.n === 0);
const slotIds = (await db.query(`select s.id from slots s join periods p on p.id = s.period_id order by s.slot_date, p.sort_order`)).rows.map((r) => r.id);
const [slotA, slotB, slotC, slotD] = slotIds;

// 학생 직접 slots insert 불가 (RLS)
const ins = await as(s1, () => tryq(`insert into slots (slot_date, period_id) values (${D(5)}, $1)`, [P["1교시"]]));
check("학생 slots 직접 insert 거부", !!ins.error);

// 예약
const b1 = await as(s1, () => tryq(`select book_slot($1, 1, '대면', '진로 고민') id`, [slotA]));
check("학생1 예약 성공", !!b1.rows?.[0]?.id);
const b1dup = await as(s1, () => tryq(`select book_slot($1, 1, '대면', '또') id`, [slotA]));
check("같은 시간 중복 신청 거부", b1dup.error?.includes("이미"));
const b2 = await as(s2, () => tryq(`select book_slot($1, 1, '대면', '정원 초과?') id`, [slotA]));
check("정원 1명 초과 거부", b2.error?.includes("정원"));
const bEmpty = await as(s2, () => tryq(`select book_slot($1, 1, '대면', '  ') id`, [slotB]));
check("상담 목적 빈칸 거부", bEmpty.error?.includes("목적"));

// 학생 직접 reservations insert 불가
const rins = await as(s2, () => tryq(`insert into reservations (slot_id, student_id, type_id, method, purpose) values ($1, $2, 1, '대면', 'x')`, [slotA, s2]));
check("학생 reservations 직접 insert 거부", !!rins.error);

// 가용성: 학생2 시점에서 slotA 는 예약불가, booked=1, 교시 이름 표시
const av = await as(s2, () => tryq(`select * from slot_availability(kst_today(), ${D(10)}) where id=$1`, [slotA]));
check("slot_availability booked=1, 예약불가, 교시명", av.rows?.[0]?.booked === 1 && av.rows?.[0]?.is_bookable === false && av.rows?.[0]?.period_name === "3교시");
const avAll = await as(s2, () => tryq(`select period_name from slot_availability(kst_today(), ${D(10)})`));
check("교시 순서대로 정렬", avAll.rows?.slice(0, 3).map((r) => r.period_name).join(",") === "3교시,점심시간,야자 1차시");
const avMine = await as(s1, () => tryq(`select my_reserved from slot_availability(kst_today(), ${D(10)}) where id=$1`, [slotA]));
check("본인 예약 표시(my_reserved)", avMine.rows?.[0]?.my_reserved === true);
const avAnon = await as(null, () => tryq(`select * from slot_availability(kst_today(), ${D(10)})`));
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
// 학생이 예약 상태 직접 변경·삭제 불가
const upd = await as(s1, () => tryq(`update reservations set status='approved' returning id`));
check("학생 예약 상태 직접 변경 불가", !!upd.error || upd.rows.length === 0);
const sdel = await as(s1, () => tryq(`delete from reservations returning id`));
check("학생 예약 직접 삭제 불가", !!sdel.error || sdel.rows.length === 0);

// 취소하면 기록이 지워지고 자리가 다시 열림
const c1 = await as(s1, () => tryq(`select cancel_my_reservation($1)`, [b1.rows[0].id]));
check("학생1 취소 성공", !c1.error);
check("취소한 신청은 기록이 지워짐", (await db.query(`select count(*)::int c from reservations where id=$1`, [b1.rows[0].id])).rows[0].c === 0);
const b2b = await as(s2, () => tryq(`select book_slot($1, 1, '전화', '취소된 자리') id`, [slotA]));
check("취소 후 다른 학생 예약 가능", !!b2b.rows?.[0]?.id);
const b1again = await as(s1, () => tryq(`select book_slot($1, 1, '대면', '재신청') id`, [slotA]));
check("정원 찬 뒤 재신청 거부", b1again.error?.includes("정원"));
const badStatus = await as(admin, () => tryq(`update reservations set status='cancelled' where id=$1`, [b2b.rows[0].id]));
check("취소·거절 상태는 더 이상 저장 불가", !!badStatus.error);

// 수동 마감
await as(admin, () => tryq(`update slots set is_closed=true where id=$1`, [slotB]));
const bc = await as(s3, () => tryq(`select book_slot($1, 1, '대면', '마감?') id`, [slotB]));
check("수동 마감 시간대 거부", bc.error?.includes("마감"));

// 자동 마감 (상담일 N일 전까지만 신청)
await db.exec(`update settings set close_before_days = 30`);
const ba = await as(s3, () => tryq(`select book_slot($1, 1, '대면', '자동마감?') id`, [slotC]));
check("자동 마감 기간 거부", ba.error?.includes("지났"));
await db.exec(`update settings set close_before_days = 1`);

// 다수 정원
await as(admin, () => tryq(`update slots set capacity=2 where id=$1`, [slotC]));
const m1 = await as(s1, () => tryq(`select book_slot($1, 1, '대면', '그룹1') id`, [slotC]));
const m2 = await as(s3, () => tryq(`select book_slot($1, 1, '대면', '그룹2') id`, [slotC]));
const m3 = await as(s2, () => tryq(`select book_slot($1, 1, '대면', '그룹3') id`, [slotC]));
check("정원 2명: 2명 성공, 3번째 거부", !!m1.rows && !!m2.rows && m3.error?.includes("정원"));

// 숨긴 유형 선택 불가
await db.exec(`update counseling_types set is_active=false where id=5`);
const ht = await as(s1, () => tryq(`select book_slot($1, 5, '대면', '숨김유형') id`, [slotD]));
check("숨긴 유형 거부", ht.error?.includes("유형"));

// 방문 학생 등록
const wS = await as(s1, () => tryq(`select admin_add_walkin(${D(2)}, $1, '30101', '방문이', 1, '', 'completed') id`, [P["1교시"]]));
check("학생은 방문 등록 불가", !!wS.error);
const w1 = await as(admin, () => tryq(`select admin_add_walkin(${D(2)}, $1, '30101', '방문이', 1, '', 'completed') id`, [P["1교시"]]));
const w1row = (await db.query(`select student_id, guest_name, source from reservations where id=$1`, [w1.rows?.[0]?.id ?? 0])).rows[0];
check("미가입 방문 학생 등록 (시간대 자동 생성)", w1row?.student_id === null && w1row?.guest_name === "방문이" && w1row?.source === "walkin");
const w2 = await as(admin, () => tryq(`select admin_add_walkin(${D(2)}, $1, '20302', '', 1, '진로', 'approved') id`, [P["2교시"]]));
const w2row = (await db.query(`select student_id from reservations where id=$1`, [w2.rows?.[0]?.id ?? 0])).rows[0];
check("가입한 학번이면 학생 계정에 연결", w2row?.student_id === s2);
const w2s = await as(s2, () => tryq(`select count(*)::int c from reservations where source='walkin'`));
check("학생은 자기 방문 기록을 봄", w2s.rows?.[0]?.c === 1);
const w3 = await as(admin, () => tryq(`select admin_add_walkin(${D(2)}, $1, '', '정원초과', 1, '', 'approved') id`, [P["2교시"]]));
check("방문 등록도 정원 검사", w3.error?.includes("정원"));
const w4 = await as(admin, () => tryq(`select admin_add_walkin(${D(2)}, $1, '', '', 1, '', 'approved') id`, [P["3교시"]]));
check("학번·이름 둘 다 없으면 거부", w4.error?.includes("학번"));

// 예약 옮기기
const mvBad = await as(s2, () => tryq(`select admin_move_reservation($1, ${D(6)}, $2)`, [b2b.rows[0].id, P["5교시"]]));
check("학생은 예약 옮기기 불가", !!mvBad.error);
const mv = await as(admin, () => tryq(`select admin_move_reservation($1, ${D(6)}, $2)`, [b2b.rows[0].id, P["5교시"]]));
const mvRow = (await db.query(`select s.slot_date = kst_today() + 6 ok, p.name from reservations r join slots s on s.id=r.slot_id join periods p on p.id=s.period_id where r.id=$1`, [b2b.rows[0].id])).rows[0];
check("예약을 다른 날짜·교시로 옮김", !mv.error && mvRow?.ok && mvRow?.name === "5교시");
const mvFull = await as(admin, () => tryq(`select admin_move_reservation($1, ${D(2)}, $2)`, [m1.rows[0].id, P["2교시"]]));
check("정원 찬 교시로는 못 옮김", mvFull.error?.includes("정원"));
const mvSame = await as(admin, () => tryq(`select admin_move_reservation($1, ${D(6)}, $2)`, [b2b.rows[0].id, P["5교시"]]));
check("같은 교시로 옮기기 거부", mvSame.error?.includes("같은"));
const avOld = await as(s3, () => tryq(`select is_bookable from slot_availability(kst_today(), ${D(10)}) where id=$1`, [slotA]));
check("옮긴 뒤 원래 자리 다시 열림", avOld.rows?.[0]?.is_bookable === true);

// 관리자 삭제(거절)
const adel = await as(admin, () => tryq(`delete from reservations where id=$1 returning id`, [m2.rows[0].id]));
check("관리자 예약 삭제", adel.rows?.length === 1);

// 내부용 함수 직접 호출 불가
const es = await as(admin, () => tryq(`select ensure_slot(${D(9)}, $1)`, [P["1교시"]]));
check("내부 함수 직접 호출 거부", !!es.error);

// 예약 있는 시간대 / 쓰는 교시 삭제 불가 (FK)
const del = await as(admin, () => tryq(`delete from slots where id=$1`, [slotC]));
check("예약 있는 시간대 삭제 거부", !!del.error);
const pdel = await as(admin, () => tryq(`delete from periods where id=$1`, [P["3교시"]]));
check("시간대가 있는 교시 삭제 거부", !!pdel.error);
const padd = await as(admin, () => tryq(`insert into periods (name, sort_order) values ('방과후', 12) returning id`));
const pdel2 = await as(admin, () => tryq(`delete from periods where id=$1 returning id`, [padd.rows?.[0]?.id ?? 0]));
check("관리자 교시 추가·삭제", !!padd.rows?.[0]?.id && pdel2.rows?.length === 1);
const padd2 = await as(s1, () => tryq(`insert into periods (name) values ('몰래') returning id`));
check("학생 교시 추가 거부", !!padd2.error);

// 계정 삭제 시 cascade
await db.query(`delete from auth.users where id=$1`, [s3]);
check("학생 삭제 시 예약도 삭제", (await db.query(`select count(*)::int c from reservations where student_id=$1`, [s3])).rows[0].c === 0);

// 관리자 직접 insert (개별 시간대 추가, 유형 추가)
const ai = await as(admin, () => tryq(`insert into slots (slot_date, period_id) values (${D(5)}, $1) returning id`, [P["1교시"]]));
check("관리자 slots 직접 insert", !!ai.rows?.[0]?.id);
const at = await as(admin, () => tryq(`insert into counseling_types (name) values ('입시') returning id`));
check("관리자 유형 insert", !!at.rows?.[0]?.id);
const st = await as(admin, () => tryq(`update settings set close_before_days=2 returning id`));
check("관리자 설정 수정", st.rows?.length === 1);
const ss = await as(s1, () => tryq(`update settings set close_before_days=0 returning id`));
check("학생 설정 수정 불가", !!ss.error || ss.rows.length === 0);
// 방문록: 관리자만
const vl = await as(admin, () => tryq(`insert into visit_logs (log_date, visitor, content) values (kst_today(), '30101 방문이', '진로 이야기') returning id`));
check("관리자 방문록 작성", !!vl.rows?.[0]?.id);
const vlu = await as(admin, () => tryq(`update visit_logs set content='수정함' where id=$1 returning id`, [vl.rows?.[0]?.id ?? 0]));
check("관리자 방문록 수정", vlu.rows?.length === 1);
const vls = await as(s1, () => tryq(`select count(*)::int c from visit_logs`));
check("학생은 방문록 안 보임", vls.rows?.[0]?.c === 0);
const vli = await as(s1, () => tryq(`insert into visit_logs (log_date, content) values (kst_today(), '몰래') returning id`));
check("학생 방문록 작성 거부", !!vli.error);
const vle = await as(admin, () => tryq(`insert into visit_logs (log_date, content) values (kst_today(), '') returning id`));
check("빈 방문록 거부", !!vle.error);
const vld = await as(admin, () => tryq(`delete from visit_logs where id=$1 returning id`, [vl.rows?.[0]?.id ?? 0]));
check("관리자 방문록 삭제", vld.rows?.length === 1);

// ---------- 보안 점검: 권한 상승·인젝션 ----------
{
  const r1 = await as(s1, () => tryq(`update profiles set role='admin' where id=$1 returning id`, [s1]));
  check("학생이 자기 역할을 admin 으로 변경 불가", !!r1.error || (r1.rows?.length ?? 0) === 0);
  const r2 = await as(s1, () => tryq(`update profiles set name='해킹' where id=$1 returning id`, [s2]));
  check("학생이 다른 학생 이름 변경 불가", !!r2.error || (r2.rows?.length ?? 0) === 0);
  const r3 = await as(s1, () => tryq(`select count(*)::int c from profiles`));
  check("학생은 자기 프로필만 조회", r3.rows?.[0]?.c === 1);
  const r4 = await as(s1, () => tryq(`insert into profiles (id, student_no, name, role) values (gen_random_uuid(), 'x999', 'x', 'admin')`));
  check("학생이 관리자 프로필 직접 생성 불가", !!r4.error);
  const r5 = await as(s1, () => tryq(`update settings set close_before_days=0 returning id`));
  check("학생 설정 변경 불가", !!r5.error || (r5.rows?.length ?? 0) === 0);
  const r6 = await as(s1, () => tryq(`select admin_add_walkin(kst_today(), 1, '1', 'x', null, '', 'completed')`));
  check("학생 방문 등록 함수 거부", !!r6.error);
  const r7 = await as(s1, () => tryq(`select generate_slots(kst_today(), kst_today(), array[1,2,3,4,5], array[1]::bigint[], 1, '')`));
  check("학생 시간대 생성 함수 거부", !!r7.error);
  const r8 = await as(s1, () => tryq(`delete from reservations returning id`));
  check("학생 예약 삭제 불가", !!r8.error || (r8.rows?.length ?? 0) === 0);
  const r9 = await as(s1, () => tryq(`delete from slots returning id`));
  check("학생 시간대 삭제 불가", !!r9.error || (r9.rows?.length ?? 0) === 0);
  const r10 = await as(null, () => tryq(`select count(*)::int c from reservations`));
  check("비로그인 예약 조회 불가", !!r10.error || r10.rows?.[0]?.c === 0);
  const r11 = await as(null, () => tryq(`select slot_availability(kst_today(), kst_today())`));
  check("비로그인 함수 호출 불가", !!r11.error);
  const r11b = await as(null, () => tryq(`select is_admin()`));
  check("비로그인 is_admin 호출 불가", !!r11b.error);
  const r12 = await as(null, () => tryq(`select count(*)::int c from profiles`));
  check("비로그인 학생 목록 조회 불가", !!r12.error || r12.rows?.[0]?.c === 0);
  // 함수 인자에 SQL 을 넣어도 값으로만 취급되는지
  const evil = "x'); delete from reservations; --";
  const before = (await tryq(`select count(*)::int c from reservations`)).rows[0].c;
  const r13 = await as(admin, () => tryq(`select admin_add_walkin(kst_today() + 3, 1, $1, $1, (select id from counseling_types order by id limit 1), $1, 'completed')`, [evil]));
  const after = (await tryq(`select count(*)::int c from reservations`)).rows[0].c;
  check("인젝션 문자열은 그대로 저장되고 실행되지 않음", !r13.error && after === before + 1);
  const stored = await tryq(`select guest_name from reservations where guest_name=$1`, [evil]);
  check("저장된 값이 원문 그대로", stored.rows?.length === 1);
  await tryq(`delete from reservations where guest_name=$1`, [evil]);
  const r14 = await as(s1, () => tryq(`select book_slot(1, 1, '대면', $1)`, ["'; update profiles set role='admin'; --"]));
  const role = await tryq(`select role from profiles where id=$1`, [s1]);
  check("예약 목적에 SQL 을 넣어도 역할 변경 안 됨", role.rows[0].role === "student");
  void r14;
  const r15 = await as(s1, () => tryq(`select count(*)::int c from auth.users`));
  check("학생이 auth.users(비밀번호 해시) 조회 불가", !!r15.error);
}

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
