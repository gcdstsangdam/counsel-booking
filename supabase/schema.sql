-- =====================================================================
-- 상담 예약 시스템 DB 스키마 (Supabase / PostgreSQL)
-- Supabase 대시보드 → SQL Editor 에 전체를 붙여넣고 Run 하세요.
-- 여러 번 실행해도 안전하도록 작성했습니다 (if not exists / or replace).
-- =====================================================================

-- ---------------------------------------------------------------------
-- 1. 테이블
-- ---------------------------------------------------------------------

-- 사용자 프로필 (auth.users 와 1:1)
create table if not exists public.profiles (
  id          uuid primary key references auth.users(id) on delete cascade,
  student_no  text not null unique,           -- 학번 (관리자는 'admin')
  name        text not null,
  role        text not null default 'student' check (role in ('student', 'admin')),
  created_at  timestamptz not null default now()
);
-- 연락처(phone) 항목 제거: 예전 DB에 남아 있으면 삭제
alter table public.profiles drop column if exists phone;

-- 상담 유형 (관리자가 수정 가능)
create table if not exists public.counseling_types (
  id          bigint generated always as identity primary key,
  name        text not null,
  sort_order  int  not null default 0,
  is_active   boolean not null default true,   -- 삭제 대신 숨김 (과거 예약 보존)
  created_at  timestamptz not null default now()
);

-- 교시 목록 (관리자가 이름·순서 수정, 추가·숨김·삭제 가능)
create table if not exists public.periods (
  id          bigint generated always as identity primary key,
  name        text not null unique check (char_length(name) between 1 and 30),
  sort_order  int  not null default 0,
  is_active   boolean not null default true,   -- 숨기면 새 시간대를 만들 때 목록에서 빠짐
  created_at  timestamptz not null default now()
);
insert into public.periods (name, sort_order)
select v.name, v.ord
from (values ('1교시', 1), ('2교시', 2), ('3교시', 3), ('4교시', 4), ('점심시간', 5),
             ('5교시', 6), ('6교시', 7), ('7교시', 8), ('8교시', 9),
             ('야자 1차시', 10), ('야자 2차시', 11)) as v(name, ord)
where not exists (select 1 from public.periods);

-- 상담 시간대 = 날짜 + 교시
create table if not exists public.slots (
  id          bigint generated always as identity primary key,
  slot_date   date not null,
  period_id   bigint references public.periods(id) on delete restrict,
  capacity    int not null default 1 check (capacity >= 1),
  is_closed   boolean not null default false,  -- 관리자 수동 마감
  note        text not null default '',
  created_at  timestamptz not null default now()
);

-- 예약 (학생 온라인 신청 + 관리자가 등록한 방문 학생)
create table if not exists public.reservations (
  id                bigint generated always as identity primary key,
  slot_id           bigint not null references public.slots(id) on delete restrict,
  student_id        uuid references public.profiles(id) on delete cascade,  -- 미가입 방문 학생은 null
  guest_student_no  text not null default '',  -- 미가입 방문 학생 학번
  guest_name        text not null default '',  -- 미가입 방문 학생 이름
  type_id           bigint not null references public.counseling_types(id),
  method            text   not null check (method in ('대면', '전화', '온라인')),
  purpose           text   not null default '',
  status            text   not null default 'pending',
  source            text   not null default 'online',  -- online: 학생 신청, walkin: 관리자 등록
  admin_memo        text   not null default '',
  created_at        timestamptz not null default now(),
  updated_at        timestamptz not null default now()
);

-- 전체 설정 (단일 행)
create table if not exists public.settings (
  id                 int primary key default 1 check (id = 1),
  close_before_days  int  not null default 1 check (close_before_days between 0 and 30), -- 상담일 N일 전까지 신청 가능
  notice             text not null default '상담을 원하는 날짜와 교시를 선택해 신청해 주세요. 관리자가 승인하면 예약이 확정됩니다.',
  updated_at         timestamptz not null default now()
);
insert into public.settings (id) values (1) on conflict (id) do nothing;

-- 방문록 (관리자가 날짜별로 쓰는 기록, 학생에게는 보이지 않음)
create table if not exists public.visit_logs (
  id          bigint generated always as identity primary key,
  log_date    date not null,
  visitor     text not null default '' check (char_length(visitor) <= 50),
  content     text not null check (char_length(content) between 1 and 5000),
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now()
);
create index if not exists visit_logs_date_idx on public.visit_logs (log_date);

