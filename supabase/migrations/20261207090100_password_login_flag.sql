-- Supabase gir også kode-brukere et tilfeldig passord-hash, så encrypted_password kan ikke brukes
-- til å se om brukeren selv har laget passord. Vi noterer det i stedet når passordet endres.

create table if not exists private.password_set (
  user_id uuid primary key references auth.users (id) on delete cascade,
  set_at timestamptz not null default now()
);
alter table private.password_set enable row level security;
revoke all on private.password_set from public, anon, authenticated;

create or replace function private.on_password_change()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into private.password_set (user_id, set_at) values (new.id, now())
  on conflict (user_id) do update set set_at = excluded.set_at;
  return new;
end;
$$;
revoke execute on function private.on_password_change() from public, anon, authenticated;

create trigger on_auth_password_change
  after update of encrypted_password on auth.users
  for each row
  when (old.encrypted_password is distinct from new.encrypted_password)
  execute function private.on_password_change();

create or replace function private.has_password()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (select 1 from private.password_set p where p.user_id = (select auth.uid()));
$$;
