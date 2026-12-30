-- Tanda 1748 — La mesa de cartas de /admin → Colecciones.
--
-- Una tabla con todas las cartas de una colección y sus versiones, que se
-- cambia entera y se guarda de una vez. Hace falta:
--   1. Poder quitar CUALQUIER versión. Las de a mano se borran; las que trae
--      una pasada (TCGGO, TCGdex) volverían esa noche, así que se quedan
--      marcadas como quitadas y nadie las ve.
--   2. Saber quién tiene cada versión, para preguntar a cuál pasan sus copias.
--   3. Rellenar tipo y nombre japonés con lo que el catálogo ya sabe.
--   4. Guardar cartas, versiones y copias juntas: o entra todo, o nada.

alter table public.tcg_card_versions add column if not exists quitada boolean not null default false;

-- Quitada = invisible para todo el mundo, la web y las apps ya instaladas
-- incluidas. Las pasadas van con la clave de servicio y la siguen viendo: por
-- eso no la vuelven a crear.
drop policy if exists tcg_card_versions_leer on public.tcg_card_versions;
create policy tcg_card_versions_leer on public.tcg_card_versions for select to anon, authenticated using (not quitada);

-- Un nombre para comparar: sin acentos, espacios ni guiones, y sin perder lo
-- que distingue a dos cartas (macho y hembra, las Delta).
create or replace function public.catalogo_clave_nombre(p text) returns text
language sql immutable set search_path = public as $$
  select regexp_replace(public.immutable_unaccent(lower(replace(replace(replace(coalesce(p, ''), '♀', ' f'), '♂', ' m'), 'δ', ' delta'))), '[^a-z0-9]+', '', 'g')
$$;

-- Lo que el catálogo sabe de unos nombres: su clase, su tipo, su Pokédex y su
-- nombre japonés. Entre varias cartas con el mismo nombre, la más cercana en
-- fecha a la colección que se está montando (Magnemite no ha sido siempre del
-- mismo tipo).
create or replace function public.catalogo_conoce(p_nombres text[], p_fecha date default null) returns jsonb
language plpgsql stable security definer set search_path = public as $$
declare
  v jsonb;
begin
  if auth.uid() is null or not public.is_admin() then
    raise exception 'Solo el admin corrige el catálogo.' using errcode = '42501';
  end if;
  if coalesce(cardinality(p_nombres), 0) > 1000 then
    raise exception 'Como mucho 1.000 nombres de una vez.' using errcode = '22023';
  end if;
  with pedidos as (
    select distinct on (n) n, public.catalogo_clave_nombre(n) as k,
           '%' || regexp_replace(regexp_replace(public.immutable_unaccent(lower(n)), '[^a-z0-9]*(gx|ex|vmax|vstar)$', '%\1'), '[^a-z0-9%]+', '%', 'g') || '%' as patron
      from unnest(coalesce(p_nombres, '{}')) n
     where public.catalogo_clave_nombre(n) <> ''
  ), candidatas as (
    select p.n, c.name, c.name_en, c.category, c.trainer_type, c.energy_type, c.dex_ids,
           case when c.types <@ array['Grass','Fire','Water','Lightning','Psychic','Fighting','Darkness','Metal','Fairy','Dragon','Colorless'] and cardinality(c.types) > 0 then c.types end as types,
           c.market, abs(s.release_date - coalesce(p_fecha, current_date)) as lejos
      from pedidos p
      cross join lateral (
        select * from public.tcg_cards t
         where t.name_search like p.patron
           and p.k in (public.catalogo_clave_nombre(t.name_en), public.catalogo_clave_nombre(t.name), public.catalogo_clave_nombre(t.name_es))
      ) c
      left join public.tcg_sets s on s.id = c.set_id and s.market = c.market
  )
  select coalesce(jsonb_object_agg(p.n, jsonb_strip_nulls(jsonb_build_object(
      'category', d.category, 'types', to_jsonb(d.types), 'trainer_type', d.trainer_type, 'energy_type', d.energy_type,
      'dex_ids', to_jsonb(x.dex_ids), 'name_en', e.name_en, 'name_ja', j.name))), '{}'::jsonb)
    into v
    from pedidos p
    cross join lateral (
      select c.category, c.types, c.trainer_type, c.energy_type from candidatas c
       where c.n = p.n and (c.types is not null or c.trainer_type is not null or c.category = 'Energy')
       order by c.lejos nulls last limit 1
    ) d
    left join lateral (select c.dex_ids from candidatas c where c.n = p.n and cardinality(c.dex_ids) > 0 order by c.lejos nulls last limit 1) x on true
    left join lateral (
      select coalesce(c.name_en, c.name) as name_en from candidatas c
       where c.n = p.n and public.catalogo_clave_nombre(coalesce(c.name_en, c.name)) = p.k order by (c.market = 'WEST') desc, c.lejos nulls last limit 1
    ) e on true
    left join lateral (select c.name from candidatas c where c.n = p.n and c.market = 'JP' and c.name ~ '[ぁ-ヿ一-龯]' order by c.lejos nulls last limit 1) j on true;
  return v;
