-- Multi-company (org) + branch system
-- Super admin sees every company. Company admin sees all branches of their company.
-- Manager / receptionist / technician see only their own branch.

create table if not exists public.orgs (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  created_at timestamptz not null default now()
);

create table if not exists public.branches (
  id uuid primary key default gen_random_uuid(),
  org_id uuid not null references public.orgs(id) on delete cascade,
  name text not null,
  code text not null default 'SC',
  is_main boolean not null default false,
  address text,
  phone text,
  created_at timestamptz not null default now()
);
create index if not exists branches_org_idx on public.branches(org_id);

alter table public.profiles add column if not exists org_id uuid references public.orgs(id) on delete set null;
alter table public.profiles add column if not exists branch_id uuid references public.branches(id) on delete set null;
alter table public.profiles add column if not exists is_super_admin boolean not null default false;

create table if not exists public.invites (
  email text primary key,
  org_id uuid not null references public.orgs(id) on delete cascade,
  branch_id uuid references public.branches(id) on delete cascade,
  role text not null check (role in ('admin','manager','technician','receptionist')),
  created_at timestamptz not null default now(),
  created_by uuid
);

alter table public.records add column if not exists org_id uuid references public.orgs(id) on delete cascade;
alter table public.records add column if not exists branch_id uuid references public.branches(id) on delete set null;
create index if not exists records_scope_idx on public.records (org_id, branch_id, collection);
alter table public.records_trash add column if not exists org_id uuid;
alter table public.records_trash add column if not exists branch_id uuid;

-- settings become per company
alter table public.settings add column if not exists org_id uuid references public.orgs(id) on delete cascade;

-- ---------- seed Maccell + move existing data ----------
do $$
declare v_org uuid; v_branch uuid;
begin
  select id into v_org from public.orgs where name = 'Maccell' limit 1;
  if v_org is null then
    insert into public.orgs(name) values ('Maccell') returning id into v_org;
    insert into public.branches(org_id, name, code, is_main) values (v_org, 'Maccell Store (Main)', 'MS', true) returning id into v_branch;
  else
    select id into v_branch from public.branches where org_id = v_org and is_main limit 1;
  end if;
  update public.records set org_id = v_org, branch_id = coalesce(branch_id, v_branch) where org_id is null;
  update public.settings set org_id = v_org where org_id is null;
  update public.profiles set org_id = v_org, branch_id = v_branch, is_super_admin = true
    where role = 'admin' and org_id is null;
  if not exists (select 1 from public.orgs where name = 'Universal Hitech') then
    with o as (insert into public.orgs(name) values ('Universal Hitech') returning id)
    insert into public.branches(org_id, name, code, is_main) select id, 'Universal Hitech (Main)', 'UH', true from o;
  end if;
end $$;

alter table public.settings drop constraint if exists settings_pkey;
alter table public.settings alter column org_id set not null;
alter table public.settings add primary key (org_id, key);

-- ---------- helper functions ----------
create or replace function public.is_super() returns boolean
language sql stable security definer set search_path = public as $$
  select coalesce((select is_super_admin from public.profiles where id = auth.uid()), false)
$$;
create or replace function public.my_org() returns uuid
language sql stable security definer set search_path = public as $$
  select org_id from public.profiles where id = auth.uid()
$$;
create or replace function public.my_branch() returns uuid
language sql stable security definer set search_path = public as $$
  select branch_id from public.profiles where id = auth.uid()
