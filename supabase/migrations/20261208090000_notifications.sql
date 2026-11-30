-- Varsler i appen (bjelle + push) og daglig internkontroll-sjekk.
-- Utsending av push: en trigger bygger meldingene og sender dem med pg_net til /api/varsler/send,
-- som bare videresender med web-push. Adresse og hemmelighet ligger i Vault (push_dispatch_url / push_dispatch_secret).

create extension if not exists pg_net with schema extensions;
create extension if not exists pg_cron;

-- Varsler --------------------------------------------------------------------------------
create table public.notifications (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.users (id) on delete cascade,
  location_id uuid references public.locations (id) on delete cascade,
  kind text not null check (kind in ('temp_missing', 'temp_out_of_range', 'deviation_new', 'deviation_overdue', 'wheel_due', 'cert_expiring', 'vaktplan')),
  title text not null check (char_length(title) between 1 and 200),
  body text not null default '' check (char_length(body) <= 1000),
  url text check (url ~ '^/[^/\\]'),
  dedupe_key text,
  created_at timestamptz not null default now(),
  read_at timestamptz
);
create unique index notifications_dedupe_idx on public.notifications (user_id, dedupe_key);
create index notifications_user_created_idx on public.notifications (user_id, created_at desc);
create index notifications_unread_idx on public.notifications (user_id) where read_at is null;
create index notifications_location_idx on public.notifications (location_id);

alter table public.notifications enable row level security;
create policy "Egne varsler" on public.notifications for select to authenticated using (user_id = (select auth.uid()));
create policy "Merk egne varsler som lest" on public.notifications for update to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
-- Brukere kan bare endre read_at; nye varsler lages av databasen (private.notify)
revoke insert, update, delete on public.notifications from anon, authenticated;
grant select on public.notifications to authenticated;
grant update (read_at) on public.notifications to authenticated;

alter publication supabase_realtime add table public.notifications;

-- Innstillinger per bruker: typer som er slått av helt, og typer uten push
create table public.notification_prefs (
  user_id uuid primary key default auth.uid() references public.users (id) on delete cascade,
  off text[] not null default '{}',
  push_off text[] not null default '{}',
  updated_at timestamptz not null default now(),
  check (off <@ array['temp_missing', 'temp_out_of_range', 'deviation_new', 'deviation_overdue', 'wheel_due', 'cert_expiring', 'vaktplan']),
  check (push_off <@ array['temp_missing', 'temp_out_of_range', 'deviation_new', 'deviation_overdue', 'wheel_due', 'cert_expiring', 'vaktplan'])
);
alter table public.notification_prefs enable row level security;
create policy "Egne varselinnstillinger" on public.notification_prefs for select to authenticated using (user_id = (select auth.uid()));
create policy "Lag egne varselinnstillinger" on public.notification_prefs for insert to authenticated with check (user_id = (select auth.uid()));
create policy "Endre egne varselinnstillinger" on public.notification_prefs for update to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
create trigger set_updated_at before update on public.notification_prefs for each row execute function private.set_updated_at();

-- Tidspunkt for daglig sjekk per sted (norsk tid, hel time)
alter table public.ik_settings add column daily_check_hour smallint not null default 14 check (daily_check_hour between 0 and 23);

create table private.ik_check_runs (
  location_id uuid not null references public.locations (id) on delete cascade,
  run_date date not null,
  created_at timestamptz not null default now(),
  primary key (location_id, run_date)
);
alter table private.ik_check_runs enable row level security;
revoke all on private.ik_check_runs from public, anon, authenticated;

-- Hjelpefunksjoner ---------------------------------------------------------------------------
create or replace function private.location_managers(loc uuid)
returns uuid[]
language sql
stable
security definer
set search_path = ''
as $$
  select coalesce(array_agg(distinct ua.user_id), '{}')
    from public.user_access ua
   where ua.location_id = loc and ua.role in ('leader', 'full') and ua.user_id is not null;
$$;
revoke execute on function private.location_managers(uuid) from public, anon, authenticated;

create or replace function private.employee_user(emp uuid)
returns uuid
language sql
stable
security definer
set search_path = ''
as $$
  select e.user_id from public.employees e where e.id = emp and e.is_active;