end;
$$;

-- Lo que la mesa no puede leer sola: cuántas personas tienen cada versión y
-- qué cartas ha apuntado alguien (colección, deseos, álbumes, avisos, vitrina
-- o el stock de una tienda).
create or replace function public.catalogo_mesa(p_set text, p_market text) returns jsonb
language plpgsql stable security definer set search_path = public as $$
declare
  v_ids text[];
begin
  if auth.uid() is null or not public.is_admin() then
    raise exception 'Solo el admin corrige el catálogo.' using errcode = '42501';
  end if;
  select coalesce(array_agg(id), '{}') into v_ids from public.tcg_cards where set_id = p_set and market = p_market;
  return jsonb_build_object(
    'copias', (select coalesce(jsonb_agg(to_jsonb(z)), '[]'::jsonb) from (
        select card_id, variante, count(distinct quien) as personas, sum(n) as copias from (
          select card_id, coalesce(variante, 'normal') as variante, user_id as quien, cantidad as n from public.user_collection where card_id = any(v_ids) and market = p_market
          union all
          select card_id, coalesce(variante, 'normal'), tienda_id, unidades from public.tienda_stock where card_id = any(v_ids) and market = p_market
        ) t group by card_id, variante) z),
    'apuntadas', (select coalesce(jsonb_agg(distinct id), '[]'::jsonb) from (
        select card_id as id from public.user_collection where card_id = any(v_ids)
        union all select card_id from public.tienda_stock where card_id = any(v_ids)
        union all select card_id from public.user_wants where card_id = any(v_ids)
        union all select card_id from public.user_price_alerts where card_id = any(v_ids)
        union all select card_id from public.user_showcase where card_id = any(v_ids)
        union all select e->>'id' from public.user_albums a, jsonb_array_elements(a.cartas) e where jsonb_typeof(a.cartas) = 'array' and e->>'id' = any(v_ids)) t));
end;
$$;

-- Deja una carta con ESAS versiones y ninguna más. Interna: no la llama nadie
-- de fuera, y quien la llama ya ha mirado que sea el admin.
create or replace function public.catalogo_poner_versiones(p_carta text, p_market text, p_versiones jsonb) returns void
language plpgsql security definer set search_path = public as $$
declare
  c record;
  e record;
  v_quiere text[];
