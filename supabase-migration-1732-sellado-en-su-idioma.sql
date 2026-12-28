-- Tanda 1732: lo que vale un SELLADO de tu stock, en SU idioma
--
-- QUÉ ARREGLA. Desde la 1731 cada sellado de una tienda lleva su idioma, y la
-- app y la web enseñan el precio de Cardmarket de ese idioma al meterlo. Pero
-- la base seguía contando siempre el español: una caja en inglés salía en el
-- stock con el precio de España, y «Poner precio a varias» le ponía ese.
--
-- QUÉ CAMBIA. Una función, `valor_de_sellado`, que hace lo mismo que
-- `precioDeProductoEnIdioma` (js/productos.js), y las cuatro que lo contaban por
-- su cuenta (la lista del stock, el precio en bloque, Hoy y el valor de cada
-- día) la usan. No toca ningún dato: ni tus precios ni tu stock.
--
-- Se puede ejecutar dos veces. Al final sale una fila con `ok`.
-- La web y la app funcionan igual de bien antes y después de ejecutarla.

create or replace function public.valor_de_sellado(p_producto bigint, p_idioma text) returns numeric
    language sql stable
    set search_path to 'public'
    as $$
  select coalesce(
    case i.id
      when 'es' then nullif(p.cm_lowest_es, 0)
      when 'de' then nullif(p.cm_lowest_de, 0)
      when 'fr' then nullif(p.cm_lowest_fr, 0)
      when 'it' then nullif(p.cm_lowest_it, 0)
    end,
    case when i.id = left(coalesce(p.lang, 'en'), 2) then coalesce(nullif(p.cm_lowest_eu, 0), nullif(p.cm_lowest, 0)) end,
    nullif(p.cm_lowest_es, 0), nullif(p.cm_lowest_eu, 0), nullif(p.cm_lowest, 0))
  from tcg_products p, (select left(coalesce(p_idioma, ''), 2) as id) i
  where p.id = p_producto
$$;
revoke all on function public.valor_de_sellado(bigint, text) from public, anon;
grant execute on function public.valor_de_sellado(bigint, text) to authenticated, service_role;

create or replace function public.tienda_stock_lista(p_filtros jsonb DEFAULT '{}'::jsonb, p_orden text DEFAULT 'recientes'::text, p_desde integer DEFAULT 0, p_cuantas integer DEFAULT 50) RETURNS jsonb
    LANGUAGE plpgsql STABLE SECURITY DEFINER
    SET search_path TO 'public'
    AS $$
declare
  v_uid uuid := auth.uid();
  v_res jsonb;
