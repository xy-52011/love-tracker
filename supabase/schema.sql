-- =====================================================
-- 情侣时光 App · Supabase 数据库 Schema（最终版）
-- 使用方法：复制全部 SQL → Supabase Dashboard → SQL Editor → New query → 粘贴 → Run
-- =====================================================

-- 启用 UUID 扩展
create extension if not exists "uuid-ossp";

-- ==================== 情侣档案表 ====================
create table if not exists public.couples (
  id uuid primary key default uuid_generate_v4(),
  name text default '我们的小世界',
  start_date date,
  invite_code text unique,
  invite_expires_at timestamptz,
  background_file_id text,
  background_temp_url text,
  background_updated_by uuid,
  background_updated_at timestamptz,
  created_at timestamptz default now()
);

-- ==================== 日记/记忆表 ====================
create table if not exists public.memories (
  id uuid primary key default uuid_generate_v4(),
  couple_id uuid not null references public.couples(id) on delete cascade,
  author_id uuid not null references auth.users(id) on delete cascade,
  content text not null,
  media_url text[],
  mood text,
  visibility text not null default 'shared',
  created_at timestamptz default now()
);

-- ==================== 用户档案表 ====================
create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  nickname text,
  avatar_url text,
  partner_id uuid references public.profiles(id) on delete set null,
  couple_id uuid references public.couples(id) on delete set null,
  created_at timestamptz default now(),
  updated_at timestamptz default now()
);

-- ==================== RLS 权限策略 ====================
alter table public.profiles enable row level security;
alter table public.couples enable row level security;
alter table public.memories enable row level security;

-- profiles 表 RLS
create policy "profiles read self" on public.profiles for select using (auth.uid() = id);
create policy "profiles read partner" on public.profiles for select using (auth.uid() = partner_id);
create policy "profiles update self" on public.profiles for update using (auth.uid() = id);

-- couples 表 RLS
create policy "couples read own" on public.couples for select
using (exists (select 1 from public.profiles where profiles.couple_id = couples.id and profiles.id = auth.uid()));
create policy "couples update own" on public.couples for update
using (exists (select 1 from public.profiles where profiles.couple_id = couples.id and profiles.id = auth.uid()));

-- memories 表 RLS
create policy "memories read" on public.memories for select
using (
  author_id = auth.uid()
  or (visibility = 'shared' and exists (select 1 from public.profiles where profiles.couple_id = memories.couple_id and profiles.id = auth.uid()))
);
create policy "memories insert" on public.memories for insert
with check (
  author_id = auth.uid()
  and exists (select 1 from public.profiles where profiles.id = auth.uid() and profiles.couple_id = memories.couple_id)
);
create policy "memories delete" on public.memories for delete using (author_id = auth.uid());

-- ==================== 自动创建 Profile 触发器 ====================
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

-- ==================== Realtime 订阅 ====================
alter publication supabase_realtime add table public.couples;
alter publication supabase_realtime add table public.memories;
