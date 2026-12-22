-- لعبة «خمّنها»: أسئلة جوابها رقم، بثلاث أوضاع (٢٢ ديسمبر ٢٠٢٦)
create table if not exists public.guess_questions (
  id uuid primary key default gen_random_uuid(),
  mode text not null check (mode in ('saudi', 'gulf', 'world')),
  category text not null,
  question text not null unique,
  note text,
  unit text not null,
  answer double precision not null check (answer > 0),
  explanation text,
  source_url text not null,
  as_of smallint,
  difficulty smallint not null default 2 check (difficulty between 1 and 3),
  active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
alter table public.guess_questions enable row level security;
drop policy if exists "read active guess questions" on public.guess_questions;
create policy "read active guess questions" on public.guess_questions for select to anon, authenticated using (active);
grant select on public.guess_questions to anon, authenticated;
create index if not exists guess_questions_mode_idx on public.guess_questions (mode) where active;
