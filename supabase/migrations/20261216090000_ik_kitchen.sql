-- Internkontroll, punkt 15–20
--   15/18 «Utført av»: hvem (medarbeider) som gjorde registreringen – også fra felles kjøkkenbruker
--   16    Varemottak: leverandør fra leverandørregisteret (supplier_id), fritekst bare for «Annen»
--   17    Sjekklister: fast ukedag for ukentlige, hvert punkt lagres med en gang, fullført-tidspunkt
--   18    Ny tilgangsrolle «kitchen» (felles iPad): bare IK-Mat, Håndbøker og Avvik i appen
--   20    Vedlegg på risikoanalyser (PDF)
-- Merk: nye enum-verdier kan ikke brukes i samme transaksjon, derfor brukes de ikke under.

-- 18) Rolle for felles kjøkkenbruker. RLS-regler for ledere sjekker {full,leader}, så kjøkken får samme lesetilgang som ansatt.
alter type public.access_role add value if not exists 'kitchen';

-- 20) Vedlegg på risikoanalyser (lastes opp av ledere, se ik_storage_can_write)
alter type public.ik_entity add value if not exists 'risiko';

-- 15/18) Utført av -------------------------------------------------------------------------
alter table public.ik_temperature_logs add column performed_by uuid references public.employees (id) on delete set null;
alter table public.ik_goods_receipts  add column performed_by uuid references public.employees (id) on delete set null;
alter table public.ik_cleaning_logs   add column performed_by uuid references public.employees (id) on delete set null;
alter table public.ik_deviations      add column performed_by uuid references public.employees (id) on delete set null;
create index ik_temperature_logs_performed_by_idx on public.ik_temperature_logs (performed_by);
create index ik_goods_receipts_performed_by_idx on public.ik_goods_receipts (performed_by);
create index ik_cleaning_logs_performed_by_idx on public.ik_cleaning_logs (performed_by);
create index ik_deviations_performed_by_idx on public.ik_deviations (performed_by);

-- Medarbeideren må høre til samme sted som registreringen
create or replace function private.ik_check_performed_by()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if new.performed_by is not null and not exists (
    select 1 from public.employees e where e.id = new.performed_by and e.location_id = new.location_id
  ) then
    raise exception 'Ugyldig medarbeider' using errcode = '23514';
  end if;
  return new;
end;
$$;
revoke execute on function private.ik_check_performed_by() from public, anon, authenticated;
create trigger ik_performed_by_check before insert or update of performed_by on public.ik_temperature_logs for each row execute function private.ik_check_performed_by();
create trigger ik_performed_by_check before insert or update of performed_by on public.ik_goods_receipts for each row execute function private.ik_check_performed_by();
create trigger ik_performed_by_check before insert or update of performed_by on public.ik_cleaning_logs for each row execute function private.ik_check_performed_by();
create trigger ik_performed_by_check before insert or update of performed_by on public.ik_deviations for each row execute function private.ik_check_performed_by();

-- Navneliste for «Hvem er du?»: aktive medarbeidere, de som har vakt i dag først. Bare id og navn.
create or replace function public.ik_staff_today(p_location uuid)
returns table (id uuid, name text, on_shift boolean)
language sql stable security definer set search_path = '' as $$
  select e.id, e.first_name || ' ' || e.last_name,
         exists (
           select 1 from public.shifts s
            where s.employee_id = e.id and s.is_published
              and (s.starts_at at time zone 'Europe/Oslo')::date = (now() at time zone 'Europe/Oslo')::date
         )
    from public.employees e
   where e.location_id = p_location and e.is_active
     and private.has_location_access(p_location)
   order by 3 desc, 2;
$$;
revoke execute on function public.ik_staff_today(uuid) from public, anon;
grant execute on function public.ik_staff_today(uuid) to authenticated;

-- 16) Leverandør fra registeret -----------------------------------------------------------
alter table public.ik_goods_receipts add column supplier_id uuid references public.suppliers (id) on delete set null;
create index ik_goods_receipts_supplier_idx on public.ik_goods_receipts (supplier_id);

-- 17) Sjekklister ------------------------------------------------------------------------
-- Fast ukedag (1 = mandag … 7 = søndag) for ukentlige lister
alter table public.ik_cleaning_checklists add column weekday smallint check (weekday between 1 and 7);
-- En logg per gjennomføring: period_start = dagen oppgaven gjelder. completed_at = null betyr påbegynt.
alter table public.ik_cleaning_logs add column period_start date;
alter table public.ik_cleaning_logs add column completed_at timestamptz;
update public.ik_cleaning_logs set completed_at = done_at, period_start = (done_at at time zone 'Europe/Oslo')::date where completed_at is null;
create index ik_cleaning_logs_period_idx on public.ik_cleaning_logs (checklist_id, period_start) where deleted_at is null;

-- Varsel for åpning/stenging: bare fullførte lister teller
create or replace function private.checklist_check()
returns integer
language plpgsql
security definer
set search_path = ''
as $$
declare
  r record;
  v_n integer := 0;
  v_today date := (now() at time zone 'Europe/Oslo')::date;
