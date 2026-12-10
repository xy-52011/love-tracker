-- ============================================================
-- 情侣时光 · 数据库修复脚本 v2（必须执行一次）
-- 作用：补上 RLS 缺失的权限，并用安全函数完成「建情侣 / 绑定 / 续码」
-- 用法：Supabase Dashboard -> SQL Editor -> 粘贴全部 -> Run
-- 可重复执行（幂等）
-- ============================================================

-- ---------- 1. 允许双人在未绑定时也能读取对方的 profile ----------
drop policy if exists "profiles read partner" on public.profiles;
create policy "profiles read partner" on public.profiles for select
using (auth.uid() = id or auth.uid() = partner_id);

-- ---------- 2. 创建情侣空间（自己发起邀请）----------
create or replace function public.create_my_couple(
  p_name text default '我们的小世界',
  p_start_date date default null
)
returns public.couples
language plpgsql
security definer
set search_path = public
as $$
declare
  v_code text;
  v_couple public.couples;
  v_uid uuid := auth.uid();
begin
  if v_uid is null then
    raise exception '请先登录';
  end if;

  if exists (select 1 from public.profiles where id = v_uid and couple_id is not null) then
    raise exception '你已经有情侣空间了';
  end if;

  loop
    v_code := upper(substr(md5(random()::text || clock_timestamp()::text), 1, 6));
    exit when not exists (select 1 from public.couples where invite_code = v_code);
  end loop;

  insert into public.couples(name, start_date, invite_code, invite_expires_at)
  values (coalesce(nullif(trim(p_name), ''), '我们的小世界'), p_start_date, v_code, now() + interval '7 days')
  returning * into v_couple;

  update public.profiles
     set couple_id = v_couple.id, updated_at = now()
   where id = v_uid;

  return v_couple;
end;
$$;

-- ---------- 3. 用邀请码加入情侣空间 ----------
create or replace function public.join_couple_by_code(p_code text)
returns public.couples
language plpgsql
security definer
set search_path = public
as $$
declare
  v_couple public.couples;
  v_founder uuid;
  v_uid uuid := auth.uid();
begin
  if v_uid is null then
    raise exception '请先登录';
  end if;

  if exists (select 1 from public.profiles where id = v_uid and couple_id is not null) then
    raise exception '你已经有情侣空间了';
  end if;

  select * into v_couple
    from public.couples
   where invite_code = upper(trim(p_code))
   limit 1;

  if v_couple.id is null then
    raise exception '邀请码无效，请检查后重试';
  end if;

  if v_couple.invite_expires_at is not null and v_couple.invite_expires_at < now() then
    raise exception '邀请码已过期，请让TA重新生成';
  end if;

  select id into v_founder
    from public.profiles
   where couple_id = v_couple.id and partner_id is null
   limit 1;

  if v_founder is null then
    raise exception '该邀请码已被使用';
  end if;

  if v_founder = v_uid then
    raise exception '不能和自己绑定哦';
  end if;

  update public.profiles
     set partner_id = v_uid, couple_id = v_couple.id, updated_at = now()
   where id = v_founder;

  update public.profiles
     set partner_id = v_founder, couple_id = v_couple.id, updated_at = now()
   where id = v_uid;

  update public.couples
     set invite_code = null, invite_expires_at = null
   where id = v_couple.id;

  return v_couple;
end;
$$;

-- ---------- 4. 重新生成邀请码（发起方用）----------
create or replace function public.renew_invite_code()
returns text
language plpgsql
security definer
set search_path = public
as $$
declare
  v_code text;
  v_couple_id uuid;
  v_uid uuid := auth.uid();
begin
  if v_uid is null then raise exception '请先登录'; end if;

  select couple_id into v_couple_id from public.profiles where id = v_uid;
  if v_couple_id is null then raise exception '你还没有情侣空间'; end if;

  loop
    v_code := upper(substr(md5(random()::text || clock_timestamp()::text), 1, 6));
    exit when not exists (select 1 from public.couples where invite_code = v_code);
  end loop;

  update public.couples
     set invite_code = v_code, invite_expires_at = now() + interval '7 days'
   where id = v_couple_id;

  return v_code;
end;
$$;

-- ---------- 5. 让 profiles 也支持实时监听（绑定成功立即通知对方）----------
do $$
begin
  alter publication supabase_realtime add table public.profiles;
exception
  when duplicate_object then null;
  when undefined_object then null;
end $$;

-- ---------- 6. 确保当前用户的 profile 存在（登录后兜底补建）----------
create or replace function public.ensure_my_profile(p_nickname text default null)
returns public.profiles
language plpgsql
security definer
set search_path = public
as $$
declare
  v_profile public.profiles;
  v_uid uuid := auth.uid();
  v_email text;
  v_nick text;
begin
  if v_uid is null then raise exception '请先登录'; end if;

  select * into v_profile from public.profiles where id = v_uid;

  if v_profile.id is null then
    select email into v_email from auth.users where id = v_uid;
    v_nick := coalesce(nullif(trim(p_nickname), ''), split_part(coalesce(v_email, ''), '@', 1), '未命名');
    insert into public.profiles(id, nickname)
    values (v_uid, v_nick)
    returning * into v_profile;
  end if;

  return v_profile;
end;
$$;
