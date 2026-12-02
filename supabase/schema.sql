-- Zenithward: observer accounts.
-- Run this once in your Supabase project (Dashboard → SQL Editor → New query → paste → Run).
--
-- One row per signed-in observer, holding their nickname, pixel avatar and progress.
-- Row Level Security means each person can only ever read or change their own row, which is
-- what makes it safe for the site to use the public "anon" key in the browser.

create table if not exists public.observers (
  id          uuid primary key references auth.users (id) on delete cascade,
  nick        text check (char_length(nick) <= 18),
  avatar      jsonb,                         -- { base, c1, c2, bg, acc }
  passport    jsonb not null default '{}',   -- { targetId: { date } }
  roadmap     jsonb not null default '[]',   -- completed roadmap stage ids
  lessons     jsonb not null default '[]',   -- completed lesson ids
  holder      text,                          -- name printed in the pixel passport
  passport_no text,                          -- e.g. ZW-AT4HFB
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now()
);

alter table public.observers enable row level security;

drop policy if exists "read own observer row" on public.observers;
create policy "read own observer row" on public.observers
  for select using (auth.uid() = id);

drop policy if exists "insert own observer row" on public.observers;
create policy "insert own observer row" on public.observers
  for insert with check (auth.uid() = id);

drop policy if exists "update own observer row" on public.observers;
create policy "update own observer row" on public.observers
  for update using (auth.uid() = id) with check (auth.uid() = id);

drop policy if exists "delete own observer row" on public.observers;
create policy "delete own observer row" on public.observers
  for delete using (auth.uid() = id);
