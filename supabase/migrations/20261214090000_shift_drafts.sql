-- Vaktplan pakke 2: endringer i publiserte vakter
--   Ansatte ser den publiserte vakten til lederen publiserer endringen.
--   Upubliserte endringer ligger i shift_drafts (én rad per vakt), bare synlig for ledere.
--   publish_shifts() tar i bruk endringene og returnerer hva som er endret per ansatt (til varsel).

create table public.shift_drafts (
  shift_id uuid primary key references public.shifts (id) on delete cascade,
  location_id uuid not null references public.locations (id) on delete cascade,
  employee_id uuid references public.employees (id) on delete set null,
  staff_role_id uuid references public.staff_roles (id) on delete set null,
  department_id uuid not null references public.departments (id) on delete cascade,
  starts_at timestamptz not null,
  ends_at timestamptz not null,
  break_minutes integer not null default 0 check (break_minutes >= 0),
  note text,
  is_deleted boolean not null default false,          -- vakten slettes når endringen publiseres
  changed_by uuid references public.users (id) on delete set null default auth.uid(),
  updated_at timestamptz not null default now(),
  check (ends_at > starts_at)
);
create index shift_drafts_location_starts_idx on public.shift_drafts (location_id, starts_at);
create index shift_drafts_employee_idx on public.shift_drafts (employee_id);
create index shift_drafts_role_idx on public.shift_drafts (staff_role_id);
create index shift_drafts_department_idx on public.shift_drafts (department_id);
create index shift_drafts_changed_by_idx on public.shift_drafts (changed_by);
create trigger set_updated_at before update on public.shift_drafts for each row execute function private.set_updated_at();

alter table public.shift_drafts enable row level security;

-- Bare de som kan planlegge både den publiserte vakten og den nye avdelingen
create policy "Planleggere leser" on public.shift_drafts for select to authenticated
  using ((select private.is_admin(location_id)) or (select private.leads_department(department_id)));
create policy "Planleggere oppretter" on public.shift_drafts for insert to authenticated
  with check (
    ((select private.is_admin(location_id)) or (select private.leads_department(department_id)))
    and exists (
      select 1 from public.shifts s
       where s.id = shift_id and s.location_id = shift_drafts.location_id and s.is_published
         and ((select private.is_admin(s.location_id)) or (s.department_id is not null and (select private.leads_department(s.department_id))))
    )
  );
create policy "Planleggere endrer" on public.shift_drafts for update to authenticated
  using ((select private.is_admin(location_id)) or (select private.leads_department(department_id)))
  with check ((select private.is_admin(location_id)) or (select private.leads_department(department_id)));
create policy "Planleggere sletter" on public.shift_drafts for delete to authenticated
  using ((select private.is_admin(location_id)) or (select private.leads_department(department_id)));

grant select, insert, update, delete on public.shift_drafts to authenticated;

-- Publiser: nye vakter og endringer i tidsrommet (eventuelt én avdeling).
-- Returnerer én rad per ansatt som berøres: kind = ny | endret | fjernet
create or replace function public.publish_shifts(p_location uuid, p_from timestamptz, p_to timestamptz, p_department uuid default null)
returns table (kind text, employee_id uuid, old_start timestamptz, old_end timestamptz, new_start timestamptz, new_end timestamptz)
language plpgsql security invoker set search_path = '' as $$
#variable_conflict use_column
declare
  r record;
begin
  if not (select private.is_planner(p_location)) then
    raise exception 'Ingen tilgang' using errcode = '42501';
  end if;

  -- 1) Endringer i publiserte vakter
  for r in
    select d.*, s.employee_id as s_emp, s.starts_at as s_start, s.ends_at as s_end
      from public.shift_drafts d
      join public.shifts s on s.id = d.shift_id
     where d.location_id = p_location
       and ((d.starts_at >= p_from and d.starts_at < p_to) or (s.starts_at >= p_from and s.starts_at < p_to))
       and (p_department is null or d.department_id = p_department or s.department_id = p_department)
  loop
    if r.is_deleted then
      if r.s_emp is not null then
        kind := 'fjernet'; employee_id := r.s_emp; old_start := r.s_start; old_end := r.s_end; new_start := null; new_end := null;
        return next;
      end if;
      delete from public.shifts where id = r.shift_id;
    else
      if r.s_emp is distinct from r.employee_id then
        if r.s_emp is not null then
          kind := 'fjernet'; employee_id := r.s_emp; old_start := r.s_start; old_end := r.s_end; new_start := null; new_end := null;
          return next;
        end if;
        if r.employee_id is not null then
          kind := 'ny'; employee_id := r.employee_id; old_start := null; old_end := null; new_start := r.starts_at; new_end := r.ends_at;
          return next;
        end if;
      elsif r.employee_id is not null and (r.s_start <> r.starts_at or r.s_end <> r.ends_at) then
        kind := 'endret'; employee_id := r.employee_id; old_start := r.s_start; old_end := r.s_end; new_start := r.starts_at; new_end := r.ends_at;
        return next;
      end if;
      update public.shifts
         set employee_id = r.employee_id, staff_role_id = r.staff_role_id, department_id = r.department_id,
             starts_at = r.starts_at, ends_at = r.ends_at, break_minutes = r.break_minutes, note = r.note
       where id = r.shift_id;
    end if;
    delete from public.shift_drafts where shift_id = r.shift_id;
  end loop;

  -- 2) Nye vakter (utkast)
  for r in
    update public.shifts s
       set is_published = true
     where s.location_id = p_location
       and not s.is_published
       and s.starts_at >= p_from and s.starts_at < p_to
       and (p_department is null or s.department_id = p_department)
    returning s.employee_id as emp, s.starts_at as st, s.ends_at as en
  loop
    if r.emp is not null then
      kind := 'ny'; employee_id := r.emp; old_start := null; old_end := null; new_start := r.st; new_end := r.en;
      return next;
    end if;
  end loop;
end;
$$;

revoke execute on function public.publish_shifts(uuid, timestamptz, timestamptz, uuid) from public, anon;
grant execute on function public.publish_shifts(uuid, timestamptz, timestamptz, uuid) to authenticated;
