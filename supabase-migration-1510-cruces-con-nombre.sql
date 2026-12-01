-- ═══════════════════════════════════════════════════════════════════
-- LOS AVISOS DE CRUCES, CON NOMBRE (tanda 1510)
--
-- PINGU eligio lo recomendado de la propuesta Lo nuevo, marcado:
--   1. El aviso de siempre (trade_match) dice QUIEN da la carta:
--      @iker da una carta que buscas, en vez de Alguien da una carta.
--   2. Un aviso nuevo, trade_busca: cuando alguien apunta en La quiero una
--      carta que tu tienes para cambio. Uno por carta mientras no lo leas,
--      y se apaga en Ajustes como el otro (notification_prefs_disabled).
--   3. Los dos llevan en el enlace a quien senalan (#cruce-<id>): Cruces
--      marca a esa persona con Nuevo. El ancla no cuenta para dar el aviso
--      por leido (casaConLaPagina) ni para juntarlos en la campana.
--
-- Los disparadores NUNCA tumban la escritura de quien apunta o da una
-- carta: si algo falla, no hay aviso y ya.
-- Re-ejecutable.
-- ═══════════════════════════════════════════════════════════════════

create or replace function public.intercambios_avisar() returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  v_nombre text;
  v_quien text;
begin
  if coalesce(new.cambio, 0) <= 0 or coalesce(old.cambio, 0) > 0 then
    return new;
  end if;

  select coalesce(name_es, name) into v_nombre from public.tcg_cards where id = new.card_id;
  select username into v_quien from public.user_profiles where id = new.user_id;

  insert into public.user_notifications (recipient_id, type, title, body, link)
  select d.user_id,
         case when d.sigue then 'trade_match_seguido' else 'trade_match' end,
         case when d.sigue and v_quien is not null then '@' || v_quien || ', a quien sigues, da una carta que buscas'
              when v_quien is not null then '@' || v_quien || ' da una carta que buscas'
              else 'Alguien da una carta que buscas' end,
         d.nombre,
         '/mi-coleccion?ver=cambios#cruce-' || new.user_id
    from (
      select distinct on (w.user_id)
             w.user_id,
             w.prioridad,
             w.created_at,
             coalesce(v_nombre, new.card_id) as nombre,
             exists (select 1 from public.user_follows f where f.follower_id = w.user_id and f.following_id = new.user_id) as sigue,
             coalesce(u.notification_prefs_disabled, '{}') as apagados
        from public.user_wants w
        join public.user_profiles u on u.id = w.user_id
       where w.card_id = new.card_id
         and w.user_id <> new.user_id
         and (w.idioma is null or w.idioma = new.idioma)
         and (w.variante is null or w.variante = coalesce(new.variante, 'normal'))
         and coalesce(u.is_banned, false) = false
         and not exists (
           select 1 from public.user_notifications n
            where n.recipient_id = w.user_id
              and n.type in ('trade_match', 'trade_match_seguido')
              and n.read_at is null
              and n.body = coalesce(v_nombre, new.card_id)
         )
       order by w.user_id, w.prioridad desc, w.created_at
    ) d
   where not (d.apagados @> array[case when d.sigue then 'trade_match_seguido' else 'trade_match' end])
   order by d.sigue desc, d.prioridad desc, d.created_at
   limit 25;

  return new;
exception when others then
  return new;
end;
$$;

-- El aviso nuevo: alguien apunta una carta que otros dan.
create or replace function public.deseos_avisar() returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  v_nombre text;
  v_quien text;
begin
  select username into v_quien from public.user_profiles
   where id = new.user_id and coalesce(is_banned, false) = false;
  if v_quien is null then
    return new;
  end if;
  select coalesce(name_es, name) into v_nombre from public.tcg_cards where id = new.card_id;

  insert into public.user_notifications (recipient_id, type, title, body, link)
  select d.user_id,
         'trade_busca',
         '@' || v_quien || ' busca una carta que das',
         d.nombre,
         '/mi-coleccion?ver=cambios#cruce-' || new.user_id
    from (
      select distinct on (c.user_id)
             c.user_id,
             coalesce(v_nombre, new.card_id) as nombre,
             coalesce(u.notification_prefs_disabled, '{}') as apagados
        from public.user_collection c
        join public.user_profiles u on u.id = c.user_id
       where c.card_id = new.card_id
         and c.cambio > 0
         and c.user_id <> new.user_id
         and (new.idioma is null or c.idioma = new.idioma)
         and (new.variante is null or coalesce(c.variante, 'normal') = new.variante)
         and coalesce(u.is_banned, false) = false
         and not exists (
           select 1 from public.user_notifications n
            where n.recipient_id = c.user_id
              and n.type = 'trade_busca'
              and n.read_at is null
              and n.body = coalesce(v_nombre, new.card_id)
         )
       order by c.user_id
    ) d
   where not (d.apagados @> array['trade_busca'])
   limit 25;

  return new;
exception when others then
  return new;
end;
$$;

revoke all on function public.deseos_avisar() from public, anon, authenticated;

drop trigger if exists deseos_avisar on public.user_wants;
create trigger deseos_avisar
  after insert on public.user_wants
  for each row execute function public.deseos_avisar();

notify pgrst, 'reload schema';
