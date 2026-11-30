-- Sikkerhetsrådgiver: unngå SECURITY DEFINER i det eksponerte public-skjemaet.
-- Definer-delen flyttes til private; den offentlige funksjonen kjører som innlogget bruker.
-- Årshjul: lag forekomster for en periode --------------------------------------------------
create or replace function private.ik_generate_occurrences(loc uuid, p_from date, p_to date)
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
revoke execute on function private.ik_generate_occurrences(uuid, date, date) from public, anon;
grant execute on function private.ik_generate_occurrences(uuid, date, date) to authenticated;

create or replace function public.ik_generate_occurrences(loc uuid, p_from date, p_to date)
returns integer
language sql
security invoker
set search_path = ''
as $$
  select private.ik_generate_occurrences(loc, p_from, p_to);
$$;
