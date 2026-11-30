-- Palett Backoffice · Row Level Security
-- Prinsipp: alt filtreres på location_id via user_access.
--   Full tilgang  → alt på stedet, inkl. tilgangsstyring
--   Leder         → alt på stedet unntatt tilgangsstyring og stedets grunndata
--   Ansatt        → lese drift (meny, ordrer, vakter), jobbe med ordrer, egne stemplinger og søknader. Ingen lønnsdata.

-- Ingen tilgang for anonyme brukere på noen tabell
revoke all on all tables in schema public from anon;
alter default privileges in schema public revoke all on tables from anon;

create or replace function private.is_my_employee(emp uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.employees e
     where e.id = emp and e.user_id = (select auth.uid())
  );
$$;
revoke execute on function private.is_my_employee(uuid) from public, anon;
grant execute on function private.is_my_employee(uuid) to authenticated;

-- Slå på RLS på alle tabeller i public
do $$
declare t record;
begin
  for t in select tablename from pg_tables where schemaname = 'public' loop
    execute format('alter table public.%I enable row level security', t.tablename);
  end loop;
end $$;

-- 1) Driftstabeller: alle med tilgang kan lese, leder og full kan endre ----------
do $$
declare tbl text;
begin
  foreach tbl in array array[
    'opening_hours', 'goods_groups', 'categories', 'products', 'option_groups', 'product_options',
    'product_option_groups', 'customers', 'rewards_programs', 'discounts', 'channels', 'tills',
    'till_days', 'staff_roles', 'shift_templates', 'shifts', 'absences', 'pay_periods',
    'deviations', 'employees', 'settings'
  ] loop
    execute format($f$
      create policy "Medlemmer leser" on public.%1$I for select to authenticated
        using ((select private.has_location_access(location_id)));
      create policy "Ledere oppretter" on public.%1$I for insert to authenticated
        with check ((select private.has_location_role(location_id, '{full,leader}')));
      create policy "Ledere endrer" on public.%1$I for update to authenticated
        using ((select private.has_location_role(location_id, '{full,leader}')))
        with check ((select private.has_location_role(location_id, '{full,leader}')));
      create policy "Ledere sletter" on public.%1$I for delete to authenticated
        using ((select private.has_location_role(location_id, '{full,leader}')));
    $f$, tbl);
  end loop;
end $$;

-- 2) Lønnsdata: bare leder og full -------------------------------------------
do $$
declare tbl text;
begin
  foreach tbl in array array['contracts', 'contract_templates'] loop
    execute format($f$
      create policy "Ledere leser og endrer" on public.%1$I for all to authenticated
        using ((select private.has_location_role(location_id, '{full,leader}')))
        with check ((select private.has_location_role(location_id, '{full,leader}')));
    $f$, tbl);
  end loop;
end $$;

-- 3) Ordrer: alle med tilgang jobber med ordrer, bare ledere sletter -------------
do $$
declare tbl text;
begin
  foreach tbl in array array['orders', 'order_items'] loop
    execute format($f$
      create policy "Medlemmer leser" on public.%1$I for select to authenticated
        using ((select private.has_location_access(location_id)));
      create policy "Medlemmer oppretter" on public.%1$I for insert to authenticated
        with check ((select private.has_location_access(location_id)));
      create policy "Medlemmer endrer" on public.%1$I for update to authenticated
        using ((select private.has_location_access(location_id)))
        with check ((select private.has_location_access(location_id)));
      create policy "Ledere sletter" on public.%1$I for delete to authenticated
        using ((select private.has_location_role(location_id, '{full,leader}')));
    $f$, tbl);
  end loop;
end $$;

-- Ordrehendelser er en logg: lese og legge til, aldri endre
create policy "Medlemmer leser" on public.order_events for select to authenticated
  using ((select private.has_location_access(location_id)));