$$;
revoke execute on function private.employee_user(uuid) from public, anon, authenticated;

/** Lager varsler (én rad per mottaker). Hopper over den som utførte handlingen og typer brukeren har slått av. */
create or replace function private.notify(
  p_users uuid[], p_loc uuid, p_kind text, p_title text, p_body text, p_url text, p_dedupe text, p_exclude uuid default null
)
returns void
language sql
security definer
set search_path = ''
as $$
  insert into public.notifications (user_id, location_id, kind, title, body, url, dedupe_key)
  select distinct u, p_loc, p_kind, left(p_title, 200), left(coalesce(p_body, ''), 1000), p_url, p_dedupe
    from unnest(p_users) u
   where u is not null
     and u is distinct from p_exclude
     and exists (select 1 from public.users x where x.id = u)
     and not exists (select 1 from public.notification_prefs np where np.user_id = u and p_kind = any (np.off))
  on conflict (user_id, dedupe_key) do nothing;
$$;
revoke execute on function private.notify(uuid[], uuid, text, text, text, text, text, uuid) from public, anon, authenticated;

-- Push: send nye varsler videre til /api/varsler/send -------------------------------------
create or replace function private.notifications_dispatch()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_url text;
  v_secret text;
  v_messages jsonb;
begin
  select decrypted_secret into v_url from vault.decrypted_secrets where name = 'push_dispatch_url';
  select decrypted_secret into v_secret from vault.decrypted_secrets where name = 'push_dispatch_secret';
  if v_url is null or v_secret is null then
    return null;
  end if;

  -- Én melding per bruker og enhet. Flere enn tre nye varsler samtidig slås sammen til én.
  with per_user as (
    select n.user_id,
           count(*) as cnt,
           (array_agg(n.title order by n.created_at desc))[1] as title,
           (array_agg(n.body order by n.created_at desc))[1] as body,
           (array_agg(coalesce(n.url, '/varsler') order by n.created_at desc))[1] as url,
           array_agg(jsonb_build_object('title', n.title, 'body', n.body, 'url', coalesce(n.url, '/varsler'), 'tag', n.id::text)) as items
      from inserted n
     where not exists (select 1 from public.notification_prefs np where np.user_id = n.user_id and n.kind = any (np.push_off))
     group by n.user_id
  ),
  payloads as (
    select p.user_id, m.payload
      from per_user p
      cross join lateral (
        select unnest(case when p.cnt > 3
                           then array[jsonb_build_object('title', 'Palett', 'body', p.cnt || ' nye varsler', 'url', '/varsler', 'tag', 'samlet')]
                           else p.items end) as payload
      ) m
  )
  select coalesce(jsonb_agg(jsonb_build_object('endpoint', s.endpoint, 'p256dh', s.p256dh, 'auth', s.auth, 'payload', pl.payload)), '[]'::jsonb)
    into v_messages
    from payloads pl
    join public.push_subscriptions s on s.user_id = pl.user_id;

  if jsonb_array_length(v_messages) > 0 then
    perform net.http_post(
      url := v_url,
      body := jsonb_build_object('messages', v_messages),
      headers := jsonb_build_object('Content-Type', 'application/json', 'Authorization', 'Bearer ' || v_secret),
      timeout_milliseconds := 10000
    );
  end if;
  return null;
end;
$$;
revoke execute on function private.notifications_dispatch() from public, anon, authenticated;

create trigger notifications_dispatch
  after insert on public.notifications
  referencing new table as inserted
  for each statement
  execute function private.notifications_dispatch();

-- Vaktplan: varsle ansatte (erstatter push_targets) ------------------------------------------
create or replace function private.notify_employees(employee_ids uuid[], p_title text, p_body text, p_url text)
returns integer
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_users uuid[];
begin
  -- Bare ansatte på steder den innloggede har tilgang til
  select coalesce(array_agg(distinct e.user_id), '{}') into v_users
    from public.employees e
   where e.id = any (employee_ids) and e.user_id is not null and private.has_location_access(e.location_id);
  perform private.notify(v_users, null, 'vaktplan', p_title, p_body, coalesce(p_url, '/min'), null, (select auth.uid()));
  return coalesce(array_length(v_users, 1), 0);
