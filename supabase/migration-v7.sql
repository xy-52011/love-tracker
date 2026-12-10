-- ============================================================
-- 情侣时光 · 迁移脚本 v7（必须执行一次）
-- 作用：
--   1. 自定义倒计时事件表 countdowns
--   2. profiles 加 location 字段（异地定位）
-- 用法：Supabase Dashboard -> SQL Editor -> 粘贴全部 -> Run
-- 可重复执行（幂等）
-- ============================================================

-- ---------- 1. 自定义倒计时事件表 ----------
create table if not exists public.countdowns (
  id uuid primary key default uuid_generate_v4(),
  couple_id uuid not null references public.couples(id) on delete cascade,
  created_by uuid not null references auth.users(id) on delete cascade,
  title text not null,
  target_date date not null,
  emoji text default '💕',
  is_recurring boolean default false,
  created_at timestamptz default now()
);

alter table public.countdowns enable row level security;

-- ---------- 2. countdowns RLS ----------
drop policy if exists "countdowns read" on public.countdowns;
create policy "countdowns read" on public.countdowns for select
using (auth.uid() = created_by);

drop policy if exists "countdowns insert" on public.countdowns;
create policy "countdowns insert" on public.countdowns for insert
with check (auth.uid() = created_by);

drop policy if exists "countdowns update" on public.countdowns;
create policy "countdowns update" on public.countdowns for update
using (auth.uid() = created_by);

drop policy if exists "countdowns delete" on public.countdowns;
create policy "countdowns delete" on public.countdowns for delete
using (auth.uid() = created_by);

-- ---------- 3. countdowns RPC（security definer，双方都能看）----------
create or replace function public.get_my_countdowns()
returns setof public.countdowns
language plpgsql
security definer
set search_path = public
stable
as $$
declare
  v_uid uuid := auth.uid();
  v_cid uuid;
begin
  if v_uid is null then return; end if;
  select couple_id into v_cid from public.profiles where id = v_uid;
  if v_cid is null then return; end if;
  return query
    select * from public.countdowns
    where couple_id = v_cid
    order by target_date asc;
end;
$$;

create or replace function public.add_countdown(
  p_title text,
  p_target_date date,
  p_emoji text default '💕',
  p_is_recurring boolean default false
)
returns public.countdowns
language plpgsql
security definer
set search_path = public
as $$
declare
  v_uid uuid := auth.uid();
  v_cid uuid;
  v_cd public.countdowns;
begin
  if v_uid is null then raise exception '请先登录'; end if;
  select couple_id into v_cid from public.profiles where id = v_uid;
  if v_cid is null then raise exception '还没有情侣空间'; end if;

  insert into public.countdowns(couple_id, created_by, title, target_date, emoji, is_recurring)
  values (v_cid, v_uid, p_title, p_target_date, p_emoji, p_is_recurring)
  returning * into v_cd;

  return v_cd;
end;
$$;

create or replace function public.delete_countdown(p_id uuid)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_uid uuid := auth.uid();
begin
  if v_uid is null then raise exception '请先登录'; end if;
  delete from public.countdowns where id = p_id and created_by = v_uid;
end;
$$;

-- ---------- 4. profiles 加 location 字段（异地定位）----------
alter table public.profiles add column if not exists location_city text;
alter table public.profiles add column if not exists location_lat double precision;
alter table public.profiles add column if not exists location_lng double precision;
alter table public.profiles add column if not exists location_updated_at timestamptz;

-- 更新自己的位置
create or replace function public.update_my_location(
  p_city text,
  p_lat double precision default null,
  p_lng double precision default null
)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_uid uuid := auth.uid();
begin
  if v_uid is null then raise exception '请先登录'; end if;
  update public.profiles
  set location_city = p_city,
      location_lat = p_lat,
      location_lng = p_lng,
      location_updated_at = now()
  where id = v_uid;
end;
$$;

-- 获取 TA 的位置
create or replace function public.get_partner_location()
returns json
language plpgsql
security definer
set search_path = public
stable
as $$
declare
  v_uid uuid := auth.uid();
  v_partner_id uuid;
  v_result json;
begin
  if v_uid is null then return null; end if;
  select partner_id into v_partner_id from public.profiles where id = v_uid;
  if v_partner_id is null then return null; end if;

  select json_build_object(
    'city', location_city,
    'lat', location_lat,
    'lng', location_lng,
    'updated_at', location_updated_at
  ) into v_result
  from public.profiles where id = v_partner_id;

  return v_result;
end;
$$;

-- ---------- 5. 让 countdowns 支持实时 ----------
do $$
begin
  alter publication supabase_realtime add table public.countdowns;
exception
  when duplicate_object then null;
  when undefined_object then null;
end $$;

-- ---------- 6. GRANT 权限 ----------
grant usage on schema public to anon, authenticated, service_role;
grant execute on all functions in schema public to anon, authenticated, service_role;
grant select, insert, update, delete on all tables in schema public to authenticated;
grant select on all tables in schema public to anon;
