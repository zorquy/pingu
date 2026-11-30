-- ═══════════════════════════════════════════════════════════════════
-- DALE UN TOQUE (tanda 1498)
--
-- PINGU eligio lo recomendado de la propuesta Los tratos en Mensajes:
--   1. Si la otra persona lleva dos dias sin moverse, quien espera puede
--      recordarselo (cambio_toque): le llega un aviso y una linea en la
--      conversacion. Como mucho una vez al dia por persona y trato.
--   2. Si un trato lleva cinco dias parado, PokeDoc avisa solo a quien
--      todavia no lo ha cerrado (cambios_recordar, que llama cada hora
--      la funcion programada de los avisos). Una vez por parada: si alguien
--      mueve el trato y se vuelve a parar, se vuelve a avisar.
--
-- El toque no cuenta como movimiento: no toca updated_at.
-- Re-ejecutable.
-- ═══════════════════════════════════════════════════════════════════

alter table public.trade_offers add column if not exists toque_de_at timestamptz;
alter table public.trade_offers add column if not exists toque_para_at timestamptz;
alter table public.trade_offers add column if not exists recordado_at timestamptz;

create or replace function public.cambio_toque(p_oferta uuid)
returns public.trade_offers
language plpgsql
security definer
set search_path = public
as $$
declare
  yo uuid := auth.uid();
  o public.trade_offers;
  v_otro uuid;
  v_ultimo timestamptz;
begin
  select * into o from public.trade_offers where id = p_oferta for update;
  if o.id is null or yo is null or yo not in (o.de, o.para) then raise exception 'Esa propuesta no es tuya.'; end if;
  if o.estado not in ('enviada', 'aceptada') then raise exception 'Ese trato ya no está en marcha.'; end if;
  if o.estado = 'enviada' and o.de <> yo then raise exception 'Esa propuesta te toca contestarla a ti.'; end if;
  if o.updated_at > now() - interval '2 days' then raise exception 'Se puede recordar cuando lleve dos días sin moverse.'; end if;
  v_ultimo := case when yo = o.de then o.toque_de_at else o.toque_para_at end;
  if v_ultimo is not null and v_ultimo > now() - interval '1 day' then raise exception 'Ya se lo has recordado hoy.'; end if;
  v_otro := case when yo = o.de then o.para else o.de end;
  if yo = o.de then
    update public.trade_offers set toque_de_at = now() where id = o.id returning * into o;
  else
    update public.trade_offers set toque_para_at = now() where id = o.id returning * into o;
  end if;
  perform public.cambio_avisar(o.id, yo, v_otro, 'cambio_toque', 'Te recuerda vuestro trato',
    'Te recuerdo nuestro trato: falta lo tuyo para seguir.');
  return o;
end
$$;

revoke all on function public.cambio_toque(uuid) from public, anon;
grant execute on function public.cambio_toque(uuid) to authenticated;

create or replace function public.cambios_recordar()
returns integer
language plpgsql
security definer
set search_path = public
as $$
declare
  o record;
  n integer := 0;
  v_link text;
begin
  -- De 10 a 21 de Madrid: un aviso de madrugada no lo lee nadie.
  if extract(hour from (now() at time zone 'Europe/Madrid')) not between 10 and 21 then return 0; end if;
  for o in
    select t.*,
           coalesce(nullif(pd.display_name, ''), pd.username, 'la otra persona') as nombre_de,
           coalesce(nullif(pp.display_name, ''), pp.username, 'la otra persona') as nombre_para
      from public.trade_offers t
      left join public.user_profiles pd on pd.id = t.de
      left join public.user_profiles pp on pp.id = t.para
     where t.estado in ('enviada', 'aceptada')
       and t.updated_at < now() - interval '5 days'
       and (t.recordado_at is null or t.recordado_at < t.updated_at)
     order by t.updated_at
     limit 200
  loop
    update public.trade_offers set recordado_at = now() where id = o.id;
    v_link := '/mi-coleccion?ver=cambios#oferta-' || o.id;
    if o.estado = 'enviada' then
      insert into public.user_notifications (recipient_id, type, title, body, link)
      values (o.para, 'cambio_parado', 'Tienes una propuesta de ' || o.nombre_de || ' sin contestar',
              'Lleva cinco días esperando: acéptala, cámbiala o recházala.', v_link);
      n := n + 1;
    else
      if o.recibido_de_at is null then
        insert into public.user_notifications (recipient_id, type, title, body, link)
        values (o.de, 'cambio_parado', 'Tu trato con ' || o.nombre_para || ' lleva cinco días parado',
                'Mira qué falta para cerrarlo.', v_link);
        n := n + 1;
      end if;
      if o.recibido_para_at is null then
        insert into public.user_notifications (recipient_id, type, title, body, link)
        values (o.para, 'cambio_parado', 'Tu trato con ' || o.nombre_de || ' lleva cinco días parado',
                'Mira qué falta para cerrarlo.', v_link);
        n := n + 1;
      end if;
    end if;
  end loop;
  return n;
end
$$;

revoke all on function public.cambios_recordar() from public, anon, authenticated;

notify pgrst, 'reload schema';
