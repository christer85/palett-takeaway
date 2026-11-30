-- Palett Backoffice · fase 10: innlogging med e-post (kode) og Google/Microsoft.
-- Tilgang kan gis på e-post eller telefon. Kobles til brukeren først når e-post/telefon er bekreftet.

alter table public.users add column if not exists email text;
create index if not exists users_email_idx on public.users (lower(email));

alter table public.user_access alter column phone drop not null;
alter table public.user_access add column if not exists email text
  check (email is null or email ~ '^[^\s@]+@[^\s@]+\.[^\s@]+$');
alter table public.user_access add constraint user_access_phone_or_email check (phone is not null or email is not null);
create unique index if not exists user_access_location_email_key on public.user_access (location_id, lower(email)) where email is not null;

create or replace function private.handle_auth_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.users (id, phone, email)
  values (new.id, new.phone, lower(new.email))
  on conflict (id) do update set phone = excluded.phone, email = excluded.email, updated_at = now();

  -- Telefon: bare når nummeret er bekreftet med kode
  if new.phone is not null and new.phone <> '' and new.phone_confirmed_at is not null then
    update public.user_access set user_id = new.id, updated_at = now()
     where phone = new.phone and user_id is distinct from new.id;
    update public.employees set user_id = new.id, updated_at = now()
     where phone = new.phone and user_id is null;
  end if;

  -- E-post: bare når adressen er bekreftet (kode på e-post eller bekreftet hos Google/Microsoft)
  if new.email is not null and new.email_confirmed_at is not null then
    update public.user_access set user_id = new.id, updated_at = now()
     where lower(email) = lower(new.email) and user_id is distinct from new.id;
    update public.employees set user_id = new.id, updated_at = now()
     where lower(email) = lower(new.email) and user_id is null;
  end if;
  return new;
end;
$$;
revoke execute on function private.handle_auth_user() from public, anon, authenticated;

create or replace trigger on_auth_user_changed
  after insert or update of phone, email, phone_confirmed_at, email_confirmed_at on auth.users
  for each row execute function private.handle_auth_user();
