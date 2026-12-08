-- Prosjektmønster: offentlige RPC-er er security invoker; security definer-logikken ligger i private.
alter function public.ik_cleaning_tick(uuid, date, text, boolean, uuid) set schema private;
alter function public.ik_cleaning_complete(uuid, date, text, uuid) set schema private;
alter function public.ik_staff_today(uuid) set schema private;

create function public.ik_cleaning_tick(p_checklist uuid, p_period date, p_item text, p_done boolean, p_performed_by uuid default null)
returns uuid language sql security invoker set search_path = '' as $$
  select private.ik_cleaning_tick(p_checklist, p_period, p_item, p_done, p_performed_by);
$$;
create function public.ik_cleaning_complete(p_checklist uuid, p_period date, p_comment text, p_performed_by uuid default null)
returns uuid language sql security invoker set search_path = '' as $$
  select private.ik_cleaning_complete(p_checklist, p_period, p_comment, p_performed_by);
$$;
create function public.ik_staff_today(p_location uuid)
returns table (id uuid, name text, on_shift boolean) language sql security invoker set search_path = '' as $$
  select * from private.ik_staff_today(p_location);
$$;

revoke execute on function public.ik_cleaning_tick(uuid, date, text, boolean, uuid) from public, anon;
revoke execute on function public.ik_cleaning_complete(uuid, date, text, uuid) from public, anon;
revoke execute on function public.ik_staff_today(uuid) from public, anon;
grant execute on function public.ik_cleaning_tick(uuid, date, text, boolean, uuid) to authenticated;
grant execute on function public.ik_cleaning_complete(uuid, date, text, uuid) to authenticated;
grant execute on function public.ik_staff_today(uuid) to authenticated;
