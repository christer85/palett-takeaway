-- Meny: produktbilder i Storage og sortering med dra-og-slipp

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('product-images', 'product-images', true, 5242880, array['image/png', 'image/jpeg', 'image/webp'])
on conflict (id) do nothing;

create policy "Medlemmer ser produktbilder" on storage.objects for select to authenticated
  using (bucket_id = 'product-images' and (select private.has_location_access(private.storage_location_id(name))));
create policy "Ledere laster opp produktbilder" on storage.objects for insert to authenticated
  with check (bucket_id = 'product-images' and (select private.has_location_role(private.storage_location_id(name), '{full,leader}')));
create policy "Ledere endrer produktbilder" on storage.objects for update to authenticated
  using (bucket_id = 'product-images' and (select private.has_location_role(private.storage_location_id(name), '{full,leader}')));
create policy "Ledere sletter produktbilder" on storage.objects for delete to authenticated
  using (bucket_id = 'product-images' and (select private.has_location_role(private.storage_location_id(name), '{full,leader}')));

-- Setter sort_order etter rekkefølgen i lista. Kjører som innlogget bruker, så RLS gjelder.
create or replace function public.reorder_products(ids uuid[])
returns void
language sql
security invoker
set search_path = ''
as $$
  update public.products p
     set sort_order = x.ord
    from unnest(ids) with ordinality as x(id, ord)
   where p.id = x.id;
$$;

create or replace function public.reorder_categories(ids uuid[])
returns void
language sql
security invoker
set search_path = ''
as $$
  update public.categories c
     set sort_order = x.ord
    from unnest(ids) with ordinality as x(id, ord)
   where c.id = x.id;
$$;

revoke execute on function public.reorder_products(uuid[]) from public, anon;
revoke execute on function public.reorder_categories(uuid[]) from public, anon;
grant execute on function public.reorder_products(uuid[]) to authenticated;
grant execute on function public.reorder_categories(uuid[]) to authenticated;