begin
  select id, set_id, name, cm_id_product_propio into c from public.tcg_cards where id = p_carta and market = p_market;
  select array_agg(public.catalogo_variante_de_etiqueta(x->>'etiqueta')) into v_quiere from jsonb_array_elements(p_versiones) x;
  if coalesce(cardinality(v_quiere), 0) = 0 then
    raise exception 'La carta % se queda sin ninguna versión.', p_carta using errcode = '22023';
  end if;
  if exists (select 1 from jsonb_array_elements(p_versiones) x where length(trim(coalesce(x->>'etiqueta', ''))) not between 1 and 60) then
    raise exception 'El nombre de una versión va de 1 a 60 letras.' using errcode = '22023';
  end if;

  -- Las hechas aquí se borran; las que trajo una pasada, se marcan. La
  -- Standard de TCGGO es la carta misma y no se toca.
  delete from public.tcg_card_versions v
   where v.card_id = p_carta and v.market = p_market and v.origen in ('edicion', 'mano') and v.tcggo_id < 0
     and not (public.catalogo_variante_de_etiqueta(v.etiqueta) = any(v_quiere));
  update public.tcg_card_versions v set quitada = not (public.catalogo_variante_de_etiqueta(v.etiqueta) = any(v_quiere))
   where v.card_id = p_carta and v.market = p_market and coalesce(v.origen, '') <> 'foto'
     and not (v.origen is null and v.etiqueta = 'Standard')
     and v.quitada is distinct from (not (public.catalogo_variante_de_etiqueta(v.etiqueta) = any(v_quiere)));

  for e in select trim(x->>'etiqueta') as etiqueta, public.catalogo_variante_de_etiqueta(x->>'etiqueta') as id,
                  case when x->>'clase' in ('impresion', 'sello', 'adicional') then x->>'clase' end as clase,
                  nullif(trim(x->>'salio_en'), '') as salio_en
             from jsonb_array_elements(p_versiones) with ordinality as y(x, k) order by k loop
    if e.id in ('normal', 'holo', 'reverse', 'primera', 'unlimited', 'shadowless') then
      -- La Normal y la Holo solo cuentan si las dice una fila de edición: es la
      -- regla de la web (`variantesDeCarta`).
      if not exists (select 1 from public.tcg_card_versions v where v.card_id = p_carta and v.market = p_market and not v.quitada
                       and public.catalogo_variante_de_etiqueta(v.etiqueta) = e.id
                       and (v.origen = 'edicion' or (e.id not in ('normal', 'holo') and coalesce(v.origen, '') <> 'foto'))) then
        insert into public.tcg_card_versions (tcggo_id, market, card_id, set_id, nombre, etiqueta, clase, cm_id_product, origen, actualizado_at)
        values (-nextval('public.tcg_card_versions_mano_seq')::int, p_market, c.id, c.set_id, c.name, e.etiqueta, 'impresion',
                case when e.id = 'unlimited' then c.cm_id_product_propio end, 'edicion', now());
      end if;
    elsif not exists (select 1 from public.tcg_card_versions v where v.card_id = p_carta and v.market = p_market and not v.quitada
                        and public.catalogo_variante_de_etiqueta(v.etiqueta) = e.id and coalesce(v.origen, '') <> 'foto') then
      insert into public.tcg_card_versions (tcggo_id, market, card_id, set_id, nombre, etiqueta, clase, salio_en, origen, actualizado_at)
      values (-nextval('public.tcg_card_versions_mano_seq')::int, p_market, c.id, c.set_id, c.name, e.etiqueta, coalesce(e.clase, 'adicional'), e.salio_en, 'mano', now());
    end if;
  end loop;

  -- Sin ninguna fila de edición la web volvería a deducir la Normal. Si solo
  -- quedan extras, la primera se dice también como edición.
  if not exists (select 1 from public.tcg_card_versions where card_id = p_carta and market = p_market and origen = 'edicion' and not quitada) then
    insert into public.tcg_card_versions (tcggo_id, market, card_id, set_id, nombre, etiqueta, clase, origen, actualizado_at)
    select -nextval('public.tcg_card_versions_mano_seq')::int, p_market, c.id, c.set_id, c.name, v.etiqueta, v.clase, 'edicion', now()
      from public.tcg_card_versions v where v.card_id = p_carta and v.market = p_market and not v.quitada and coalesce(v.origen, '') <> 'foto'
       and public.catalogo_variante_de_etiqueta(v.etiqueta) = any(v_quiere) order by v.tcggo_id limit 1;
  end if;
end;
$$;

-- Guardar la mesa entera. `p_datos`:
--   { set: { crear, campos }, cartas: [{ id, nueva, borrar, campos, versiones: [{ etiqueta, clase, salio_en }], mover: [{ de, a }] }] }
create or replace function public.catalogo_guardar_mesa(p_set text, p_market text, p_datos jsonb) returns jsonb
language plpgsql security definer set search_path = public as $$
declare
  x jsonb;
  m jsonb;
  v_id text;
  v_campos jsonb;
  v_nuevas int := 0;
  v_cambiadas int := 0;
  v_borradas int := 0;
  v_copias int := 0;
  n int;
