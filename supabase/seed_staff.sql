-- Fase 7 · testdata for vaktplan (kjøres etter seed.sql). Beholder eksisterende ansatte og vakter og legger til:
-- 3 avdelinger, grupper, funksjoner, Tripletex-nummer, 2 nye ansatte, en ny uke som utkast, tilgjengelighet,
-- lønnsarter, feriesaldo og nyheter.
do $seed$
declare
  v_loc uuid;
  d_kjokken uuid; d_front uuid; d_levering uuid;
  g_prod uuid; g_fast uuid; g_ekstra uuid;
  r_kokk uuid; r_kasse uuid; r_sjafor uuid; r_leder uuid;
  e_nora uuid; e_sander uuid;
  v_monday date := date_trunc('week', (now() at time zone 'Europe/Oslo'))::date + 7; -- neste uke (utkast)
  n int; d date; prod record; v_emp uuid;
  emp_by_name jsonb;
begin
  select id into v_loc from public.locations where slug = 'palett';
  if v_loc is null then raise exception 'Kjør seed.sql først'; end if;
  if exists (select 1 from public.departments where location_id = v_loc) then raise notice 'Avdelinger finnes allerede – hopper over'; return; end if;

  select id into r_kokk from public.staff_roles where location_id = v_loc and name = 'Kokk';
  select id into r_kasse from public.staff_roles where location_id = v_loc and name = 'Kasse';
  select id into r_sjafor from public.staff_roles where location_id = v_loc and name = 'Sjåfør';
  select id into r_leder from public.staff_roles where location_id = v_loc and name = 'Skiftleder';

  insert into public.departments (location_id, name, color, sort_order) values (v_loc, 'Kjøkken', '#d9573b', 1) returning id into d_kjokken;
  insert into public.departments (location_id, name, color, sort_order) values (v_loc, 'Front', '#1d6b4f', 2) returning id into d_front;
  insert into public.departments (location_id, name, color, sort_order) values (v_loc, 'Levering', '#3b6fd9', 3) returning id into d_levering;

  insert into public.employee_groups (location_id, name, sort_order) values (v_loc, 'Produksjonsmedarbeider', 1) returning id into g_prod;
  insert into public.employee_groups (location_id, name, sort_order) values (v_loc, 'Fast ansatt', 2) returning id into g_fast;
  insert into public.employee_groups (location_id, name, sort_order) values (v_loc, 'Ekstrahjelp', 3) returning id into g_ekstra;

  -- To nye ansatte
  insert into public.employees (location_id, first_name, last_name, phone, email, started_on)
  values (v_loc, 'Nora', 'Bakke', '4791234509', 'nora.bakke@example.no', '2026-08-15') returning id into e_nora;
  insert into public.contracts (location_id, employee_id, staff_role_id, employment_type, position_pct, hourly_wage_ore, valid_from)
  values (v_loc, e_nora, r_kokk, 'hourly', 50, 21000, '2026-08-15');
  insert into public.employees (location_id, first_name, last_name, phone, email, started_on)
  values (v_loc, 'Sander', 'Vik', '4791234510', 'sander.vik@example.no', '2026-10-01') returning id into e_sander;
  insert into public.contracts (location_id, employee_id, staff_role_id, employment_type, position_pct, hourly_wage_ore, valid_from)
  values (v_loc, e_sander, r_kasse, 'hourly', 0, 19000, '2026-10-01');

  -- Tripletex-ansattnummer 1001–1010 etter ansettelsesdato
  update public.employees e set tripletex_no = x.no
    from (select id, (1000 + row_number() over (order by started_on, first_name))::text no from public.employees where location_id = v_loc) x
   where e.id = x.id;

  -- Avdeling, funksjon og gruppe ut fra gjeldende avtale
  insert into public.employee_departments (employee_id, department_id, location_id, is_primary)
  select c.employee_id,
         case c.staff_role_id when r_kokk then d_kjokken when r_sjafor then d_levering else d_front end,
         v_loc, true
    from public.contracts c where c.location_id = v_loc and c.valid_to is null;
  -- Skiftledere jobber også på kjøkkenet
  insert into public.employee_departments (employee_id, department_id, location_id)
  select c.employee_id, d_kjokken, v_loc from public.contracts c where c.location_id = v_loc and c.valid_to is null and c.staff_role_id = r_leder;

  insert into public.employee_roles (employee_id, staff_role_id, location_id)
  select c.employee_id, c.staff_role_id, v_loc from public.contracts c where c.location_id = v_loc and c.valid_to is null and c.staff_role_id is not null;
  insert into public.employee_roles (employee_id, staff_role_id, location_id)
  select c.employee_id, r_kasse, v_loc from public.contracts c where c.location_id = v_loc and c.valid_to is null and c.staff_role_id = r_leder;

  insert into public.employee_group_members (employee_id, group_id, location_id)
  select c.employee_id, case when c.staff_role_id = r_kokk then g_prod when c.employment_type = 'fixed' then g_fast else g_ekstra end, v_loc
    from public.contracts c where c.location_id = v_loc and c.valid_to is null;

  -- Avdeling på eksisterende vakter ut fra funksjon
  update public.shifts s set department_id = case s.staff_role_id when r_kokk then d_kjokken when r_sjafor then d_levering else d_front end
   where s.location_id = v_loc and s.department_id is null;

  -- Neste uke (uten vakter fra før) som utkast: Kjøkken, Front og Levering
  select jsonb_object_agg(first_name, id) into emp_by_name from public.employees where location_id = v_loc;
  for n in 0..6 loop
    d := v_monday + n;
    for prod in
      select * from (values
        (case when n % 2 = 0 then 'Amira' else 'Nora' end, r_kokk, d_kjokken, '09:30', '16:00', 30),
        (case when n % 2 = 0 then 'Lukas' else 'Amira' end, r_kokk, d_kjokken, '15:30', '22:30', 30),
        (case when n % 2 = 0 then 'Ingrid' else 'Jonas' end, r_leder, d_front, '09:30', '17:00', 30),
        (case when n % 2 = 0 then 'Jonas' else 'Ingrid' end, r_leder, d_front, '15:00', '22:30', 30),
        (case when n % 3 = 0 then 'Sofie' when n % 3 = 1 then 'Sander' else 'Emil' end, r_kasse, d_front, '10:45', '16:00', 30),
        (case when n % 3 = 0 then 'Thea' when n % 3 = 1 then 'Emil' else 'Sander' end, r_kasse, d_front, '16:00', '22:15', 30),
        ('Mathias', r_sjafor, d_levering, '16:30', '21:30', 0)
      ) as s(who, role, dept, st, en, brk)
    loop
      v_emp := (emp_by_name ->> prod.who)::uuid;
      if (n = 2 and prod.role = r_kasse and prod.st = '16:00') or (n = 5 and prod.role = r_sjafor) then v_emp := null; end if; -- ledige vakter
      insert into public.shifts (location_id, employee_id, staff_role_id, department_id, starts_at, ends_at, break_minutes, is_published)
      values (v_loc, v_emp, prod.role, prod.dept, (d + prod.st::time) at time zone 'Europe/Oslo', (d + prod.en::time) at time zone 'Europe/Oslo', prod.brk, false);
    end loop;
  end loop;

  -- Tilgjengelighet: Thea har eksamen onsdag, Emil kan ikke lørdag kveld, Sander kan ikke mandag
  insert into public.availability (location_id, employee_id, starts_at, ends_at, reason) values
    (v_loc, (emp_by_name ->> 'Thea')::uuid, (v_monday + 2)::timestamp at time zone 'Europe/Oslo', (v_monday + 3)::timestamp at time zone 'Europe/Oslo', 'Eksamen'),
    (v_loc, (emp_by_name ->> 'Emil')::uuid, (v_monday + 5 + time '15:00') at time zone 'Europe/Oslo', (v_monday + 6)::timestamp at time zone 'Europe/Oslo', null),
    (v_loc, (emp_by_name ->> 'Sander')::uuid, v_monday::timestamp at time zone 'Europe/Oslo', (v_monday + 1)::timestamp at time zone 'Europe/Oslo', 'Skole');

  -- Lønnsarter (Tripletex-numre er eksempler – endres under Vaktplan → Innstillinger → Lønn)
  insert into public.wage_types (location_id, name, kind, tripletex_code, weekdays, from_time, to_time, rate_ore, sort_order) values
    (v_loc, 'Timelønn', 'base', '100', '{1,2,3,4,5,6,7}', null, null, null, 1),
    (v_loc, 'Kveldstillegg', 'supplement', '210', '{1,2,3,4,5}', '18:00', '23:59', 2500, 2),
    (v_loc, 'Helgetillegg', 'supplement', '220', '{6,7}', null, null, 4000, 3);

  -- Feriesaldo i år
  insert into public.vacation_balances (employee_id, year, location_id, entitled_days, carried_over_days)
  select id, extract(year from now())::int, v_loc, 25, case when started_on < '2025-01-01' then 3 else 0 end
    from public.employees where location_id = v_loc;

  update public.absences set days = (ends_on - starts_on + 1) where location_id = v_loc and days is null;

  insert into public.news_posts (location_id, department_id, title, body, is_pinned) values
    (v_loc, null, 'Julebord 12. desember', 'Vi stenger kl. 18 fredag 12. desember og tar julebord sammen. Påmelding til Ingrid innen fredag.', true),
    (v_loc, d_kjokken, 'Ny leverandør av laks', 'Fra mandag kommer laksen fra Hav & Fjord. Den leveres ferdig porsjonert – sjekk temperatur ved mottak.', false);

  update public.settings set weekly_labor_budget_ore = 4800000 where location_id = v_loc;
end
$seed$;
