-- Lønn riktig (vaktplan pakke 1):
-- 1) Avrunding: stempletidene lagres uendret; timelisten regner «telt tid» etter reglene:
--    inn før vaktstart = vaktstart (mer enn 15 min før → merkes, leder kan godkjenne ekstra tid),
--    ellers nærmeste kvarter; ut etter vaktslutt = vaktslutt (avrundet over slutt → merkes, leder kan godkjenne),
--    ellers nærmeste kvarter. Uten planlagt vakt: nærmeste kvarter.
-- 2) Glemt utstempling: åpne stemplinger lukkes etter midnatt med planlagt sluttid og merkes «mangler_ut».
--    Uten planlagt vakt blir tiden «uavklart». Merkede rader kan ikke godkjennes før leder har tatt stilling.

alter table public.punches add column missing_out boolean not null default false;

alter table public.timesheet_entries
  add column actual_in timestamptz,                    -- faktisk stemplet (kopi for visning)
  add column actual_out timestamptz,
  add column flags text[] not null default '{}'        -- tidlig_inn, sen_ut, mangler_ut, uavklart
    check (flags <@ array['tidlig_inn', 'sen_ut', 'mangler_ut', 'uavklart']),
  add column reviewed_by uuid references public.users (id) on delete set null,
  add column reviewed_at timestamptz;
create index timesheet_entries_reviewed_by_idx on public.timesheet_entries (reviewed_by);

-- Kvartersavrunding er regelen hos Palett
update public.settings set punch_rounding_minutes = 15 where punch_rounding_minutes = 0;

create or replace function private.round_minutes(ts timestamptz, step integer)
returns timestamptz
language sql
immutable
set search_path = ''
as $$
  select case when ts is null or coalesce(step, 0) <= 0 then ts
              else to_timestamp(round(extract(epoch from ts) / (step * 60)) * step * 60) end;
$$;

/** Telt tid og merker for én stempling. */
create or replace function private.count_punch(
  a_in timestamptz, a_out timestamptz, missing boolean, s_start timestamptz, s_end timestamptz, step integer,
  out c_in timestamptz, out c_out timestamptz, out flags text[]
)
language plpgsql
immutable
set search_path = ''
as $$
declare
  r timestamptz;
begin
  flags := '{}';
  if s_start is not null then
    if a_in <= s_start then
      c_in := s_start;
      if a_in < s_start - interval '15 minutes' then flags := array_append(flags, 'tidlig_inn'); end if;
    else
      c_in := greatest(s_start, private.round_minutes(a_in, step));
    end if;
  else
    c_in := private.round_minutes(a_in, step);
  end if;

  if missing then
    if s_end is not null and a_out is not null then
      c_out := a_out;                       -- foreslått = planlagt slutt (satt ved lukking)
      flags := array_append(flags, 'mangler_ut');
    else
      c_out := null;
      flags := array_append(flags, 'uavklart');
    end if;
  elsif a_out is null then
    c_out := null;                          -- stemplet inn nå
  elsif s_end is not null then
    r := private.round_minutes(a_out, step);
    if r > s_end then
      c_out := s_end;
      flags := array_append(flags, 'sen_ut');
    else
      c_out := r;
    end if;
  else
    c_out := private.round_minutes(a_out, step);
  end if;

  if c_out is not null and c_out < c_in then c_out := c_in; end if;
end;
$$;

/** Betalte minutter med pausetrekk (oppgitt pause, men minst automatisk pause over terskelen). */
create or replace function private.paid_minutes(c_in timestamptz, c_out timestamptz, punch_break integer, threshold integer, auto_break integer)
returns table (gross integer, brk integer, paid integer)
language sql
immutable
set search_path = ''
as $$
  with g as (select case when c_in is null or c_out is null then 0 else floor(extract(epoch from (c_out - c_in)) / 60)::int end as gross)
  select g.gross,
         case when g.gross = 0 then 0 else greatest(coalesce(punch_break, 0), case when g.gross > threshold then auto_break else 0 end) end,
         greatest(0, g.gross - case when g.gross = 0 then 0 else greatest(coalesce(punch_break, 0), case when g.gross > threshold then auto_break else 0 end) end)
    from g;
$$;

-- Timelister fra stemplinger. Kjører som innlogget bruker (RLS gjelder).
-- Rader som leder har vurdert (reviewed_at) eller godkjent, røres ikke.
create or replace function public.generate_timesheets(loc uuid, p_from date, p_to date)
returns integer
language plpgsql
security invoker
set search_path = ''
as $$
declare
  s record;
  c record;
  m record;
  n integer := 0;
  threshold integer;
  auto_break integer;
  step integer;
