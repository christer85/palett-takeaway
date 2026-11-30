-- Palett Backoffice · Internkontroll · del 2: hjelpefunksjoner, triggere, RLS, lagring og RPC-er

-- Hjelpefunksjoner (security definer, unngår rekursive policyer) --------------------
create or replace function private.ik_is_manager(loc uuid)
returns boolean language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.user_access ua
     where ua.location_id = loc and ua.user_id = (select auth.uid()) and ua.role in ('full', 'leader')
  );
$$;

create or replace function private.ik_my_employee(loc uuid)
returns uuid language sql stable security definer set search_path = '' as $$
  select e.id from public.employees e
   where e.location_id = loc and e.user_id = (select auth.uid()) and e.is_active
   limit 1;
$$;

-- Avvik: leder ser alle; ansatt ser egne innmeldte og de hun/han er ansvarlig for
create or replace function private.ik_can_see_deviation(dev uuid)
returns boolean language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.ik_deviations d
     where d.id = dev
       and private.has_location_access(d.location_id)
       and (
         private.ik_is_manager(d.location_id)
         or (d.deleted_at is null and (d.created_by = (select auth.uid()) or d.responsible_id = private.ik_my_employee(d.location_id)))
       )
  );
$$;

-- Sertifikater: leder ser alle, ansatt bare egne
create or replace function private.ik_can_see_certification(cert uuid)
returns boolean language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.ik_certifications c
     where c.id = cert
       and (private.ik_is_manager(c.location_id) or (c.deleted_at is null and c.employee_id = private.ik_my_employee(c.location_id)))
  );
$$;

-- Vedlegg: samme synlighet som det vedlegget hører til
create or replace function private.ik_can_see_entity(loc uuid, ent public.ik_entity, ent_id uuid)
returns boolean language sql stable security definer set search_path = '' as $$
  select private.has_location_access(loc) and case ent
    when 'avvik' then private.ik_can_see_deviation(ent_id)
    when 'sertifikat' then private.ik_can_see_certification(ent_id)
    else true
  end;
$$;

-- Lagring: <location_id>/<entity>/<entity_id>/<fil>
create or replace function private.ik_storage_can_read(object_name text)
returns boolean language plpgsql stable security definer set search_path = '' as $$
declare
  parts text[] := storage.foldername(object_name);
  v_ent public.ik_entity;
begin
  if coalesce(array_length(parts, 1), 0) < 3 or parts[1] !~ '^[0-9a-f-]{36}$' or parts[3] !~ '^[0-9a-f-]{36}$' then
    return false;
  end if;
  begin
    v_ent := parts[2]::public.ik_entity;
  exception when invalid_text_representation then
    return false;
  end;
  return private.ik_can_see_entity(parts[1]::uuid, v_ent, parts[3]::uuid);
end;
$$;

create or replace function private.ik_storage_can_write(object_name text)
returns boolean language plpgsql stable security definer set search_path = '' as $$
declare
  parts text[] := storage.foldername(object_name);
begin
  if not private.ik_storage_can_read(object_name) then
    return false;
  end if;
  -- Håndbøker og sertifikater lastes opp av ledere; avvik og varemottak av alle med tilgang
  return parts[2] in ('avvik', 'varemottak') or private.ik_is_manager(parts[1]::uuid);
end;
$$;

revoke execute on function private.ik_is_manager(uuid) from public, anon;
revoke execute on function private.ik_my_employee(uuid) from public, anon;
revoke execute on function private.ik_can_see_deviation(uuid) from public, anon;
revoke execute on function private.ik_can_see_certification(uuid) from public, anon;
revoke execute on function private.ik_can_see_entity(uuid, public.ik_entity, uuid) from public, anon;
revoke execute on function private.ik_storage_can_read(text) from public, anon;
revoke execute on function private.ik_storage_can_write(text) from public, anon;
grant execute on function private.ik_is_manager(uuid) to authenticated;
grant execute on function private.ik_my_employee(uuid) to authenticated;
grant execute on function private.ik_can_see_deviation(uuid) to authenticated;
grant execute on function private.ik_can_see_certification(uuid) to authenticated;
grant execute on function private.ik_can_see_entity(uuid, public.ik_entity, uuid) to authenticated;
grant execute on function private.ik_storage_can_read(text) to authenticated;
grant execute on function private.ik_storage_can_write(text) to authenticated;

