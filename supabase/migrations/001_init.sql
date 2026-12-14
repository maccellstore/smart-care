-- SmartCare cloud schema: staff profiles, shared app records, settings

create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  email text not null,
  full_name text,
  phone text,
  role text not null default 'pending'
    check (role in ('admin','manager','technician','receptionist','pending','disabled')),
  created_at timestamptz not null default now()
);

-- One generic table holds every app collection (jobs, customers, invoices ...)
create table if not exists public.records (
  collection text not null,
  id text not null,
  data jsonb not null,
  updated_at timestamptz not null default now(),
  updated_by uuid references auth.users(id) on delete set null,
  primary key (collection, id)
);
create index if not exists records_collection_idx on public.records (collection);

create table if not exists public.settings (
  key text primary key,
  value jsonb not null,
  updated_at timestamptz not null default now()
);

-- Helpers (security definer so they can read profiles under RLS)
create or replace function public.my_role() returns text
language sql stable security definer set search_path = public as $$
  select role from public.profiles where id = auth.uid()
$$;

create or replace function public.is_staff() returns boolean
language sql stable security definer set search_path = public as $$
  select coalesce((select role in ('admin','manager','technician','receptionist')
                   from public.profiles where id = auth.uid()), false)
$$;

create or replace function public.is_admin() returns boolean
language sql stable security definer set search_path = public as $$
  select coalesce((select role in ('admin','manager')
                   from public.profiles where id = auth.uid()), false)
$$;

-- New signup -> profile. The very first account becomes admin, later ones wait for approval.
create or replace function public.handle_new_user() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  insert into public.profiles (id, email, full_name, phone, role)
  values (
    new.id,
    new.email,
    coalesce(new.raw_user_meta_data->>'full_name', split_part(new.email, '@', 1)),
    new.raw_user_meta_data->>'phone',
    case when exists (select 1 from public.profiles where role = 'admin') then 'pending' else 'admin' end
  );
  return new;
end $$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created after insert on auth.users
  for each row execute function public.handle_new_user();

-- Stamp who changed a record
create or replace function public.stamp_record() returns trigger
language plpgsql as $$
begin
  new.updated_at := now();
  new.updated_by := auth.uid();
  return new;
end $$;
drop trigger if exists records_stamp on public.records;
create trigger records_stamp before insert or update on public.records
  for each row execute function public.stamp_record();

-- Row level security
alter table public.profiles enable row level security;
alter table public.records enable row level security;
alter table public.settings enable row level security;

drop policy if exists "profiles read" on public.profiles;
create policy "profiles read" on public.profiles for select
  using (id = auth.uid() or public.is_staff());

drop policy if exists "profiles self update" on public.profiles;
create policy "profiles self update" on public.profiles for update
  using (id = auth.uid())
  with check (id = auth.uid() and role = public.my_role());

drop policy if exists "profiles admin update" on public.profiles;
create policy "profiles admin update" on public.profiles for update
  using (public.my_role() = 'admin') with check (public.my_role() = 'admin');

drop policy if exists "profiles admin delete" on public.profiles;
create policy "profiles admin delete" on public.profiles for delete
  using (public.my_role() = 'admin' and id <> auth.uid());

drop policy if exists "records staff all" on public.records;
create policy "records staff all" on public.records for all
  using (public.is_staff()) with check (public.is_staff());

drop policy if exists "settings staff read" on public.settings;
create policy "settings staff read" on public.settings for select using (public.is_staff());

drop policy if exists "settings admin write" on public.settings;
create policy "settings admin write" on public.settings for all
  using (public.is_admin()) with check (public.is_admin());

-- Public job tracking for customers (job number + last 4 digits of phone), no login needed
create or replace function public.track_job(p_job_number text, p_phone_last4 text)
returns jsonb language sql stable security definer set search_path = public as $$
  select jsonb_build_object(
    'jobNumber', data->>'jobNumber',
    'deviceBrand', data->>'deviceBrand',
    'deviceModel', data->>'deviceModel',
    'status', data->>'status',
    'receivedDate', data->>'receivedDate',
    'dueDate', data->>'dueDate', 'category', data->>'category', 'customerName', split_part(data->>'customerName',' ',1),
    'estimatedCost', data->'estimatedCost',
    'statusHistory', data->'statusHistory'
  )
  from public.records
  where collection = 'jobs'
    and lower(data->>'jobNumber') = lower(trim(p_job_number))
    and right(regexp_replace(coalesce(data->>'customerPhone',''), '\D', '', 'g'), 4) = p_phone_last4
  limit 1
$$;
grant execute on function public.track_job(text, text) to anon, authenticated;

-- Realtime so every phone sees changes instantly
do $$ begin
  begin alter publication supabase_realtime add table public.records; exception when duplicate_object then null; end;
  begin alter publication supabase_realtime add table public.settings; exception when duplicate_object then null; end;
  begin alter publication supabase_realtime add table public.profiles; exception when duplicate_object then null; end;
end $$;

-- Keep list order stable across devices
alter table public.records add column if not exists created_at timestamptz not null default now();
create index if not exists records_coll_created_idx on public.records (collection, created_at);
alter table public.records replica identity full;