$$;
-- can the current user see / write rows in this org+branch?
create or replace function public.can_access(p_org uuid, p_branch uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select case
    when public.is_super() then true
    when not public.is_staff() then false
    when p_org is distinct from public.my_org() then false
    when public.my_role() = 'admin' then true
    else p_branch is not distinct from public.my_branch()
  end
$$;
create or replace function public.is_org_admin(p_org uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select public.is_super() or (public.my_role() = 'admin' and public.my_org() = p_org)
$$;

-- ---------- RLS: records ----------
drop policy if exists "records staff read" on public.records;
drop policy if exists "records staff insert" on public.records;
drop policy if exists "records staff update" on public.records;
drop policy if exists "records delete" on public.records;
create policy "records read" on public.records for select using (public.can_access(org_id, branch_id));
create policy "records insert" on public.records for insert with check (public.can_access(org_id, branch_id));
create policy "records update" on public.records for update
  using (public.can_access(org_id, branch_id)) with check (public.can_access(org_id, branch_id));
create policy "records delete" on public.records for delete
  using (public.can_access(org_id, branch_id) and (public.is_super() or public.my_role() in ('admin','manager','receptionist')));

-- branch must belong to the org
create or replace function public.check_record_scope() returns trigger
language plpgsql as $$
begin
  if new.org_id is null then
    new.org_id := public.my_org();
    new.branch_id := coalesce(new.branch_id, public.my_branch());
  end if;
  if new.branch_id is not null and not exists (select 1 from public.branches b where b.id = new.branch_id and b.org_id = new.org_id) then
    raise exception 'Branch does not belong to this company';
  end if;
  return new;
end $$;
drop trigger if exists records_scope_check on public.records;
create trigger records_scope_check before insert or update on public.records
  for each row execute function public.check_record_scope();

-- trash keeps scope
create or replace function public.keep_deleted_record() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  insert into public.records_trash (collection, id, data, created_at, deleted_by, org_id, branch_id)
  values (old.collection, old.id, old.data, old.created_at, auth.uid(), old.org_id, old.branch_id);
  delete from public.records_trash where deleted_at < now() - interval '30 days';
  return old;
end $$;
drop policy if exists "trash admin read" on public.records_trash;
create policy "trash admin read" on public.records_trash for select using (public.is_org_admin(org_id));

create or replace function public.trash_summary(p_org uuid default null)
returns table (collection text, items bigint, last_deleted timestamptz)
language sql stable security definer set search_path = public as $$
  select collection, count(*), max(deleted_at) from public.records_trash
  where public.is_org_admin(org_id) and (p_org is null or org_id = p_org)
  group by collection order by 3 desc
$$;
drop function if exists public.restore_deleted(timestamptz);
create or replace function public.restore_deleted(p_since timestamptz, p_org uuid default null)
returns integer language plpgsql security definer set search_path = public as $$
declare n integer;
begin
  with latest as (
    select distinct on (collection, id) collection, id, data, created_at, org_id, branch_id
    from public.records_trash
    where deleted_at >= p_since and public.is_org_admin(org_id) and (p_org is null or org_id = p_org)
    order by collection, id, deleted_at desc
  ), ins as (
    insert into public.records (collection, id, data, created_at, org_id, branch_id)
    select collection, id, data, coalesce(created_at, now()), org_id, branch_id from latest
    on conflict (collection, id) do nothing
    returning 1
  ) select count(*) into n from ins;
  return n;
end $$;
grant execute on function public.trash_summary(uuid) to authenticated;
grant execute on function public.restore_deleted(timestamptz, uuid) to authenticated;

-- ---------- RLS: settings ----------
drop policy if exists "settings staff read" on public.settings;
drop policy if exists "settings admin write" on public.settings;
create policy "settings read" on public.settings for select using (public.is_super() or (public.is_staff() and org_id = public.my_org()));
create policy "settings write" on public.settings for all
  using (public.is_org_admin(org_id) or (public.my_role() = 'manager' and org_id = public.my_org()))
  with check (public.is_org_admin(org_id) or (public.my_role() = 'manager' and org_id = public.my_org()));

create or replace function public.default_setting_org() returns trigger
language plpgsql as $$
begin
  if new.org_id is null then new.org_id := public.my_org(); end if;
  return new;
end $$;
drop trigger if exists settings_default_org on public.settings;
create trigger settings_default_org before insert on public.settings
  for each row execute function public.default_setting_org();

-- ---------- RLS: orgs / branches / invites ----------
alter table public.orgs enable row level security;
alter table public.branches enable row level security;
alter table public.invites enable row level security;
drop policy if exists "orgs read" on public.orgs;
drop policy if exists "orgs super write" on public.orgs;
create policy "orgs read" on public.orgs for select using (public.is_super() or id = public.my_org());
create policy "orgs super write" on public.orgs for all using (public.is_super()) with check (public.is_super());
drop policy if exists "branches read" on public.branches;
drop policy if exists "branches admin write" on public.branches;
create policy "branches read" on public.branches for select using (public.is_super() or org_id = public.my_org());
create policy "branches admin write" on public.branches for all using (public.is_org_admin(org_id)) with check (public.is_org_admin(org_id));
drop policy if exists "invites admin" on public.invites;
create policy "invites admin" on public.invites for all using (public.is_org_admin(org_id)) with check (public.is_org_admin(org_id));

-- ---------- RLS: profiles ----------
drop policy if exists "profiles read" on public.profiles;
drop policy if exists "profiles self update" on public.profiles;
drop policy if exists "profiles admin update" on public.profiles;
drop policy if exists "profiles admin delete" on public.profiles;
create policy "profiles read" on public.profiles for select
  using (id = auth.uid() or public.is_super() or (public.is_staff() and org_id = public.my_org()));
create policy "profiles self update" on public.profiles for update
  using (id = auth.uid())
  with check (id = auth.uid() and role = public.my_role() and org_id is not distinct from public.my_org()
              and branch_id is not distinct from public.my_branch() and is_super_admin = public.is_super());

-- Admins change staff access only through this checked function
create or replace function public.set_staff_access(p_user uuid, p_role text, p_org uuid, p_branch uuid)
returns void language plpgsql security definer set search_path = public as $$
declare target record;
begin
  select * into target from public.profiles where id = p_user;
  if not found then raise exception 'User not found'; end if;
  if p_user = auth.uid() then raise exception 'You cannot change your own access'; end if;
  if target.is_super_admin and not public.is_super() then raise exception 'Not allowed'; end if;
  if not public.is_super() then
    if public.my_role() <> 'admin' or p_org is distinct from public.my_org()
       or (target.org_id is not null and target.org_id <> public.my_org()) then
      raise exception 'You can only manage staff of your own company';
    end if;
  end if;
  if p_branch is not null and not exists (select 1 from public.branches where id = p_branch and org_id = p_org) then
    raise exception 'Branch does not belong to this company';
  end if;
  if p_role not in ('admin','manager','technician','receptionist','pending','disabled') then
    raise exception 'Bad role';
  end if;
  update public.profiles set role = p_role, org_id = p_org, branch_id = p_branch where id = p_user;
end $$;
grant execute on function public.set_staff_access(uuid, text, uuid, uuid) to authenticated;

-- New signup: use an invite if the admin added this email; otherwise wait for the super admin
create or replace function public.handle_new_user() returns trigger
language plpgsql security definer set search_path = public as $$
declare inv record;
begin
  select * into inv from public.invites where lower(email) = lower(new.email);
  if found then
    insert into public.profiles (id, email, full_name, phone, role, org_id, branch_id)
    values (new.id, new.email,
            coalesce(new.raw_user_meta_data->>'full_name', split_part(new.email, '@', 1)),
            new.raw_user_meta_data->>'phone', inv.role, inv.org_id,
            coalesce(inv.branch_id, (select id from public.branches where org_id = inv.org_id and is_main limit 1)));
    delete from public.invites where lower(email) = lower(new.email);
  else
    insert into public.profiles (id, email, full_name, phone, role)
    values (new.id, new.email,
            coalesce(new.raw_user_meta_data->>'full_name', split_part(new.email, '@', 1)),
            new.raw_user_meta_data->>'phone', 'pending');
  end if;
  return new;
end $$;

-- realtime for the new tables
do $$ begin
  begin alter publication supabase_realtime add table public.branches; exception when duplicate_object then null; end;
  begin alter publication supabase_realtime add table public.invites; exception when duplicate_object then null; end;
end $$;

-- Any staff member may add brands / service categories for their own company
drop policy if exists "settings catalog staff" on public.settings;
create policy "settings catalog staff" on public.settings for all
  using (key = 'catalog' and (public.is_super() or (public.is_staff() and org_id = public.my_org())))
  with check (key = 'catalog' and (public.is_super() or (public.is_staff() and org_id = public.my_org())));
