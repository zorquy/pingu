-- 1747: «ME HA LLEGADO», EN UNA COMPRA A UNA TIENDA.
-- La compra acababa cuando la tienda decía que la había mandado: quien compra no tenía nada que confirmar y las cartas no
-- pasaban a su colección (entre personas sí, con `cambio_lo_tengo`). Aquí lo confirma quien compra: entran en su
-- colección con lo que pagó por cada una, salen de «La quiero» y a la tienda le llega el aviso. La venta de la tienda ya
-- estaba apuntada desde «La he enviado»: esto no la toca.
-- Vale también para las compras de antes, que se quedaron a medias. Se puede ejecutar dos veces sin problema.

alter table public.tienda_ofertas add column if not exists recibida_at timestamptz;

-- `p_guardar` en falso: ya la había apuntado a mano, que no salga dos veces.
create or replace function public.tienda_oferta_recibida(p_oferta uuid, p_guardar boolean default true) returns jsonb
language plpgsql security definer set search_path to 'public' as $$
declare
  v_uid uuid := auth.uid();
  v_o tienda_ofertas%rowtype;
  v_pedido boolean;
  v_l record;
  v_d user_collection%rowtype;
  v_antes numeric;
  v_n int := 0;
  v_varias boolean;
begin
  select * into v_o from tienda_ofertas where id = p_oferta and comprador_id = v_uid for update;
  if v_uid is null or not found then
    raise exception 'Esa compra no es tuya.' using errcode = '42501';
  end if;
  if v_o.estado <> 'hecha' then
    raise exception 'La tienda aún no ha dicho que te la ha mandado.' using errcode = '22023';
  end if;
  -- Dos toques seguidos, o el móvil y el ordenador a la vez: la segunda no mete nada.
  if v_o.recibida_at is not null then
    return jsonb_build_object('id', v_o.id, 'recibida_at', v_o.recibida_at, 'guardadas', 0);
  end if;
  v_pedido := v_o.cartas is not null;
  if coalesce(p_guardar, true) then
    for v_l in
      select l.card_id, coalesce(l.market, 'WEST') as market, l.product_id, l.idioma, l.estado_carta, l.variante, l.gradeo, l.unidades, l.precio
        from tienda_oferta_lineas l where v_pedido and l.oferta_id = v_o.id and not l.quitada
      union all
      select v_o.card_id, coalesce(v_o.market, 'WEST'), v_o.product_id, v_o.idioma, v_o.estado_carta, v_o.variante, v_o.gradeo, v_o.unidades, v_o.precio
        where not v_pedido
    loop
      -- El stock de una tienda admite más que una colección (idiomas de tres letras, versiones libres): lo que no cabe, a lo de siempre.
      v_l.idioma := case when v_l.idioma in ('es', 'en', 'fr', 'de', 'it', 'pt', 'nl', 'ja', 'ko', 'zh') then v_l.idioma when v_l.market = 'JP' then 'ja' else 'en' end;
      if v_l.product_id is not null then
        insert into user_products as u (user_id, product_id, idioma, cantidad, pagado)
        values (v_uid, v_l.product_id, v_l.idioma, v_l.unidades, v_l.precio)
        on conflict (user_id, product_id, idioma) do update
          set cantidad = least(999, u.cantidad + excluded.cantidad), updated_at = now(),
              pagado = case when u.pagado is null then null else round((u.pagado * u.cantidad + coalesce(excluded.pagado, u.pagado) * excluded.cantidad) / (u.cantidad + excluded.cantidad), 2) end;
      elsif v_l.card_id is not null then
        v_l.estado_carta := case when v_l.estado_carta in ('MT', 'NM', 'EX', 'GD', 'LP', 'PL', 'PO') then v_l.estado_carta else 'NM' end;
        v_l.variante := case when v_l.variante ~ '^[a-z0-9]+(-[a-z0-9]+)*$' and length(v_l.variante) <= 40 then v_l.variante else 'normal' end;
        select * into v_d from user_collection
        where user_id = v_uid and card_id = v_l.card_id and market = v_l.market and idioma = v_l.idioma
          and estado = v_l.estado_carta and variante = v_l.variante and gradeo is not distinct from v_l.gradeo
        order by created_at limit 1 for update;
        if found then
          -- Lo pagado es por copia: con dos precios, la media. Si no sabía lo que le costó la que tenía, se queda sin saber.
          select precio_compra into v_antes from user_collection_privado where linea_id = v_d.id;
          update user_collection set cantidad = least(999, cantidad + v_l.unidades),
            precio_compra = case when v_antes is not null and v_l.precio is not null then round((v_antes * v_d.cantidad + v_l.precio * v_l.unidades) / (v_d.cantidad + v_l.unidades), 2) end
          where id = v_d.id;
        else
          insert into user_collection (user_id, card_id, market, idioma, estado, variante, gradeo, cantidad, precio_compra)
          values (v_uid, v_l.card_id, v_l.market, v_l.idioma, v_l.estado_carta, v_l.variante, v_l.gradeo, v_l.unidades, v_l.precio);
        end if;
        delete from user_wants where user_id = v_uid and card_id = v_l.card_id
          and (idioma is null or idioma = v_l.idioma) and (variante is null or variante = v_l.variante);
      end if;
      v_n := v_n + v_l.unidades;
    end loop;
  end if;
  update tienda_ofertas set recibida_at = now(), updated_at = now(),
    pasos = public.tienda_oferta_con_paso(pasos, 'comprador', 'recibida', precio)
  where id = v_o.id returning * into v_o;
  v_varias := v_pedido or v_o.unidades > 1;
  perform public.tienda_oferta_avisar(v_o.id, v_uid, v_o.tienda_id, 'oferta_recibida',
    case when v_pedido then 'Pedido recibido' else 'Compra recibida' end,
    case when v_o.envio = 'correo' then case when v_varias then 'Ya me han llegado, ¡gracias!' else 'Ya me ha llegado, ¡gracias!' end
         when v_varias then 'Ya las tengo, ¡gracias!' else 'Ya la tengo, ¡gracias!' end);
  return jsonb_build_object('id', v_o.id, 'recibida_at', v_o.recibida_at, 'guardadas', v_n);
end;
$$;
revoke all on function public.tienda_oferta_recibida(uuid, boolean) from public, anon;
grant execute on function public.tienda_oferta_recibida(uuid, boolean) to authenticated;

notify pgrst, 'reload schema';

-- Lo que tiene que salir: dos `true`.
select
  exists (select 1 from information_schema.columns where table_schema = 'public' and table_name = 'tienda_ofertas' and column_name = 'recibida_at') as columna,
  to_regprocedure('public.tienda_oferta_recibida(uuid, boolean)') is not null as funcion;
