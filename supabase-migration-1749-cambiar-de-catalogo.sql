-- Tanda 1749 — Pasar una colección hecha a mano de un catálogo al otro.
--
-- PINGU creó dos mazos japoneses en el catálogo occidental y no había forma de
-- moverlos sin rehacerlos. Se mueve ENTERA y de una vez: sus cartas con sus
-- fotos y versiones, y todo lo que alguien tenga apuntado de ellas.
--
-- Los identificadores no cambian: enlaces, álbumes y copias siguen valiendo.
-- Solo las hechas a mano: una de TCGGO o TCGdex la volvería a crear su pasada
-- en el catálogo de antes.

create or replace function public.catalogo_cambiar_de_catalogo(p_set text, p_market text, p_destino text, p_serie text default null) returns jsonb
language plpgsql security definer set search_path = public as $$
declare
  v_origen text;
  v_ids text[];
  v_validos text[];
  v_idioma text;
  v_serie text := nullif(trim(coalesce(p_serie, '')), '');
  v_era text;
  v_copias int;
  t text;
begin
  if auth.uid() is null or not public.is_admin() then
    raise exception 'Solo el admin corrige el catálogo.' using errcode = '42501';
  end if;
  if p_market not in ('WEST', 'JP') or p_destino not in ('WEST', 'JP') or p_market = p_destino then
    raise exception 'Una colección pasa del catálogo occidental al japonés, o al revés.' using errcode = '22023';
  end if;
  select coalesce(origen, '') into v_origen from public.tcg_sets where id = p_set and market = p_market for update;
  if v_origen is null then
    raise exception 'La colección «%» no existe en este catálogo.', p_set using errcode = 'P0002';
  end if;
  if v_origen <> 'mano' then
    raise exception 'Solo se cambian de catálogo las colecciones hechas a mano: esta la trae una pasada, que volvería a crearla.' using errcode = '22023';
  end if;
  if exists (select 1 from public.tcg_sets where id = p_set and market = p_destino) then
    raise exception 'En el otro catálogo ya hay una colección «%».', p_set using errcode = '23505';
  end if;
  select coalesce(array_agg(id), '{}') into v_ids from public.tcg_cards where set_id = p_set and market = p_market;
  if exists (select 1 from public.tcg_cards where id = any(v_ids) and market = p_destino) then
    raise exception 'En el otro catálogo ya hay cartas con esos identificadores.' using errcode = '23505';
  end if;
  if v_serie is not null then
    select nombre into v_era from public.tcg_eras where id = v_serie and market = p_destino;
    if v_era is null then
      raise exception 'Esa era no está en el otro catálogo.' using errcode = 'P0002';
    end if;
  end if;

  -- Un idioma que en ese catálogo no existe pasa al suyo: una copia «en
  -- español» de una carta japonesa no la enseña ninguna pantalla.
  if p_destino = 'JP' then
    v_validos := array['ja', 'ko', 'zh']; v_idioma := 'ja';
  else
    v_validos := array['es', 'en', 'fr', 'de', 'it', 'pt', 'nl']; v_idioma := 'en';
  end if;

  -- Restos en el destino de una colección con el mismo nombre ya borrada.
  delete from public.tcg_card_versions where card_id = any(v_ids) and market = p_destino;
  delete from public.tcg_card_colores where card_id = any(v_ids) and market = p_destino;
  delete from public.tcg_card_ventas_gradeadas where card_id = any(v_ids) and market = p_destino;
  delete from public.tcg_correcciones where market = p_destino and ((tabla = 'tcg_cards' and id = any(v_ids)) or (tabla = 'tcg_sets' and id = p_set));
  delete from public.tcg_set_idiomas where set_id = p_set and market = p_destino;
  delete from public.tcg_set_idiomas_mano where set_id = p_set and market = p_destino;
  delete from public.tcg_version_idioma where set_id = p_set and market = p_destino;
  delete from public.tcg_set_valor where set_id = p_set and market = p_destino;

  -- Las correcciones van ANTES que las filas: el disparador las aplica por
  -- catálogo. La era y el sitio son del catálogo de antes, así que se olvidan.
  delete from public.tcg_correcciones where tabla = 'tcg_sets' and id = p_set and market = p_market
    and columna in ('serie_id', 'serie_name', 'serie_name_en', 'orden', 'tcggo_gemelos');
  update public.tcg_correcciones set market = p_destino
   where market = p_market and ((tabla = 'tcg_cards' and id = any(v_ids)) or (tabla = 'tcg_sets' and id = p_set));

  -- Las cartas van detrás de su colección (la clave ajena lleva el catálogo).
  update public.tcg_sets set market = p_destino, serie_id = v_serie, serie_name = v_era, serie_name_en = null, orden = null
   where id = p_set and market = p_market;

  update public.tcg_card_versions set market = p_destino where market = p_market and (card_id = any(v_ids) or set_id = p_set);
  update public.tcg_card_colores set market = p_destino where card_id = any(v_ids) and market = p_market;
  update public.tcg_card_ventas_gradeadas set market = p_destino where card_id = any(v_ids) and market = p_market;
  update public.tcg_set_valor set market = p_destino where set_id = p_set and market = p_market;
  delete from public.tcg_set_idiomas where set_id = p_set and market = p_market;
  delete from public.tcg_set_idiomas_mano where set_id = p_set and market = p_market and not (idioma = any(v_validos));
  update public.tcg_set_idiomas_mano set market = p_destino where set_id = p_set and market = p_market;
  delete from public.tcg_version_idioma where set_id = p_set and market = p_market and not (idioma = any(v_validos));
  update public.tcg_version_idioma set market = p_destino where set_id = p_set and market = p_market;
  update public.carta_del_dia set market = p_destino where card_id = any(v_ids) and market = p_market;

  -- Lo que la gente y las tiendas tienen de esas cartas.
  update public.user_collection set market = p_destino, idioma = case when idioma = any(v_validos) then idioma else v_idioma end
   where card_id = any(v_ids) and market = p_market;
  get diagnostics v_copias = row_count;
  foreach t in array array['tienda_stock', 'user_price_alerts', 'trade_offer_items', 'tienda_ofertas', 'tienda_oferta_lineas'] loop
    execute format('update public.%I set market = $1, idioma = case when idioma is null or idioma = any($2) then idioma else $3 end where card_id = any($4) and market = $5', t)
      using p_destino, v_validos, v_idioma, v_ids, p_market;
  end loop;
  foreach t in array array['user_showcase', 'user_want_list_items', 'tienda_avisos', 'tienda_ventas', 'tienda_compras'] loop
    execute format('update public.%I set market = $1 where card_id = any($2) and market = $3', t) using p_destino, v_ids, p_market;
  end loop;

  -- Un deseo en dos idiomas que ahora son el mismo se queda en uno.
  delete from public.user_wants w
   where w.card_id = any(v_ids) and w.idioma is not null and not (w.idioma = any(v_validos))
     and exists (select 1 from public.user_wants o where o.user_id = w.user_id and o.card_id = w.card_id and o.id <> w.id
                   and coalesce(o.variante, '*') = coalesce(w.variante, '*')
                   and (o.idioma = v_idioma or (o.idioma is not null and not (o.idioma = any(v_validos)) and o.id < w.id)));
  update public.user_wants set idioma = v_idioma where card_id = any(v_ids) and idioma is not null and not (idioma = any(v_validos));

  -- Los álbumes apuntan el catálogo en cada carta (`m`), salvo el occidental.
  update public.user_albums set set_market = p_destino where set_id = p_set and coalesce(set_market, 'WEST') = p_market;
  update public.user_albums a set cartas = (
    select coalesce(jsonb_agg(case when e->>'id' = any(v_ids) then (e - 'm') || case when p_destino = 'WEST' then '{}'::jsonb else jsonb_build_object('m', p_destino) end else e end order by n), '[]'::jsonb)
      from jsonb_array_elements(a.cartas) with ordinality as x(e, n))
   where jsonb_typeof(a.cartas) = 'array' and exists (select 1 from jsonb_array_elements(a.cartas) e where e->>'id' = any(v_ids));

  -- En el occidental el nombre es el occidental, si se sabe.
  if p_destino = 'WEST' then
    delete from public.tcg_correcciones c using public.tcg_cards k
     where c.tabla = 'tcg_cards' and c.columna = 'name' and c.market = p_destino and c.id = k.id
       and k.id = any(v_ids) and k.market = p_destino and nullif(trim(k.name_en), '') is not null;
    update public.tcg_cards set name = name_en where id = any(v_ids) and market = p_destino and nullif(trim(name_en), '') is not null and name is distinct from name_en;
  end if;

  return jsonb_build_object('cartas', cardinality(v_ids), 'copias', v_copias, 'era', v_era);
end;
$$;

revoke all on function public.catalogo_cambiar_de_catalogo(text, text, text, text) from public, anon;
grant execute on function public.catalogo_cambiar_de_catalogo(text, text, text, text) to authenticated;

notify pgrst, 'reload schema';

-- Lo que tiene que salir: un `true`.
select to_regprocedure('public.catalogo_cambiar_de_catalogo(text, text, text, text)') is not null as funcion;
