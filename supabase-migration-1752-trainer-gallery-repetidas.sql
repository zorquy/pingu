-- Tanda 1752 — Las cuatro Trainer Gallery estaban dos veces.
--
-- TCGdex les cambió el código: `swsh12.5tg` (agosto) pasó a ser `swsh12tg`
-- (octubre). La pasada creó las del código nuevo y las del viejo se quedaron,
-- así que cada carta TG salía dos veces.
--
-- Se queda la del código nuevo, que es la que tiene foto, precio y versiones.
-- Todo lo que alguien tuviera apuntado en la vieja (copias, deseos, álbumes,
-- mazos, stock de tiendas, tratos) pasa a la nueva. La vieja se borra y deja
-- su lápida en `tcg_correcciones`, para que ninguna pasada la vuelva a crear.
--
-- Se puede ejecutar dos veces: la segunda no encuentra nada que hacer.

-- Funde un código de expansión en otro. Solo la usa quien ejecuta migraciones.
create or replace function public.catalogo_fundir_codigos(p_de text, p_a text, p_market text default 'WEST') returns jsonb
language plpgsql security definer set search_path = public as $$
declare
  v_ids text[];
  v_cartas int;
  v_copias int := 0;
  v_n int;
  t text;
  x record;
begin
  if p_de = p_a then raise exception 'Son el mismo código.' using errcode = '22023'; end if;
  if not exists (select 1 from tcg_sets where id = p_de and market = p_market) then
    return jsonb_build_object('de', p_de, 'a', p_a, 'cartas', 0, 'copias', 0);
  end if;
  if not exists (select 1 from tcg_sets where id = p_a and market = p_market) then
    raise exception 'Falta la expansión %: no se toca nada.', p_a using errcode = 'P0002';
  end if;
  select coalesce(array_agg(c.id), '{}') into v_ids from tcg_cards c where c.set_id = p_de and c.market = p_market;
  v_cartas := cardinality(v_ids);
  -- Cada carta vieja tiene que tener su pareja. Si falta una, no se toca nada.
  select count(*) into v_n from tcg_cards c where c.id = any(v_ids) and c.market = p_market
     and not exists (select 1 from tcg_cards d where d.market = p_market and d.set_id = p_a and d.id = p_a || substr(c.id, length(p_de) + 1) and d.local_id = c.local_id);
  if v_n > 0 then raise exception 'A % cartas de % les falta su pareja en %: no se toca nada.', v_n, p_de, p_a using errcode = 'P0002'; end if;

  -- Lo que la nueva no sabe se lo da la vieja. La letra de regulación es una
  -- para toda la expansión, y la nueva la trae mezclada.
  update tcg_cards d set
      description = coalesce(d.description, c.description), weaknesses = coalesce(d.weaknesses, c.weaknesses),
      image_scrydex = coalesce(d.image_scrydex, c.image_scrydex), regulation_mark = coalesce(c.regulation_mark, d.regulation_mark),
      tcggo_id = coalesce(d.tcggo_id, c.tcggo_id), image_tcggo = coalesce(d.image_tcggo, c.image_tcggo),
      cm_id_product_propio = coalesce(d.cm_id_product_propio, c.cm_id_product_propio)
    from tcg_cards c
   where c.id = any(v_ids) and c.market = p_market and d.market = p_market and d.id = p_a || substr(c.id, length(p_de) + 1);

  -- Una copia «Normal» de una carta que solo existe en Holo es la Holo: a la
  -- vieja le faltaban las versiones y las apuntaba todas como «Normal».
  update user_collection u set card_id = d.id, variante = case when u.variante = 'normal' and d.variants->>'normal' = 'false' and d.variants->>'holo' = 'true' then 'holo' else u.variante end
    from tcg_cards d where u.card_id = any(v_ids) and u.market = p_market and d.market = p_market and d.id = p_a || substr(u.card_id, length(p_de) + 1);
  get diagnostics v_copias = row_count;
  update tienda_stock u set card_id = d.id, variante = case when u.variante = 'normal' and d.variants->>'normal' = 'false' and d.variants->>'holo' = 'true' then 'holo' else u.variante end
    from tcg_cards d where u.card_id = any(v_ids) and u.market = p_market and d.market = p_market and d.id = p_a || substr(u.card_id, length(p_de) + 1);

  -- Un deseo que ya estaba en la nueva se queda uno (índice `user_wants_unico`).
  -- De uno en uno, porque dos de la vieja pueden acabar siendo el mismo.
  for x in select w.id, w.user_id, w.idioma, d.id as carta,
                  case when w.variante = 'normal' and d.variants->>'normal' = 'false' and d.variants->>'holo' = 'true' then 'holo' else w.variante end as variante
             from user_wants w join tcg_cards d on d.market = p_market and d.id = p_a || substr(w.card_id, length(p_de) + 1)
            where w.card_id = any(v_ids) loop
    if exists (select 1 from user_wants o where o.user_id = x.user_id and o.card_id = x.carta and coalesce(o.idioma, '*') = coalesce(x.idioma, '*') and coalesce(o.variante, '*') = coalesce(x.variante, '*')) then
      delete from user_wants where id = x.id;
    else
      update user_wants set card_id = x.carta, variante = x.variante where id = x.id;
    end if;
  end loop;

  delete from tienda_avisos a where a.card_id = any(v_ids) and a.market = p_market
     and exists (select 1 from tienda_avisos o where o.tienda_id = a.tienda_id and o.user_id = a.user_id and o.market = a.market and o.card_id = p_a || substr(a.card_id, length(p_de) + 1));
  delete from user_want_list_items a where a.card_id = any(v_ids) and a.market = p_market
     and exists (select 1 from user_want_list_items o where o.list_id = a.list_id and o.market = a.market and o.card_id = p_a || substr(a.card_id, length(p_de) + 1));
  foreach t in array array['user_price_alerts', 'user_showcase', 'user_want_list_items', 'tienda_avisos', 'tienda_ventas', 'tienda_compras', 'tienda_ofertas', 'tienda_oferta_lineas', 'trade_offer_items', 'carta_del_dia'] loop
    execute format('update public.%I set card_id = $1 || substr(card_id, $2) where card_id = any($3) and market = $4', t) using p_a, length(p_de) + 1, v_ids, p_market;
  end loop;

  -- Los álbumes, los mazos y lo que guarda cartas dentro de un JSON: cambia
  -- solo el código, entero y entre comillas o seguido de su guion.
  update user_albums set cartas = replace(cartas::text, '"' || p_de || '-', '"' || p_a || '-')::jsonb where cartas::text like '%"' || p_de || '-%';
  update user_albums set portada = replace(portada, p_de || '-', p_a || '-') where portada like '%' || p_de || '-%';
  update user_albums set set_id = p_a where set_id = p_de and coalesce(set_market, 'WEST') = p_market;
  update user_decks set cards = replace(cards::text, '"' || p_de || '-', '"' || p_a || '-')::jsonb where cards::text like '%"' || p_de || '-%';
  update user_decks set cover_card = replace(cover_card, p_de || '-', p_a || '-') where cover_card like '%' || p_de || '-%';
  update mas_caro_del_dia m set card_ids = (select array_agg(replace(c, p_de || '-', p_a || '-') order by n) from unnest(m.card_ids) with ordinality as y(c, n)) where m.card_ids && v_ids;
  update retos_reto_del_dia set datos = replace(datos::text, '"' || p_de || '-', '"' || p_a || '-')::jsonb where datos::text like '%"' || p_de || '-%';
  update tcg_repetidas_hechas set destino = p_a || substr(destino, length(p_de) + 1) where destino = any(v_ids) and market = p_market;

  -- Los precios de cada día: manda la nueva y la vieja pone los que falten.
  insert into tcg_card_history (card_id, dia, cm_low, cm_low_es, cm_low_en, cm_low_de, cm_low_fr, cm_low_it, cm_low_ja, tp_market_eur, origen, cm_avg30)
  select p_a || substr(card_id, length(p_de) + 1), dia, cm_low, cm_low_es, cm_low_en, cm_low_de, cm_low_fr, cm_low_it, cm_low_ja, tp_market_eur, origen, cm_avg30
    from tcg_card_history where card_id = any(v_ids)
  on conflict (card_id, dia) do nothing;
  delete from tcg_card_history where card_id = any(v_ids);
  update tcg_card_prices p set card_id = p_a || substr(p.card_id, length(p_de) + 1)
   where p.card_id = any(v_ids) and not exists (select 1 from tcg_card_prices o where o.card_id = p_a || substr(p.card_id, length(p_de) + 1));
  delete from tcg_card_prices where card_id = any(v_ids);

  -- Las versiones que la nueva no tenga; las repetidas se van.
  update tcg_card_versions v set card_id = p_a || substr(v.card_id, length(p_de) + 1), set_id = p_a
   where v.card_id = any(v_ids) and v.market = p_market
     and not exists (select 1 from tcg_card_versions o where o.market = p_market and o.card_id = p_a || substr(v.card_id, length(p_de) + 1)
                       and catalogo_variante_de_etiqueta(o.etiqueta) = catalogo_variante_de_etiqueta(v.etiqueta));
  delete from tcg_card_versions where market = p_market and (card_id = any(v_ids) or set_id = p_de);
  delete from tcg_card_colores where card_id = any(v_ids) and market = p_market;
  delete from tcg_card_ventas_gradeadas where card_id = any(v_ids) and market = p_market;

  -- Lo de la expansión.
  insert into collection_favorite_sets (user_id, set_id, created_at) select user_id, p_a, created_at from collection_favorite_sets where set_id = p_de on conflict do nothing;
  delete from collection_favorite_sets where set_id = p_de;
  delete from tcg_set_valor where set_id = p_de and market = p_market;
  delete from tcg_set_idiomas where set_id = p_de and market = p_market;
  delete from tcg_set_idiomas_mano where set_id = p_de and market = p_market;
  delete from tcg_version_idioma where set_id = p_de and market = p_market;
  delete from tcg_repetidas_distintas where set_id = p_de and market = p_market;
  delete from tcg_correcciones where market = p_market and ((tabla = 'tcg_cards' and id = any(v_ids)) or (tabla = 'tcg_sets' and id = p_de));

  -- Las lápidas ANTES de borrar: desde aquí ninguna pasada la escribe.
  insert into tcg_correcciones (tabla, id, market, columna, valor, updated_at)
  select 'tcg_cards', i, p_market, '__borrada', 'true'::jsonb, now() from unnest(v_ids) i
  union all select 'tcg_sets', p_de, p_market, '__borrada', 'true'::jsonb, now();
  delete from tcg_cards where id = any(v_ids) and market = p_market;
  delete from tcg_sets where id = p_de and market = p_market;
  return jsonb_build_object('de', p_de, 'a', p_a, 'cartas', v_cartas, 'copias', v_copias);
