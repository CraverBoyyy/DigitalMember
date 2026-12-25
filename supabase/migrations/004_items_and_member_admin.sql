-- ของแลกเป็นชิ้น + แก้ไขแต้มโดยเจ้าของร้าน (รันหลัง 001-003) รันซ้ำได้
create table if not exists public.item_rewards (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  points_cost int not null check (points_cost >= 0),
  active boolean not null default true,
  created_at timestamptz not null default now()
);

-- ของที่สมาชิกแลกเก็บไว้ (stack)
create table if not exists public.member_items (
  member_id uuid not null references public.members(id) on delete cascade,
  item_id uuid not null references public.item_rewards(id),
  quantity int not null check (quantity >= 0),
  primary key (member_id, item_id)
);

create table if not exists public.item_logs (
  id uuid primary key default gen_random_uuid(),
  member_id uuid not null references public.members(id) on delete cascade,
  item_id uuid not null references public.item_rewards(id),
  action text not null check (action in ('redeem', 'use')),
  quantity int not null check (quantity > 0),
  points_used int not null default 0,
  bill_amount numeric(10,2),
  created_at timestamptz not null default now()
);
create index if not exists item_logs_member_idx on public.item_logs (member_id, created_at desc);

create table if not exists public.point_adjustments (
  id uuid primary key default gen_random_uuid(),
  member_id uuid not null references public.members(id) on delete cascade,
  delta int not null,
  balance_after int not null,
  reason text not null,
  created_at timestamptz not null default now()
);

alter table public.item_rewards enable row level security;
alter table public.member_items enable row level security;
alter table public.item_logs enable row level security;
alter table public.point_adjustments enable row level security;

create or replace function public.redeem_item(p_member_id uuid, p_item_id uuid, p_qty int)
returns void language plpgsql set search_path = public as $$
declare v_cost int; v_points int;
begin
  if p_qty is null or p_qty < 1 then raise exception 'bad_quantity'; end if;
  select points_cost * p_qty into v_cost from item_rewards where id = p_item_id and active;
  if not found then raise exception 'item_not_available'; end if;
  select total_points into v_points from members where id = p_member_id for update;
  if not found then raise exception 'member_not_found'; end if;
  if v_points < v_cost then raise exception 'not_enough_points'; end if;
  update members set total_points = total_points - v_cost where id = p_member_id;
  insert into member_items values (p_member_id, p_item_id, p_qty)
    on conflict (member_id, item_id) do update set quantity = member_items.quantity + excluded.quantity;
  insert into item_logs (member_id, item_id, action, quantity, points_used)
    values (p_member_id, p_item_id, 'redeem', p_qty, v_cost);
end $$;

create or replace function public.use_item(p_member_id uuid, p_item_id uuid, p_qty int, p_bill numeric default null)
returns void language plpgsql set search_path = public as $$
begin
  if p_qty is null or p_qty < 1 then raise exception 'bad_quantity'; end if;
  update member_items set quantity = quantity - p_qty
    where member_id = p_member_id and item_id = p_item_id and quantity >= p_qty;
  if not found then raise exception 'not_enough_items'; end if;
  insert into item_logs (member_id, item_id, action, quantity, bill_amount)
    values (p_member_id, p_item_id, 'use', p_qty, p_bill);
end $$;

-- บันทึกการขายและตัดของใน transaction เดียว: ถ้าของไม่พอ การขายจะไม่ถูกบันทึก
create or replace function public.record_sale_with_item(
  p_member_id uuid, p_points int, p_bill numeric, p_card_percent int,
  p_note text, p_reward_id uuid, p_thresholds int[], p_item_id uuid, p_qty int
) returns jsonb language plpgsql set search_path = public as $$
declare v_result jsonb;
begin
  v_result := to_jsonb(record_sale(
    p_member_id => p_member_id, p_points => p_points, p_bill => p_bill,
    p_card_percent => p_card_percent, p_note => p_note,
    p_reward_id => p_reward_id, p_thresholds => p_thresholds));
  perform use_item(p_member_id, p_item_id, p_qty, (v_result->>'paid')::numeric);
  return v_result;
end $$;

create or replace function public.adjust_points(p_member_id uuid, p_delta int, p_reason text)
returns int language plpgsql set search_path = public as $$
declare v_balance int;
begin
  update members set total_points = total_points + p_delta, updated_at = now()
    where id = p_member_id and total_points + p_delta >= 0
    returning total_points into v_balance;
  if not found then raise exception 'not_enough_points'; end if;
  insert into point_adjustments (member_id, delta, balance_after, reason)
    values (p_member_id, p_delta, v_balance, p_reason);
  return v_balance;
end $$;

revoke execute on function public.redeem_item(uuid, uuid, int) from public, anon, authenticated;
revoke execute on function public.use_item(uuid, uuid, int, numeric) from public, anon, authenticated;
revoke execute on function public.record_sale_with_item(uuid, int, numeric, int, text, uuid, int[], uuid, int) from public, anon, authenticated;
revoke execute on function public.adjust_points(uuid, int, text) from public, anon, authenticated;
grant execute on function public.redeem_item(uuid, uuid, int) to service_role;
grant execute on function public.use_item(uuid, uuid, int, numeric) to service_role;
grant execute on function public.record_sale_with_item(uuid, int, numeric, int, text, uuid, int[], uuid, int) to service_role;
grant execute on function public.adjust_points(uuid, int, text) to service_role;
