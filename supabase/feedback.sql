-- بلاغات الأسئلة الغلط واقتراحات الأسئلة الجديدة
-- شغّله مرة وحدة في Supabase (SQL Editor ← New query ← الصق ← Run). آمن لو تعيد تشغيله.

create table if not exists public.feedback (
  id uuid primary key default gen_random_uuid(),
  kind text not null check (kind in ('report', 'suggestion')),
  question_id uuid references public.questions(id) on delete set null,
  question_text text check (char_length(question_text) <= 500),
  message text not null check (char_length(message) between 1 and 1000),
  category text check (char_length(category) <= 60),
  suggested_answer text check (char_length(suggested_answer) <= 200),
  name text check (char_length(name) <= 40),
  page text check (char_length(page) <= 60),
  status text not null default 'new',
  created_at timestamptz not null default now()
);

create index if not exists feedback_created_idx on public.feedback (created_at desc);

alter table public.feedback enable row level security;

-- الزوار يقدرون يرسلون بس، وما يقدرون يقرون ولا يعدّلون شي.
-- أنت تشوف البلاغات من Table Editor ← feedback.
drop policy if exists "anyone can send feedback" on public.feedback;
create policy "anyone can send feedback"
  on public.feedback for insert
  to anon, authenticated
  with check (status = 'new');
