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
  phone       text not null default '',
  role        text not null default 'student' check (role in ('student', 'admin')),
  created_at  timestamptz not null default now()
);

-- 상담 유형 (관리자가 수정 가능)
create table if not exists public.counseling_types (
  id          bigint generated always as identity primary key,
  name        text not null,
  sort_order  int  not null default 0,
  is_active   boolean not null default true,   -- 삭제 대신 숨김 (과거 예약 보존)
  created_at  timestamptz not null default now()
);

-- 상담 시간대
create table if not exists public.slots (
  id          bigint generated always as identity primary key,
  starts_at   timestamptz not null,
  ends_at     timestamptz not null,
  capacity    int not null default 1 check (capacity >= 1),
  is_closed   boolean not null default false,  -- 관리자 수동 마감
  note        text not null default '',
  created_at  timestamptz not null default now(),
  check (ends_at > starts_at)
);
create index if not exists slots_starts_at_idx on public.slots (starts_at);

-- 예약
create table if not exists public.reservations (
  id          bigint generated always as identity primary key,
  slot_id     bigint not null references public.slots(id) on delete restrict,
  student_id  uuid   not null references public.profiles(id) on delete cascade,
  type_id     bigint not null references public.counseling_types(id),
  method      text   not null check (method in ('대면', '전화', '온라인')),
  purpose     text   not null check (char_length(purpose) between 1 and 2000),
  status      text   not null default 'pending'
              check (status in ('pending', 'approved', 'rejected', 'cancelled', 'completed', 'no_show')),
  admin_memo  text   not null default '',
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now()
);
create index if not exists reservations_slot_idx    on public.reservations (slot_id);
create index if not exists reservations_student_idx on public.reservations (student_id);
-- 같은 학생이 같은 시간대에 '살아있는' 예약을 두 개 가질 수 없음 (취소 후 재신청은 허용)
create unique index if not exists reservations_active_unique
  on public.reservations (slot_id, student_id)
  where status in ('pending', 'approved');

-- 전체 설정 (단일 행)
create table if not exists public.settings (
  id                   int primary key default 1 check (id = 1),
  close_before_hours   int  not null default 24 check (close_before_hours >= 0), -- 상담 시작 N시간 전 자동 마감
  notice               text not null default '상담을 원하는 시간을 선택해 신청해 주세요. 관리자가 승인하면 예약이 확정됩니다.',
  updated_at           timestamptz not null default now()
);
insert into public.settings (id) values (1) on conflict (id) do nothing;

