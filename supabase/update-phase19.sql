-- المدفوعات: باقات، عمليات دفع (ميسر)، تذاكر فعّالة، وأول لعبة مجانية (٢٢ ديسمبر ٢٠٢٦)

-- الباقات: السعر بالهللة (٥ ريال = ٥٠٠). الأسعار تتعدّل من لوحة الإدارة
create table if not exists public.plans (
  id text primary key,
  name text not null,
  hours int not null check (hours > 0),
  price int not null check (price >= 100),
  sort smallint not null default 0,
  active boolean not null default true,
  updated_at timestamptz not null default now()
);
alter table public.plans enable row level security;
drop policy if exists "read active plans" on public.plans;
create policy "read active plans" on public.plans for select to anon, authenticated using (active);
grant select on public.plans to anon, authenticated;

insert into public.plans (id, name, hours, price, sort) values
  ('night', 'تذكرة سهرة', 24, 500, 1),
  ('week', 'أسبوع', 168, 1000, 2),
  ('month', 'شهر', 720, 2500, 3)
on conflict (id) do nothing;

-- كل محاولة دفع (فاتورة ميسر). السيرفر بس يقرأ ويكتب
create table if not exists public.payments (
  id uuid primary key default gen_random_uuid(),
  uid text not null,
  email text,
  plan text not null references public.plans(id),
  hours int not null,
  amount int not null,
  invoice_id text unique,
  status text not null default 'initiated',
  created_at timestamptz not null default now(),
  paid_at timestamptz
);
alter table public.payments enable row level security;
create index if not exists payments_uid_idx on public.payments (uid, created_at desc);

-- التذاكر: من وإلى متى يقدر يلعب كل الألعاب
create table if not exists public.passes (
  id uuid primary key default gen_random_uuid(),
  uid text not null,
  plan text not null,
  starts_at timestamptz not null,
  ends_at timestamptz not null,
  payment_id uuid unique references public.payments(id),
  created_at timestamptz not null default now()
);
alter table public.passes enable row level security;
create index if not exists passes_uid_idx on public.passes (uid, ends_at desc);

-- أول مرة يلعب كل لعبة: مجانية
create table if not exists public.free_plays (
  uid text not null,
  kind text not null,
  created_at timestamptz not null default now(),
  primary key (uid, kind)
);
alter table public.free_plays enable row level security;

-- يفعّل تذكرة لدفعة مدفوعة، مرة وحدة بس، وتبدأ بعد نهاية التذكرة الحالية لو فيه
create or replace function public.grant_pass(p_payment uuid)
returns timestamptz
language plpgsql
security definer
set search_path = public
as $$
declare
  pay public.payments%rowtype;
  start_at timestamptz;
  end_at timestamptz;
begin
  select * into pay from public.payments where id = p_payment for update;
  if not found then return null; end if;
  select ends_at into end_at from public.passes where payment_id = p_payment;
  if found then return end_at; end if;
  select greatest(now(), coalesce(max(ends_at), now())) into start_at from public.passes where uid = pay.uid;
  end_at := start_at + make_interval(hours => pay.hours);
  insert into public.passes (uid, plan, starts_at, ends_at, payment_id) values (pay.uid, pay.plan, start_at, end_at, pay.id);
  update public.payments set status = 'paid', paid_at = coalesce(paid_at, now()) where id = pay.id;
  return end_at;
end;
$$;
revoke all on function public.grant_pass(uuid) from public, anon, authenticated;
grant execute on function public.grant_pass(uuid) to service_role;