begin
  if v_uid is null or not soy_tienda() then
    raise exception 'Solo una cuenta de tienda tiene stock.' using errcode = '42501';
  end if;

  with
  base as (
    select s.*,
      coalesce(c.set_id, null) as set_id,
      coalesce(c.rarity_en, c.rarity) as rareza,
      c.local_id as numero,
      case when s.product_id is not null then 'sellado' else s.market end as catalogo,
      lower(coalesce(c.name_search, '') || ' ' || coalesce(pr_nombre.n, '')) as texto,
      coalesce(c.name_es, c.name, pr_nombre.n) as nombre,
      case
        when s.product_id is not null then pr_nombre.cm
        else public.valor_de_copia(
          jsonb_populate_record(null::public.user_collection, jsonb_build_object('cantidad', 1, 'variante', s.variante, 'idioma', s.idioma, 'gradeo', s.gradeo)),
          pr)
      end as cm
    from tienda_stock s
    left join tcg_cards c on c.id = s.card_id and c.market = s.market
    left join tcg_card_prices pr on pr.card_id = s.card_id
    left join lateral (
      select p.name as n, public.valor_de_sellado(p.id, s.idioma) as cm
      from tcg_products p where p.id = s.product_id
    ) pr_nombre on true
    where s.tienda_id = v_uid
  ),
  marcada as (
    select b.*,
      public.tienda_cumple(p_filtros, '', b.texto, b.numero, b.catalogo, b.set_id, b.idioma, b.estado, b.variante, b.rareza,
        b.ubicacion, b.precio, b.coste, b.cm, b.unidades, b.gradeo, b.visible, b.entro_el) as pasa
    from base b
  ),
  filtrada as (select * from marcada where pasa),
  ordenada as (
    select f.*, row_number() over (
      order by
        case when p_orden = 'nombre' then f.nombre end asc nulls last,
        case when p_orden = 'precio_desc' then f.precio end desc nulls last,
        case when p_orden = 'precio_asc' then f.precio end asc nulls last,
        case when p_orden = 'cm_desc' then f.cm end desc nulls last,
        case when p_orden = 'margen_desc' then (f.precio - f.coste) / nullif(f.coste, 0) end desc nulls last,
        case when p_orden = 'margen_asc' then (f.precio - f.coste) / nullif(f.coste, 0) end asc nulls last,
        case when p_orden = 'antiguas' then f.entro_el end asc,
        case when p_orden = 'unidades' then f.unidades end desc,
        f.entro_el desc, f.id
    ) as puesto
    from filtrada f
  ),
  -- Cuántas deja cada opción de un grupo, con los OTROS grupos puestos.
  facetas as (
    select 'catalogo' as grupo, catalogo as valor, count(*) as n from base b
      where public.tienda_cumple(p_filtros, 'catalogo', b.texto, b.numero, b.catalogo, b.set_id, b.idioma, b.estado, b.variante, b.rareza, b.ubicacion, b.precio, b.coste, b.cm, b.unidades, b.gradeo, b.visible, b.entro_el)
      group by catalogo
    union all
    select 'sets', set_id, count(*) from base b
      where set_id is not null and public.tienda_cumple(p_filtros, 'sets', b.texto, b.numero, b.catalogo, b.set_id, b.idioma, b.estado, b.variante, b.rareza, b.ubicacion, b.precio, b.coste, b.cm, b.unidades, b.gradeo, b.visible, b.entro_el)
      group by set_id
    union all
    select 'idioma', idioma, count(*) from base b
      where public.tienda_cumple(p_filtros, 'idioma', b.texto, b.numero, b.catalogo, b.set_id, b.idioma, b.estado, b.variante, b.rareza, b.ubicacion, b.precio, b.coste, b.cm, b.unidades, b.gradeo, b.visible, b.entro_el)
      group by idioma
    union all
    select 'estado', estado, count(*) from base b
      where public.tienda_cumple(p_filtros, 'estado', b.texto, b.numero, b.catalogo, b.set_id, b.idioma, b.estado, b.variante, b.rareza, b.ubicacion, b.precio, b.coste, b.cm, b.unidades, b.gradeo, b.visible, b.entro_el)
      group by estado
    union all
    select 'variante', variante, count(*) from base b
      where public.tienda_cumple(p_filtros, 'variante', b.texto, b.numero, b.catalogo, b.set_id, b.idioma, b.estado, b.variante, b.rareza, b.ubicacion, b.precio, b.coste, b.cm, b.unidades, b.gradeo, b.visible, b.entro_el)
      group by variante
    union all
    select 'rareza', rareza, count(*) from base b
      where rareza is not null and public.tienda_cumple(p_filtros, 'rareza', b.texto, b.numero, b.catalogo, b.set_id, b.idioma, b.estado, b.variante, b.rareza, b.ubicacion, b.precio, b.coste, b.cm, b.unidades, b.gradeo, b.visible, b.entro_el)
      group by rareza
    union all
    select 'ubicacion', ubicacion, count(*) from base b
      where ubicacion is not null and public.tienda_cumple(p_filtros, 'ubicacion', b.texto, b.numero, b.catalogo, b.set_id, b.idioma, b.estado, b.variante, b.rareza, b.ubicacion, b.precio, b.coste, b.cm, b.unidades, b.gradeo, b.visible, b.entro_el)
      group by ubicacion
  )
  select jsonb_build_object(
    'total', (select count(*) from filtrada),
    'en_stock', (select count(*) from base),
    'destacadas', (select count(*) from base where destacada),
    'sumas', jsonb_build_object(
      'unidades', (select coalesce(sum(unidades), 0) from filtrada),
      'coste', (select coalesce(sum(coste * unidades), 0) from filtrada),
      'precio', (select coalesce(sum(precio * unidades), 0) from filtrada),
      'cm', (select coalesce(sum(cm * unidades), 0) from filtrada),
      'sin_coste', (select count(*) from filtrada where coste is null),
      'sin_precio', (select count(*) from filtrada where precio is null)
    ),
    'facetas', coalesce((select jsonb_object_agg(grupo, valores) from (
      select grupo, jsonb_object_agg(valor, n) as valores from facetas group by grupo
    ) g), '{}'::jsonb),
    'filas', coalesce((select jsonb_agg(jsonb_build_object(
      'id', id, 'card_id', card_id, 'market', market, 'product_id', product_id, 'nombre', nombre,
      'set_id', set_id, 'numero', numero, 'rareza', rareza,
      'idioma', idioma, 'estado', estado, 'variante', variante, 'gradeo', gradeo,
      'unidades', unidades, 'coste', coste, 'precio', precio, 'cm', round(cm, 2),
      'ubicacion', ubicacion, 'visible', visible, 'notas', notas, 'entro_el', entro_el,
      'destacada', destacada, 'oferta_precio', oferta_precio, 'oferta_hasta', oferta_hasta,
      'en_oferta', (oferta_precio is not null and (oferta_hasta is null or oferta_hasta > now()))
    ) order by puesto) from ordenada
      where puesto > greatest(coalesce(p_desde, 0), 0)
        and puesto <= greatest(coalesce(p_desde, 0), 0) + least(greatest(coalesce(p_cuantas, 50), 1), 5000)), '[]'::jsonb)
  ) into v_res;
  return v_res;