-- updated_at på alle ik_-tabeller (unntatt historikken) ------------------------------
do $$
declare t text;
begin
  for t in select tablename from pg_tables where schemaname = 'public' and tablename like 'ik\_%' and tablename <> 'ik_audit_log' loop
    execute format('create trigger set_updated_at before update on public.%I for each row execute function private.set_updated_at()', t);
  end loop;
end $$;

-- Historikk: generisk trigger ---------------------------------------------------------
create or replace function private.ik_audit()
returns trigger language plpgsql security definer set search_path = '' as $$
declare
  v_old jsonb := case when tg_op in ('UPDATE', 'DELETE') then to_jsonb(old) end;
  v_new jsonb := case when tg_op in ('INSERT', 'UPDATE') then to_jsonb(new) end;
  v_action text := lower(tg_op);
begin
  if tg_op = 'UPDATE' then
    if v_old = v_new then return new; end if;
    if (v_old ->> 'deleted_at') is null and (v_new ->> 'deleted_at') is not null then v_action := 'soft_delete';
    elsif (v_old ->> 'deleted_at') is not null and (v_new ->> 'deleted_at') is null then v_action := 'restore';
    end if;
  end if;
  insert into public.ik_audit_log (location_id, table_name, row_id, action, old_data, new_data, changed_by)
  values (
    coalesce((v_new ->> 'location_id')::uuid, (v_old ->> 'location_id')::uuid),
    tg_table_name,
    coalesce((v_new ->> 'id')::uuid, (v_old ->> 'id')::uuid),
    v_action, v_old, v_new, (select auth.uid())
  );
  return coalesce(new, old);
end;
$$;
revoke execute on function private.ik_audit() from public, anon, authenticated;

do $$
declare t text;
begin
  for t in select tablename from pg_tables where schemaname = 'public' and tablename like 'ik\_%' and tablename <> 'ik_audit_log' loop
    execute format('create trigger ik_audit after insert or update or delete on public.%I for each row execute function private.ik_audit()', t);
  end loop;
end $$;

-- Avvik: nummerering, lukking og tidslinje ------------------------------------------------
create or replace function private.ik_deviation_before()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if tg_op = 'INSERT' then
    new.year := extract(year from coalesce(new.occurred_at, now()) at time zone 'Europe/Oslo')::smallint;
    perform pg_advisory_xact_lock(hashtextextended('ik_deviation:' || new.location_id::text || ':' || new.year, 0));
    select coalesce(max(d.number), 0) + 1 into new.number
      from public.ik_deviations d where d.location_id = new.location_id and d.year = new.year;
    new.closed_at := null; new.closed_by := null;
    if new.status = 'lukket' then new.closed_at := now(); new.closed_by := (select auth.uid()); end if;
  else
    -- Nummer og år kan ikke endres
    new.year := old.year; new.number := old.number; new.location_id := old.location_id; new.created_by := old.created_by;
    if new.status = 'lukket' and old.status <> 'lukket' then
      new.closed_at := now(); new.closed_by := (select auth.uid());
    elsif new.status <> 'lukket' then
      new.closed_at := null; new.closed_by := null;
    end if;
  end if;
  return new;
end;
$$;
revoke execute on function private.ik_deviation_before() from public, anon, authenticated;
create trigger ik_deviation_before before insert or update on public.ik_deviations
  for each row execute function private.ik_deviation_before();

