-- ═══════════════════════════════════════════════════════════════════
-- RETA A UN AMIGO: EL PROTECTOR PARA LOS DOS (tanda 1493)
--
-- PINGU, con la propuesta Mas gente en PokeDoc: el bloque 2 para
-- adelante, con el premio recomendado. Cuando alguien que llego con tu
-- enlace (el de invitar o el de Retar a un amigo) juega su PRIMER reto con
-- cuenta, los dos os llevais un protector de racha y un aviso en la
-- campanita.
--
-- Una vez por invitado (user_privado.premio_padrino_at). Lo da la base y
-- nunca el navegador. Dos caminos, porque el orden cambia: si guarda su
-- primer reto ya con padrino, el disparador de retos_resultados; si se
-- apunta el padrino despues (el onboarding, con el reto ya guardado),
-- poner_padrino. Los dos llaman a premio_de_padrino.
--
-- El tope: hasta 3 protectores (el de la semana sigue con tope 2, y la web
-- ya no quita uno al ganarlo). Y nada de esto puede tumbar el guardado de
-- un reto: el disparador se traga cualquier fallo.
--
-- Re-ejecutable.
-- ═══════════════════════════════════════════════════════════════════

alter table public.user_privado add column if not exists premio_padrino_at timestamptz;

create or replace function public.premio_de_padrino(p_user uuid) returns boolean
    language plpgsql security definer
    set search_path to 'public', 'pg_catalog'
    as $$
declare
  v_padrino uuid;
  v_nombre text;
begin
  v_padrino := (select referred_by from public.user_privado where user_id = p_user and premio_padrino_at is null);
  if v_padrino is null or v_padrino = p_user then
    return false;
  end if;
  if not exists (select 1 from public.retos_resultados where user_id = p_user) then
    return false;
  end if;
  update public.user_privado set premio_padrino_at = now(), updated_at = now()
    where user_id = p_user and premio_padrino_at is null;
  if not found then
    return false;
  end if;
  update public.user_profiles set streak_shields = least(coalesce(streak_shields, 0) + 1, 3)
    where id in (p_user, v_padrino);
  v_nombre := coalesce((select nullif(display_name, '') from public.user_profiles where id = p_user),
                       (select username from public.user_profiles where id = p_user), 'Tu invitado');
  insert into public.user_notifications (recipient_id, type, title, body, link)
    select v_padrino, 'invitado_premio', 'Tu invitación tiene premio',
           v_nombre || ' ha jugado su primer reto: os lleváis un protector de racha cada uno.', '/retos'
    where not exists (select 1 from public.user_profiles where id = v_padrino and 'invitado_premio' = any(notification_prefs_disabled));
  insert into public.user_notifications (recipient_id, type, title, body, link)
    select p_user, 'invitado_premio', 'Un protector de racha de regalo',
           'Por llegar con una invitación y jugar tu primer reto: a ti y a quien te invitó, uno a cada uno.', '/retos'
    where not exists (select 1 from public.user_profiles where id = p_user and 'invitado_premio' = any(notification_prefs_disabled));
  return true;
end $$;

revoke all on function public.premio_de_padrino(uuid) from public;
revoke all on function public.premio_de_padrino(uuid) from anon;
revoke all on function public.premio_de_padrino(uuid) from authenticated;

create or replace function public.premio_padrino_al_jugar() returns trigger
    language plpgsql security definer
    set search_path to 'public', 'pg_catalog'
    as $$
begin
  begin
    perform public.premio_de_padrino(new.user_id);
  exception when others then
    null;
  end;
  return new;
end $$;

drop trigger if exists trg_premio_padrino on public.retos_resultados;

create trigger trg_premio_padrino after insert on public.retos_resultados
  for each row execute function public.premio_padrino_al_jugar();

-- poner_padrino, la de siempre, mas el premio si ya habia jugado.
create or replace function public.poner_padrino(p_padrino uuid) returns boolean
    language plpgsql security definer
    set search_path to 'public', 'pg_catalog'
    as $$
declare
  v_yo uuid := auth.uid();
begin
  if v_yo is null or p_padrino is null or p_padrino = v_yo then
    return false;
  end if;
  if not exists (select 1 from public.user_profiles where id = p_padrino) then
    return false;
  end if;
  insert into public.user_privado (user_id) values (v_yo) on conflict (user_id) do nothing;
  update public.user_privado set referred_by = p_padrino, updated_at = now()
    where user_id = v_yo and referred_by is null;
  if not found then
    return false;
  end if;
  begin
    perform public.premio_de_padrino(v_yo);
  exception when others then
    null;
  end;
  return true;
end $$;
