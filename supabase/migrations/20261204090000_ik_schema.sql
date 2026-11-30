-- Palett Backoffice · Internkontroll (HMS + IK-Mat/HACCP) · del 1: tabeller
-- Følger eksisterende mønster: alt tilhører et sted (location_id), roller fra user_access (full/leader/employee).
-- Alle ik_-tabeller har id, location_id, created_at, updated_at, created_by, deleted_at (myk sletting).

-- Valglister ---------------------------------------------------------------
create type public.ik_category as enum ('hms', 'mattrygghet', 'miljo', 'kunde');
create type public.ik_severity as enum ('lav', 'middels', 'hoy', 'kritisk');
create type public.ik_deviation_status as enum ('apen', 'under_behandling', 'lukket');
create type public.ik_deviation_source as enum ('manuell', 'temperatur', 'varemottak');
create type public.ik_risk_level as enum ('lav', 'middels', 'hoy');
create type public.ik_occurrence_status as enum ('planlagt', 'utfort', 'hoppet_over');
create type public.ik_unit_kind as enum ('kjol', 'frys', 'varmholding');
create type public.ik_frequency as enum ('daglig', 'ukentlig', 'manedlig', 'kvartalsvis', 'halvarlig', 'arlig');
create type public.ik_entity as enum ('avvik', 'varemottak', 'handbok', 'sertifikat');
create type public.ik_event_kind as enum ('kommentar', 'status', 'tiltak');

