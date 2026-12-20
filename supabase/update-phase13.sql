-- قعدة: تحديث ١٣ (رقم الجوال في الحساب)
-- شغّله مرة وحدة: SQL Editor ← New query ← الصق ← Run. آمن لو انشغل أكثر من مرة.

alter table public.hosts add column if not exists phone text;

-- الرقم ما يتكرر بين حسابين
create unique index if not exists hosts_phone_key on public.hosts (phone) where phone is not null;