create or replace function private.ik_deviation_after()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if tg_op = 'INSERT' then
    insert into public.ik_deviation_events (location_id, deviation_id, kind, to_status, body, created_by)
    values (new.location_id, new.id, 'status', new.status, 'Avviket ble registrert', new.created_by);
  elsif new.status is distinct from old.status then
    insert into public.ik_deviation_events (location_id, deviation_id, kind, from_status, to_status, body, created_by)
    values (new.location_id, new.id, 'status', old.status, new.status,
            case when new.status = 'lukket' then new.closing_comment end, (select auth.uid()));
  end if;
  return null;
end;
$$;
revoke execute on function private.ik_deviation_after() from public, anon, authenticated;
create trigger ik_deviation_after after insert or update of status on public.ik_deviations
  for each row execute function private.ik_deviation_after();

-- Fremmednøkler på tvers av tabeller må høre til samme sted (forhindrer kryss-referanser)
create or replace function private.ik_same_location()
returns trigger language plpgsql security definer set search_path = '' as $$
declare v_parent_loc uuid;
begin
  v_parent_loc := case tg_table_name
    when 'ik_deviation_actions' then (select location_id from public.ik_deviations where id = new.deviation_id)
    when 'ik_deviation_events' then (select location_id from public.ik_deviations where id = new.deviation_id)
    when 'ik_risk_items' then (select location_id from public.ik_risk_assessments where id = new.assessment_id)
    when 'ik_risk_actions' then (select location_id from public.ik_risk_items where id = new.item_id)
    when 'ik_handbook_versions' then (select location_id from public.ik_handbooks where id = new.handbook_id)
    when 'ik_handbook_acks' then (select location_id from public.ik_handbook_versions where id = new.version_id)
    when 'ik_activity_occurrences' then (select location_id from public.ik_activities where id = new.activity_id)
    when 'ik_certifications' then (select location_id from public.employees where id = new.employee_id)
    when 'ik_temperature_logs' then (select location_id from public.ik_cold_units where id = new.unit_id)
    when 'ik_cleaning_logs' then (select location_id from public.ik_cleaning_checklists where id = new.checklist_id)
  end;
  if v_parent_loc is distinct from new.location_id then
    raise exception 'Raden må høre til samme sted som %', tg_table_name using errcode = '23514';
  end if;
  return new;
end;
$$;
revoke execute on function private.ik_same_location() from public, anon, authenticated;
do $$
declare t text;
begin
  foreach t in array array['ik_deviation_actions', 'ik_deviation_events', 'ik_risk_items', 'ik_risk_actions', 'ik_handbook_versions',
                           'ik_handbook_acks', 'ik_activity_occurrences', 'ik_certifications', 'ik_temperature_logs', 'ik_cleaning_logs'] loop
    execute format('create trigger ik_same_location before insert or update on public.%I for each row execute function private.ik_same_location()', t);
  end loop;
end $$;

-- Temperatur utenfor grense → avvik automatisk -------------------------------------------
create or replace function private.ik_temperature_check()
returns trigger language plpgsql security definer set search_path = '' as $$
declare
  u public.ik_cold_units;
  v_diff numeric;
  v_dev uuid;
begin
  select * into u from public.ik_cold_units where id = new.unit_id;
  if new.value_c between u.min_c and u.max_c then
    return new;
  end if;
  v_diff := greatest(u.min_c - new.value_c, new.value_c - u.max_c);
  insert into public.ik_deviations (location_id, title, description, category, severity, occurred_at, source, unit_id, created_by, due_date)
  values (
    new.location_id,
    format('Temperatur utenfor grensen: %s %s °C', u.name, replace(new.value_c::text, '.', ',')),
    format('Målt %s °C. Grense for %s er %s til %s °C.%s',
           replace(new.value_c::text, '.', ','), u.name, replace(u.min_c::text, '.', ','), replace(u.max_c::text, '.', ','),
           case when new.comment is not null then E'\nKommentar: ' || new.comment else '' end),
    'mattrygghet',
    case when v_diff >= 5 then 'kritisk'::public.ik_severity when v_diff >= 2 then 'hoy'::public.ik_severity else 'middels'::public.ik_severity end,
    new.measured_at, 'temperatur', u.id, new.created_by, (new.measured_at at time zone 'Europe/Oslo')::date
  )
  returning id into v_dev;
  new.deviation_id := v_dev;
  return new;
