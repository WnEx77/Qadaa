-- قعدة: تحديث ١١ (إحصائيات الأجوبة لكل سؤال)
-- شغّله مرة وحدة: SQL Editor ← New query ← الصق ← Run. آمن لو انشغل أكثر من مرة.

-- كم مرة انجاوب كل سؤال، وكم مرة صح
create table if not exists public.question_stats (
  question_id uuid primary key references public.questions(id) on delete cascade,
  answers int not null default 0,
  correct int not null default 0,
  updated_at timestamptz not null default now()
);

alter table public.question_stats enable row level security;
-- محد يقرأ أو يكتب مباشرة. الكتابة من الدالة تحت بس، والقراءة من لوحة الإدارة (السيرفر).

-- الموقع يرسل نتيجة الأسئلة بعد كل لعبة: [{"id": "...", "answers": 4, "correct": 1}, ...]
create or replace function public.record_answers(p_rows jsonb)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  r jsonb;
  a int;
  c int;
begin
  if jsonb_typeof(p_rows) <> 'array' or jsonb_array_length(p_rows) > 40 then
    return;
  end if;
  for r in select * from jsonb_array_elements(p_rows) loop
    begin
      a := least(greatest(coalesce((r->>'answers')::int, 0), 0), 30);
      c := least(greatest(coalesce((r->>'correct')::int, 0), 0), a);
      if a = 0 then continue; end if;
      insert into public.question_stats (question_id, answers, correct)
      select q.id, a, c from public.questions q where q.id = (r->>'id')::uuid
      on conflict (question_id) do update
        set answers = question_stats.answers + excluded.answers,
            correct = question_stats.correct + excluded.correct,
            updated_at = now();
    exception when others then
      -- رقم سؤال غلط: نتجاهله ونكمل
      null;
    end;
  end loop;
end;
$$;

revoke all on function public.record_answers(jsonb) from public;
grant execute on function public.record_answers(jsonb) to anon, authenticated;
