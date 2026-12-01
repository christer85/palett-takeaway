-- Rettelse: tilgang gitt til en e-post som allerede har en bekreftet bruker ble ikke koblet,
-- fordi koblingen bare skjedde når brukeren ble opprettet/bekreftet. Nå kobles det også når
-- tilgangen (eller medarbeiderkortet) lages eller e-posten endres.
create or replace function private.link_access_to_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if new.email is not null and new.user_id is null then
    select u.id into new.user_id
      from auth.users u
     where lower(u.email) = lower(new.email) and u.email_confirmed_at is not null
     limit 1;
  end if;
  return new;
end;
$$;
revoke execute on function private.link_access_to_user() from public, anon, authenticated;

create trigger link_access_to_user
  before insert or update of email on public.user_access
  for each row execute function private.link_access_to_user();

create trigger link_employee_to_user
  before insert or update of email on public.employees
  for each row execute function private.link_access_to_user();

-- Koble rader som allerede står uten bruker
update public.user_access ua
   set user_id = u.id, updated_at = now()
  from auth.users u
 where ua.user_id is null and ua.email is not null
   and lower(u.email) = lower(ua.email) and u.email_confirmed_at is not null;

update public.employees e
   set user_id = u.id, updated_at = now()
  from auth.users u
 where e.user_id is null and e.email is not null
   and lower(u.email) = lower(e.email) and u.email_confirmed_at is not null;