end;
$$;
revoke execute on function private.ik_temperature_check() from public, anon, authenticated;
create trigger ik_temperature_check before insert on public.ik_temperature_logs
  for each row execute function private.ik_temperature_check();

-- Varemottak avvist → avvik automatisk ---------------------------------------------------
create or replace function private.ik_goods_receipt_check()
returns trigger language plpgsql security definer set search_path = '' as $$
declare v_dev uuid;
begin
  if new.accepted and new.packaging_ok and new.dates_ok and new.labelling_ok then
    return new;
  end if;
  insert into public.ik_deviations (location_id, title, description, category, severity, occurred_at, source, created_by, due_date)
  values (
    new.location_id,
    format('Varemottak %s: %s', case when new.accepted then 'med anmerkning' else 'avvist' end, new.supplier),
    concat_ws(E'\n',
      'Varer: ' || new.items,
      case when new.temperature_c is not null then 'Temperatur: ' || replace(new.temperature_c::text, '.', ',') || ' °C' end,
      case when not new.packaging_ok then 'Emballasje ikke i orden' end,
      case when not new.dates_ok then 'Holdbarhet ikke i orden' end,
      case when not new.labelling_ok then 'Merking ikke i orden' end,
      'Kommentar: ' || new.comment),
    'mattrygghet',
    case when new.accepted then 'lav'::public.ik_severity else 'middels'::public.ik_severity end,
    new.received_at, 'varemottak', new.created_by, (new.received_at at time zone 'Europe/Oslo')::date + 7
  )
  returning id into v_dev;
  new.deviation_id := v_dev;
  return new;
end;
$$;
revoke execute on function private.ik_goods_receipt_check() from public, anon, authenticated;
create trigger ik_goods_receipt_check before insert on public.ik_goods_receipts
  for each row execute function private.ik_goods_receipt_check();

-- RLS-policyer -----------------------------------------------------------------------------
-- Ingen DELETE-policyer: appen sletter mykt (deleted_at). Slettede rader vises bare for ledere (arkiv).

-- Innstillinger
create policy "ik les innstillinger" on public.ik_settings for select to authenticated
  using ((select private.has_location_access(location_id)));
create policy "ik ledere oppretter innstillinger" on public.ik_settings for insert to authenticated
  with check ((select private.ik_is_manager(location_id)));
create policy "ik ledere endrer innstillinger" on public.ik_settings for update to authenticated
  using ((select private.ik_is_manager(location_id))) with check ((select private.ik_is_manager(location_id)));

-- Avvik
create policy "ik se avvik" on public.ik_deviations for select to authenticated
  using (
    (select private.has_location_access(location_id))
    and (
      (select private.ik_is_manager(location_id))
      or (deleted_at is null and (created_by = (select auth.uid()) or responsible_id = (select private.ik_my_employee(location_id))))
    )
  );
create policy "ik registrere avvik" on public.ik_deviations for insert to authenticated
  with check (
    (select private.has_location_access(location_id))
    and created_by = (select auth.uid())
    and deleted_at is null
    and ((select private.ik_is_manager(location_id)) or (status = 'apen' and cause is null and person_involved is null and closing_comment is null))
  );
create policy "ik ledere behandler avvik" on public.ik_deviations for update to authenticated
  using ((select private.ik_is_manager(location_id))) with check ((select private.ik_is_manager(location_id)));

-- Tiltak på avvik: ledere skriver, ansvarlig kan markere utført
create policy "ik se tiltak" on public.ik_deviation_actions for select to authenticated
  using ((select private.ik_can_see_deviation(deviation_id)) and (deleted_at is null or (select private.ik_is_manager(location_id))));
