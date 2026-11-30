-- Innlogging med passord (i tillegg til kode på e-post).
-- Appen må vite om innlogget bruker har laget passord, for å kreve det etter første innlogging.
-- auth.users er ikke tilgjengelig for innloggede brukere, så sjekken kjører som definer i private.

create or replace function private.has_password()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select coalesce(
    (select coalesce(u.encrypted_password, '') <> '' from auth.users u where u.id = (select auth.uid())),
    false
  );
$$;
revoke execute on function private.has_password() from public, anon;
grant execute on function private.has_password() to authenticated;

create or replace function public.has_password()
returns boolean
language sql
stable
security invoker
set search_path = ''
as $$
  select private.has_password();
$$;
revoke execute on function public.has_password() from public, anon;
grant execute on function public.has_password() to authenticated;