end;
$$;

create or replace function public.tienda_stock_precio_bloque(p_ids uuid[], p_pct numeric, p_redondeo text DEFAULT 'centimo'::text) RETURNS jsonb
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO 'public'
    AS $$
declare
  v_uid uuid := auth.uid();
  v_hechas int;
  v_sin int;
begin
  if v_uid is null or not soy_tienda() then
    raise exception 'Solo una cuenta de tienda tiene stock.' using errcode = '42501';
  end if;
  if p_pct is null or p_pct < -90 or p_pct > 1000 then
    raise exception 'El porcentaje tiene que estar entre −90 y 1000.' using errcode = '22023';
  end if;

  with valores as (
    select s.id,
      case
        when s.product_id is not null then public.valor_de_sellado(s.product_id, s.idioma)
        else public.valor_de_copia(
          jsonb_populate_record(null::public.user_collection, jsonb_build_object('cantidad', 1, 'variante', s.variante, 'idioma', s.idioma, 'gradeo', s.gradeo)),
          pr)
      end as cm
    from tienda_stock s
    left join tcg_card_prices pr on pr.card_id = s.card_id
    where s.tienda_id = v_uid and s.id = any(p_ids)
  ),
  cambio as (
    update tienda_stock s
      set precio = tienda_redondear(v.cm * (1 + p_pct / 100), p_redondeo), updated_at = now()
      from valores v
      where s.id = v.id and v.cm is not null and v.cm > 0
      returning s.id
  )
  select (select count(*) from cambio), (select count(*) from valores where cm is null or cm = 0)
    into v_hechas, v_sin;

  return jsonb_build_object('cambiadas', v_hechas, 'sin_cardmarket', v_sin);
end;
$$;

create or replace function public.tienda_hoy(p_desde timestamp with time zone, p_hasta timestamp with time zone, p_antes_desde timestamp with time zone DEFAULT NULL::timestamp with time zone, p_antes_hasta timestamp with time zone DEFAULT NULL::timestamp with time zone, p_paso text DEFAULT 'day'::text, p_zona text DEFAULT 'Europe/Madrid'::text) RETURNS jsonb
    LANGUAGE plpgsql STABLE SECURITY DEFINER
    SET search_path TO 'public'
    AS $$
declare
  v_uid uuid := auth.uid();
  v_res jsonb;
  -- Las visitas van por días: un límite a media tarde cuenta su día entero.
  v_d1 date := (p_desde at time zone p_zona)::date;
  v_d2 date := (p_hasta at time zone p_zona)::date + case when (p_hasta at time zone p_zona)::time = '00:00' then 0 else 1 end;
  v_a1 date := (p_antes_desde at time zone p_zona)::date;
  v_a2 date := (p_antes_hasta at time zone p_zona)::date + case when (p_antes_hasta at time zone p_zona)::time = '00:00' then 0 else 1 end;