-- 기본 상담 유형 (처음 한 번만)
insert into public.counseling_types (name, sort_order)
select v.name, v.ord
from (values ('진로', 1), ('학업', 2), ('교우관계', 3), ('심리·정서', 4), ('기타', 5)) as v(name, ord)
where not exists (select 1 from public.counseling_types);

-- ---------------------------------------------------------------------
-- 1-1. 예전 구조에서 옮기기 (이미 옮겼거나 새로 만든 DB에서는 아무 일도 안 함)
-- ---------------------------------------------------------------------
-- 예전 함수 정리 (인자 형식이 바뀌어서 먼저 지움)
drop function if exists public.slot_availability(timestamptz, timestamptz);
drop function if exists public.generate_slots(date, date, int[], time, time, int, int, text);

-- 취소·거절된 신청은 기록을 남기지 않음
delete from public.reservations where status not in ('pending', 'approved', 'completed', 'no_show');

-- 시각(시작~끝) 방식 시간대 → 날짜 + 교시 방식
do $$
begin
  if exists (select 1 from information_schema.columns
             where table_schema = 'public' and table_name = 'slots' and column_name = 'starts_at') then
    -- 예약이 없는 예전 시간대는 지우고, 예약이 있는 것은 날짜만 살려 '이전 시간대'로 남김
    delete from public.slots s where not exists (select 1 from public.reservations r where r.slot_id = s.id);
    alter table public.slots add column if not exists slot_date date;
    alter table public.slots add column if not exists period_id bigint references public.periods(id) on delete restrict;
    update public.slots
       set slot_date = (starts_at at time zone 'Asia/Seoul')::date,
           note = to_char(starts_at at time zone 'Asia/Seoul', 'HH24:MI') || '~'
               || to_char(ends_at at time zone 'Asia/Seoul', 'HH24:MI') || ' (이전 시간대)';
    alter table public.slots alter column slot_date set not null;
    alter table public.slots drop column starts_at;
    alter table public.slots drop column ends_at;
  end if;
end $$;

alter table public.reservations alter column student_id drop not null;
alter table public.reservations add column if not exists guest_student_no text not null default '';
alter table public.reservations add column if not exists guest_name text not null default '';
alter table public.reservations add column if not exists source text not null default 'online';
alter table public.reservations alter column purpose set default '';

alter table public.settings add column if not exists close_before_days int not null default 1
  check (close_before_days between 0 and 30);
alter table public.settings drop column if exists close_before_hours;

-- 예약 규칙 (다시 실행해도 같은 결과가 되도록 지우고 다시 만듦)
alter table public.reservations drop constraint if exists reservations_status_check;
alter table public.reservations add constraint reservations_status_check
  check (status in ('pending', 'approved', 'completed', 'no_show'));
alter table public.reservations drop constraint if exists reservations_purpose_check;
alter table public.reservations add constraint reservations_purpose_check check (char_length(purpose) <= 2000);
alter table public.reservations drop constraint if exists reservations_source_check;
alter table public.reservations add constraint reservations_source_check check (source in ('online', 'walkin'));
alter table public.reservations drop constraint if exists reservations_who_check;
alter table public.reservations add constraint reservations_who_check
  check (student_id is not null or char_length(guest_name) > 0 or char_length(guest_student_no) > 0);

create index if not exists slots_date_idx on public.slots (slot_date);
-- 같은 날 같은 교시는 하나만
create unique index if not exists slots_date_period_unique on public.slots (slot_date, period_id);
create index if not exists reservations_slot_idx    on public.reservations (slot_id);
create index if not exists reservations_student_idx on public.reservations (student_id);
-- 같은 학생이 같은 시간대에 '살아있는' 예약을 두 개 가질 수 없음
create unique index if not exists reservations_active_unique
  on public.reservations (slot_id, student_id)
  where status in ('pending', 'approved');

-- ---------------------------------------------------------------------
-- 2. 도우미 함수
-- ---------------------------------------------------------------------

-- 현재 로그인 사용자가 관리자인가?
create or replace function public.is_admin()
returns boolean
language sql stable security definer set search_path = public
as $$
  select exists (select 1 from public.profiles where id = auth.uid() and role = 'admin');
