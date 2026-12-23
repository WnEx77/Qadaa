-- Phase 24: إحصائيات كل لعبة والغرف الشغالة

-- نهاية كل لعبة: كمّلوها للنتيجة (done) أو طلعوا بالنص (quit)
alter table public.game_sessions add column if not exists ended_at timestamptz;
alter table public.game_sessions add column if not exists outcome text check (outcome in ('done', 'quit'));

-- الغرف المفتوحة الحين: الشاشة تحدّث سطرها كل دقيقة، والإدارة تشوف اللي تحدّث قريب
create table if not exists public.live_rooms (
  code text primary key,
  host_uid text not null,
  status text not null,
  kind text,
  players integer not null default 0,
  started_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
alter table public.live_rooms enable row level security;
-- بدون سياسات: السيرفر بس (service role) يقرأ ويكتب
create index if not exists live_rooms_updated_idx on public.live_rooms (updated_at desc);
create index if not exists game_sessions_created_idx on public.game_sessions (created_at desc);

-- Phase 25: معايرة ألوان شاشة التلفزيون لـ«تذكّر اللون»، محفوظة بحساب صاحب الشاشة
create table if not exists public.screen_settings (
  uid text primary key,
  color jsonb,
  updated_at timestamptz not null default now()
);
alter table public.screen_settings enable row level security;
