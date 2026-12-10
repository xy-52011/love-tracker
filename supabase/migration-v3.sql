-- ============================================================
-- 情侣时光 · 管理员 + 全屏公告 迁移脚本 v3（必须执行一次）
-- 用法：Supabase Dashboard -> SQL Editor -> 粘贴全部 -> Run
-- 可重复执行（幂等）
-- ============================================================

-- ---------- 1. profiles 表加 is_admin 字段 ----------
alter table public.profiles add column if not exists is_admin boolean not null default false;

-- ---------- 2. 公告表 ----------
create table if not exists public.announcements (
  id uuid primary key default uuid_generate_v4(),
  title text not null,
  content text not null,
  active boolean not null default true,
  created_at timestamptz default now(),
  updated_at timestamptz default now()
);

-- ---------- 3. 公告表 RLS ----------
alter table public.announcements enable row level security;

drop policy if exists "announcements read all" on public.announcements;
create policy "announcements read all" on public.announcements for select using (true);

drop policy if exists "announcements insert admin" on public.announcements;
create policy "announcements insert admin" on public.announcements for insert
with check (exists (select 1 from public.profiles where id = auth.uid() and is_admin = true));

drop policy if exists "announcements update admin" on public.announcements;
create policy "announcements update admin" on public.announcements for update
using (exists (select 1 from public.profiles where id = auth.uid() and is_admin = true));

drop policy if exists "announcements delete admin" on public.announcements;
create policy "announcements delete admin" on public.announcements for delete
using (exists (select 1 from public.profiles where id = auth.uid() and is_admin = true));

-- ---------- 4. 管理员统计 RPC（情侣数/用户数/日记数）----------
create or replace function public.get_admin_stats()
returns json
language plpgsql
security definer
set search_path = public
as $$
declare
  v_uid uuid := auth.uid();
  v_is_admin boolean;
  v_couples bigint;
  v_users bigint;
  v_memories bigint;
  v_announcements bigint;
begin
  if v_uid is null then raise exception '请先登录'; end if;

  select is_admin into v_is_admin from public.profiles where id = v_uid;
  if v_is_admin is not true then
    raise exception '无管理员权限';
  end if;

  select count(*) into v_couples from public.couples;
  select count(*) into v_users from public.profiles;
  select count(*) into v_memories from public.memories;
  select count(*) into v_announcements from public.announcements;

  return json_build_object(
    'couples', v_couples,
    'users', v_users,
    'memories', v_memories,
    'announcements', v_announcements
  );
end;
$$;

-- ---------- 5. 让公告表支持实时 ----------
do $$
begin
  alter publication supabase_realtime add table public.announcements;
exception
  when duplicate_object then null;
  when undefined_object then null;
end $$;

-- ============================================================
-- 6. 如何把某个账号设为管理员？
-- 把下面这行的 '你的邮箱@example.com' 改成你的登录邮箱，单独执行一次：
--
--   update public.profiles p
--   set is_admin = true
--   from auth.users u
--   where u.id = p.id and u.email = '你的邮箱@example.com';
--
-- 执行后，该账号刷新即可看到「管理员」入口
-- ============================================================
