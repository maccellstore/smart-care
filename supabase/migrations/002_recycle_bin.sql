-- Recycle bin: every deleted record is kept for 30 days and can be restored by the admin
create table if not exists public.records_trash (
  trash_id bigserial primary key,
  collection text not null,
  id text not null,
  data jsonb not null,
  created_at timestamptz,
  deleted_at timestamptz not null default now(),
  deleted_by uuid
);
create index if not exists records_trash_deleted_idx on public.records_trash (deleted_at desc);
alter table public.records_trash enable row level security;
drop policy if exists "trash admin read" on public.records_trash;
create policy "trash admin read" on public.records_trash for select using (public.is_admin());

create or replace function public.keep_deleted_record() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  insert into public.records_trash (collection, id, data, created_at, deleted_by)
  values (old.collection, old.id, old.data, old.created_at, auth.uid());
  delete from public.records_trash where deleted_at < now() - interval '30 days';
  return old;
end $$;
drop trigger if exists records_to_trash on public.records;
create trigger records_to_trash before delete on public.records
  for each row execute function public.keep_deleted_record();

-- Technicians can add and edit, but not delete
drop policy if exists "records staff all" on public.records;
drop policy if exists "records staff read" on public.records;
drop policy if exists "records staff insert" on public.records;
drop policy if exists "records staff update" on public.records;
drop policy if exists "records delete" on public.records;
create policy "records staff read" on public.records for select using (public.is_staff());
create policy "records staff insert" on public.records for insert with check (public.is_staff());
create policy "records staff update" on public.records for update using (public.is_staff()) with check (public.is_staff());
create policy "records delete" on public.records for delete
  using (public.my_role() in ('admin','manager','receptionist'));

-- Summary of the recycle bin for the admin screen
create or replace function public.trash_summary()
returns table (collection text, items bigint, last_deleted timestamptz)
language sql stable security definer set search_path = public as $$
  select collection, count(*), max(deleted_at) from public.records_trash
  where public.my_role() = 'admin'
  group by collection order by 3 desc
$$;

-- Restore everything deleted since a time (admin only). Existing rows are left as they are.
create or replace function public.restore_deleted(p_since timestamptz)
returns integer language plpgsql security definer set search_path = public as $$
declare n integer;
begin
  if public.my_role() <> 'admin' then raise exception 'Only admin can restore'; end if;
  with latest as (
    select distinct on (collection, id) collection, id, data, created_at
    from public.records_trash where deleted_at >= p_since
    order by collection, id, deleted_at desc
  ), ins as (
    insert into public.records (collection, id, data, created_at)
    select collection, id, data, coalesce(created_at, now()) from latest
    on conflict (collection, id) do nothing
    returning 1
  ) select count(*) into n from ins;
  return n;
end $$;
grant execute on function public.trash_summary() to authenticated;
grant execute on function public.restore_deleted(timestamptz) to authenticated;
