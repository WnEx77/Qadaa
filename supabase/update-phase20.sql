-- إخفاء وإظهار الألعاب من لوحة الإدارة (٢٢ ديسمبر ٢٠٢٦)
create table if not exists public.game_settings (
  kind text primary key,
  hidden boolean not null default false,
  updated_at timestamptz not null default now()
);
alter table public.game_settings enable row level security;
drop policy if exists "read game settings" on public.game_settings;
create policy "read game settings" on public.game_settings for select to anon, authenticated using (true);
grant select on public.game_settings to anon, authenticated;