begin
  if v_uid is null or not soy_tienda() then
    raise exception 'Solo una cuenta de tienda tiene panel.' using errcode = '42501';
  end if;
  if p_paso not in ('hour', 'day', 'month') then
    raise exception 'Ese paso no existe.' using errcode = '22023';
  end if;

  with
  ventas as (
    select vendida_el, ticket, unidades, precio * unidades as importe,
      case when coste is not null then (precio - coste) * unidades end as beneficio,
      coste * unidades as coste
    from tienda_ventas
    where tienda_id = v_uid
      and vendida_el >= least(p_desde, coalesce(p_antes_desde, p_desde))
      and vendida_el < greatest(p_hasta, coalesce(p_antes_hasta, p_hasta))
  ),
  -- El stock, con el Cardmarket de su idioma: la cuenta de `tienda_stock_lista`.
  stock as (
    select s.unidades, s.precio, s.coste, s.entro_el,
      case
        when s.product_id is not null then public.valor_de_sellado(s.product_id, s.idioma)
        else public.valor_de_copia(
          jsonb_populate_record(null::public.user_collection, jsonb_build_object('cantidad', 1, 'variante', s.variante, 'idioma', s.idioma, 'gradeo', s.gradeo)),
          pr)
      end as cm
    from tienda_stock s
    left join tcg_card_prices pr on pr.card_id = s.card_id
    where s.tienda_id = v_uid
  ),
  -- Lo que se busca y tiene: la regla de un deseo de siempre (1047), solo lo
  -- que se ve en el escaparate con unidades, y sin decir quién lo busca.
  demanda as (
    select s.card_id, s.market, sum(s.unidades) as tienes,
      (select count(distinct w.user_id) from user_wants w
        where w.card_id = s.card_id and w.user_id <> v_uid
          and exists (select 1 from tienda_stock s2 where s2.tienda_id = v_uid and s2.card_id = s.card_id and s2.unidades > 0 and s2.visible
            and (w.idioma is null or w.idioma = s2.idioma) and (w.variante is null or w.variante = s2.variante))) as quieren
    from tienda_stock s
    where s.tienda_id = v_uid and s.card_id is not null and s.unidades > 0 and s.visible
    group by s.card_id, s.market
  ),
  pasos as (
    select t from generate_series(
      date_trunc(p_paso, p_desde at time zone p_zona),
      date_trunc(p_paso, (p_hasta - interval '1 microsecond') at time zone p_zona),
      ('1 ' || p_paso)::interval) t
  )
  select jsonb_build_object(
    'actual', (select jsonb_build_object(
        'importe', coalesce(sum(importe), 0), 'beneficio', sum(beneficio), 'coste', coalesce(sum(coste), 0),
        'unidades', coalesce(sum(unidades), 0), 'ventas', count(distinct ticket), 'sin_coste', count(*) filter (where beneficio is null))
      from ventas where vendida_el >= p_desde and vendida_el < p_hasta),
    'anterior', case when p_antes_desde is null then null else (select jsonb_build_object(
        'importe', coalesce(sum(importe), 0), 'beneficio', sum(beneficio), 'coste', coalesce(sum(coste), 0),
        'unidades', coalesce(sum(unidades), 0), 'ventas', count(distinct ticket))
      from ventas where vendida_el >= p_antes_desde and vendida_el < p_antes_hasta) end,
    'serie', (select coalesce(jsonb_agg(jsonb_build_object('t', to_char(p.t, 'YYYY-MM-DD"T"HH24:MI'), 'importe', coalesce(x.importe, 0)) order by p.t), '[]'::jsonb)
      from pasos p left join lateral (
        select sum(v.importe) as importe from ventas v
        where v.vendida_el >= p_desde and v.vendida_el < p_hasta and date_trunc(p_paso, v.vendida_el at time zone p_zona) = p.t
      ) x on true),
    'stock', (select jsonb_build_object(
        'lineas', count(*), 'unidades', coalesce(sum(unidades), 0),
        'valor', coalesce(sum(precio * unidades), 0), 'cm', coalesce(round(sum(cm * unidades), 2), 0), 'coste', coalesce(sum(coste * unidades), 0))
      from stock),
    -- Los mismos umbrales que `tienda_cumple` (contra «debajo», margen
    -- «pierdes», días «90+», unidades «agotadas»): la prueba los compara.
    'avisos', (select jsonb_build_object(
        'debajo', count(*) filter (where precio is not null and cm > 0 and precio < cm * 0.95),
        'pierden', count(*) filter (where coste > 0 and precio is not null and precio < coste),
        'viejas', count(*) filter (where entro_el <= now() - interval '90 days'),
        'agotadas', count(*) filter (where unidades = 0))
      from stock),
    'demanda', (select coalesce(jsonb_agg(jsonb_build_object(
        'card_id', d.card_id, 'market', d.market, 'quieren', d.quieren, 'tienes', d.tienes,
        'nombre', coalesce(c.name_es, c.name), 'set_id', c.set_id, 'numero', c.local_id) order by d.quieren desc, d.tienes desc, d.card_id), '[]'::jsonb)
      from (select * from demanda where quieren > 0 order by quieren desc, tienes desc, card_id limit 8) d
      left join tcg_cards c on c.id = d.card_id and c.market = d.market),
    'visitas', jsonb_build_object(
      'actual', (select coalesce(sum(visitas), 0) from tienda_visitas where tienda_id = v_uid and dia >= v_d1 and dia < v_d2),
      'qr', (select coalesce(sum(qr), 0) from tienda_visitas where tienda_id = v_uid and dia >= v_d1 and dia < v_d2),
      'anterior', case when p_antes_desde is null then null else (select coalesce(sum(visitas), 0) from tienda_visitas where tienda_id = v_uid and dia >= v_a1 and dia < v_a2) end)
  ) into v_res;
  return v_res;