end;
$$;
revoke execute on function private.notify_employees(uuid[], text, text, text) from public, anon;
grant execute on function private.notify_employees(uuid[], text, text, text) to authenticated;

create or replace function public.notify_employees(employee_ids uuid[], p_title text, p_body text, p_url text default '/min')
returns integer
language sql
security invoker
set search_path = ''
as $$
  select private.notify_employees(employee_ids, p_title, p_body, p_url);
$$;
revoke execute on function public.notify_employees(uuid[], text, text, text) from public, anon;
grant execute on function public.notify_employees(uuid[], text, text, text) to authenticated;

revoke execute on function public.push_targets(uuid[]) from authenticated;

-- Avvik: varsle med én gang ----------------------------------------------------------------------
create or replace function private.ik_deviation_notify()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_resp uuid := private.employee_user(new.responsible_id);
  v_actor uuid := (select auth.uid());
  v_url text := '/internkontroll/avvik?id=' || new.id;
  v_food uuid;
  v_label text := case new.severity when 'kritisk' then 'kritisk' when 'hoy' then 'høy' when 'middels' then 'middels' else 'lav' end;
begin
  if new.deleted_at is not null then
    return null;
  end if;

  if tg_op = 'INSERT' then
    if new.source = 'temperatur' then
      select private.employee_user(s.food_safety_responsible_id) into v_food
        from public.ik_settings s where s.location_id = new.location_id;
      perform private.notify(private.location_managers(new.location_id) || array[v_resp, v_food], new.location_id, 'temp_out_of_range',
        'Temperatur utenfor grensen', new.title, v_url, 'dev_new:' || new.id, v_actor);
    elsif new.severity in ('hoy', 'kritisk') then
      perform private.notify(private.location_managers(new.location_id) || array[v_resp], new.location_id, 'deviation_new',
        'Nytt avvik (' || v_label || ')', new.title, v_url, 'dev_new:' || new.id, v_actor);
    elsif v_resp is not null then
      perform private.notify(array[v_resp], new.location_id, 'deviation_new',
        'Du er ansvarlig for et avvik', new.title, v_url, 'dev_new:' || new.id, v_actor);
    end if;
  elsif new.responsible_id is distinct from old.responsible_id and v_resp is not null then
    perform private.notify(array[v_resp], new.location_id, 'deviation_new',
      'Du er ansvarlig for et avvik', new.title, v_url, 'dev_resp:' || new.id || ':' || new.responsible_id, v_actor);
  end if;
  return null;
end;
$$;
revoke execute on function private.ik_deviation_notify() from public, anon, authenticated;

create trigger ik_deviation_notify
  after insert or update of responsible_id on public.ik_deviations
  for each row execute function private.ik_deviation_notify();

-- Daglig sjekk ----------------------------------------------------------------------------------
-- Kjøres hver time av pg_cron; hvert sted sjekkes én gang per dag, ved stedets valgte klokkeslett.
create or replace function private.ik_daily_check(p_location uuid default null, p_force boolean default false)
returns integer
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_today date := (now() at time zone 'Europe/Oslo')::date;
  v_hour int := extract(hour from now() at time zone 'Europe/Oslo');
  v_runs int := 0;
  loc record;
  r record;
  v_mgr uuid[];
  v_food uuid;
  v_n int;
  v_names text;
  v_today_n int;
  v_late_n int;
