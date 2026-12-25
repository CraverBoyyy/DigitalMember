-- ระดับสมาชิก + บัตรรายปี (รันหลังจากมีตาราง members และ point_logs แล้ว)
-- รันซ้ำได้ และไม่แก้ไขข้อมูลหรือฟังก์ชันเดิม

create table if not exists public.annual_passes (
  id                uuid primary key default gen_random_uuid(),
  member_id         uuid not null references public.members(id) on delete cascade,
  starts_at         timestamptz not null,
  ends_at           timestamptz not null check (ends_at > starts_at),
  amount_baht       numeric(10,2) not null,
  payment_ref       text not null unique,
  created_at        timestamptz not null default now()
);

-- สำหรับผู้ที่เคยรันไฟล์ฉบับก่อนหน้า
do $$ begin
  if exists (select 1 from information_schema.columns where table_schema = 'public'
             and table_name = 'annual_passes' and column_name = 'stripe_session_id') then
    alter table public.annual_passes rename column stripe_session_id to payment_ref;
  end if;
end $$;
drop function if exists public.activate_annual_pass(uuid, text, numeric, int);

create index if not exists annual_passes_member_idx on public.annual_passes (member_id, ends_at desc);
create index if not exists point_logs_member_created_idx on public.point_logs (member_id, created_at);

-- เปิด RLS โดยไม่มี policy: เข้าถึงได้เฉพาะ server ที่ใช้ service role
alter table public.annual_passes enable row level security;

-- แต้มที่ได้ในปีปฏิทินปัจจุบัน (เวลาไทย)
create or replace function public.members_year_points(p_member_ids uuid[])
returns table (member_id uuid, year_points bigint)
language sql stable set search_path = public as $$
  select l.member_id, sum(l.points_added)::bigint
  from point_logs l
  where l.member_id = any(p_member_ids)
    and l.created_at >= (date_trunc('year', now() at time zone 'Asia/Bangkok') at time zone 'Asia/Bangkok')
  group by l.member_id;
$$;

-- จำนวนสมาชิกในแต่ละระดับ p_thresholds เรียงจากน้อยไปมาก ตัวแรกต้องเป็น 0
create or replace function public.tier_member_counts(p_thresholds int[])
returns table (tier_index int, member_count bigint)
language sql stable set search_path = public as $$
  with totals as (
    select m.id, coalesce(sum(l.points_added), 0)::int as pts
    from members m
    left join point_logs l
      on l.member_id = m.id
     and l.created_at >= (date_trunc('year', now() at time zone 'Asia/Bangkok') at time zone 'Asia/Bangkok')
    group by m.id
  )
  select width_bucket(pts, p_thresholds) - 1, count(*)
  from totals
  group by 1;
$$;

-- เปิด/ต่ออายุบัตรรายปี: เรียกซ้ำด้วย เลขอ้างอิงเดิมจะไม่ได้อายุเพิ่ม
create or replace function public.activate_annual_pass(
  p_member_id uuid, p_payment_ref text, p_amount numeric, p_days int
) returns timestamptz
language plpgsql set search_path = public as $$
declare
  v_start timestamptz;
  v_end   timestamptz;
begin
  -- ล็อกสมาชิก กันการชำระสองรายการพร้อมกันคำนวณวันเริ่มซ้อนกัน
  perform 1 from members where id = p_member_id for update;
  if not found then
    raise exception 'member not found';
  end if;

  select ends_at into v_end from annual_passes where payment_ref = p_payment_ref;
  if found then
    return v_end;
  end if;

  select greatest(now(), coalesce(max(ends_at), now())) into v_start
  from annual_passes where member_id = p_member_id;
  v_end := v_start + make_interval(days => p_days);

  insert into annual_passes (member_id, starts_at, ends_at, amount_baht, payment_ref)
  values (p_member_id, v_start, v_end, p_amount, p_payment_ref);
  return v_end;
end;
$$;

revoke execute on function public.members_year_points(uuid[]) from public, anon, authenticated;
revoke execute on function public.tier_member_counts(int[]) from public, anon, authenticated;
revoke execute on function public.activate_annual_pass(uuid, text, numeric, int) from public, anon, authenticated;
grant execute on function public.members_year_points(uuid[]) to service_role;
grant execute on function public.tier_member_counts(int[]) to service_role;
grant execute on function public.activate_annual_pass(uuid, text, numeric, int) to service_role;
