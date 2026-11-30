-- Fase 7 · RLS for vaktplan
--   Full tilgang (admin): alt på stedet
--   Leder: vaktplan, timelister og ansatte i avdelingene hen leder (department_leaders)
--   Ansatt: egne data + publiserte vakter i egne avdelinger og ledige vakter der

create or replace function private.is_admin(loc uuid)
returns boolean language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.user_access ua where ua.location_id = loc and ua.user_id = (select auth.uid()) and ua.role = 'full');
$$;

create or replace function private.leads_department(dept uuid)
returns boolean language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.department_leaders dl
      join public.user_access ua on ua.location_id = dl.location_id and ua.user_id = dl.user_id and ua.role in ('full', 'leader')
     where dl.department_id = dept and dl.user_id = (select auth.uid())
  );
$$;

-- Kan administrere avdelingen: admin på stedet eller leder for avdelingen
create or replace function private.can_manage_department(dept uuid)
returns boolean language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.departments d where d.id = dept and private.is_admin(d.location_id))
      or private.leads_department(dept);
$$;

-- Kan administrere den ansatte: admin, eller leder for en av den ansattes avdelinger
create or replace function private.can_manage_employee(emp uuid)
returns boolean language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.employees e where e.id = emp and private.is_admin(e.location_id))
      or exists (
        select 1 from public.employee_departments ed
          join public.department_leaders dl on dl.department_id = ed.department_id
          join public.user_access ua on ua.location_id = dl.location_id and ua.user_id = dl.user_id and ua.role in ('full', 'leader')
         where ed.employee_id = emp and dl.user_id = (select auth.uid())
      );
$$;

-- Avdelinger der innlogget bruker er ansatt
create or replace function private.in_my_departments(dept uuid)
returns boolean language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.employee_departments ed
      join public.employees e on e.id = ed.employee_id
     where ed.department_id = dept and e.user_id = (select auth.uid()) and e.is_active
  );
$$;

-- Leder for minst én avdeling på stedet (eller admin)
create or replace function private.is_planner(loc uuid)
returns boolean language sql stable security definer set search_path = '' as $$
  select private.is_admin(loc) or exists (
    select 1 from public.department_leaders dl
      join public.user_access ua on ua.location_id = dl.location_id and ua.user_id = dl.user_id and ua.role in ('full', 'leader')
     where dl.location_id = loc and dl.user_id = (select auth.uid())
  );
$$;

do $$
declare f text;
begin
  foreach f in array array['is_admin(uuid)', 'leads_department(uuid)', 'can_manage_department(uuid)', 'can_manage_employee(uuid)', 'in_my_departments(uuid)', 'is_planner(uuid)'] loop
    execute format('revoke execute on function private.%s from public, anon', f);
    execute format('grant execute on function private.%s to authenticated', f);
  end loop;
end $$;

-- RLS på nye tabeller
alter table public.departments enable row level security;
alter table public.department_leaders enable row level security;
alter table public.employee_departments enable row level security;
alter table public.employee_groups enable row level security;
alter table public.employee_group_members enable row level security;
alter table public.employee_roles enable row level security;
alter table public.availability enable row level security;
alter table public.payroll_exports enable row level security;
alter table public.timesheet_entries enable row level security;
alter table public.wage_types enable row level security;
alter table public.vacation_balances enable row level security;
alter table public.schedule_templates enable row level security;
alter table public.news_posts enable row level security;
alter table public.push_subscriptions enable row level security;

-- Oppslagstabeller: alle på stedet leser, admin endrer
do $$
declare tbl text;
begin
  foreach tbl in array array['departments', 'department_leaders', 'employee_groups', 'wage_types'] loop
    execute format($f$
      create policy "Medlemmer leser" on public.%1$I for select to authenticated using ((select private.has_location_access(location_id)));
      create policy "Admin endrer" on public.%1$I for all to authenticated
        using ((select private.is_admin(location_id))) with check ((select private.is_admin(location_id)));
    $f$, tbl);
  end loop;
end $$;

-- Koblinger ansatt ↔ avdeling/gruppe/funksjon: alle leser, den som administrerer den ansatte endrer
do $$
declare tbl text;
begin
  foreach tbl in array array['employee_departments', 'employee_group_members', 'employee_roles'] loop
    execute format($f$
      create policy "Medlemmer leser" on public.%1$I for select to authenticated using ((select private.has_location_access(location_id)));
      create policy "Ledere endrer" on public.%1$I for all to authenticated
        using ((select private.can_manage_employee(employee_id)) or (select private.is_admin(location_id)))
        with check ((select private.can_manage_employee(employee_id)) or (select private.is_admin(location_id)));
    $f$, tbl);
  end loop;
end $$;

-- Eksisterende regler endres med ALTER POLICY (ingen regler slettes) -----------------------

