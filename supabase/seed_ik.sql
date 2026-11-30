-- Startdata for internkontroll (kjøres én gang; rører ikke eksisterende data)
do $$
declare v_loc uuid;
begin
  for v_loc in select id from public.locations loop
    insert into public.ik_settings (location_id) values (v_loc) on conflict (location_id) do nothing;

    if not exists (select 1 from public.ik_cold_units where location_id = v_loc) then
      insert into public.ik_cold_units (location_id, name, kind, min_c, max_c, placement, sort_order) values
        (v_loc, 'Kjøl 1', 'kjol', 0, 4, 'Kjøkken', 1),
        (v_loc, 'Kjøl 2', 'kjol', 0, 4, 'Disk', 2),
        (v_loc, 'Frys', 'frys', -25, -18, 'Lager', 3),
        (v_loc, 'Varmholding', 'varmholding', 60, 95, 'Disk', 4);
    end if;

    if not exists (select 1 from public.ik_cleaning_checklists where location_id = v_loc) then
      insert into public.ik_cleaning_checklists (location_id, name, area, frequency, items, sort_order) values
        (v_loc, 'Daglig renhold kjøkken', 'Kjøkken', 'daglig',
         '["Benker og skjærebrett vasket og desinfisert", "Komfyr og ovn tørket av", "Gulv vasket", "Søppel tømt", "Håndvask: såpe og papir fylt på"]', 1),
        (v_loc, 'Ukentlig renhold', 'Kjøkken og lager', 'ukentlig',
         '["Kjøleskap vasket innvendig", "Hyller på lager tørket av", "Avtrekk og filter rengjort", "Sluk rengjort"]', 2);
    end if;

    if not exists (select 1 from public.ik_activities where location_id = v_loc) then
      insert into public.ik_activities (location_id, title, category, frequency, interval_count, start_date, description) values
        (v_loc, 'Vernerunde', 'hms', 'kvartalsvis', 1, '2026-01-15', 'Gå gjennom lokalene sammen med verneombud.'),
        (v_loc, 'Gjennomgang av risikoanalyser', 'hms', 'arlig', 1, '2026-12-10', 'Oppdater risikoanalysene og sett ny revisjonsdato.'),
        (v_loc, 'Kontroll av brannslukkere', 'hms', 'arlig', 1, '2026-12-15', null),
        (v_loc, 'Skadedyrkontroll', 'mattrygghet', 'kvartalsvis', 1, '2026-12-05', null),
        (v_loc, 'Kalibrering av termometer', 'mattrygghet', 'halvarlig', 1, '2026-12-01', 'Isvann 0 °C og kokende vann 100 °C.'),
        (v_loc, 'Medarbeidersamtaler', 'hms', 'arlig', 1, '2027-03-01', null);
    end if;
  end loop;
end $$;