-- Innstillinger: roller i internkontrollen ------------------------------------
create table public.ik_settings (
  id uuid primary key default gen_random_uuid(),
  location_id uuid not null unique references public.locations (id) on delete cascade,
  hms_responsible_id uuid references public.employees (id) on delete set null,
  safety_rep_id uuid references public.employees (id) on delete set null,          -- verneombud
  general_manager_id uuid references public.employees (id) on delete set null,     -- daglig leder
  food_safety_responsible_id uuid references public.employees (id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  created_by uuid default auth.uid() references public.users (id) on delete set null,
  deleted_at timestamptz
);
create index ik_settings_hms_idx on public.ik_settings (hms_responsible_id);
create index ik_settings_safety_idx on public.ik_settings (safety_rep_id);
create index ik_settings_gm_idx on public.ik_settings (general_manager_id);
create index ik_settings_food_idx on public.ik_settings (food_safety_responsible_id);
create index ik_settings_created_by_idx on public.ik_settings (created_by);

-- Avvik ----------------------------------------------------------------------
create table public.ik_deviations (
  id uuid primary key default gen_random_uuid(),
  location_id uuid not null references public.locations (id) on delete cascade,
  year smallint not null default extract(year from now() at time zone 'Europe/Oslo')::smallint,
  number integer not null default 0,                -- settes av trigger, fortløpende per sted og år
  title text not null check (char_length(title) between 1 and 200),
  description text check (char_length(description) <= 5000),
  category public.ik_category not null,
  severity public.ik_severity not null default 'middels',
  status public.ik_deviation_status not null default 'apen',
  occurred_at timestamptz not null default now(),
  place text check (char_length(place) <= 200),
  immediate_action text check (char_length(immediate_action) <= 2000),   -- strakstiltak
  cause text check (char_length(cause) <= 2000),                          -- årsak (leder)
  person_involved text check (char_length(person_involved) <= 200),      -- bare ledere fyller ut
  responsible_id uuid references public.employees (id) on delete set null,
  due_date date,
  source public.ik_deviation_source not null default 'manuell',
  unit_id uuid,                                      -- kjøleenhet ved temperaturavvik (FK nedenfor)
  closed_at timestamptz,
  closed_by uuid references public.users (id) on delete set null,
  closing_comment text check (char_length(closing_comment) <= 2000),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  created_by uuid default auth.uid() references public.users (id) on delete set null,
  deleted_at timestamptz,
  unique (location_id, year, number)
);
create index ik_deviations_location_status_idx on public.ik_deviations (location_id, status) where deleted_at is null;
create index ik_deviations_location_occurred_idx on public.ik_deviations (location_id, occurred_at desc);
create index ik_deviations_responsible_idx on public.ik_deviations (responsible_id);
create index ik_deviations_created_by_idx on public.ik_deviations (created_by);
create index ik_deviations_closed_by_idx on public.ik_deviations (closed_by);
create index ik_deviations_unit_idx on public.ik_deviations (unit_id);
create index ik_deviations_due_idx on public.ik_deviations (location_id, due_date) where status <> 'lukket' and deleted_at is null;

create table public.ik_deviation_actions (
  id uuid primary key default gen_random_uuid(),
  location_id uuid not null references public.locations (id) on delete cascade,
  deviation_id uuid not null references public.ik_deviations (id) on delete cascade,
  description text not null check (char_length(description) between 1 and 2000),
  responsible_id uuid references public.employees (id) on delete set null,
  due_date date,
  done_at timestamptz,
  done_by uuid references public.users (id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  created_by uuid default auth.uid() references public.users (id) on delete set null,
  deleted_at timestamptz
);
create index ik_deviation_actions_deviation_idx on public.ik_deviation_actions (deviation_id);
create index ik_deviation_actions_location_idx on public.ik_deviation_actions (location_id, due_date);
create index ik_deviation_actions_responsible_idx on public.ik_deviation_actions (responsible_id);
create index ik_deviation_actions_done_by_idx on public.ik_deviation_actions (done_by);
create index ik_deviation_actions_created_by_idx on public.ik_deviation_actions (created_by);

-- Historikk og kommentarer på et avvik (vises i avvikets tidslinje)
create table public.ik_deviation_events (
  id uuid primary key default gen_random_uuid(),
  location_id uuid not null references public.locations (id) on delete cascade,
  deviation_id uuid not null references public.ik_deviations (id) on delete cascade,
  kind public.ik_event_kind not null default 'kommentar',
  body text check (char_length(body) <= 2000),
  from_status public.ik_deviation_status,
  to_status public.ik_deviation_status,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  created_by uuid default auth.uid() references public.users (id) on delete set null,
  deleted_at timestamptz
);
create index ik_deviation_events_deviation_idx on public.ik_deviation_events (deviation_id, created_at);
create index ik_deviation_events_location_idx on public.ik_deviation_events (location_id);
create index ik_deviation_events_created_by_idx on public.ik_deviation_events (created_by);

-- Vedlegg (bilder og dokumenter) i privat bucket ik-files: <location_id>/<entity>/<entity_id>/<fil>
create table public.ik_attachments (
  id uuid primary key default gen_random_uuid(),
  location_id uuid not null references public.locations (id) on delete cascade,
  entity public.ik_entity not null,
  entity_id uuid not null,
  path text not null unique,
  file_name text not null check (char_length(file_name) <= 200),
  mime_type text not null,
  size_bytes integer not null check (size_bytes > 0 and size_bytes <= 10485760),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  created_by uuid default auth.uid() references public.users (id) on delete set null,
  deleted_at timestamptz,
  check (split_part(path, '/', 1) = location_id::text)
);
create index ik_attachments_entity_idx on public.ik_attachments (entity, entity_id);
create index ik_attachments_location_idx on public.ik_attachments (location_id);
create index ik_attachments_created_by_idx on public.ik_attachments (created_by);

-- Risikoanalyser -------------------------------------------------------------
create table public.ik_risk_assessments (
  id uuid primary key default gen_random_uuid(),
  location_id uuid not null references public.locations (id) on delete cascade,
  title text not null check (char_length(title) between 1 and 200),
  area text check (char_length(area) <= 200),
  category public.ik_category not null default 'hms',
  description text check (char_length(description) <= 5000),
  reviewed_on date,
  next_review_on date,
  approved_at timestamptz,
  approved_by uuid references public.users (id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  created_by uuid default auth.uid() references public.users (id) on delete set null,
  deleted_at timestamptz
);
create index ik_risk_assessments_location_idx on public.ik_risk_assessments (location_id, next_review_on);
create index ik_risk_assessments_approved_by_idx on public.ik_risk_assessments (approved_by);
create index ik_risk_assessments_created_by_idx on public.ik_risk_assessments (created_by);

create table public.ik_risk_items (
  id uuid primary key default gen_random_uuid(),
  location_id uuid not null references public.locations (id) on delete cascade,
  assessment_id uuid not null references public.ik_risk_assessments (id) on delete cascade,
  hazard text not null check (char_length(hazard) between 1 and 300),          -- fare/uønsket hendelse
  consequence_text text check (char_length(consequence_text) <= 1000),
  existing_measures text check (char_length(existing_measures) <= 2000),
  probability smallint not null check (probability between 1 and 5),
  consequence smallint not null check (consequence between 1 and 5),
  score smallint generated always as (probability * consequence) stored,
  level public.ik_risk_level generated always as (
    case when probability * consequence >= 10 then 'hoy'::public.ik_risk_level
         when probability * consequence >= 5 then 'middels'::public.ik_risk_level
         else 'lav'::public.ik_risk_level end
  ) stored,
  sort_order integer not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  created_by uuid default auth.uid() references public.users (id) on delete set null,
  deleted_at timestamptz
);
create index ik_risk_items_assessment_idx on public.ik_risk_items (assessment_id, sort_order);
create index ik_risk_items_location_level_idx on public.ik_risk_items (location_id, level);
create index ik_risk_items_created_by_idx on public.ik_risk_items (created_by);

create table public.ik_risk_actions (
  id uuid primary key default gen_random_uuid(),
  location_id uuid not null references public.locations (id) on delete cascade,
  item_id uuid not null references public.ik_risk_items (id) on delete cascade,
  description text not null check (char_length(description) between 1 and 2000),
  responsible_id uuid references public.employees (id) on delete set null,
  due_date date,
  done_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  created_by uuid default auth.uid() references public.users (id) on delete set null,
  deleted_at timestamptz
);
create index ik_risk_actions_item_idx on public.ik_risk_actions (item_id);
create index ik_risk_actions_location_idx on public.ik_risk_actions (location_id, due_date);
create index ik_risk_actions_responsible_idx on public.ik_risk_actions (responsible_id);
create index ik_risk_actions_created_by_idx on public.ik_risk_actions (created_by);

-- Håndbøker ------------------------------------------------------------------
create table public.ik_handbooks (
  id uuid primary key default gen_random_uuid(),
  location_id uuid not null references public.locations (id) on delete cascade,
  title text not null check (char_length(title) between 1 and 200),
  category text not null default 'hms' check (category in ('hms', 'ikmat', 'personal', 'annet')),
  current_version_id uuid,          -- FK nedenfor
  sort_order integer not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  created_by uuid default auth.uid() references public.users (id) on delete set null,
  deleted_at timestamptz
);
create index ik_handbooks_location_idx on public.ik_handbooks (location_id, sort_order);
create index ik_handbooks_created_by_idx on public.ik_handbooks (created_by);

create table public.ik_handbook_versions (
  id uuid primary key default gen_random_uuid(),
  location_id uuid not null references public.locations (id) on delete cascade,
  handbook_id uuid not null references public.ik_handbooks (id) on delete cascade,
  version_no integer not null check (version_no > 0),
  content text check (char_length(content) <= 200000),
  change_note text check (char_length(change_note) <= 1000),
  requires_ack boolean not null default true,
  published_at timestamptz,        -- null = utkast
  published_by uuid references public.users (id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  created_by uuid default auth.uid() references public.users (id) on delete set null,
  deleted_at timestamptz,
  unique (handbook_id, version_no)
);
create index ik_handbook_versions_location_idx on public.ik_handbook_versions (location_id);
create index ik_handbook_versions_published_by_idx on public.ik_handbook_versions (published_by);
create index ik_handbook_versions_created_by_idx on public.ik_handbook_versions (created_by);
alter table public.ik_handbooks
  add constraint ik_handbooks_current_version_fkey foreign key (current_version_id) references public.ik_handbook_versions (id) on delete set null;
create index ik_handbooks_current_version_idx on public.ik_handbooks (current_version_id);

create table public.ik_handbook_acks (
  id uuid primary key default gen_random_uuid(),
  location_id uuid not null references public.locations (id) on delete cascade,
  version_id uuid not null references public.ik_handbook_versions (id) on delete cascade,
  user_id uuid not null default auth.uid() references public.users (id) on delete cascade,
  acknowledged_at timestamptz not null default now(),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  created_by uuid default auth.uid() references public.users (id) on delete set null,
  deleted_at timestamptz,
  unique (version_id, user_id)
);
create index ik_handbook_acks_user_idx on public.ik_handbook_acks (user_id);
create index ik_handbook_acks_location_idx on public.ik_handbook_acks (location_id);
create index ik_handbook_acks_created_by_idx on public.ik_handbook_acks (created_by);

-- Årshjul --------------------------------------------------------------------
create table public.ik_activities (
  id uuid primary key default gen_random_uuid(),
  location_id uuid not null references public.locations (id) on delete cascade,
  title text not null check (char_length(title) between 1 and 200),
  description text check (char_length(description) <= 2000),
  category public.ik_category not null default 'hms',
  frequency public.ik_frequency not null,
  interval_count smallint not null default 1 check (interval_count between 1 and 12),
  start_date date not null,
  end_date date,
  responsible_id uuid references public.employees (id) on delete set null,
  remind_days_before smallint not null default 7 check (remind_days_before between 0 and 90),
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  created_by uuid default auth.uid() references public.users (id) on delete set null,
  deleted_at timestamptz,
  check (end_date is null or end_date >= start_date)
);
create index ik_activities_location_idx on public.ik_activities (location_id) where is_active and deleted_at is null;
create index ik_activities_responsible_idx on public.ik_activities (responsible_id);
create index ik_activities_created_by_idx on public.ik_activities (created_by);

create table public.ik_activity_occurrences (
  id uuid primary key default gen_random_uuid(),
  location_id uuid not null references public.locations (id) on delete cascade,
  activity_id uuid not null references public.ik_activities (id) on delete cascade,
  due_date date not null,
  status public.ik_occurrence_status not null default 'planlagt',
  done_at timestamptz,
  done_by uuid references public.users (id) on delete set null,
  comment text check (char_length(comment) <= 2000),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  created_by uuid default auth.uid() references public.users (id) on delete set null,
  deleted_at timestamptz,
  unique (activity_id, due_date)
);
create index ik_activity_occurrences_location_due_idx on public.ik_activity_occurrences (location_id, due_date);
create index ik_activity_occurrences_done_by_idx on public.ik_activity_occurrences (done_by);
create index ik_activity_occurrences_created_by_idx on public.ik_activity_occurrences (created_by);

-- Kompetanse -------------------------------------------------------------------
create table public.ik_certifications (
  id uuid primary key default gen_random_uuid(),
  location_id uuid not null references public.locations (id) on delete cascade,
  employee_id uuid not null references public.employees (id) on delete cascade,
  title text not null check (char_length(title) between 1 and 200),     -- f.eks. «Hygienekurs», «Førstehjelp»
  issuer text check (char_length(issuer) <= 200),
  taken_on date,
  expires_on date,
  note text check (char_length(note) <= 1000),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  created_by uuid default auth.uid() references public.users (id) on delete set null,
  deleted_at timestamptz,
  check (expires_on is null or taken_on is null or expires_on >= taken_on)
);
create index ik_certifications_employee_idx on public.ik_certifications (employee_id);
create index ik_certifications_location_expires_idx on public.ik_certifications (location_id, expires_on);
create index ik_certifications_created_by_idx on public.ik_certifications (created_by);

-- IK-Mat: kjøl/frys og temperatur --------------------------------------------------
create table public.ik_cold_units (
  id uuid primary key default gen_random_uuid(),
  location_id uuid not null references public.locations (id) on delete cascade,
  name text not null check (char_length(name) between 1 and 100),
  kind public.ik_unit_kind not null,
  min_c numeric(4, 1) not null,
  max_c numeric(4, 1) not null,
  placement text check (char_length(placement) <= 200),
  qr_token text not null unique default encode(extensions.gen_random_bytes(12), 'hex'),
  is_active boolean not null default true,
  sort_order integer not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  created_by uuid default auth.uid() references public.users (id) on delete set null,
  deleted_at timestamptz,
  check (min_c < max_c)
);
create index ik_cold_units_location_idx on public.ik_cold_units (location_id, sort_order);
create index ik_cold_units_created_by_idx on public.ik_cold_units (created_by);
alter table public.ik_deviations
  add constraint ik_deviations_unit_fkey foreign key (unit_id) references public.ik_cold_units (id) on delete set null;

create table public.ik_temperature_logs (
  id uuid primary key default gen_random_uuid(),
  location_id uuid not null references public.locations (id) on delete cascade,
  unit_id uuid not null references public.ik_cold_units (id) on delete cascade,
  value_c numeric(4, 1) not null check (value_c between -60 and 150),
  measured_at timestamptz not null default now(),
  comment text check (char_length(comment) <= 1000),
  deviation_id uuid references public.ik_deviations (id) on delete set null,   -- settes av trigger ved avvik
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  created_by uuid default auth.uid() references public.users (id) on delete set null,
  deleted_at timestamptz
);
create index ik_temperature_logs_unit_measured_idx on public.ik_temperature_logs (unit_id, measured_at desc);
create index ik_temperature_logs_location_measured_idx on public.ik_temperature_logs (location_id, measured_at desc);
create index ik_temperature_logs_deviation_idx on public.ik_temperature_logs (deviation_id);
create index ik_temperature_logs_created_by_idx on public.ik_temperature_logs (created_by);

-- IK-Mat: varemottak ----------------------------------------------------------------
create table public.ik_goods_receipts (
  id uuid primary key default gen_random_uuid(),
  location_id uuid not null references public.locations (id) on delete cascade,
  received_at timestamptz not null default now(),
  supplier text not null check (char_length(supplier) between 1 and 200),
  items text check (char_length(items) <= 2000),
  temperature_c numeric(4, 1) check (temperature_c between -60 and 150),
  packaging_ok boolean not null default true,
  dates_ok boolean not null default true,
  labelling_ok boolean not null default true,
  accepted boolean not null default true,
  comment text check (char_length(comment) <= 2000),
  deviation_id uuid references public.ik_deviations (id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  created_by uuid default auth.uid() references public.users (id) on delete set null,
  deleted_at timestamptz
);
create index ik_goods_receipts_location_received_idx on public.ik_goods_receipts (location_id, received_at desc);
create index ik_goods_receipts_deviation_idx on public.ik_goods_receipts (deviation_id);
create index ik_goods_receipts_created_by_idx on public.ik_goods_receipts (created_by);

-- IK-Mat: renhold --------------------------------------------------------------------
create table public.ik_cleaning_checklists (
  id uuid primary key default gen_random_uuid(),
  location_id uuid not null references public.locations (id) on delete cascade,
  name text not null check (char_length(name) between 1 and 100),
  area text check (char_length(area) <= 200),
  frequency public.ik_frequency not null default 'daglig',
  items jsonb not null default '[]'::jsonb check (jsonb_typeof(items) = 'array'),   -- ["Vask benker", …]
  is_active boolean not null default true,
  sort_order integer not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  created_by uuid default auth.uid() references public.users (id) on delete set null,
  deleted_at timestamptz
);
create index ik_cleaning_checklists_location_idx on public.ik_cleaning_checklists (location_id, sort_order);
create index ik_cleaning_checklists_created_by_idx on public.ik_cleaning_checklists (created_by);

create table public.ik_cleaning_logs (
  id uuid primary key default gen_random_uuid(),
  location_id uuid not null references public.locations (id) on delete cascade,
  checklist_id uuid not null references public.ik_cleaning_checklists (id) on delete cascade,
  done_at timestamptz not null default now(),
  items_done jsonb not null default '[]'::jsonb check (jsonb_typeof(items_done) = 'array'),
  comment text check (char_length(comment) <= 1000),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  created_by uuid default auth.uid() references public.users (id) on delete set null,
  deleted_at timestamptz
);
create index ik_cleaning_logs_checklist_done_idx on public.ik_cleaning_logs (checklist_id, done_at desc);
create index ik_cleaning_logs_location_done_idx on public.ik_cleaning_logs (location_id, done_at desc);
create index ik_cleaning_logs_created_by_idx on public.ik_cleaning_logs (created_by);

-- Historikk (append-only, skrives bare av trigger) ---------------------------------------
create table public.ik_audit_log (
  id bigint generated always as identity primary key,
  location_id uuid not null references public.locations (id) on delete cascade,
  table_name text not null,
  row_id uuid not null,
  action text not null check (action in ('insert', 'update', 'delete', 'soft_delete', 'restore')),
  old_data jsonb,
  new_data jsonb,
  changed_by uuid references public.users (id) on delete set null,
  changed_at timestamptz not null default now()
);
create index ik_audit_log_location_changed_idx on public.ik_audit_log (location_id, changed_at desc);
create index ik_audit_log_row_idx on public.ik_audit_log (table_name, row_id);
create index ik_audit_log_changed_by_idx on public.ik_audit_log (changed_by);

-- RLS på alle nye tabeller (policyer i neste migrering)
do $$
declare t text;
begin
  for t in select tablename from pg_tables where schemaname = 'public' and tablename like 'ik\_%' loop
    execute format('alter table public.%I enable row level security', t);
  end loop;
end $$;