begin
  if auth.uid() is null or not public.is_admin() then
    raise exception 'Solo el admin corrige el catálogo.' using errcode = '42501';
  end if;
  if jsonb_array_length(coalesce(p_datos->'cartas', '[]'::jsonb)) > 1000 then
    raise exception 'Como mucho 1.000 cartas de una vez.' using errcode = '22023';
  end if;
  v_campos := coalesce(p_datos->'set'->'campos', '{}'::jsonb);
  if coalesce((p_datos->'set'->>'crear')::boolean, false) then
    if exists (select 1 from public.tcg_sets where id = p_set and market = p_market) then
      raise exception 'Ya hay una colección «%» en este catálogo.', p_set using errcode = '23505';
    end if;
    perform public.catalogo_corregir('tcg_sets', p_set, p_market, v_campos, true);
  elsif not exists (select 1 from public.tcg_sets where id = p_set and market = p_market) then
    raise exception 'La colección «%» no existe.', p_set using errcode = 'P0002';
  elsif v_campos <> '{}'::jsonb then
    perform public.catalogo_corregir('tcg_sets', p_set, p_market, v_campos);
  end if;

  for x in select * from jsonb_array_elements(coalesce(p_datos->'cartas', '[]'::jsonb)) loop
    v_id := x->>'id';
    v_campos := coalesce(x->'campos', '{}'::jsonb);
    if coalesce((x->>'nueva')::boolean, false) then
      if exists (select 1 from public.tcg_cards where id = v_id and market = p_market) then
        raise exception 'Ya hay una carta con el id %.', v_id using errcode = '23505';
      end if;
      perform public.catalogo_corregir('tcg_cards', v_id, p_market, v_campos || jsonb_build_object('set_id', p_set), true);
      v_nuevas := v_nuevas + 1;
    else
      if not exists (select 1 from public.tcg_cards where id = v_id and market = p_market and set_id = p_set) then
        raise exception 'La carta % ya no está en esta colección: vuelve a abrirla.', v_id using errcode = 'P0002';
      end if;
      if coalesce((x->>'borrar')::boolean, false) then
        -- Si alguien la tiene, `catalogo_borrar_carta` se niega y no se guarda nada.
        perform public.catalogo_borrar_carta(v_id, p_market);
        v_borradas := v_borradas + 1;
        continue;
      end if;
      if v_campos <> '{}'::jsonb then
        perform public.catalogo_corregir('tcg_cards', v_id, p_market, v_campos);
      end if;
      v_cambiadas := v_cambiadas + 1;
    end if;

    if jsonb_typeof(x->'versiones') = 'array' then
      perform public.catalogo_poner_versiones(v_id, p_market, x->'versiones');
      for m in select * from jsonb_array_elements(coalesce(x->'mover', '[]'::jsonb)) loop
        if not exists (select 1 from jsonb_array_elements(x->'versiones') y where public.catalogo_variante_de_etiqueta(y->>'etiqueta') = m->>'a') then
          raise exception 'Las copias de % no pueden pasar a una versión que la carta no tiene.', v_id using errcode = '22023';
        end if;
        update public.user_collection set variante = m->>'a' where card_id = v_id and market = p_market and coalesce(variante, 'normal') = m->>'de';
        get diagnostics n = row_count;
        v_copias := v_copias + n;
        update public.tienda_stock set variante = m->>'a' where card_id = v_id and market = p_market and coalesce(variante, 'normal') = m->>'de';
        get diagnostics n = row_count;
        v_copias := v_copias + n;
        -- Quien la quería en esa versión la quiere en la otra; si ya la quería
        -- en las dos, se queda una (el índice único de los deseos).
        delete from public.user_wants w where w.card_id = v_id and w.variante = m->>'de'
          and exists (select 1 from public.user_wants o where o.user_id = w.user_id and o.card_id = v_id and coalesce(o.idioma, '*') = coalesce(w.idioma, '*') and o.variante = m->>'a');
        update public.user_wants set variante = m->>'a' where card_id = v_id and variante = m->>'de';
        -- Y los cambios sin cerrar: al cerrarse buscan la copia por su versión.
        update public.trade_offer_items i set variante = m->>'a' from public.trade_offers o
         where o.id = i.oferta and o.estado in ('enviada', 'aceptada') and i.card_id = v_id and i.market = p_market and coalesce(i.variante, 'normal') = m->>'de';
      end loop;
    end if;
  end loop;
  return jsonb_build_object('nuevas', v_nuevas, 'cambiadas', v_cambiadas, 'borradas', v_borradas, 'copias', v_copias);
end;
$$;

revoke all on function public.catalogo_poner_versiones(text, text, jsonb) from public, anon, authenticated;
revoke all on function public.catalogo_conoce(text[], date) from public, anon;
revoke all on function public.catalogo_mesa(text, text) from public, anon;
revoke all on function public.catalogo_guardar_mesa(text, text, jsonb) from public, anon;
grant execute on function public.catalogo_conoce(text[], date) to authenticated;
grant execute on function public.catalogo_mesa(text, text) to authenticated;
grant execute on function public.catalogo_guardar_mesa(text, text, jsonb) to authenticated;

notify pgrst, 'reload schema';

-- Lo que tiene que salir: dos `true`.
select
  exists (select 1 from information_schema.columns where table_schema = 'public' and table_name = 'tcg_card_versions' and column_name = 'quitada') as columna,
  to_regprocedure('public.catalogo_guardar_mesa(text, text, jsonb)') is not null and to_regprocedure('public.catalogo_mesa(text, text)') is not null
    and to_regprocedure('public.catalogo_conoce(text[], date)') is not null as funciones;
