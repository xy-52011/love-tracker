-- ============================================================
-- 情侣时光 · 迁移脚本 v4（必须执行一次）
-- 作用：
--   1. 修复 RLS 子查询访问 profiles 导致的 "permission denied for table profiles"
--   2. 新增聊天消息表 messages + 实时同步
-- 用法：Supabase Dashboard -> SQL Editor -> 粘贴全部 -> Run
-- 可重复执行（幂等）
-- ============================================================

-- ---------- 1. 归属判断 helper（security definer，绕过 profiles RLS）----------
create or replace function public.is_my_couple(p_couple_id uuid)
returns boolean
language sql
security definer
set search_path = public
stable
as $$
  select exists (
    select 1 from public.profiles
    where profiles.id = auth.uid() and profiles.couple_id = p_couple_id
  );
$$;

-- ---------- 2. 重写 couples 表 RLS（用 helper，避免子查询访问 profiles）----------
drop policy if exists "couples read own" on public.couples;
create policy "couples read own" on public.couples for select
using (public.is_my_couple(id));

drop policy if exists "couples update own" on public.couples;
create policy "couples update own" on public.couples for update
using (public.is_my_couple(id));

-- ---------- 3. 重写 memories 表 RLS ----------
drop policy if exists "memories read" on public.memories;
create policy "memories read" on public.memories for select
using (
  author_id = auth.uid()
  or (visibility = 'shared' and public.is_my_couple(couple_id))
);

drop policy if exists "memories insert" on public.memories;
create policy "memories insert" on public.memories for insert
with check (
  author_id = auth.uid() and public.is_my_couple(couple_id)
);

drop policy if exists "memories delete" on public.memories;
create policy "memories delete" on public.memories for delete
using (author_id = auth.uid());

-- ---------- 4. 聊天消息表 ----------
create table if not exists public.messages (
  id uuid primary key default uuid_generate_v4(),
  couple_id uuid not null references public.couples(id) on delete cascade,
  sender_id uuid not null references auth.users(id) on delete cascade,
  content text not null,
  created_at timestamptz default now()
);

alter table public.messages enable row level security;

drop policy if exists "messages read" on public.messages;
create policy "messages read" on public.messages for select
using (public.is_my_couple(couple_id));

drop policy if exists "messages insert" on public.messages;
create policy "messages insert" on public.messages for insert
with check (
  sender_id = auth.uid() and public.is_my_couple(couple_id)
);

-- ---------- 5. 让 messages 支持实时 ----------
do $$
begin
  alter publication supabase_realtime add table public.messages;
exception
  when duplicate_object then null;
  when undefined_object then null;
end $$;