end;
$$;
revoke all on function public.catalogo_fundir_codigos(text, text, text) from public, anon, authenticated;

-- El escáner de las apps ya instaladas lleva dentro los códigos viejos: lo que
-- se apunte con uno entra con el nuevo.
create or replace function public.catalogo_codigo_de_hoy() returns trigger
language plpgsql set search_path = public as $$
begin
  new.card_id := regexp_replace(new.card_id, '^(swsh(9|10|11|12))\.5tg-', '\1tg-');
  if new.variante = 'normal' then new.variante := 'holo'; end if;
  return new;
end;
$$;
drop trigger if exists a_codigo_de_hoy on public.user_collection;
create trigger a_codigo_de_hoy before insert on public.user_collection for each row
  when (new.card_id ~ '^swsh(9|10|11|12)\.5tg-') execute function public.catalogo_codigo_de_hoy();
drop trigger if exists a_codigo_de_hoy on public.user_wants;
create trigger a_codigo_de_hoy before insert on public.user_wants for each row
  when (new.card_id ~ '^swsh(9|10|11|12)\.5tg-') execute function public.catalogo_codigo_de_hoy();
drop trigger if exists a_codigo_de_hoy on public.tienda_stock;
create trigger a_codigo_de_hoy before insert on public.tienda_stock for each row
  when (new.card_id ~ '^swsh(9|10|11|12)\.5tg-') execute function public.catalogo_codigo_de_hoy();

do $$
declare n text;
begin
  foreach n in array array['9', '10', '11', '12'] loop
    perform public.catalogo_fundir_codigos('swsh' || n || '.5tg', 'swsh' || n || 'tg');
  end loop;
end $$;

-- Lo que tiene que salir: un `true` y un 120.
select not exists (select 1 from public.tcg_sets where id ~ '^swsh(9|10|11|12)\.5tg$') as sin_repetidas,
       (select count(*) from public.tcg_cards where market = 'WEST' and set_id ~ '^swsh(9|10|11|12)tg$') as cartas_que_quedan;