$$;

-- 회원가입 시 auth.users → profiles 자동 생성
create or replace function public.handle_new_user()
returns trigger
language plpgsql security definer set search_path = public
as $$
begin
  insert into public.profiles (id, student_no, name)
  values (
    new.id,
    coalesce(new.raw_user_meta_data->>'student_no', split_part(new.email, '@', 1)),
    coalesce(new.raw_user_meta_data->>'name', '')
  );
  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- updated_at 자동 갱신
create or replace function public.touch_updated_at()
returns trigger language plpgsql as $$
begin
  new.updated_at := now();
  return new;
end;
$$;
drop trigger if exists reservations_touch on public.reservations;
create trigger reservations_touch before update on public.reservations
  for each row execute function public.touch_updated_at();
drop trigger if exists visit_logs_touch on public.visit_logs;
create trigger visit_logs_touch before update on public.visit_logs
  for each row execute function public.touch_updated_at();

-- ---------------------------------------------------------------------
-- 3. 비즈니스 로직 함수 (RPC)
-- ---------------------------------------------------------------------

-- 오늘 날짜 (서울 기준)
create or replace function public.kst_today()
returns date language sql stable as $$ select (now() at time zone 'Asia/Seoul')::date $$;

-- 기간 내 시간대 + 남은 자리 (학생은 다른 학생의 예약 내용을 볼 수 없으므로 개수만 제공)
create or replace function public.slot_availability(p_from date, p_to date)
returns table (
  id bigint, slot_date date, period_id bigint, period_name text, sort_order int,
  capacity int, booked int, is_closed boolean, is_bookable boolean, note text, my_reserved boolean
)
language sql stable security definer set search_path = public
as $$
  select
    s.id, s.slot_date, s.period_id,
    coalesce(p.name, s.note) as period_name,
    coalesce(p.sort_order, 999) as sort_order,
    s.capacity,
    coalesce(r.cnt, 0)::int as booked,
    s.is_closed,
    (not s.is_closed
      and s.period_id is not null
      and coalesce(r.cnt, 0) < s.capacity
      and s.slot_date >= public.kst_today() + st.close_before_days) as is_bookable,
    s.note,
    coalesce(r.mine, false) as my_reserved
  from public.slots s
  left join public.periods p on p.id = s.period_id
  cross join public.settings st
  left join lateral (
    select count(*) as cnt, bool_or(x.student_id = auth.uid()) as mine
    from public.reservations x
    where x.slot_id = s.id and x.status in ('pending', 'approved')
  ) r on true
  where auth.uid() is not null
    and s.slot_date between p_from and p_to
  order by s.slot_date, coalesce(p.sort_order, 999), s.id;
$$;

-- 예약 신청: 마감/정원/자동마감 검사를 한 트랜잭션에서 처리 (동시 신청에도 정원 초과 없음)
create or replace function public.book_slot(p_slot_id bigint, p_type_id bigint, p_method text, p_purpose text)
returns bigint
language plpgsql security definer set search_path = public
as $$
declare
  v_slot  public.slots%rowtype;
  v_days  int;
  v_count int;
  v_id    bigint;
begin
  if auth.uid() is null then
    raise exception '로그인이 필요합니다.';
  end if;
  if char_length(trim(coalesce(p_purpose, ''))) = 0 then
    raise exception '상담 목적을 입력하세요.';
  end if;

  -- 시간대 행 잠금: 동시에 들어온 신청은 여기서 순서대로 처리됨
  select * into v_slot from public.slots where id = p_slot_id for update;
  if not found or v_slot.period_id is null then
    raise exception '존재하지 않는 시간대입니다.';
  end if;

  select close_before_days into v_days from public.settings where id = 1;

  if v_slot.is_closed then
    raise exception '마감된 시간대입니다.';
  end if;
  if v_slot.slot_date < public.kst_today() + v_days then
    raise exception '예약 가능 기간이 지났습니다.';
  end if;
  if not exists (select 1 from public.counseling_types where id = p_type_id and is_active) then
    raise exception '선택할 수 없는 상담 유형입니다.';
  end if;
  if exists (select 1 from public.reservations
             where slot_id = p_slot_id and student_id = auth.uid() and status in ('pending', 'approved')) then
    raise exception '이미 이 시간대에 신청했습니다.';
  end if;

  select count(*) into v_count from public.reservations
  where slot_id = p_slot_id and status in ('pending', 'approved');
  if v_count >= v_slot.capacity then
    raise exception '정원이 마감되었습니다.';
  end if;

  insert into public.reservations (slot_id, student_id, type_id, method, purpose)
  values (p_slot_id, auth.uid(), p_type_id, p_method, trim(p_purpose))
  returning id into v_id;

  return v_id;