begin
  for loc in
    select l.id, coalesce(s.daily_check_hour, 14) as hour, s.food_safety_responsible_id
      from public.locations l
      left join public.ik_settings s on s.location_id = l.id and s.deleted_at is null
     where p_location is null or l.id = p_location
  loop
    if not p_force then
      continue when v_hour < loc.hour;
      insert into private.ik_check_runs (location_id, run_date) values (loc.id, v_today) on conflict do nothing;
      continue when not found;
    end if;
    v_runs := v_runs + 1;
    v_mgr := private.location_managers(loc.id);
    v_food := private.employee_user(loc.food_safety_responsible_id);

    -- 1. Kjøl/frys som ikke er logget i dag
    select count(*), string_agg(u.name, ', ' order by u.sort_order, u.name)
      into v_n, v_names
      from public.ik_cold_units u
     where u.location_id = loc.id and u.is_active and u.deleted_at is null
       and not exists (
         select 1 from public.ik_temperature_logs t
          where t.unit_id = u.id and t.deleted_at is null
            and (t.measured_at at time zone 'Europe/Oslo')::date = v_today);
    if v_n > 0 then
      perform private.notify(v_mgr || v_food, loc.id, 'temp_missing',
        case when v_n = 1 then 'Temperatur ikke logget i dag' else v_n || ' enheter er ikke logget i dag' end,
        v_names, '/internkontroll/ik-mat', 'temp_missing:' || v_today);
    end if;

    -- 2. Avvik som har passert fristen: ledere får alle, ansvarlige får sine egne
    select count(*) into v_n from public.ik_deviations d
     where d.location_id = loc.id and d.deleted_at is null and d.status <> 'lukket' and d.due_date < v_today;
    if v_n > 0 then
      perform private.notify(v_mgr, loc.id, 'deviation_overdue',
        case when v_n = 1 then '1 avvik har passert fristen' else v_n || ' avvik har passert fristen' end,
        'Følg opp eller sett ny frist.', '/internkontroll/avvik', 'dev_overdue:' || v_today);
      for r in
        select e.user_id, count(*) as n, (array_agg(d.title order by d.due_date))[1] as first_title,
               (array_agg(d.id order by d.due_date))[1] as first_id
          from public.ik_deviations d
          join public.employees e on e.id = d.responsible_id and e.is_active and e.user_id is not null
         where d.location_id = loc.id and d.deleted_at is null and d.status <> 'lukket' and d.due_date < v_today
         group by e.user_id
      loop
        perform private.notify(array[r.user_id], loc.id, 'deviation_overdue',
          case when r.n = 1 then 'Avviket ditt har passert fristen' else r.n || ' av avvikene dine har passert fristen' end,
          case when r.n = 1 then r.first_title else 'Blant annet: ' || r.first_title end,
          case when r.n = 1 then '/internkontroll/avvik?id=' || r.first_id else '/internkontroll/avvik' end,
          'dev_overdue:' || v_today);
      end loop;
    end if;

    -- 3. Årshjul: forfaller i dag eller er forfalt (siste 30 dager)
    select count(*) filter (where o.due_date = v_today), count(*) filter (where o.due_date < v_today)
      into v_today_n, v_late_n
      from public.ik_activity_occurrences o
      join public.ik_activities a on a.id = o.activity_id and a.deleted_at is null and a.is_active
     where o.location_id = loc.id and o.deleted_at is null and o.status = 'planlagt'
       and o.due_date between v_today - 30 and v_today;
    if v_today_n + v_late_n > 0 then
      perform private.notify(v_mgr, loc.id, 'wheel_due',
        'Årshjul: ' || concat_ws(' og ',
          case when v_today_n > 0 then v_today_n || ' forfaller i dag' end,
          case when v_late_n > 0 then v_late_n || ' er forfalt' end),
        'Marker som utført når oppgaven er gjort.', '/internkontroll/arshjul', 'wheel_due:' || v_today);
      for r in
        select e.user_id,
               count(*) filter (where o.due_date = v_today) as t,
               count(*) filter (where o.due_date < v_today) as l,
               (array_agg(a.title order by o.due_date))[1] as first_title
          from public.ik_activity_occurrences o
          join public.ik_activities a on a.id = o.activity_id and a.deleted_at is null and a.is_active
          join public.employees e on e.id = a.responsible_id and e.is_active and e.user_id is not null
         where o.location_id = loc.id and o.deleted_at is null and o.status = 'planlagt'
           and o.due_date between v_today - 30 and v_today
         group by e.user_id
      loop
        perform private.notify(array[r.user_id], loc.id, 'wheel_due',
          'Dine oppgaver: ' || concat_ws(' og ',
            case when r.t > 0 then r.t || ' forfaller i dag' end,
            case when r.l > 0 then r.l || ' er forfalt' end),
          r.first_title, '/internkontroll/arshjul', 'wheel_due:' || v_today);
      end loop;
    end if;

    -- Påminnelse før frist (aktivitetens «varsle dager før»)
    for r in
      select o.id, a.title, o.due_date, private.employee_user(a.responsible_id) as user_id
        from public.ik_activity_occurrences o
        join public.ik_activities a on a.id = o.activity_id and a.deleted_at is null and a.is_active
       where o.location_id = loc.id and o.deleted_at is null and o.status = 'planlagt'
         and a.remind_days_before > 0 and o.due_date = v_today + a.remind_days_before
    loop
      perform private.notify(array[r.user_id], loc.id, 'wheel_due',
        'Påminnelse: ' || r.title, 'Frist ' || to_char(r.due_date, 'DD.MM.YYYY') || '.',
        '/internkontroll/arshjul', 'wheel_soon:' || r.id);
    end loop;

    -- 4. Kurs og sertifikater: utløper innen 30 dager, eller har utløpt
    for r in
      select c.id, c.title, c.expires_on, trim(e.first_name || ' ' || e.last_name) as emp_name,
             case when e.is_active then e.user_id end as user_id
        from public.ik_certifications c
        join public.employees e on e.id = c.employee_id
       where c.location_id = loc.id and c.deleted_at is null and c.expires_on is not null
         and c.expires_on between v_today - 30 and v_today + 30
    loop
      if r.expires_on < v_today then
        perform private.notify(array[r.user_id], loc.id, 'cert_expiring', 'Utløpt: ' || r.title,
          'Utløp ' || to_char(r.expires_on, 'DD.MM.YYYY') || '. Registrer nytt kurs når det er tatt.', '/internkontroll/kompetanse', 'cert_exp:' || r.id || ':' || r.expires_on);
        perform private.notify(v_mgr, loc.id, 'cert_expiring', 'Utløpt: ' || r.title || ' (' || r.emp_name || ')',
          'Utløp ' || to_char(r.expires_on, 'DD.MM.YYYY') || '.', '/internkontroll/kompetanse', 'cert_exp:' || r.id || ':' || r.expires_on);
      else
        perform private.notify(array[r.user_id], loc.id, 'cert_expiring', 'Utløper snart: ' || r.title,
          'Utløper ' || to_char(r.expires_on, 'DD.MM.YYYY') || '.', '/internkontroll/kompetanse', 'cert_30:' || r.id || ':' || r.expires_on);
        perform private.notify(v_mgr, loc.id, 'cert_expiring', 'Utløper snart: ' || r.title || ' (' || r.emp_name || ')',
          'Utløper ' || to_char(r.expires_on, 'DD.MM.YYYY') || '.', '/internkontroll/kompetanse', 'cert_30:' || r.id || ':' || r.expires_on);
      end if;
    end loop;
  end loop;
  return v_runs;
