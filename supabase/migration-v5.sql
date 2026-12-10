-- ============================================================
-- 情侣时光 · 迁移脚本 v5（必须执行一次）
-- 作用：把纪念日/日记/聊天等写操作全部封装成 security definer RPC，
--       彻底绕过 RLS 子查询导致的 "permission denied for table profiles"
-- 用法：Supabase Dashboard -> SQL Editor -> 粘贴全部 -> Run
-- 可重复执行（幂等）
-- ============================================================

-- ---------- 1. 更新情侣档案（名称/纪念日/背景图）----------
create or replace function public.update_my_couple(
  p_name text default null,
  p_start_date text default null,
  p_background_file_id text default null,
  p_background_temp_url text default null,
  p_background_updated_by uuid default null,
  p_background_updated_at timestamptz default null
)
returns public.couples
language plpgsql
security definer
set search_path = public
as $$
declare
  v_uid uuid := auth.uid();
  v_cid uuid;
  v_couple public.couples;
begin
  if v_uid is null then raise exception '请先登录'; end if;
  select couple_id into v_cid from public.profiles where id = v_uid;
  if v_cid is null then raise exception '还没有情侣空间'; end if;

  update public.couples
  set name = coalesce(nullif(trim(p_name), ''), name),
      start_date = coalesce(nullif(trim(p_start_date), '')::date, start_date),
      background_file_id = coalesce(p_background_file_id, background_file_id),
      background_temp_url = coalesce(p_background_temp_url, background_temp_url),
      background_updated_by = coalesce(p_background_updated_by, background_updated_by),
      background_updated_at = coalesce(p_background_updated_at, background_updated_at)
  where id = v_cid
  returning * into v_couple;

  return v_couple;
end;
$$;

-- ---------- 2. 发聊天消息 ----------
create or replace function public.send_my_message(p_content text)
returns public.messages
language plpgsql
security definer
set search_path = public
as $$
declare
  v_uid uuid := auth.uid();
  v_cid uuid;
  v_msg public.messages;
begin
  if v_uid is null then raise exception '请先登录'; end if;
  select couple_id into v_cid from public.profiles where id = v_uid;
  if v_cid is null then raise exception '还没有情侣空间'; end if;

  insert into public.messages(couple_id, sender_id, content)
  values (v_cid, v_uid, p_content)
  returning * into v_msg;

  return v_msg;
end;
$$;

-- ---------- 3. 拉聊天记录 ----------
create or replace function public.get_my_messages()
returns setof public.messages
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
    select * from public.messages
    where couple_id = v_cid
    order by created_at asc
    limit 200;
end;
$$;

-- ---------- 4. 写日记/记忆 ----------
create or replace function public.create_my_memory(
  p_content text,
  p_visibility text default 'private',
  p_mood text default null,
  p_media_url text[] default null
)
returns public.memories
language plpgsql
security definer
set search_path = public
as $$
declare
  v_uid uuid := auth.uid();
  v_cid uuid;
  v_mem public.memories;
begin
  if v_uid is null then raise exception '请先登录'; end if;
  select couple_id into v_cid from public.profiles where id = v_uid;
  if v_cid is null then raise exception '还没有情侣空间'; end if;

  insert into public.memories(couple_id, author_id, content, visibility, mood, media_url)
  values (v_cid, v_uid, p_content, p_visibility, p_mood, p_media_url)
  returning * into v_mem;

  return v_mem;
end;
$$;

-- ---------- 5. 拉时间线 ----------
create or replace function public.get_my_timeline()
returns setof public.memories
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
    select * from public.memories
    where couple_id = v_cid and (visibility = 'shared' or author_id = v_uid)
    order by created_at desc
    limit 100;
end;
$$;

-- ---------- 6. 拉私人日记 ----------
create or replace function public.get_my_private_diary()
returns setof public.memories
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
    select * from public.memories
    where couple_id = v_cid and author_id = v_uid and visibility = 'private'
    order by created_at desc;
end;
$$;

-- ---------- 7. 删除日记 ----------
create or replace function public.delete_my_memory(p_id uuid)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_uid uuid := auth.uid();
begin
  if v_uid is null then raise exception '请先登录'; end if;
  delete from public.memories where id = p_id and author_id = v_uid;
end;
$$;

-- ---------- 8. 确保 authenticated 角色有权执行所有函数和访问表 ----------
grant usage on schema public to anon, authenticated, service_role;
grant execute on all functions in schema public to anon, authenticated, service_role;
grant select, insert, update, delete on all tables in schema public to authenticated;
grant select on all tables in schema public to anon;
