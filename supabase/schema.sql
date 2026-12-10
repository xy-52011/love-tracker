-- =====================================================
-- 情侣时光 App · Supabase 数据库 Schema
-- 使用方法：复制全部 SQL，在 Supabase Dashboard → SQL Editor 粘贴执行
-- =====================================================

-- 启用 UUID 扩展
create extension if not exists "uuid-ossp";

-- ==================== 用户表 ====================
create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  nickname text,
  avatar_url text,           -- 头像存储路径（Supabase Storage file_id）
  partner_id uuid references public.profiles(id) on delete set null,  -- 绑定的另一半
  couple_id uuid references public.couples(id) on delete set null,   -- 所属情侣档案
  created_at timestamptz default now(),
  updated_at timestamptz default now()
);

-- ==================== 情侣档案表 ====================
create table if not exists public.couples (
  id uuid primary key default uuid_generate_v4(),
  name text default '我们的小世界',
  start_date date,           -- 在一起的日期
  invite_code text unique,   -- 6位邀请码（唯一）
  invite_expires_at timestamptz,
  -- 双人世界背景（双轨存储：原始file_id + 可选的实时链接）
  background_file_id text,   -- 原始 Storage file_id（用于变更检测）
  background_temp_url text,  -- 渲染用的临时链接（前端缓存）
  background_updated_by uuid references public.profiles(id),
  background_updated_at timestamptz,
  created_at timestamptz default now()
);

-- ==================== 日记/记忆表 ====================
create table if not exists public.memories (
  id uuid primary key default uuid_generate_v4(),
  couple_id uuid not null references public.couples(id) on delete cascade,
  author_id uuid not null references public.profiles(id) on delete cascade,
  content text not null,
  media_url text[],          -- 图片/视频存储路径
  mood text,                 -- 情绪标签：happy/sweet/miss/...
  visibility text not null default 'shared',  -- shared/private
  -- 私人日记（仅自己可见）的 author_id 就是自己；共同记忆的 visibility=shared
  created_at timestamptz default now()
);

-- ==================== RLS 权限策略 ====================
-- 核心原则：默认禁止所有操作，仅允许「自己的数据」或「情侣共同数据」

-- profiles 表
alter table public.profiles enable row level security;

create policy "profiles: 读自己的资料" 
on public.profiles for select 
using (auth.uid() = id);

create policy "profiles: 读另一半的资料"
on public.profiles for select
using (auth.uid() = partner_id);

create policy "profiles: 更新自己的资料"
on public.profiles for update
using (auth.uid() = id);

-- couples 表（情侣档案）
alter table public.couples enable row level security;

create policy "couples: 读自己的情侣档案"
on public.couples for select
using (
  exists (
    select 1 from public.profiles 
    where profiles.couple_id = couples.id 
    and profiles.id = auth.uid()
  )
);

create policy "couples: 更新自己的情侣档案"
on public.couples for update
using (
  exists (
    select 1 from public.profiles 
    where profiles.couple_id = couples.id 
    and profiles.id = auth.uid()
  )
);

-- memories 表（日记/记忆）
alter table public.memories enable row level security;

create policy "memories: 读自己的私人日记 + 共同记忆"
on public.memories for select
using (
  author_id = auth.uid()
  or (
    visibility = 'shared'
    and exists (
      select 1 from public.profiles 
      where profiles.couple_id = memories.couple_id 
      and profiles.id = auth.uid()
    )
  )
);

create policy "memories: 创建自己的日记"
on public.memories for insert
with check (
  author_id = auth.uid()
  and exists (
    select 1 from public.profiles 
    where profiles.id = auth.uid()
    and profiles.couple_id = memories.couple_id
  )
);

create policy "memories: 删除自己的日记"
on public.memories for delete
using (author_id = auth.uid());

-- ==================== 自动创建 Profile ====================
-- 注册新用户时自动在 profiles 表创建一行
create or replace function public.handle_new_user()
returns trigger as $$
begin
  insert into public.profiles (id, nickname)
  values (new.id, coalesce(new.raw_user_meta_data->>'nickname', new.email));
  return new;
end;
$$ language plpgsql security definer;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute procedure public.handle_new_user();

-- ==================== Realtime 订阅（可选） ====================
-- 启用 couples 表的实时更新（用于背景图同步）
alter publication supabase_realtime add table public.couples;
alter publication supabase_realtime add table public.memories;
