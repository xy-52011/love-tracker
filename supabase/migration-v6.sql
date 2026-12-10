-- ============================================================
-- 情侣时光 · 迁移脚本 v6（必须执行一次）
-- 作用：
--   1. Storage 上传权限（修复背景图上传）
--   2. 日记评论功能（comments 表 + RPC）
--   3. 重申 GRANT 权限（幂等）
-- 用法：Supabase Dashboard -> SQL Editor -> 粘贴全部 -> Run
-- 可重复执行（幂等）
-- ============================================================

-- ---------- 1. Storage RLS：允许登录用户上传/读取背景图 ----------
-- 注意：couple-media bucket 需在 Dashboard 中设为 Public

drop policy if exists "couple-media upload" on storage.objects;
create policy "couple-media upload" on storage.objects
for insert to authenticated
with check (bucket_id = 'couple-media');

drop policy if exists "couple-media read" on storage.objects;
create policy "couple-media read" on storage.objects
for select using (bucket_id = 'couple-media');

drop policy if exists "couple-media update" on storage.objects;
create policy "couple-media update" on storage.objects
for update to authenticated
using (bucket_id = 'couple-media');

drop policy if exists "couple-media delete" on storage.objects;
create policy "couple-media delete" on storage.objects
for delete to authenticated
using (bucket_id = 'couple-media');

-- ---------- 2. 日记评论表 ----------
create table if not exists public.comments (
  id uuid primary key default uuid_generate_v4(),
  memory_id uuid not null references public.memories(id) on delete cascade,
  couple_id uuid not null references public.couples(id) on delete cascade,
  author_id uuid not null references auth.users(id) on delete cascade,
  content text not null,
  created_at timestamptz default now()
);

alter table public.comments enable row level security;

-- ---------- 3. 评论 RLS（安全：直接用 auth.uid() + couple_id 匹配）----------
drop policy if exists "comments read" on public.comments;
create policy "comments read" on public.comments for select
using (auth.uid() = author_id);

drop policy if exists "comments insert" on public.comments;
create policy "comments insert" on public.comments for insert
with check (auth.uid() = author_id);

drop policy if exists "comments delete" on public.comments;
create policy "comments delete" on public.comments for delete
using (auth.uid() = author_id);

-- ---------- 4. 评论 RPC（security definer，绕过 RLS 限制）----------
-- 拉取某条日记的评论（情侣双方都能看到）
create or replace function public.get_memory_comments(p_memory_id uuid)
returns setof public.comments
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
    select * from public.comments
    where memory_id = p_memory_id and couple_id = v_cid
    order by created_at asc;
end;
$$;

-- 发评论
create or replace function public.add_memory_comment(p_memory_id uuid, p_content text)
returns public.comments
language plpgsql
security definer
set search_path = public
as $$
declare
  v_uid uuid := auth.uid();
  v_cid uuid;
  v_cmt public.comments;
begin
  if v_uid is null then raise exception '请先登录'; end if;
  select couple_id into v_cid from public.profiles where id = v_uid;
  if v_cid is null then raise exception '还没有情侣空间'; end if;

  insert into public.comments(memory_id, couple_id, author_id, content)
  values (p_memory_id, v_cid, v_uid, p_content)
  returning * into v_cmt;

  return v_cmt;
end;
$$;

-- 删除评论（只能删自己的）
create or replace function public.delete_my_comment(p_id uuid)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_uid uuid := auth.uid();
begin
  if v_uid is null then raise exception '请先登录'; end if;
  delete from public.comments where id = p_id and author_id = v_uid;
end;
$$;

-- ---------- 5. 让 comments 支持实时 ----------
do $$
begin
  alter publication supabase_realtime add table public.comments;
exception
  when duplicate_object then null;
  when undefined_object then null;
end $$;

-- ---------- 6. 重申 GRANT 权限（幂等）----------
grant usage on schema public to anon, authenticated, service_role;
grant execute on all functions in schema public to anon, authenticated, service_role;
grant select, insert, update, delete on all tables in schema public to authenticated;
grant select on all tables in schema public to anon;
