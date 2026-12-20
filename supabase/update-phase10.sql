-- قعدة: تحديث المرحلة ١٠ (تسجيل الدخول ولوحة الإدارة)
-- شغّله مرة وحدة: SQL Editor ← New query ← الصق ← Run. آمن لو انشغل أكثر من مرة.

-- اللي سجّلوا دخول بقوقل (أصحاب الشاشات)
create table if not exists public.hosts (
  uid text primary key,
  email text not null,
  name text,
  photo text,
  first_seen timestamptz not null default now(),
  last_seen timestamptz not null default now(),
  visits int not null default 1
);

-- كل لعبة انلعبت
create table if not exists public.game_sessions (
  id bigint generated always as identity primary key,
  host_uid text references public.hosts(uid) on delete set null,
  kind text not null,
  players int not null default 0,
  options jsonb,
  created_at timestamptz not null default now()
);
create index if not exists game_sessions_created_idx on public.game_sessions (created_at desc);

-- الحماية: محد يقدر يقرأ أو يكتب من المتصفح. السيرفر بس (بالمفتاح السري) بعد ما يتأكد من الشخص.
alter table public.hosts enable row level security;
alter table public.game_sessions enable row level security;

-- يسجّل زيارة صاحب الشاشة: أول مرة ينضاف، وبعدها يزيد العداد
create or replace function public.touch_host(p_uid text, p_email text, p_name text, p_photo text)
returns void
language sql
as $$
  insert into public.hosts (uid, email, name, photo)
  values (p_uid, p_email, p_name, p_photo)
  on conflict (uid) do update
    set email = excluded.email,
        name = excluded.name,
        photo = excluded.photo,
        last_seen = now(),
        visits = public.hosts.visits + 1;
$$;
revoke all on function public.touch_host(text, text, text, text) from public, anon, authenticated;

