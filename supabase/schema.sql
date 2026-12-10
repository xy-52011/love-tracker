-- Supabase Schema for Love Tracker App
-- Copy all content below, paste into Supabase SQL Editor, click Run

-- Step 1: Enable uuid extension
create extension if not exists "uuid-ossp";

-- Step 2: Couples table
create table if not exists public.couples (
  id uuid primary key default uuid_generate_v4(),
  name text default 'Our Little World',
  start_date date,
  invite_code text unique,
  invite_expires_at timestamptz,
  background_file_id text,
  background_temp_url text,
  background_updated_by uuid,
  background_updated_at timestamptz,
  created_at timestamptz default now()
);

-- Step 3: Memories table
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

-- Step 4: Profiles table
create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  nickname text,
  avatar_url text,
  partner_id uuid references public.profiles(id) on delete set null,
  couple_id uuid references public.couples(id) on delete set null,
  created_at timestamptz default now(),
  updated_at timestamptz default now()
);

-- Step 5: Enable RLS
alter table public.profiles enable row level security;
alter table public.couples enable row level security;
alter table public.memories enable row level security;

-- Step 6: RLS policies for profiles
create policy "profiles read self" on public.profiles for select using (auth.uid() = id);
create policy "profiles read partner" on public.profiles for select using (auth.uid() = partner_id);
create policy "profiles update self" on public.profiles for update using (auth.uid() = id);

-- Step 7: RLS policies for couples
create policy "couples read own" on public.couples for select
using (exists (select 1 from public.profiles where profiles.couple_id = couples.id and profiles.id = auth.uid()));

create policy "couples update own" on public.couples for update
using (exists (select 1 from public.profiles where profiles.couple_id = couples.id and profiles.id = auth.uid()));

-- Step 8: RLS policies for memories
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

-- Step 9: Auto-create profile on user signup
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

-- Step 10: Enable Realtime
alter publication supabase_realtime add table public.couples;
alter publication supabase_realtime add table public.memories;