create policy "ik ledere oppretter tiltak" on public.ik_deviation_actions for insert to authenticated
  with check ((select private.ik_is_manager(location_id)));
create policy "ik endre tiltak" on public.ik_deviation_actions for update to authenticated
  using ((select private.ik_is_manager(location_id)) or responsible_id = (select private.ik_my_employee(location_id)))
  with check ((select private.ik_is_manager(location_id)) or (responsible_id = (select private.ik_my_employee(location_id)) and deleted_at is null));

-- Tidslinje: alle som ser avviket kan kommentere
create policy "ik se tidslinje" on public.ik_deviation_events for select to authenticated
  using ((select private.ik_can_see_deviation(deviation_id)) and deleted_at is null);
create policy "ik kommentere avvik" on public.ik_deviation_events for insert to authenticated
  with check ((select private.ik_can_see_deviation(deviation_id)) and kind = 'kommentar' and created_by = (select auth.uid()));
create policy "ik ledere endrer tidslinje" on public.ik_deviation_events for update to authenticated
  using ((select private.ik_is_manager(location_id))) with check ((select private.ik_is_manager(location_id)));

-- Vedlegg
create policy "ik se vedlegg" on public.ik_attachments for select to authenticated
  using ((select private.ik_can_see_entity(location_id, entity, entity_id)) and (deleted_at is null or (select private.ik_is_manager(location_id))));
create policy "ik laste opp vedlegg" on public.ik_attachments for insert to authenticated
  with check (
    (select private.ik_can_see_entity(location_id, entity, entity_id))
    and created_by = (select auth.uid())
    and (entity in ('avvik', 'varemottak') or (select private.ik_is_manager(location_id)))
  );
create policy "ik ledere endrer vedlegg" on public.ik_attachments for update to authenticated
  using ((select private.ik_is_manager(location_id))) with check ((select private.ik_is_manager(location_id)));

-- Felles mønster: alle med tilgang leser (slettede bare ledere), ledere skriver
do $$
declare t text;
begin
  foreach t in array array['ik_risk_assessments', 'ik_risk_items', 'ik_risk_actions', 'ik_handbooks', 'ik_activities',
                           'ik_cold_units', 'ik_cleaning_checklists'] loop
    execute format($f$
      create policy "ik les" on public.%1$I for select to authenticated
        using ((select private.has_location_access(location_id)) and (deleted_at is null or (select private.ik_is_manager(location_id))));
      create policy "ik ledere oppretter" on public.%1$I for insert to authenticated
        with check ((select private.ik_is_manager(location_id)));
      create policy "ik ledere endrer" on public.%1$I for update to authenticated
        using ((select private.ik_is_manager(location_id))) with check ((select private.ik_is_manager(location_id)));
    $f$, t);
  end loop;
end $$;

-- Håndbokversjoner: ansatte ser bare publiserte
create policy "ik les versjoner" on public.ik_handbook_versions for select to authenticated
  using (
    (select private.has_location_access(location_id))
    and ((select private.ik_is_manager(location_id)) or (published_at is not null and deleted_at is null))
  );
create policy "ik ledere oppretter versjoner" on public.ik_handbook_versions for insert to authenticated
  with check ((select private.ik_is_manager(location_id)));
create policy "ik ledere endrer versjoner" on public.ik_handbook_versions for update to authenticated
  using ((select private.ik_is_manager(location_id))) with check ((select private.ik_is_manager(location_id)));

-- Kvitteringer: egne, ledere ser alle
create policy "ik se kvitteringer" on public.ik_handbook_acks for select to authenticated
  using (user_id = (select auth.uid()) or (select private.ik_is_manager(location_id)));
create policy "ik kvittere" on public.ik_handbook_acks for insert to authenticated
  with check (
    user_id = (select auth.uid()) and created_by = (select auth.uid())
    and (select private.has_location_access(location_id))
    and exists (select 1 from public.ik_handbook_versions v where v.id = version_id and v.published_at is not null)
  );