begin
  for r in
    select cl.id, cl.name, cl.location_id, cl.timing
      from public.ik_cleaning_checklists cl
      join lateral (
        select min(s.starts_at) as first_start, max(s.ends_at) as last_end
          from public.shifts s
         where s.location_id = cl.location_id
           and s.is_published
           and s.employee_id is not null
           and (s.starts_at at time zone 'Europe/Oslo')::date = v_today
      ) t on t.first_start is not null
     where cl.timing is not null
       and cl.is_active
       and cl.deleted_at is null
       and now() >= (case cl.timing when 'apning' then t.first_start else t.last_end end) + interval '1 hour'
       and not exists (
         select 1 from public.ik_cleaning_logs l
          where l.checklist_id = cl.id and l.deleted_at is null and l.completed_at is not null
            and (l.completed_at at time zone 'Europe/Oslo')::date = v_today
       )
  loop
    perform private.notify(
      private.location_managers(r.location_id), r.location_id, 'sjekkliste',
      case r.timing when 'apning' then 'Åpningslisten er ikke tatt' else 'Stengelisten er ikke tatt' end,
      format('«%s» er ikke fullført i dag.', r.name),
      '/vaktplan/i-dag',
      'sjekkliste:' || r.id || ':' || v_today
    );
    v_n := v_n + 1;
  end loop;
  return v_n;
end;
$$;
revoke execute on function private.checklist_check() from public, anon, authenticated;

-- Krysse av ett punkt: lagres med en gang i en påbegynt logg for gjennomføringen (period_start).
-- Ansatte har ikke update-rett på logger, derfor en kontrollert funksjon.
create or replace function public.ik_cleaning_tick(p_checklist uuid, p_period date, p_item text, p_done boolean, p_performed_by uuid default null)
returns uuid
language plpgsql security definer set search_path = '' as $$
declare
  cl public.ik_cleaning_checklists;
  v_id uuid;
  v_items jsonb;
  v_today date := (now() at time zone 'Europe/Oslo')::date;
begin
  select * into cl from public.ik_cleaning_checklists where id = p_checklist and deleted_at is null and is_active;
  if not found or not private.has_location_access(cl.location_id) then
    raise exception 'Ingen tilgang' using errcode = '42501';
  end if;
  if not (cl.items ? p_item) then
    raise exception 'Ukjent punkt' using errcode = '22023';
  end if;
  if p_period is null or p_period > v_today or p_period < v_today - 400 then
    raise exception 'Ugyldig dato' using errcode = '22023';
  end if;
  if exists (select 1 from public.ik_cleaning_logs where checklist_id = p_checklist and period_start = p_period and deleted_at is null and completed_at is not null) then
    raise exception 'Allerede fullført' using errcode = '23505';
  end if;

  select id, items_done into v_id, v_items from public.ik_cleaning_logs
   where checklist_id = p_checklist and period_start = p_period and deleted_at is null and completed_at is null
   order by created_at desc limit 1
   for update;

  if v_id is null then
    if not p_done then return null; end if;
    insert into public.ik_cleaning_logs (location_id, checklist_id, period_start, items_done, done_at, created_by, performed_by)
    values (cl.location_id, p_checklist, p_period, jsonb_build_array(p_item), now(), auth.uid(), p_performed_by)
    returning id into v_id;
  else
    update public.ik_cleaning_logs
       set items_done = case when p_done
                          then (select coalesce(jsonb_agg(distinct x), '[]'::jsonb) from jsonb_array_elements_text(v_items || jsonb_build_array(p_item)) x)
                          else (select coalesce(jsonb_agg(x), '[]'::jsonb) from jsonb_array_elements_text(v_items) x where x <> p_item)
                        end,
           done_at = now(),
           performed_by = coalesce(p_performed_by, performed_by)
     where id = v_id;
  end if;
  return v_id;
end;
$$;
revoke execute on function public.ik_cleaning_tick(uuid, date, text, boolean, uuid) from public, anon;
grant execute on function public.ik_cleaning_tick(uuid, date, text, boolean, uuid) to authenticated;

-- Fullføre: kommentar påkrevd hvis ikke alle punkter er gjort
create or replace function public.ik_cleaning_complete(p_checklist uuid, p_period date, p_comment text, p_performed_by uuid default null)
returns uuid
language plpgsql security definer set search_path = '' as $$
declare
  cl public.ik_cleaning_checklists;
  v_id uuid;
  v_items jsonb;
begin
  select * into cl from public.ik_cleaning_checklists where id = p_checklist and deleted_at is null;
  if not found or not private.has_location_access(cl.location_id) then
    raise exception 'Ingen tilgang' using errcode = '42501';
  end if;
  select id, items_done into v_id, v_items from public.ik_cleaning_logs
   where checklist_id = p_checklist and period_start = p_period and deleted_at is null and completed_at is null
   order by created_at desc limit 1
   for update;
  if v_id is null or jsonb_array_length(v_items) = 0 then
    raise exception 'Kryss av minst ett punkt' using errcode = '22023';
  end if;
  if jsonb_array_length(v_items) < jsonb_array_length(cl.items) and char_length(trim(coalesce(p_comment, ''))) < 3 then
    raise exception 'Kommentar påkrevd' using errcode = '22023';
  end if;
  update public.ik_cleaning_logs
     set completed_at = now(), done_at = now(),
         comment = nullif(left(trim(coalesce(p_comment, '')), 1000), ''),
         performed_by = coalesce(p_performed_by, performed_by)
   where id = v_id;
  return v_id;
end;
$$;
revoke execute on function public.ik_cleaning_complete(uuid, date, text, uuid) from public, anon;
grant execute on function public.ik_cleaning_complete(uuid, date, text, uuid) to authenticated;
