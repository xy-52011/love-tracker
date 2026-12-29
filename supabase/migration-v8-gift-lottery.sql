-- ============================================================
-- 情侣时光 · 迁移脚本 v8（必须执行一次）
-- 作用：一周年礼物页的抽奖状态表 gift_lottery + 暗号校验
--   后端只记录「是否已抽」+ 抽取时间，不存任何照片或个人信息
-- 用法：Supabase Dashboard -> SQL Editor -> 粘贴全部 -> Run
-- 可重复执行（幂等）
-- ============================================================

-- ---------- 1. 抽奖状态表（只有两个字段） ----------
create table if not exists public.gift_lottery (
  gift_id text primary key,
  drawn_at timestamptz not null default now()
);

alter table public.gift_lottery enable row level security;

-- 页面需要读取是否已抽；写入与删除只能走下面的 RPC
drop policy if exists "gift_lottery read" on public.gift_lottery;
create policy "gift_lottery read" on public.gift_lottery
for select using (true);

-- ---------- 2. 暗号校验（只校验，不抽奖） ----------
-- 暗号明文只告诉收礼物的人；数据库里只存它的 md5，不存明文。
-- 换暗号：把下面的 md5 值换成 select md5(lower(btrim('新暗号'))); 的结果，然后重新执行本脚本
create or replace function public.gift_lottery_unlock(p_code text)
returns boolean
language plpgsql
security definer
set search_path = public
as $$
begin
  return p_code is not null and md5(lower(btrim(p_code))) = '279e5feab1f07de1435d7469257c3302';
end;
$$;

-- ---------- 3. 抽奖：暗号正确才能抽；同一个 gift_id 只会插入一次（防刷新重置） ----------
drop function if exists public.gift_lottery_draw(text);
create or replace function public.gift_lottery_draw(p_gift_id text, p_code text)
returns public.gift_lottery
language plpgsql
security definer
set search_path = public
as $$
declare
  v_row public.gift_lottery;
begin
  if p_gift_id is null or length(trim(p_gift_id)) = 0 then
    raise exception 'gift_id 不能为空';
  end if;

  if not public.gift_lottery_unlock(p_code) then
    raise exception '暗号不正确';
  end if;

  insert into public.gift_lottery(gift_id, drawn_at)
  values (trim(p_gift_id), now())
  on conflict (gift_id) do nothing;

  select * into v_row from public.gift_lottery where gift_id = trim(p_gift_id);
  return v_row;
end;
$$;

-- ---------- 4. 删除抽奖记录（重新获得一次机会），需要管理码 ----------
-- 管理码明文只写在前端 .env.local 的 GIFT_ADMIN_CODE（不带 VITE_ 前缀，不会打进前端文件），这里只存它的 md5。
-- 换管理码：把下面的 md5 值换成 select md5('新管理码'); 的结果
create or replace function public.gift_lottery_reset(p_gift_id text, p_code text)
returns void
language plpgsql
security definer
set search_path = public
as $$
begin
  if p_code is null or md5(p_code) <> '5919baeb013e60e75e0dbed4d758c924' then
    raise exception '管理码不正确';
  end if;

  delete from public.gift_lottery where gift_id = trim(p_gift_id);
end;
$$;

-- ---------- 5. 权限 ----------
grant usage on schema public to anon, authenticated, service_role;
grant select on public.gift_lottery to anon, authenticated, service_role;
grant execute on function public.gift_lottery_unlock(text) to anon, authenticated, service_role;
grant execute on function public.gift_lottery_draw(text, text) to anon, authenticated, service_role;
grant execute on function public.gift_lottery_reset(text, text) to anon, authenticated, service_role;

-- 备注：需要彻底清空抽奖数据时（谨慎使用）
-- delete from public.gift_lottery;