create policy "Medlemmer legger til" on public.order_events for insert to authenticated
  with check ((select private.has_location_access(location_id)) and created_by = (select auth.uid()));

-- 4) Stemplinger og søknader: ledere alt, ansatte sine egne -----------------------
create policy "Ledere leser og endrer" on public.punches for all to authenticated
  using ((select private.has_location_role(location_id, '{full,leader}')))
  with check ((select private.has_location_role(location_id, '{full,leader}')));
create policy "Ansatte leser egne" on public.punches for select to authenticated
  using ((select private.has_location_access(location_id)) and (select private.is_my_employee(employee_id)));
create policy "Ansatte stempler selv" on public.punches for insert to authenticated
  with check ((select private.has_location_access(location_id)) and (select private.is_my_employee(employee_id)) and status = 'pending');
create policy "Ansatte endrer egne ventende" on public.punches for update to authenticated
  using ((select private.has_location_access(location_id)) and (select private.is_my_employee(employee_id)) and status = 'pending')
  with check ((select private.has_location_access(location_id)) and (select private.is_my_employee(employee_id)) and status = 'pending');

create policy "Ledere leser og endrer" on public.requests for all to authenticated
  using ((select private.has_location_role(location_id, '{full,leader}')))
  with check ((select private.has_location_role(location_id, '{full,leader}')));
create policy "Ansatte leser egne" on public.requests for select to authenticated
  using ((select private.has_location_access(location_id)) and (select private.is_my_employee(employee_id)));
create policy "Ansatte sender søknad" on public.requests for insert to authenticated
  with check ((select private.has_location_access(location_id)) and (select private.is_my_employee(employee_id)) and status = 'pending');

-- 5) Steder og organisasjoner -----------------------------------------------------
create policy "Medlemmer leser" on public.locations for select to authenticated
  using ((select private.has_location_access(id)));
create policy "Full tilgang endrer" on public.locations for update to authenticated
  using ((select private.has_location_role(id, '{full}')))
  with check ((select private.has_location_role(id, '{full}')));

create policy "Medlemmer leser" on public.organizations for select to authenticated
  using (exists (
    select 1 from public.locations l
     where l.organization_id = organizations.id
       and (select private.has_location_access(l.id))
  ));
create policy "Full tilgang endrer" on public.organizations for update to authenticated
  using (exists (
    select 1 from public.locations l
     where l.organization_id = organizations.id
       and (select private.has_location_role(l.id, '{full}'))
  ));

-- 6) Brukere og tilgang -----------------------------------------------------------
create policy "Se seg selv og kolleger" on public.users for select to authenticated
  using (id = (select auth.uid()) or (select private.shares_location_with(id)));
create policy "Endre seg selv" on public.users for update to authenticated
  using (id = (select auth.uid()))
  with check (id = (select auth.uid()));

create policy "Se egen tilgang" on public.user_access for select to authenticated
  using (user_id = (select auth.uid()) or (select private.has_location_role(location_id, '{full,leader}')));
create policy "Full tilgang gir tilgang" on public.user_access for insert to authenticated
  with check ((select private.has_location_role(location_id, '{full}')));
create policy "Full tilgang endrer tilgang" on public.user_access for update to authenticated
  using ((select private.has_location_role(location_id, '{full}')))
  with check ((select private.has_location_role(location_id, '{full}')));
create policy "Full tilgang fjerner tilgang" on public.user_access for delete to authenticated
  using ((select private.has_location_role(location_id, '{full}')) and user_id is distinct from (select auth.uid()));

-- 7) Tilbakemeldinger -------------------------------------------------------------
create policy "Sende egen" on public.feedback for insert to authenticated
  with check (user_id = (select auth.uid()) and (location_id is null or (select private.has_location_access(location_id))));
create policy "Lese egne eller stedets" on public.feedback for select to authenticated
  using (user_id = (select auth.uid()) or (select private.has_location_role(location_id, '{full}')));