end;
$$;

-- 학생 본인 예약 취소 (상담일 전까지, 대기/확정만). 취소하면 기록을 지움.
create or replace function public.cancel_my_reservation(p_id bigint)
returns void
language plpgsql security definer set search_path = public
as $$
begin
  delete from public.reservations r
  using public.slots s
  where r.id = p_id
    and r.slot_id = s.id
    and r.student_id = auth.uid()
    and r.status in ('pending', 'approved')
    and s.slot_date >= public.kst_today();
  if not found then
    raise exception '취소할 수 없는 예약입니다.';
  end if;
end;
$$;

-- 관리자: 기간 × 요일 × 교시로 시간대 일괄 생성. 이미 있는 날짜·교시는 건너뜀.
create or replace function public.generate_slots(
  p_start_date date, p_end_date date, p_weekdays int[],   -- 0=일 ... 6=토
  p_period_ids bigint[], p_capacity int, p_note text default ''
)
returns int
language plpgsql security definer set search_path = public
as $$
declare
  v_made int;
begin
  if not public.is_admin() then
    raise exception '관리자만 사용할 수 있습니다.';
  end if;
  if p_end_date < p_start_date or p_end_date - p_start_date > 366 then
    raise exception '기간이 올바르지 않습니다 (최대 1년).';
  end if;
  if p_capacity < 1 or p_capacity > 100 then
    raise exception '정원은 1~100명이어야 합니다.';
  end if;

  insert into public.slots (slot_date, period_id, capacity, note)
  select d::date, p.id, p_capacity, coalesce(p_note, '')
  from generate_series(p_start_date, p_end_date, interval '1 day') d
  join public.periods p on p.id = any (p_period_ids)
  where extract(dow from d)::int = any (p_weekdays)
  on conflict (slot_date, period_id) do nothing;
  get diagnostics v_made = row_count;
  return v_made;
end;
$$;

-- (내부용) 날짜·교시의 시간대를 찾고, 없으면 정원 1명으로 만든 뒤 잠가서 돌려줌
create or replace function public.ensure_slot(p_date date, p_period_id bigint)
returns public.slots
language plpgsql security definer set search_path = public
as $$
declare
  v_slot public.slots%rowtype;
begin
  if not exists (select 1 from public.periods where id = p_period_id) then
    raise exception '교시를 선택하세요.';
  end if;
  insert into public.slots (slot_date, period_id) values (p_date, p_period_id)
  on conflict (slot_date, period_id) do nothing;
  select * into v_slot from public.slots
  where slot_date = p_date and period_id = p_period_id for update;
  return v_slot;
end;
$$;

-- (내부용) 시간대에 대기·확정 자리가 남았는지, 같은 학생이 이미 있는지 검사
create or replace function public.check_seat(p_slot public.slots, p_student uuid, p_except bigint default null)
returns void
language plpgsql security definer set search_path = public
as $$
begin
  if p_student is not null and exists (
       select 1 from public.reservations
       where slot_id = p_slot.id and student_id = p_student
         and status in ('pending', 'approved') and id is distinct from p_except) then
    raise exception '이 학생은 이미 그 교시에 등록되어 있습니다.';
  end if;
  if (select count(*) from public.reservations
      where slot_id = p_slot.id and status in ('pending', 'approved')
        and id is distinct from p_except) >= p_slot.capacity then
    raise exception '그 교시는 정원이 찼습니다. 시간대 관리에서 정원을 늘려 주세요.';
  end if;
end;
$$;

