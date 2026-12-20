-- قعدة: تحديث ١٤ (تفعيل الحساب برمز على الإيميل)
-- شغّله مرة وحدة: SQL Editor ← New query ← الصق ← Run. آمن لو انشغل أكثر من مرة.

alter table public.hosts add column if not exists email_verified_at timestamptz;

-- رموز التفعيل: ننحفظ مشفّرة، وتنمسح بعد ما تنستخدم
create table if not exists public.email_codes (
  uid text primary key,
  email text not null,
  code_hash text not null,
  expires_at timestamptz not null,
  attempts int not null default 0,
  sends int not null default 1,
  window_start timestamptz not null default now(),
  last_sent timestamptz not null default now()
);

-- محد يقرأ أو يكتب من المتصفح. السيرفر بس.
alter table public.email_codes enable row level security;
