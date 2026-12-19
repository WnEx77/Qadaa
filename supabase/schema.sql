-- قعدة: جداول بنك الأسئلة
-- شغّل هذا الملف مرة وحدة في Supabase: SQL Editor ← New query ← الصق ← Run

create table if not exists public.categories (
  id text primary key,                 -- مثل: geography
  name text not null,                  -- مثل: جغرافيا
  emoji text not null default '❓',
  sort int not null default 100,
  active boolean not null default true
);

create table if not exists public.questions (
  id uuid primary key default gen_random_uuid(),
  category text not null references public.categories(id) on update cascade,
  difficulty smallint not null check (difficulty between 1 and 3), -- ١ سهل، ٢ متوسط، ٣ صعب
  question text not null,
  answer text not null,
  wrong1 text,
  wrong2 text,
  wrong3 text,
  hint text,
  image_url text,
  source text,
  active boolean not null default true,
  reports int not null default 0,
  created_at timestamptz not null default now(),
  constraint questions_unique unique (category, question)
);

create index if not exists questions_category_difficulty_idx
  on public.questions (category, difficulty) where active;

-- الحماية: الكل يقدر يقرأ الأسئلة المفعّلة، ومحد يقدر يعدّل من الموقع.
-- التعديل يكون من لوحة Supabase بس.
alter table public.categories enable row level security;
alter table public.questions enable row level security;

drop policy if exists "read active categories" on public.categories;
create policy "read active categories" on public.categories
  for select to anon, authenticated using (active);

drop policy if exists "read active questions" on public.questions;
create policy "read active questions" on public.questions
  for select to anon, authenticated using (active);

-- يرجّع أسئلة عشوائية من فئة وصعوبة، ويستبعد اللي انلعبت
create or replace function public.random_questions(
  p_category text,
  p_difficulty smallint default null,
  p_count int default 10,
  p_exclude uuid[] default '{}'
)
returns setof public.questions
language sql
stable
security invoker
as $$
  select *
  from public.questions
  where active
    and category = p_category
    and (p_difficulty is null or difficulty = p_difficulty)
    and not (id = any (p_exclude))
  order by random()
  limit least(p_count, 50);
$$;

grant execute on function public.random_questions(text, smallint, int, uuid[]) to anon, authenticated;
