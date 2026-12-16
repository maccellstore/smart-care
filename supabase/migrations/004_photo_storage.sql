-- Private photo storage: device condition / bench photos and staff profile photos.
-- Files live under "<org_id>/..." and only that company's staff (or the super admin) can read or add them.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('smartcare-photos', 'smartcare-photos', false, 8388608, array['image/jpeg','image/png','image/webp','image/heic','image/heif'])
on conflict (id) do update set public = false, file_size_limit = excluded.file_size_limit, allowed_mime_types = excluded.allowed_mime_types;

create or replace function public.photo_path_allowed(p_name text) returns boolean
language sql stable security definer set search_path = public as $$
  select public.is_super() or (public.is_staff() and split_part(p_name, '/', 1) = public.my_org()::text)
$$;

drop policy if exists "smartcare photos read" on storage.objects;
drop policy if exists "smartcare photos insert" on storage.objects;
drop policy if exists "smartcare photos update" on storage.objects;
drop policy if exists "smartcare photos delete" on storage.objects;
create policy "smartcare photos read" on storage.objects for select to authenticated
  using (bucket_id = 'smartcare-photos' and public.photo_path_allowed(name));
create policy "smartcare photos insert" on storage.objects for insert to authenticated
  with check (bucket_id = 'smartcare-photos' and public.photo_path_allowed(name));
create policy "smartcare photos update" on storage.objects for update to authenticated
  using (bucket_id = 'smartcare-photos' and public.photo_path_allowed(name))
  with check (bucket_id = 'smartcare-photos' and public.photo_path_allowed(name));
create policy "smartcare photos delete" on storage.objects for delete to authenticated
  using (bucket_id = 'smartcare-photos' and public.photo_path_allowed(name) and (public.is_super() or public.my_role() in ('admin','manager')));
