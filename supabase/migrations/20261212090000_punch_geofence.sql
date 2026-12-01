-- Stempling med posisjon: butikkens koordinater og radius per sted, og resultatet av sjekken på hver stempling.
-- Av personvernhensyn lagres ikke koordinatene til den ansatte, bare avstand, nøyaktighet og status.
alter table public.settings
  add column punch_geofence_enabled boolean not null default false,
  add column punch_lat numeric(9, 6) check (punch_lat between -90 and 90),
  add column punch_lng numeric(9, 6) check (punch_lng between -180 and 180),
  add column punch_radius_m integer not null default 150 check (punch_radius_m between 25 and 5000);

alter table public.punches
  add column in_geo text check (in_geo in ('ok', 'utenfor', 'ingen')),     -- null = posisjon ble ikke sjekket
  add column in_distance_m integer check (in_distance_m >= 0),
  add column in_accuracy_m integer check (in_accuracy_m >= 0),
  add column out_geo text check (out_geo in ('ok', 'utenfor', 'ingen')),
  add column out_distance_m integer check (out_distance_m >= 0),
  add column out_accuracy_m integer check (out_accuracy_m >= 0);
