-- Retting: PL/pgSQL kan ikke referere til felt som ikke finnes i NEW for den aktuelle tabellen.
-- Leser foreldre-id fra NEW som jsonb i stedet.
create or replace function private.ik_same_location()
returns trigger language plpgsql security definer set search_path = '' as $$
declare
  r jsonb := to_jsonb(new);
  v_parent_loc uuid;
begin
  case tg_table_name
    when 'ik_deviation_actions', 'ik_deviation_events' then
      select location_id into v_parent_loc from public.ik_deviations where id = (r ->> 'deviation_id')::uuid;
    when 'ik_risk_items' then
      select location_id into v_parent_loc from public.ik_risk_assessments where id = (r ->> 'assessment_id')::uuid;
    when 'ik_risk_actions' then
      select location_id into v_parent_loc from public.ik_risk_items where id = (r ->> 'item_id')::uuid;
    when 'ik_handbook_versions' then
      select location_id into v_parent_loc from public.ik_handbooks where id = (r ->> 'handbook_id')::uuid;
    when 'ik_handbook_acks' then
      select location_id into v_parent_loc from public.ik_handbook_versions where id = (r ->> 'version_id')::uuid;
    when 'ik_activity_occurrences' then
      select location_id into v_parent_loc from public.ik_activities where id = (r ->> 'activity_id')::uuid;
    when 'ik_certifications' then
      select location_id into v_parent_loc from public.employees where id = (r ->> 'employee_id')::uuid;
    when 'ik_temperature_logs' then
      select location_id into v_parent_loc from public.ik_cold_units where id = (r ->> 'unit_id')::uuid;
    when 'ik_cleaning_logs' then
      select location_id into v_parent_loc from public.ik_cleaning_checklists where id = (r ->> 'checklist_id')::uuid;
    else
      raise exception 'ik_same_location: ukjent tabell %', tg_table_name;
  end case;
  if v_parent_loc is distinct from new.location_id then
    raise exception 'Raden må høre til samme sted som %', tg_table_name using errcode = '23514';
  end if;
  return new;
end;
$$;
revoke execute on function private.ik_same_location() from public, anon, authenticated;