end;
$$;

create or replace function public.tienda_apuntar_valor(p_zona text DEFAULT 'Europe/Madrid'::text) RETURNS jsonb
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO 'public'
    AS $$
declare
  v_uid uuid := auth.uid();
  v_fila tienda_valor_diario%rowtype;
begin
  if v_uid is null or not soy_tienda() then
    raise exception 'Solo una cuenta de tienda tiene stock.' using errcode = '42501';
  end if;
  insert into tienda_valor_diario (tienda_id, dia, lineas, unidades, valor, cm, coste)
  select v_uid, (now() at time zone coalesce(p_zona, 'Europe/Madrid'))::date,
    count(*), coalesce(sum(x.unidades), 0),
    coalesce(round(sum(x.precio * x.unidades), 2), 0),
    coalesce(round(sum(x.cm * x.unidades), 2), 0),
    coalesce(round(sum(x.coste * x.unidades), 2), 0)
  from (
    select s.unidades, s.coste, public.tienda_precio_de(s.precio, s.oferta_precio, s.oferta_hasta) as precio,
      case
        when s.product_id is not null then public.valor_de_sellado(s.product_id, s.idioma)
        else public.valor_de_copia(
          jsonb_populate_record(null::public.user_collection, jsonb_build_object('cantidad', 1, 'variante', s.variante, 'idioma', s.idioma, 'gradeo', s.gradeo)),
          pr)
      end as cm
    from tienda_stock s
    left join tcg_card_prices pr on pr.card_id = s.card_id
    where s.tienda_id = v_uid and s.unidades > 0
  ) x
  on conflict (tienda_id, dia) do update
    set lineas = excluded.lineas, unidades = excluded.unidades, valor = excluded.valor, cm = excluded.cm, coste = excluded.coste
  returning * into v_fila;
  return to_jsonb(v_fila);
end;
$$;

select 'ok' as "1732", count(*) as funciones from pg_proc p join pg_namespace n on n.oid = p.pronamespace
where n.nspname = 'public' and p.proname in ('tienda_stock_lista', 'tienda_stock_precio_bloque', 'tienda_hoy', 'tienda_apuntar_valor') and p.prosrc like '%valor_de_sellado%';