-- Årshjul-forekomster: ledere og ansvarlig kan markere utført
create policy "ik les forekomster" on public.ik_activity_occurrences for select to authenticated
  using ((select private.has_location_access(location_id)) and (deleted_at is null or (select private.ik_is_manager(location_id))));
create policy "ik ledere oppretter forekomster" on public.ik_activity_occurrences for insert to authenticated
  with check ((select private.ik_is_manager(location_id)));
create policy "ik utføre forekomst" on public.ik_activity_occurrences for update to authenticated
  using (
    (select private.ik_is_manager(location_id))
    or exists (select 1 from public.ik_activities a where a.id = activity_id and a.responsible_id = (select private.ik_my_employee(a.location_id)))
  )
  with check (
    (select private.ik_is_manager(location_id))
    or (deleted_at is null and exists (select 1 from public.ik_activities a where a.id = activity_id and a.responsible_id = (select private.ik_my_employee(a.location_id))))
  );

-- Kompetanse: personopplysninger – ansatte ser bare egne
create policy "ik se sertifikater" on public.ik_certifications for select to authenticated
  using (
    (select private.ik_is_manager(location_id))
    or (deleted_at is null and employee_id = (select private.ik_my_employee(location_id)))
  );
create policy "ik ledere oppretter sertifikater" on public.ik_certifications for insert to authenticated
  with check ((select private.ik_is_manager(location_id)));
create policy "ik ledere endrer sertifikater" on public.ik_certifications for update to authenticated
  using ((select private.ik_is_manager(location_id))) with check ((select private.ik_is_manager(location_id)));

-- Logger (temperatur, varemottak, renhold): alle registrerer og leser, ledere retter
do $$
declare t text;
begin
  foreach t in array array['ik_temperature_logs', 'ik_goods_receipts', 'ik_cleaning_logs'] loop
    execute format($f$
      create policy "ik les logg" on public.%1$I for select to authenticated
        using ((select private.has_location_access(location_id)) and (deleted_at is null or (select private.ik_is_manager(location_id))));
      create policy "ik registrere logg" on public.%1$I for insert to authenticated
        with check ((select private.has_location_access(location_id)) and created_by = (select auth.uid()) and deleted_at is null);
      create policy "ik ledere retter logg" on public.%1$I for update to authenticated
        using ((select private.ik_is_manager(location_id))) with check ((select private.ik_is_manager(location_id)));
    $f$, t);
  end loop;
end $$;

-- Historikk: bare Full tilgang leser. Ingen kan skrive direkte.
create policy "ik admin leser historikk" on public.ik_audit_log for select to authenticated
  using ((select private.is_admin(location_id)));

-- Lagring: privat bucket ----------------------------------------------------------------
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('ik-files', 'ik-files', false, 10485760,
        array['image/jpeg', 'image/png', 'image/webp', 'image/heic', 'image/heif', 'application/pdf'])
on conflict (id) do nothing;

create policy "IK leser filer" on storage.objects for select to authenticated
  using (bucket_id = 'ik-files' and (select private.ik_storage_can_read(name)));
create policy "IK laster opp filer" on storage.objects for insert to authenticated
  with check (bucket_id = 'ik-files' and (select private.ik_storage_can_write(name)));
create policy "IK ledere endrer filer" on storage.objects for update to authenticated
  using (bucket_id = 'ik-files' and (select private.ik_is_manager(private.storage_location_id(name))));

