-- Vaktplan pakke 3
--   1) Åpnings- og stengelister: IK-Mat-renholdslister får «timing» (apning | stenging)
--   2) Varsel til ledere når listen ikke er tatt én time etter første vakt / siste vakt (kjøres hvert kvarter)
--   3) Nyheter: ansatte trykker «Lest» (news_reads); ledere ser hvem som har lest

-- 1) Åpning / stenging --------------------------------------------------------------------
alter table public.ik_cleaning_checklists
  add column timing text check (timing in ('apning', 'stenging'));

-- 2) Ny varseltype «sjekkliste» ------------------------------------------------------------
alter table public.notifications drop constraint notifications_kind_check;
alter table public.notifications add constraint notifications_kind_check
  check (kind in ('temp_missing', 'temp_out_of_range', 'deviation_new', 'deviation_overdue', 'wheel_due', 'cert_expiring', 'vaktplan', 'sjekkliste'));
alter table public.notification_prefs drop constraint notification_prefs_off_check;
alter table public.notification_prefs add constraint notification_prefs_off_check
  check (off <@ array['temp_missing', 'temp_out_of_range', 'deviation_new', 'deviation_overdue', 'wheel_due', 'cert_expiring', 'vaktplan', 'sjekkliste']);
alter table public.notification_prefs drop constraint notification_prefs_push_off_check;
alter table public.notification_prefs add constraint notification_prefs_push_off_check
  check (push_off <@ array['temp_missing', 'temp_out_of_range', 'deviation_new', 'deviation_overdue', 'wheel_due', 'cert_expiring', 'vaktplan', 'sjekkliste']);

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
          where l.checklist_id = cl.id and l.deleted_at is null
            and (l.done_at at time zone 'Europe/Oslo')::date = v_today
       )
  loop
    perform private.notify(
      private.location_managers(r.location_id), r.location_id, 'sjekkliste',
      case r.timing when 'apning' then 'Åpningslisten er ikke tatt' else 'Stengelisten er ikke tatt' end,
      format('«%s» er ikke krysset av i dag.', r.name),
      '/vaktplan/i-dag',
      'sjekkliste:' || r.id || ':' || v_today
    );
    v_n := v_n + 1;
  end loop;
  return v_n;
end;
$$;
revoke execute on function private.checklist_check() from public, anon, authenticated;

select cron.schedule('sjekkliste-varsel', '*/15 * * * *', 'select private.checklist_check()');

-- 3) Nyheter lest ---------------------------------------------------------------------------
create table public.news_reads (
  news_id uuid not null references public.news_posts (id) on delete cascade,
  user_id uuid not null default auth.uid() references public.users (id) on delete cascade,
  location_id uuid not null references public.locations (id) on delete cascade,
  read_at timestamptz not null default now(),
  primary key (news_id, user_id)
);
create index news_reads_user_idx on public.news_reads (user_id);
create index news_reads_location_idx on public.news_reads (location_id);
alter table public.news_reads enable row level security;

-- Egen lesing, og ledere/admin på stedet ser hvem som har lest
create policy "Egne og planleggere leser" on public.news_reads for select to authenticated
  using (user_id = (select auth.uid()) or (select private.is_planner(location_id)));
-- Bare egen rad, og bare for nyheter brukeren kan se (RLS på news_posts gjelder i delspørringen)
create policy "Marker lest" on public.news_reads for insert to authenticated
  with check (
    user_id = (select auth.uid())
    and exists (select 1 from public.news_posts n where n.id = news_id and n.location_id = news_reads.location_id)
  );
grant select, insert on public.news_reads to authenticated;
