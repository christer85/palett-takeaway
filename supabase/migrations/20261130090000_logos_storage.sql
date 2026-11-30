-- Logo per sted i Supabase Storage. Filer lagres som <location_id>/<filnavn>.
-- Bøtta er offentlig for lesing (logoen vises for gjester); bare Full tilgang kan laste opp og slette.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('logos', 'logos', true, 2097152, array['image/png', 'image/jpeg', 'image/webp'])
on conflict (id) do nothing;

create or replace function private.storage_location_id(object_name text)
returns uuid
language sql
immutable
set search_path = ''
as $$
  select case
    when (storage.foldername(object_name))[1] ~ '^[0-9a-f-]{36}$' then ((storage.foldername(object_name))[1])::uuid
  end;
$$;
grant execute on function private.storage_location_id(text) to authenticated;

create policy "Medlemmer ser logoer" on storage.objects for select to authenticated
  using (bucket_id = 'logos' and (select private.has_location_access(private.storage_location_id(name))));
create policy "Full tilgang laster opp logo" on storage.objects for insert to authenticated
  with check (bucket_id = 'logos' and (select private.has_location_role(private.storage_location_id(name), '{full}')));
create policy "Full tilgang endrer logo" on storage.objects for update to authenticated
  using (bucket_id = 'logos' and (select private.has_location_role(private.storage_location_id(name), '{full}')));
create policy "Full tilgang sletter logo" on storage.objects for delete to authenticated
  using (bucket_id = 'logos' and (select private.has_location_role(private.storage_location_id(name), '{full}')));