-- Årshjul: lag forekomster for en periode --------------------------------------------------
create or replace function public.ik_generate_occurrences(loc uuid, p_from date, p_to date)
returns integer
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_count integer;
begin
  if not private.has_location_access(loc) then
    raise exception 'Mangler tilgang' using errcode = '42501';
  end if;
  if p_to < p_from or p_to - p_from > 400 then
    raise exception 'Ugyldig periode';
  end if;

  insert into public.ik_activity_occurrences (location_id, activity_id, due_date, created_by)
  select a.location_id, a.id, d::date, null
    from public.ik_activities a
    cross join lateral generate_series(
      a.start_date::timestamp,
      least(p_to, coalesce(a.end_date, p_to))::timestamp,
      case a.frequency
        when 'daglig' then make_interval(days => a.interval_count)
        when 'ukentlig' then make_interval(weeks => a.interval_count)
        when 'manedlig' then make_interval(months => a.interval_count)
        when 'kvartalsvis' then make_interval(months => 3 * a.interval_count)
        when 'halvarlig' then make_interval(months => 6 * a.interval_count)
        when 'arlig' then make_interval(years => a.interval_count)
      end
    ) as d
   where a.location_id = loc and a.is_active and a.deleted_at is null
     and d::date >= p_from
  on conflict (activity_id, due_date) do nothing;
  get diagnostics v_count = row_count;
  return v_count;
end;
$$;
revoke execute on function public.ik_generate_occurrences(uuid, date, date) from public, anon;
grant execute on function public.ik_generate_occurrences(uuid, date, date) to authenticated;

-- Oversikt til dashbord (kjører som innlogget bruker – RLS bestemmer hva som telles) --------
create or replace function public.ik_dashboard(loc uuid)
returns jsonb
language sql
stable
security invoker
set search_path = ''
as $$
  with today as (select (now() at time zone 'Europe/Oslo')::date as d)
  select jsonb_build_object(
    'open_deviations', (
      select jsonb_build_object(
        'total', count(*),
        'overdue', count(*) filter (where due_date < (select d from today)),
        'by_severity', coalesce(jsonb_object_agg(severity, n), '{}'::jsonb)
      )
      from (
        select severity, due_date, count(*) over (partition by severity) as n
          from public.ik_deviations
         where location_id = loc and status <> 'lukket' and deleted_at is null
      ) x
    ),
    'risk_levels', (
      select coalesce(jsonb_object_agg(level, n), '{}'::jsonb)
        from (select i.level, count(*) as n
                from public.ik_risk_items i
                join public.ik_risk_assessments r on r.id = i.assessment_id and r.deleted_at is null
               where i.location_id = loc and i.deleted_at is null
               group by i.level) x
    ),
    'reviews_due', (
      select count(*) from public.ik_risk_assessments
       where location_id = loc and deleted_at is null and next_review_on <= (select d from today) + 30
    ),
    'overdue_activities', (
      select count(*) from public.ik_activity_occurrences o
       where o.location_id = loc and o.status = 'planlagt' and o.deleted_at is null and o.due_date < (select d from today)
    ),
    'month_activities', (
      select coalesce(jsonb_agg(jsonb_build_object('id', o.id, 'title', a.title, 'due_date', o.due_date, 'status', o.status) order by o.due_date), '[]'::jsonb)
        from public.ik_activity_occurrences o
        join public.ik_activities a on a.id = o.activity_id
       where o.location_id = loc and o.deleted_at is null
         and o.due_date >= date_trunc('month', (select d from today))::date
         and o.due_date < (date_trunc('month', (select d from today)) + interval '1 month')::date
    ),
    'expiring_certifications', (
      select count(*) from public.ik_certifications
       where location_id = loc and deleted_at is null and expires_on is not null and expires_on <= (select d from today) + 30
    ),
    'temperature_today', (
      select jsonb_build_object(
        'units', count(*),
        'logged', count(*) filter (where exists (
          select 1 from public.ik_temperature_logs t
           where t.unit_id = u.id and t.deleted_at is null
             and (t.measured_at at time zone 'Europe/Oslo')::date = (select d from today)))
      )
      from public.ik_cold_units u
     where u.location_id = loc and u.is_active and u.deleted_at is null
    )
  );
$$;
revoke execute on function public.ik_dashboard(uuid) from public, anon;
grant execute on function public.ik_dashboard(uuid) to authenticated;
