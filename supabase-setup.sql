create table if not exists public.services (
  id text primary key,
  client text not null,
  phone text not null default '',
  email text not null default '',
  vehicle_type text not null default '',
  vehicle text not null,
  plate text not null default '',
  color text not null default '',
  service text not null,
  start_date date not null,
  start_time text not null default '',
  end_date date,
  end_time text not null default '',
  price numeric(10, 2) not null default 0,
  notes text not null default '',
  created_at bigint not null
);

alter table public.services enable row level security;

drop policy if exists "Authenticated users can manage services"
  on public.services;

create policy "Authenticated users can manage services"
  on public.services
  for all
  to authenticated
  using (true)
  with check (true);

grant select, insert, update, delete
  on table public.services
  to authenticated;
