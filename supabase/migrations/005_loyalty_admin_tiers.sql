-- กำหนดระดับโดยแอดมิน + สิทธิประโยชน์แต่ละระดับ + ลบสมาชิก (รันหลัง 001-004) รันซ้ำได้
create table if not exists public.member_tier_overrides (
  member_id uuid primary key references public.members(id) on delete cascade,
  tier int not null check (tier between 0 and 4),
  expires_on date,
  updated_at timestamptz not null default now()
);
create table if not exists public.tier_benefits (
  tier int primary key check (tier between 0 and 4),
  benefits text not null default ''
);
alter table public.member_tier_overrides enable row level security;
alter table public.tier_benefits enable row level security;

-- ครอบฟังก์ชัน member_tiers เดิม เพื่อให้ส่วนลดและ Reward ใช้ระดับที่แอดมินตั้งด้วย
do $$ begin
  if to_regprocedure('public.member_tiers_auto(uuid[], integer[])') is null then
    if to_regprocedure('public.member_tiers(uuid[], integer[])') is null then
      raise exception 'ไม่พบฟังก์ชัน member_tiers: ต้องรัน 002_spend_tiers.sql ก่อน';
    end if;
    alter function public.member_tiers(uuid[], integer[]) rename to member_tiers_auto;
  end if;
end $$;

create or replace function public.member_tiers(p_member_ids uuid[], p_thresholds int[])
returns table (member_id uuid, start_tier int, tier int, year_spend numeric)
language sql stable set search_path = public as $$
  select a.member_id::uuid,
         coalesce(o.tier, a.start_tier)::int,
         coalesce(o.tier, a.tier)::int,
         a.year_spend::numeric
  from member_tiers_auto(p_member_ids, p_thresholds) a
  left join member_tier_overrides o
    on o.member_id = a.member_id
   and (o.expires_on is null or o.expires_on >= (now() at time zone 'Asia/Bangkok')::date);
$$;

-- ลบสมาชิกพร้อมข้อมูลในทุกตารางที่อ้างถึง members โดยตรง
create or replace function public.delete_member(p_member_id uuid)
returns void language plpgsql set search_path = public as $$
declare r record;
begin
  for r in
    select c.conrelid::regclass as tbl, a.attname as col
    from pg_constraint c
    join pg_attribute a on a.attrelid = c.conrelid and a.attnum = c.conkey[1]
    where c.contype = 'f' and c.confrelid = 'public.members'::regclass and array_length(c.conkey, 1) = 1
  loop
    execute format('delete from %s where %I = $1', r.tbl, r.col) using p_member_id;
  end loop;
  delete from members where id = p_member_id;
  if not found then raise exception 'member_not_found'; end if;
end $$;

revoke execute on function public.member_tiers(uuid[], integer[]) from public, anon, authenticated;
revoke execute on function public.delete_member(uuid) from public, anon, authenticated;
grant execute on function public.member_tiers(uuid[], integer[]) to service_role;
grant execute on function public.delete_member(uuid) to service_role;