-- 관리자: 직접 방문하는 학생 등록 (가입하지 않은 학생도 학번·이름으로 등록 가능)
create or replace function public.admin_add_walkin(
  p_date date, p_period_id bigint, p_student_no text, p_name text,
  p_type_id bigint, p_purpose text, p_status text
)
returns bigint
language plpgsql security definer set search_path = public
as $$
declare
  v_slot    public.slots%rowtype;
  v_student uuid;
  v_no      text := trim(coalesce(p_student_no, ''));
  v_name    text := trim(coalesce(p_name, ''));
  v_id      bigint;
begin
  if not public.is_admin() then
    raise exception '관리자만 사용할 수 있습니다.';
  end if;
  if p_status not in ('approved', 'completed') then
    raise exception '상태가 올바르지 않습니다.';
  end if;
  if v_no = '' and v_name = '' then
    raise exception '학번이나 이름을 입력하세요.';
  end if;
  if not exists (select 1 from public.counseling_types where id = p_type_id) then
    raise exception '상담 유형을 선택하세요.';
  end if;

  if v_no <> '' then
    select id into v_student from public.profiles where student_no = lower(v_no) and role = 'student';
  end if;

  v_slot := public.ensure_slot(p_date, p_period_id);
  if p_status = 'approved' then
    perform public.check_seat(v_slot, v_student);
  end if;

  insert into public.reservations
    (slot_id, student_id, guest_student_no, guest_name, type_id, method, purpose, status, source)
  values
    (v_slot.id, v_student,
     case when v_student is null then v_no else '' end,
     case when v_student is null then v_name else '' end,
     p_type_id, '대면', left(trim(coalesce(p_purpose, '')), 2000), p_status, 'walkin')
  returning id into v_id;
  return v_id;
end;
$$;

-- 관리자: 예약을 다른 날짜·교시로 옮김
create or replace function public.admin_move_reservation(p_id bigint, p_date date, p_period_id bigint)
returns void
language plpgsql security definer set search_path = public
as $$
declare
  v_res  public.reservations%rowtype;
  v_slot public.slots%rowtype;
begin
  if not public.is_admin() then
    raise exception '관리자만 사용할 수 있습니다.';
  end if;
  select * into v_res from public.reservations where id = p_id for update;
  if not found then
    raise exception '예약을 찾을 수 없습니다.';
  end if;

  v_slot := public.ensure_slot(p_date, p_period_id);
  if v_slot.id = v_res.slot_id then
    raise exception '지금과 같은 날짜·교시입니다.';
  end if;
  if v_res.status in ('pending', 'approved') then
    perform public.check_seat(v_slot, v_res.student_id, v_res.id);
  end if;

  update public.reservations set slot_id = v_slot.id where id = p_id;
end;
$$;

-- ---------------------------------------------------------------------
-- 4. 권한 & RLS (행 단위 보안)
-- ---------------------------------------------------------------------
-- 테이블 권한을 명시 (실제 접근 범위는 아래 RLS 정책이 다시 제한함)
grant usage on schema public to anon, authenticated;
grant select on public.profiles, public.counseling_types, public.periods, public.slots,
                public.reservations, public.settings to authenticated;
grant insert, update, delete on public.counseling_types, public.periods, public.slots to authenticated;
grant select, insert, update, delete on public.visit_logs to authenticated;
grant update, delete on public.reservations to authenticated;
grant update on public.settings to authenticated;
grant usage on all sequences in schema public to authenticated;
-- 서버 전용 관리 키(service_role): 관리자 계정 생성 스크립트 등에서 사용
grant usage on schema public to service_role;
grant all on all tables in schema public to service_role;
grant usage on all sequences in schema public to service_role;

alter table public.profiles         enable row level security;
alter table public.counseling_types enable row level security;
alter table public.periods          enable row level security;
alter table public.slots            enable row level security;
alter table public.reservations     enable row level security;
alter table public.settings         enable row level security;
alter table public.visit_logs       enable row level security;

-- profiles: 본인 또는 관리자만 조회. 학생은 이름만 수정 가능(역할 변경 불가)
drop policy if exists profiles_select on public.profiles;
create policy profiles_select on public.profiles for select to authenticated
  using (id = auth.uid() or public.is_admin());
drop policy if exists profiles_update on public.profiles;
create policy profiles_update on public.profiles for update to authenticated
  using (id = auth.uid() or public.is_admin())
  with check (id = auth.uid() or public.is_admin());
