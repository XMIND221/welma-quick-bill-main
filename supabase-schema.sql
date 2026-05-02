create table if not exists public.invoices (
  id uuid primary key,
  number text not null unique,
  date timestamptz not null,
  due_date timestamptz null,
  status text not null check (status in ('BROUILLON', 'ENVOYEE', 'PAYEE', 'EN_RETARD')),
  company jsonb not null,
  client jsonb not null,
  products jsonb not null,
  discount numeric not null default 0,
  currency text not null default 'FCFA',
  notes text null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists invoices_created_at_idx on public.invoices (created_at desc);
create index if not exists invoices_number_idx on public.invoices (number);

alter table public.invoices enable row level security;

drop policy if exists invoices_all_access on public.invoices;
create policy invoices_all_access on public.invoices
for all using (true) with check (true);