-- Vakter
alter policy "Medlemmer leser" on public.shifts using (
  (select private.is_admin(location_id))
  or (department_id is not null and (select private.leads_department(department_id)))
  or (select private.is_my_employee(employee_id))
  or (is_published and department_id is not null and (select private.in_my_departments(department_id)))
);
alter policy "Ledere oppretter" on public.shifts
  with check ((select private.is_admin(location_id)) or (department_id is not null and (select private.leads_department(department_id))));
alter policy "Ledere endrer" on public.shifts
  using ((select private.is_admin(location_id)) or (department_id is not null and (select private.leads_department(department_id))))
  with check ((select private.is_admin(location_id)) or (department_id is not null and (select private.leads_department(department_id))));
alter policy "Ledere sletter" on public.shifts
  using ((select private.is_admin(location_id)) or (department_id is not null and (select private.leads_department(department_id))));

-- Ansatte
alter policy "Ledere oppretter" on public.employees with check ((select private.is_planner(location_id)));
alter policy "Ledere endrer" on public.employees
  using ((select private.can_manage_employee(id)) or (select private.is_admin(location_id)))
  with check ((select private.is_planner(location_id)));
alter policy "Ledere sletter" on public.employees using ((select private.is_admin(location_id)));

-- Avtaler, stemplinger, søknader: den som administrerer den ansatte
alter policy "Ledere leser og endrer" on public.contracts
  using ((select private.can_manage_employee(employee_id))) with check ((select private.can_manage_employee(employee_id)));
alter policy "Ledere leser og endrer" on public.punches
  using ((select private.can_manage_employee(employee_id))) with check ((select private.can_manage_employee(employee_id)));
alter policy "Ledere leser og endrer" on public.requests
  using ((select private.can_manage_employee(employee_id))) with check ((select private.can_manage_employee(employee_id)));
create policy "Mottaker ser vaktbytte" on public.requests for select to authenticated
  using (target_employee_id is not null and (select private.is_my_employee(target_employee_id)));
create policy "Mottaker svarer på vaktbytte" on public.requests for update to authenticated
  using (kind = 'shift_swap' and status = 'pending' and target_employee_id is not null and (select private.is_my_employee(target_employee_id)))
  with check (kind = 'shift_swap' and target_employee_id is not null and (select private.is_my_employee(target_employee_id)));

-- Fravær og avvik
alter policy "Medlemmer leser" on public.absences
  using ((select private.can_manage_employee(employee_id)) or (select private.is_my_employee(employee_id)));
alter policy "Ledere oppretter" on public.absences
  with check ((select private.can_manage_employee(employee_id)) or ((select private.is_my_employee(employee_id)) and status = 'pending'));
alter policy "Ledere endrer" on public.absences
  using ((select private.can_manage_employee(employee_id))) with check ((select private.can_manage_employee(employee_id)));
alter policy "Ledere sletter" on public.absences using ((select private.can_manage_employee(employee_id)));

alter policy "Medlemmer leser" on public.deviations
  using ((select private.can_manage_employee(employee_id)) or (select private.is_my_employee(employee_id)));
alter policy "Ledere oppretter" on public.deviations with check ((select private.can_manage_employee(employee_id)));
alter policy "Ledere endrer" on public.deviations
  using ((select private.can_manage_employee(employee_id))) with check ((select private.can_manage_employee(employee_id)));
alter policy "Ledere sletter" on public.deviations using ((select private.can_manage_employee(employee_id)));

-- Nye tabeller per ansatt
create policy "Ledere leser og endrer" on public.availability for all to authenticated
  using ((select private.can_manage_employee(employee_id))) with check ((select private.can_manage_employee(employee_id)));
create policy "Ansatte styrer egen tilgjengelighet" on public.availability for all to authenticated
  using ((select private.is_my_employee(employee_id))) with check ((select private.is_my_employee(employee_id)));
-- Ansatte ser kollegers utilgjengelighet i egen avdeling (uten grunn – grunnen vises ikke i appen)
create policy "Planleggere ser all tilgjengelighet" on public.availability for select to authenticated using ((select private.is_planner(location_id)));

create policy "Ledere leser og endrer" on public.timesheet_entries for all to authenticated
  using ((select private.can_manage_employee(employee_id))) with check ((select private.can_manage_employee(employee_id)));
create policy "Ansatte ser egne timer" on public.timesheet_entries for select to authenticated using ((select private.is_my_employee(employee_id)));

create policy "Ledere leser og endrer" on public.vacation_balances for all to authenticated
  using ((select private.can_manage_employee(employee_id))) with check ((select private.can_manage_employee(employee_id)));
create policy "Ansatte ser egen saldo" on public.vacation_balances for select to authenticated using ((select private.is_my_employee(employee_id)));

create policy "Planleggere leser og lager" on public.payroll_exports for all to authenticated
  using ((select private.is_planner(location_id))) with check ((select private.is_planner(location_id)));

create policy "Planleggere styrer maler" on public.schedule_templates for all to authenticated
  using ((select private.is_planner(location_id))) with check ((select private.is_planner(location_id)));