end;
$$;
revoke execute on function private.ik_daily_check(uuid, boolean) from public, anon, authenticated;

-- Rydding: varsler eldre enn 90 dager og gamle kjøringer
create or replace function private.notifications_cleanup()
returns void
language sql
security definer
set search_path = ''
as $$
  delete from public.notifications where created_at < now() - interval '90 days';
  delete from private.ik_check_runs where run_date < current_date - 60;
$$;
revoke execute on function private.notifications_cleanup() from public, anon, authenticated;

select cron.schedule('ik-daglig-sjekk', '5 * * * *', 'select private.ik_daily_check()');
select cron.schedule('varsler-rydding', '30 3 * * *', 'select private.notifications_cleanup()');

-- Adresse og hemmelighet for push-utsending (hemmeligheten lages tilfeldig her og kopieres til Vercel av Claude)
select vault.create_secret('https://backoffice.palett.no/api/varsler/send', 'push_dispatch_url', 'Adresse for push-utsending')
 where not exists (select 1 from vault.secrets where name = 'push_dispatch_url');
select vault.create_secret(encode(extensions.gen_random_bytes(32), 'hex'), 'push_dispatch_secret', 'Delt hemmelighet med Vercel (PUSH_DISPATCH_SECRET)')
 where not exists (select 1 from vault.secrets where name = 'push_dispatch_secret');