revoke insert, update, delete on public.profiles from anon, authenticated;
grant update (name) on public.profiles to authenticated;

-- counseling_types: 로그인 사용자 조회, 관리자만 수정
drop policy if exists types_select on public.counseling_types;
create policy types_select on public.counseling_types for select to authenticated using (true);
drop policy if exists types_admin on public.counseling_types;
create policy types_admin on public.counseling_types for all to authenticated
  using (public.is_admin()) with check (public.is_admin());

-- periods: 로그인 사용자 조회, 관리자만 수정
drop policy if exists periods_select on public.periods;
create policy periods_select on public.periods for select to authenticated using (true);
drop policy if exists periods_admin on public.periods;
create policy periods_admin on public.periods for all to authenticated
  using (public.is_admin()) with check (public.is_admin());

-- slots: 로그인 사용자 조회, 관리자만 수정
drop policy if exists slots_select on public.slots;
create policy slots_select on public.slots for select to authenticated using (true);
drop policy if exists slots_admin on public.slots;
create policy slots_admin on public.slots for all to authenticated
  using (public.is_admin()) with check (public.is_admin());

-- reservations: 본인 것 조회, 관리자는 전체 조회/수정/삭제. 신청·취소·방문등록·이동은 위 함수로만.
drop policy if exists reservations_select on public.reservations;
create policy reservations_select on public.reservations for select to authenticated
  using (student_id = auth.uid() or public.is_admin());
drop policy if exists reservations_admin on public.reservations;
create policy reservations_admin on public.reservations for update to authenticated
  using (public.is_admin()) with check (public.is_admin());
drop policy if exists reservations_admin_delete on public.reservations;
create policy reservations_admin_delete on public.reservations for delete to authenticated
  using (public.is_admin());
revoke insert on public.reservations from anon, authenticated;

-- settings: 로그인 사용자 조회, 관리자 수정
drop policy if exists settings_select on public.settings;
create policy settings_select on public.settings for select to authenticated using (true);
drop policy if exists settings_admin on public.settings;
create policy settings_admin on public.settings for update to authenticated
  using (public.is_admin()) with check (public.is_admin());

-- visit_logs: 관리자만 조회·작성·수정·삭제
drop policy if exists visit_logs_admin on public.visit_logs;
create policy visit_logs_admin on public.visit_logs for all to authenticated
  using (public.is_admin()) with check (public.is_admin());

-- 함수 실행 권한: 비로그인(anon)은 사용 불가, 내부용 함수는 직접 호출 불가
revoke execute on function public.slot_availability(date, date) from public, anon;
revoke execute on function public.book_slot(bigint, bigint, text, text) from public, anon;
revoke execute on function public.cancel_my_reservation(bigint) from public, anon;
revoke execute on function public.generate_slots(date, date, int[], bigint[], int, text) from public, anon;
revoke execute on function public.ensure_slot(date, bigint) from public, anon, authenticated;
revoke execute on function public.check_seat(public.slots, uuid, bigint) from public, anon, authenticated;
revoke execute on function public.admin_add_walkin(date, bigint, text, text, bigint, text, text) from public, anon;
revoke execute on function public.admin_move_reservation(bigint, date, bigint) from public, anon;
grant execute on function public.slot_availability(date, date) to authenticated;
grant execute on function public.book_slot(bigint, bigint, text, text) to authenticated;
grant execute on function public.cancel_my_reservation(bigint) to authenticated;
grant execute on function public.generate_slots(date, date, int[], bigint[], int, text) to authenticated;
grant execute on function public.admin_add_walkin(date, bigint, text, text, bigint, text, text) to authenticated;
grant execute on function public.admin_move_reservation(bigint, date, bigint) to authenticated;

-- 슬립 방지 핑용: 비로그인도 호출 가능한 가벼운 함수 (데이터 노출 없음)
create or replace function public.ping()
returns text language sql stable as $$ select 'ok'::text $$;
grant execute on function public.ping() to anon, authenticated;

-- 보조 함수도 비로그인 사용자는 호출하지 못하게 (RLS 정책 평가에는 authenticated 권한으로 쓰임)
revoke execute on function public.is_admin() from public, anon;
revoke execute on function public.kst_today() from public, anon;
grant execute on function public.is_admin() to authenticated;
grant execute on function public.kst_today() to authenticated;
