-- Tanda 1612: borrar la cuenta en el momento, sin solicitud, y desde /admin.
--
-- PINGU: hay que hacer que cada uno pueda borrar su cuenta sin solicitarla, y que
-- el equipo la borre desde el panel en vez de ir a Supabase.
-- Las dos usan cuenta_borrar (tanda 1314), que ya vacia lo privado, deja anonimo
-- lo publico y cierra el acceso. Las tiendas siguen pidiendolo: sus ventas tienen
-- que cuadrar antes, asi que para ellas sigue cuenta_pedir_borrado.
-- Se puede ejecutar mas de una vez.

-- Tu cuenta, ya. Deja constancia en account_deletion_requests como hecha.
create or replace function public.cuenta_borrar_ya(p_motivo text default null)
returns boolean language plpgsql security definer set search_path = public, pg_catalog as $$
declare
  v_uid uuid := auth.uid();
begin
  if v_uid is null then
    raise exception 'Hace falta entrar.' using errcode = '42501';
  end if;
  if exists (select 1 from public.user_profiles p where p.id = v_uid and p.tipo = 'tienda') then
    raise exception 'Una cuenta de tienda la revisa el equipo antes de borrarla.' using errcode = '42501';
  end if;
  update public.account_deletion_requests set status = 'cancelled' where user_id = v_uid and status = 'pending';
  insert into public.account_deletion_requests (user_id, reason, status, borrar_at)
  values (v_uid, left(nullif(btrim(p_motivo), ''), 500), 'done', now());
  perform public.cuenta_borrar(v_uid);
  return true;
end $$;

revoke all on function public.cuenta_borrar_ya(text) from public;
grant execute on function public.cuenta_borrar_ya(text) to authenticated;

-- La de otra persona, desde /admin. Solo el equipo con su doble factor (is_admin),
-- nunca la propia ni la de otro admin: a un admin primero se le quita el rol.
create or replace function public.admin_borrar_cuenta(p_user uuid, p_motivo text default null)
returns jsonb language plpgsql security definer set search_path = public, pg_catalog as $$
declare
  v_hecho jsonb;
begin
  if not public.is_admin() then
    raise exception 'Solo el equipo puede borrar cuentas.' using errcode = '42501';
  end if;
  if p_user is null or p_user = auth.uid() then
    raise exception 'Tu propia cuenta se borra desde Ajustes.' using errcode = '22023';
  end if;
  if not exists (select 1 from public.user_profiles p where p.id = p_user) then
    raise exception 'Esa cuenta no existe.' using errcode = 'P0002';
  end if;
  if exists (select 1 from public.user_profiles p where p.id = p_user and coalesce(p.is_admin, false)) then
    raise exception 'Es del equipo: quitale antes el rol de admin.' using errcode = '42501';
  end if;
  update public.account_deletion_requests set status = 'done' where user_id = p_user and status = 'pending';
  insert into public.account_deletion_requests (user_id, reason, status, borrar_at)
  values (p_user, left('Borrada por el equipo' || coalesce(': ' || nullif(btrim(p_motivo), ''), ''), 500), 'done', now());
  v_hecho := public.cuenta_borrar(p_user);
  return coalesce(v_hecho, '{}'::jsonb);
end $$;

revoke all on function public.admin_borrar_cuenta(uuid, text) from public;
grant execute on function public.admin_borrar_cuenta(uuid, text) to authenticated;
