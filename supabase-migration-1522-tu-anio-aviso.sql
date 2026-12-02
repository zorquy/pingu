-- ═══════════════════════════════════════════════════════════════════
-- TU 2026 YA ESTA AQUI: EL AVISO Y EL CORREO DEL 15 (tanda 1522)
--
-- PINGU eligio lo recomendado de la propuesta Tu 2026 en PokeDoc: el dia 15
-- de diciembre, un aviso en la campana y un correo a quien ha apuntado
-- cartas este ano. Lo hace la base con pg_cron (como el timbre, 1310, y las
-- cifras de la 1519): no gasta en Netlify.
--
-- tu_anio_avisar, cada hora del 15 al 21 de diciembre y de 10 a 21 en
-- Espana, coge hasta 400 personas que aun no lo tengan y a cada una le deja
-- el aviso (user_notifications, tipo tu_anio) y su correo en la cola
-- (email_outbox, tipo tu_anio, thread_key tu_anio:ANO; lo manda
-- send-emails con su baja de un clic). Cada canal respeta lo que la persona
-- apago en Ajustes, y quien apago los dos ni se cuenta: si no, la lista de
-- pendientes no bajaria nunca (normas/servidor.md, la 510).
-- El freno: fuera de esas fechas y horas sale sin leer nada.
-- Re-ejecutable.
-- ═══════════════════════════════════════════════════════════════════

create or replace function public.tu_anio_avisar(p_anio integer default 2026, p_siempre boolean default false)
returns integer
language plpgsql
security definer
set search_path = public
as $$
declare
  v_ahora timestamp := now() at time zone 'Europe/Madrid';
  v_desde timestamptz := make_timestamptz(p_anio, 1, 1, 0, 0, 0, 'Europe/Madrid');
  v_hasta timestamptz := make_timestamptz(p_anio + 1, 1, 1, 0, 0, 0, 'Europe/Madrid');
  v_hilo text := 'tu_anio:' || p_anio;
  v_hechos integer := 0;
  e record;
begin
  if not p_siempre and (
    v_ahora < make_timestamp(p_anio, 12, 15, 0, 0, 0) or v_ahora >= make_timestamp(p_anio, 12, 22, 0, 0, 0)
    or extract(hour from v_ahora) < 10 or extract(hour from v_ahora) > 21
  ) then
    return 0;
  end if;

  for e in
    select g.id, g.nombre, g.campana, g.correo,
           (select sum(greatest(c.cantidad, 1))::int from public.user_collection c
             where c.user_id = g.id and c.created_at >= v_desde and c.created_at < v_hasta) as cartas
    from (
      select p.id,
             coalesce(nullif(trim(p.display_name), ''), p.username, '') as nombre,
             not ('tu_anio' = any (coalesce(p.notification_prefs_disabled, '{}'::text[]))) as campana,
             not ('tu_anio' = any (coalesce(p.notification_email_disabled, '{}'::text[]))) as correo
      from public.user_profiles p
      where p.tipo = 'persona' and not coalesce(p.is_banned, false)
    ) g
    where (g.campana or g.correo)
      and exists (select 1 from public.user_collection c where c.user_id = g.id and c.created_at >= v_desde and c.created_at < v_hasta)
      and not exists (select 1 from public.email_outbox o where o.recipient_id = g.id and o.thread_key = v_hilo)
      and not exists (select 1 from public.user_notifications n where n.recipient_id = g.id and n.type = 'tu_anio' and n.created_at >= v_desde)
    order by g.id
    limit 400
  loop
    if e.campana then
      insert into public.user_notifications (recipient_id, type, title, body, link)
      values (e.id, 'tu_anio', 'Tu ' || p_anio || ' en PokeDoc ya está aquí',
              'Tus cartas del año, tu Pokémon, tu energía y tu forma de coleccionar, en historias.', '/tu-2026?ver=1');
    end if;
    if e.correo then
      insert into public.email_outbox (recipient_id, type, subject, preview, link, thread_key)
      values (e.id, 'tu_anio',
              case when e.nombre <> '' then left(e.nombre, 40) || ', tu ' || p_anio || ' en PokeDoc ya está aquí' else 'Tu ' || p_anio || ' en PokeDoc ya está aquí' end,
              jsonb_build_object('nombre', e.nombre, 'cartas', coalesce(e.cartas, 0), 'anio', p_anio)::text,
              '/tu-2026?ver=1', v_hilo);
    end if;
    v_hechos := v_hechos + 1;
  end loop;

  return v_hechos;
end;
$$;

revoke all on function public.tu_anio_avisar(integer, boolean) from public, anon, authenticated;

-- Cada hora, a los 5. El freno (fechas y horas) va dentro.
do $$
begin
  perform cron.schedule('pokedoc-tu-anio-aviso', '5 * * * *', 'select public.tu_anio_avisar(2026)');
exception when undefined_function or invalid_schema_name then
  raise notice 'pg_cron no esta activado: activalo en Supabase, Database, Extensions y vuelve a ejecutar esto.';
end $$;
