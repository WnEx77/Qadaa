-- قعدة: تحديث ١٥ (وسيلة تواصل اختيارية مع الآراء والاقتراحات)
-- شغّله مرة وحدة: SQL Editor ← New query ← الصق ← Run. آمن لو انشغل أكثر من مرة.

alter table public.feedback add column if not exists contact text;

do $$ begin
  alter table public.feedback add constraint feedback_contact_len check (char_length(contact) <= 120);
exception when duplicate_object then null;
end $$;