begin
  select coalesce(st.break_threshold_minutes, 330), coalesce(st.auto_break_minutes, 30), coalesce(st.punch_rounding_minutes, 15)
    into threshold, auto_break, step
    from public.settings st where st.location_id = loc;
  threshold := coalesce(threshold, 330);
  auto_break := coalesce(auto_break, 30);
  step := coalesce(step, 15);

  for s in
    select p.id punch_id, p.employee_id, p.punched_in_at, p.punched_out_at, p.missing_out, p.break_minutes,
           sh.id shift_id, sh.starts_at, sh.ends_at, sh.department_id, sh.staff_role_id
      from public.punches p
      left join public.shifts sh on sh.id = p.shift_id
     where p.location_id = loc
       and (p.punched_in_at at time zone 'Europe/Oslo')::date >= p_from
       and (p.punched_in_at at time zone 'Europe/Oslo')::date < p_to
  loop
    select * into c from private.count_punch(s.punched_in_at, s.punched_out_at, s.missing_out, s.starts_at, s.ends_at, step);
    select * into m from private.paid_minutes(c.c_in, c.c_out, s.break_minutes, threshold, auto_break);
    insert into public.timesheet_entries (location_id, employee_id, shift_id, punch_id, department_id, staff_role_id, work_date,
                                          planned_start, planned_end, punched_in, punched_out, actual_in, actual_out, flags,
                                          unpaid_break_minutes, paid_minutes)
    values (loc, s.employee_id, s.shift_id, s.punch_id, s.department_id, s.staff_role_id, (s.punched_in_at at time zone 'Europe/Oslo')::date,
            s.starts_at, s.ends_at, c.c_in, c.c_out, s.punched_in_at, case when s.missing_out then null else s.punched_out_at end, c.flags,
            m.brk, m.paid)
    on conflict (punch_id) where punch_id is not null do update
      set punched_in = excluded.punched_in, punched_out = excluded.punched_out,
          actual_in = excluded.actual_in, actual_out = excluded.actual_out, flags = excluded.flags,
          unpaid_break_minutes = excluded.unpaid_break_minutes, paid_minutes = excluded.paid_minutes,
          planned_start = excluded.planned_start, planned_end = excluded.planned_end,
          department_id = excluded.department_id, staff_role_id = excluded.staff_role_id
      where public.timesheet_entries.status = 'pending' and public.timesheet_entries.reviewed_at is null;
    n := n + 1;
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

/**
 * Leder tar stilling til en merket timelisterad:
 *  'faktisk'  = godkjenn faktisk (avrundet) tid før vaktstart / etter vaktslutt
 *  'vakttid'  = bruk vakttiden (ingen ekstra tid)
 *  'bekreft'  = bekreft foreslått utstempling (planlagt slutt)
 */
create or replace function public.resolve_timesheet_entry(p_id uuid, p_action text)
returns void
language plpgsql
security invoker
set search_path = ''
as $$
declare
  e public.timesheet_entries;
  p public.punches;
  c_in timestamptz;
  c_out timestamptz;
  m record;
  threshold integer;
  auto_break integer;
  step integer;
begin
  select * into e from public.timesheet_entries where id = p_id for update;
  if e.id is null then raise exception 'Fant ikke timelisteraden' using errcode = 'P0002'; end if;
  if e.status <> 'pending' then raise exception 'Raden er allerede godkjent' using errcode = '23514'; end if;
  if p_action not in ('faktisk', 'vakttid', 'bekreft') then raise exception 'Ugyldig valg' using errcode = '22023'; end if;
  select coalesce(st.break_threshold_minutes, 330), coalesce(st.auto_break_minutes, 30), coalesce(st.punch_rounding_minutes, 15)
    into threshold, auto_break, step from public.settings st where st.location_id = e.location_id;
  select * into p from public.punches where id = e.punch_id;

  c_in := e.punched_in;
  c_out := e.punched_out;
  if p_action = 'faktisk' then
    if 'tidlig_inn' = any (e.flags) then c_in := private.round_minutes(e.actual_in, step); end if;
    if 'sen_ut' = any (e.flags) then c_out := private.round_minutes(e.actual_out, step); end if;
  end if;
  if c_in is null or c_out is null then
    raise exception 'Raden mangler tid. Rett tiden først.' using errcode = '23514';
  end if;

  select * into m from private.paid_minutes(c_in, c_out, coalesce(p.break_minutes, 0), coalesce(threshold, 330), coalesce(auto_break, 30));
  update public.timesheet_entries
     set punched_in = c_in, punched_out = c_out, unpaid_break_minutes = m.brk, paid_minutes = m.paid,
         flags = '{}', reviewed_by = (select auth.uid()), reviewed_at = now()
   where id = p_id;
end;
$$;
revoke execute on function public.resolve_timesheet_entry(uuid, text) from public, anon;
grant execute on function public.resolve_timesheet_entry(uuid, text) to authenticated;

-- Glemt utstempling: lukkes etter midnatt (norsk tid). Med planlagt vakt foreslås vaktens slutt.
create or replace function private.close_forgotten_punches()
returns integer
language plpgsql
security definer
set search_path = ''
as $$
declare
  n integer;
begin
  update public.punches p
     set missing_out = true,
         punched_out_at = case when sh.ends_at > p.punched_in_at then sh.ends_at else null end
    from public.punches p2
    left join public.shifts sh on sh.id = p2.shift_id
   where p.id = p2.id
     and p.punched_out_at is null
     and (p.punched_in_at at time zone 'Europe/Oslo')::date < (now() at time zone 'Europe/Oslo')::date;
  get diagnostics n = row_count;
  return n;
end;
$$;
revoke execute on function private.close_forgotten_punches() from public, anon, authenticated;

select cron.schedule('lukk-glemte-stemplinger', '20 * * * *', 'select private.close_forgotten_punches()');