create policy "Les nyheter" on public.news_posts for select to authenticated using (
  (select private.has_location_access(location_id))
  and (department_id is null or (select private.in_my_departments(department_id)) or (select private.can_manage_department(department_id)))
);
create policy "Planleggere skriver nyheter" on public.news_posts for all to authenticated
  using ((select private.is_planner(location_id))) with check ((select private.is_planner(location_id)));

create policy "Egne push-abonnement" on public.push_subscriptions for all to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));

-- Push-mål: abonnementene til ansatte innlogget bruker kan administrere (eller seg selv)
create or replace function public.push_targets(employee_ids uuid[])
returns table (endpoint text, p256dh text, auth text)
language sql stable security definer set search_path = '' as $$
  select ps.endpoint, ps.p256dh, ps.auth
    from public.push_subscriptions ps
    join public.employees e on e.user_id = ps.user_id
   where e.id = any (employee_ids)
     and (private.can_manage_employee(e.id) or e.user_id = (select auth.uid()));
$$;
revoke execute on function public.push_targets(uuid[]) from public, anon;
grant execute on function public.push_targets(uuid[]) to authenticated;

-- Timelister lages fra stemplinger (og planlagte vakter uten stempling). Kjører som innlogget bruker (RLS gjelder).
-- Pausetrekk: oppgitt pause, men minst innstillingens automatiske pause når vakten er lengre enn terskelen.
create or replace function public.generate_timesheets(loc uuid, p_from date, p_to date)
returns integer
language plpgsql
security invoker
set search_path = ''
as $$
declare
  s record;
  n integer := 0;
  threshold integer;
  auto_break integer;
begin
  select coalesce(st.break_threshold_minutes, 330), coalesce(st.auto_break_minutes, 30)
    into threshold, auto_break
    from public.settings st where st.location_id = loc;
  threshold := coalesce(threshold, 330);
  auto_break := coalesce(auto_break, 30);

  -- Stemplinger (bare de som ikke allerede er godkjent/overført)
  for s in
    select p.id punch_id, p.employee_id, p.punched_in_at, p.punched_out_at, p.break_minutes, sh.id shift_id, sh.starts_at, sh.ends_at,
           sh.department_id, sh.staff_role_id
      from public.punches p
      left join public.shifts sh on sh.id = p.shift_id
     where p.location_id = loc
       and (p.punched_in_at at time zone 'Europe/Oslo')::date >= p_from
       and (p.punched_in_at at time zone 'Europe/Oslo')::date < p_to
  loop
    declare
      gross integer := case when s.punched_out_at is null then 0 else floor(extract(epoch from (s.punched_out_at - s.punched_in_at)) / 60)::int end;
      brk integer := greatest(s.break_minutes, case when gross > threshold then auto_break else 0 end);
    begin
      insert into public.timesheet_entries (location_id, employee_id, shift_id, punch_id, department_id, staff_role_id, work_date,
                                            planned_start, planned_end, punched_in, punched_out, unpaid_break_minutes, paid_minutes)
      values (loc, s.employee_id, s.shift_id, s.punch_id, s.department_id, s.staff_role_id, (s.punched_in_at at time zone 'Europe/Oslo')::date,
              s.starts_at, s.ends_at, s.punched_in_at, s.punched_out_at, case when gross = 0 then 0 else brk end, greatest(0, gross - brk))
      on conflict (punch_id) where punch_id is not null do update
        set punched_in = excluded.punched_in, punched_out = excluded.punched_out, unpaid_break_minutes = excluded.unpaid_break_minutes,
            paid_minutes = excluded.paid_minutes, planned_start = excluded.planned_start, planned_end = excluded.planned_end,
            department_id = excluded.department_id, staff_role_id = excluded.staff_role_id
        where public.timesheet_entries.status = 'pending';
      n := n + 1;
    end;
  end loop;

  -- Publiserte vakter som er over, men mangler stempling
  insert into public.timesheet_entries (location_id, employee_id, shift_id, department_id, staff_role_id, work_date, planned_start, planned_end, note)
  select loc, sh.employee_id, sh.id, sh.department_id, sh.staff_role_id, (sh.starts_at at time zone 'Europe/Oslo')::date, sh.starts_at, sh.ends_at, 'Mangler stempling'
    from public.shifts sh
   where sh.location_id = loc
     and sh.employee_id is not null
     and sh.is_published
     and sh.ends_at < now()
     and (sh.starts_at at time zone 'Europe/Oslo')::date >= p_from
     and (sh.starts_at at time zone 'Europe/Oslo')::date < p_to
     and not exists (select 1 from public.punches p where p.shift_id = sh.id)
     and not exists (select 1 from public.timesheet_entries te where te.shift_id = sh.id)
  on conflict do nothing;

  return n;
end;
$$;
revoke execute on function public.generate_timesheets(uuid, date, date) from public, anon;
grant execute on function public.generate_timesheets(uuid, date, date) to authenticated;