-- 기본 상담 유형 (처음 한 번만)
insert into public.counseling_types (name, sort_order)
select v.name, v.ord
from (values ('진로', 1), ('학업', 2), ('교우관계', 3), ('심리·정서', 4), ('기타', 5)) as v(name, ord)
where not exists (select 1 from public.counseling_types);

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
  insert into public.profiles (id, student_no, name, phone)
  values (
    new.id,
    coalesce(new.raw_user_meta_data->>'student_no', split_part(new.email, '@', 1)),
    coalesce(new.raw_user_meta_data->>'name', ''),
    coalesce(new.raw_user_meta_data->>'phone', '')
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

-- ---------------------------------------------------------------------
-- 3. 비즈니스 로직 함수 (RPC)
-- ---------------------------------------------------------------------

-- 기간 내 시간대 + 남은 자리 (학생은 다른 학생의 예약 내용을 볼 수 없으므로 개수만 제공)
create or replace function public.slot_availability(p_from timestamptz, p_to timestamptz)
returns table (
  id bigint, starts_at timestamptz, ends_at timestamptz, capacity int,
  booked int, is_closed boolean, is_bookable boolean, note text, my_reserved boolean
)
language sql stable security definer set search_path = public
as $$
  select
    s.id, s.starts_at, s.ends_at, s.capacity,
    coalesce(r.cnt, 0)::int as booked,
    s.is_closed,
    (not s.is_closed
      and coalesce(r.cnt, 0) < s.capacity
      and s.starts_at - make_interval(hours => st.close_before_hours) > now()) as is_bookable,
    s.note,
    coalesce(r.mine, false) as my_reserved
  from public.slots s
  cross join public.settings st
  left join lateral (
    select count(*) as cnt, bool_or(x.student_id = auth.uid()) as mine
    from public.reservations x
    where x.slot_id = s.id and x.status in ('pending', 'approved')
  ) r on true
  where auth.uid() is not null
    and s.starts_at >= p_from and s.starts_at < p_to
  order by s.starts_at;
$$;

-- 예약 신청: 마감/정원/자동마감 검사를 한 트랜잭션에서 처리 (동시 신청에도 정원 초과 없음)
create or replace function public.book_slot(p_slot_id bigint, p_type_id bigint, p_method text, p_purpose text)
returns bigint
language plpgsql security definer set search_path = public
as $$
declare
  v_slot  public.slots%rowtype;
  v_hours int;
  v_count int;
  v_id    bigint;
begin
  if auth.uid() is null then
    raise exception '로그인이 필요합니다.';
  end if;

  -- 시간대 행 잠금: 동시에 들어온 신청은 여기서 순서대로 처리됨
  select * into v_slot from public.slots where id = p_slot_id for update;
  if not found then
    raise exception '존재하지 않는 시간대입니다.';
  end if;

  select close_before_hours into v_hours from public.settings where id = 1;

  if v_slot.is_closed then
    raise exception '마감된 시간대입니다.';
  end if;
  if v_slot.starts_at - make_interval(hours => v_hours) <= now() then
    raise exception '예약 가능 시간이 지났습니다.';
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

-- 학생 본인 예약 취소 (상담 시작 전, 대기/확정 상태만)
create or replace function public.cancel_my_reservation(p_id bigint)
returns void
language plpgsql security definer set search_path = public
as $$
begin
  update public.reservations r
  set status = 'cancelled'
  from public.slots s
  where r.id = p_id
    and r.slot_id = s.id
    and r.student_id = auth.uid()
    and r.status in ('pending', 'approved')
    and s.starts_at > now();
  if not found then
    raise exception '취소할 수 없는 예약입니다.';
  end if;
end;
$$;

-- 관리자: 반복 규칙으로 시간대 일괄 생성 (서울 시간 기준). 겹치는 기존 시간대는 건너뜀.
create or replace function public.generate_slots(
  p_start_date date, p_end_date date, p_weekdays int[],   -- 0=일 ... 6=토
  p_start_time time, p_end_time time,
  p_minutes int, p_capacity int, p_note text default ''
)
returns int
language plpgsql security definer set search_path = public
as $$
declare
  d        date;
  t        time;
  v_start  timestamptz;
  v_end    timestamptz;
  v_made   int := 0;
begin
  if not public.is_admin() then
    raise exception '관리자만 사용할 수 있습니다.';
  end if;
  if p_minutes < 5 or p_minutes > 480 then
    raise exception '상담 시간은 5~480분이어야 합니다.';
  end if;
  if p_end_date < p_start_date or p_end_date - p_start_date > 366 then
    raise exception '기간이 올바르지 않습니다 (최대 1년).';
  end if;

  d := p_start_date;
  while d <= p_end_date loop
    if extract(dow from d)::int = any (p_weekdays) then
      t := p_start_time;
      while t + make_interval(mins => p_minutes) <= p_end_time
            and t + make_interval(mins => p_minutes) > t loop   -- 자정 넘김 방지
        v_start := (d + t) at time zone 'Asia/Seoul';
        v_end   := v_start + make_interval(mins => p_minutes);
        if not exists (select 1 from public.slots
                       where starts_at < v_end and ends_at > v_start) then
          insert into public.slots (starts_at, ends_at, capacity, note)
          values (v_start, v_end, p_capacity, coalesce(p_note, ''));
          v_made := v_made + 1;
        end if;
        t := t + make_interval(mins => p_minutes);
      end loop;
    end if;
    d := d + 1;
  end loop;
  return v_made;
end;
$$;

-- ---------------------------------------------------------------------
-- 4. 권한 & RLS (행 단위 보안)
-- ---------------------------------------------------------------------
-- 테이블 권한을 명시 (실제 접근 범위는 아래 RLS 정책이 다시 제한함)
grant usage on schema public to anon, authenticated;
grant select on public.profiles, public.counseling_types, public.slots,
                public.reservations, public.settings to authenticated;
grant insert, update, delete on public.counseling_types, public.slots to authenticated;
grant update on public.reservations, public.settings to authenticated;
grant usage on all sequences in schema public to authenticated;
-- 서버 전용 관리 키(service_role): 관리자 계정 생성 스크립트 등에서 사용
grant usage on schema public to service_role;
grant all on all tables in schema public to service_role;
grant usage on all sequences in schema public to service_role;

alter table public.profiles         enable row level security;
alter table public.counseling_types enable row level security;
alter table public.slots            enable row level security;
alter table public.reservations     enable row level security;
alter table public.settings         enable row level security;

-- profiles: 본인 또는 관리자만 조회. 학생은 이름/연락처만 수정 가능(역할 변경 불가)
drop policy if exists profiles_select on public.profiles;
create policy profiles_select on public.profiles for select to authenticated
  using (id = auth.uid() or public.is_admin());
drop policy if exists profiles_update on public.profiles;
create policy profiles_update on public.profiles for update to authenticated
  using (id = auth.uid() or public.is_admin())
  with check (id = auth.uid() or public.is_admin());
revoke insert, update, delete on public.profiles from anon, authenticated;
grant update (name, phone) on public.profiles to authenticated;

-- counseling_types: 로그인 사용자 조회, 관리자만 수정
drop policy if exists types_select on public.counseling_types;
create policy types_select on public.counseling_types for select to authenticated using (true);
drop policy if exists types_admin on public.counseling_types;
create policy types_admin on public.counseling_types for all to authenticated
  using (public.is_admin()) with check (public.is_admin());

-- slots: 로그인 사용자 조회, 관리자만 수정
drop policy if exists slots_select on public.slots;
create policy slots_select on public.slots for select to authenticated using (true);
drop policy if exists slots_admin on public.slots;
create policy slots_admin on public.slots for all to authenticated
  using (public.is_admin()) with check (public.is_admin());

-- reservations: 본인 것 조회, 관리자는 전체 조회/수정. 신청·취소는 위 함수로만.
drop policy if exists reservations_select on public.reservations;
create policy reservations_select on public.reservations for select to authenticated
  using (student_id = auth.uid() or public.is_admin());
drop policy if exists reservations_admin on public.reservations;
create policy reservations_admin on public.reservations for update to authenticated
  using (public.is_admin()) with check (public.is_admin());
revoke insert, delete on public.reservations from anon, authenticated;

-- settings: 로그인 사용자 조회, 관리자 수정
drop policy if exists settings_select on public.settings;
create policy settings_select on public.settings for select to authenticated using (true);
drop policy if exists settings_admin on public.settings;
create policy settings_admin on public.settings for update to authenticated
  using (public.is_admin()) with check (public.is_admin());

-- 함수 실행 권한: 비로그인(anon)은 사용 불가
revoke execute on function public.slot_availability(timestamptz, timestamptz) from public, anon;
revoke execute on function public.book_slot(bigint, bigint, text, text) from public, anon;
revoke execute on function public.cancel_my_reservation(bigint) from public, anon;
revoke execute on function public.generate_slots(date, date, int[], time, time, int, int, text) from public, anon;
grant execute on function public.slot_availability(timestamptz, timestamptz) to authenticated;
grant execute on function public.book_slot(bigint, bigint, text, text) to authenticated;
grant execute on function public.cancel_my_reservation(bigint) to authenticated;
grant execute on function public.generate_slots(date, date, int[], time, time, int, int, text) to authenticated;

-- 슬립 방지 핑용: 비로그인도 호출 가능한 가벼운 함수 (데이터 노출 없음)
create or replace function public.ping()
returns text language sql stable as $$ select 'ok'::text $$;
grant execute on function public.ping() to anon, authenticated;
