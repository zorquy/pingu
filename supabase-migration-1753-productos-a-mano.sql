-- Tanda 1753 - Productos a mano: el panel de /admin (Productos).
--
-- Los productos sellados los trae TCGGO y no habia forma de meter uno que
-- falte ni de corregir uno. Con esto:
--   - los hechos a mano llevan ids desde el 2.000.000.001 (los de TCGGO van
--     por decenas de miles; los japoneses, desde el 1.000.000.000);
--   - lo que se corrige de uno de TCGGO se apunta en tcg_correcciones y manda
--     sobre lo que traiga la pasada de cada hora, igual que en las cartas;
--   - una coleccion que TCGGO no conoce recibe un numero propio NEGATIVO en
--     tcggo_id: la web y las apps casan productos y coleccion por ese numero,
--     asi que las apps ya instaladas los ensenan sin actualizarse. Cuando
--     llega el de verdad, sus productos pasan solos a el.
-- Se puede ejecutar dos veces.

create sequence if not exists public.tcg_products_a_mano start with 2000000001;
-- El -1 se queda para los que no son de ninguna coleccion.
create sequence if not exists public.tcg_sets_sin_tcggo start with 2;
revoke all on sequence public.tcg_products_a_mano, public.tcg_sets_sin_tcggo from public, anon, authenticated;

alter table public.tcg_products add column if not exists origen text;
comment on column public.tcg_products.origen is 'mano: hecho en /admin. Vacio: lo trae TCGGO.';

alter table public.tcg_correcciones drop constraint if exists tcg_correcciones_tabla_check;
alter table public.tcg_correcciones add constraint tcg_correcciones_tabla_check check (tabla in ('tcg_sets', 'tcg_cards', 'tcg_products'));

-- Lo corregido manda sobre la pasada, y lo borrado no vuelve a entrar.
create or replace function public.catalogo_aplicar_correcciones_producto() returns trigger
language plpgsql security definer set search_path to 'public' as $$
declare v jsonb;
begin
  select jsonb_object_agg(c.columna, c.valor) into v
    from public.tcg_correcciones c where c.tabla = 'tcg_products' and c.id = new.id::text;
  if v ? '__borrada' then return null; end if;
  if v is not null then new := jsonb_populate_record(new, v); end if;
  return new;
end;
$$;
revoke all on function public.catalogo_aplicar_correcciones_producto() from public, anon, authenticated;
drop trigger if exists catalogo_correcciones_productos on public.tcg_products;
create trigger catalogo_correcciones_productos before insert or update on public.tcg_products
  for each row execute function public.catalogo_aplicar_correcciones_producto();

-- La pasada reescribe entero lo que lleva dentro cada producto: si se ha
-- puesto a mano, no lo toca. Y lo de uno borrado tampoco entra: colgaria de un
-- producto que no esta y la pasada se pararia.
create or replace function public.catalogo_contenido_a_mano() returns trigger
language plpgsql security definer set search_path to 'public' as $$
declare v_id bigint := case when tg_op = 'DELETE' then old.product_id else new.product_id end;
begin
  if coalesce(current_setting('pokedoc.mesa', true), '') <> '1'
     and exists (select 1 from public.tcg_correcciones where tabla = 'tcg_products' and id = v_id::text and columna in ('__contenido', '__borrada')) then
    return null;
  end if;
  return case when tg_op = 'DELETE' then old else new end;
end;
$$;
revoke all on function public.catalogo_contenido_a_mano() from public, anon, authenticated;
drop trigger if exists catalogo_contenido_a_mano on public.tcg_product_contenido;
create trigger catalogo_contenido_a_mano before insert or update or delete on public.tcg_product_contenido
  for each row execute function public.catalogo_contenido_a_mano();

-- Llega el numero de TCGGO de una coleccion que llevaba uno propio, o cambia
-- de catalogo (1749): sus productos van detras.
create or replace function public.catalogo_productos_con_su_set() returns trigger
language plpgsql security definer set search_path to 'public' as $$
declare v_ep bigint := coalesce(new.tcggo_id, old.tcggo_id);
begin
  update public.tcg_correcciones set valor = to_jsonb(v_ep), market = new.market
   where tabla = 'tcg_products' and columna = 'episode_id' and valor = to_jsonb(old.tcggo_id);
  update public.tcg_products
     set episode_id = v_ep, market = new.market,
         lang = case when new.market = old.market then lang when new.market = 'JP' then 'ja' else 'en' end
   where episode_id = old.tcggo_id and market = old.market;
  return null;
end;
$$;
revoke all on function public.catalogo_productos_con_su_set() from public, anon, authenticated;
drop trigger if exists catalogo_productos_con_su_set on public.tcg_sets;
create trigger catalogo_productos_con_su_set after update on public.tcg_sets
  for each row when (old.tcggo_id < 0 and (new.tcggo_id is distinct from old.tcggo_id or new.market <> old.market))
  execute function public.catalogo_productos_con_su_set();

-- El numero con el que se casan los productos de una coleccion.
create or replace function public.catalogo_episodio_de(p_set text, p_market text) returns bigint
language plpgsql security definer set search_path to 'public' as $$
declare v bigint; v_hay boolean;
begin
  select tcggo_id, true into v, v_hay from public.tcg_sets where id = p_set and market = p_market for update;
  if v_hay is null then raise exception 'La colección «%» no existe.', p_set using errcode = 'P0002'; end if;
  if v is null then
    v := -nextval('public.tcg_sets_sin_tcggo');
    update public.tcg_sets set tcggo_id = v where id = p_set and market = p_market;
  end if;
  return v;
end;
$$;
revoke all on function public.catalogo_episodio_de(text, text) from public, anon, authenticated;

-- Lo que la mesa necesita saber y no se lee sin permiso: cuanta gente lo tiene
-- y que campos estan corregidos.
create or replace function public.catalogo_productos_mesa(p_ids bigint[]) returns jsonb
language plpgsql stable security definer set search_path to 'public' as $$
begin
  if auth.uid() is null or not public.is_admin() then
    raise exception 'Solo el admin corrige el catálogo.' using errcode = '42501';
  end if;
  return jsonb_build_object(
    'gente', (select coalesce(jsonb_object_agg(x.product_id, x.n), '{}'::jsonb) from (
      select t.product_id, count(distinct t.quien) as n from (
        select product_id, user_id as quien from public.user_products where product_id = any(p_ids)
        union all select product_id, tienda_id from public.tienda_stock where product_id = any(p_ids)
        union all select product_id, tienda_id from public.tienda_ventas where product_id = any(p_ids)
        union all select product_id, tienda_id from public.tienda_compras where product_id = any(p_ids)) t
      group by t.product_id) x),
    'corregido', (select coalesce(jsonb_object_agg(c.id, c.cols), '{}'::jsonb) from (
      select id, jsonb_agg(columna order by columna) as cols from public.tcg_correcciones
       where tabla = 'tcg_products' and id = any(select unnest(p_ids)::text) group by id) c));
end;
$$;
revoke all on function public.catalogo_productos_mesa(bigint[]) from public, anon;
grant execute on function public.catalogo_productos_mesa(bigint[]) to authenticated, service_role;

-- Guardar la mesa entera: o todo, o nada.
--   p_set: la coleccion; vacio, los que no son de ninguna.
--   p_datos: [{ id, nueva, campos, contenido, mover_a, borrar, pasa_a, devolver }]
create or replace function public.catalogo_guardar_productos(p_set text, p_market text, p_datos jsonb) returns jsonb
language plpgsql security definer set search_path to 'public' as $$
declare
  x jsonb;
  v_campos jsonb;
  v_ep bigint;
  v_id bigint;
  v_a bigint;
  v_fila public.tcg_products;
  v_antes jsonb;
  v_k text;
  v_ids jsonb := '[]'::jsonb;
  v_nuevos int := 0;
  v_cambiados int := 0;
  v_borrados int := 0;
  v_permitidas text[] := array['name', 'tipo', 'image', 'release_date', 'pvp_eur', 'cardmarket_id', 'tcgplayer_id', 'cm_lowest'];
begin
  if auth.uid() is null or not public.is_admin() then
    raise exception 'Solo el admin corrige el catálogo.' using errcode = '42501';
  end if;
  if p_market not in ('WEST', 'JP') then raise exception 'Mercado desconocido: %', p_market using errcode = '22023'; end if;
  if jsonb_typeof(p_datos) <> 'array' or jsonb_array_length(p_datos) = 0 then raise exception 'No hay nada que guardar.' using errcode = '22023'; end if;
  if jsonb_array_length(p_datos) > 500 then raise exception 'Como mucho 500 productos de una vez.' using errcode = '22023'; end if;
  perform set_config('pokedoc.mesa', '1', true);

  for x in select * from jsonb_array_elements(p_datos) loop
    v_campos := coalesce(x->'campos', '{}'::jsonb);
    for v_k in select jsonb_object_keys(v_campos) loop
      if not (v_k = any(v_permitidas)) then raise exception 'La columna % no se puede poner desde aquí.', v_k using errcode = '22023'; end if;
    end loop;
    if v_campos ? 'name' and coalesce(trim(v_campos->>'name'), '') = '' then raise exception 'Hay un producto sin nombre.' using errcode = '22023'; end if;
    if v_campos ? 'tipo' and not (coalesce(v_campos->>'tipo', '') in ('etb', 'caja', 'bundle', 'blister', 'lata', 'mazo', 'coleccion', 'sobre', 'otro')) then
      raise exception 'Ese tipo de producto no existe: %', v_campos->>'tipo' using errcode = '22023';
    end if;
    if coalesce(v_campos->>'image', '') <> '' and v_campos->>'image' !~ '^https://' then raise exception 'La foto tiene que ser una dirección https.' using errcode = '22023'; end if;
    if (v_campos->>'pvp_eur')::numeric < 0 or (v_campos->>'cm_lowest')::numeric < 0 then raise exception 'Un precio no puede ser negativo.' using errcode = '22023'; end if;

    if coalesce((x->>'nueva')::boolean, false) then
      if not (v_campos ? 'name') then raise exception 'Hay un producto sin nombre.' using errcode = '22023'; end if;
      if v_ep is null then v_ep := case when coalesce(p_set, '') = '' then -1 else public.catalogo_episodio_de(p_set, p_market) end; end if;
      v_id := nextval('public.tcg_products_a_mano');
      v_fila := jsonb_populate_record(null::public.tcg_products, v_campos);
      insert into public.tcg_products (id, episode_id, lang, name, tipo, image, cardmarket_id, tcgplayer_id, cm_lowest, release_date, pvp_eur, market, origen)
      values (v_id, v_ep, case when p_market = 'JP' then 'ja' else 'en' end, left(trim(v_fila.name), 300), coalesce(v_fila.tipo, 'otro'), nullif(v_fila.image, ''),
        v_fila.cardmarket_id, v_fila.tcgplayer_id, v_fila.cm_lowest, v_fila.release_date, v_fila.pvp_eur, p_market, 'mano');
      v_nuevos := v_nuevos + 1;
    else
      v_id := (x->>'id')::bigint;
      select * into v_fila from public.tcg_products where id = v_id and market = p_market for update;
      if v_fila.id is null then raise exception 'El producto % ya no está: vuelve a abrir la colección.', v_id using errcode = 'P0002'; end if;

      if coalesce((x->>'borrar')::boolean, false) then
        v_a := nullif(x->>'pasa_a', '')::bigint;
        if v_a is not null then
          if v_a = v_id or not exists (select 1 from public.tcg_products where id = v_a and market = p_market) then
            raise exception 'El producto al que pasa lo de la gente no existe.' using errcode = 'P0002';
          end if;
          update public.user_products d set cantidad = least(999, d.cantidad + o.cantidad), pagado = coalesce(d.pagado, o.pagado)
            from public.user_products o where o.product_id = v_id and d.product_id = v_a and d.user_id = o.user_id and d.idioma = o.idioma;
          update public.user_products o set product_id = v_a
           where o.product_id = v_id and not exists (select 1 from public.user_products d where d.product_id = v_a and d.user_id = o.user_id and d.idioma = o.idioma);
          foreach v_k in array array['tienda_stock', 'tienda_ventas', 'tienda_compras', 'tienda_ofertas', 'tienda_oferta_lineas'] loop
            execute format('update public.%I set product_id = $1 where product_id = $2', v_k) using v_a, v_id;
          end loop;
          update public.tcg_product_contenido c set contenido_id = v_a
           where c.contenido_tipo = 'product' and c.contenido_id = v_id and c.product_id <> v_a
             and not exists (select 1 from public.tcg_product_contenido o where o.product_id = c.product_id and o.contenido_tipo = 'product' and o.contenido_id = v_a);
        elsif exists (select 1 from public.user_products where product_id = v_id) or exists (select 1 from public.tienda_stock where product_id = v_id)
           or exists (select 1 from public.tienda_ventas where product_id = v_id) or exists (select 1 from public.tienda_compras where product_id = v_id)
           or exists (select 1 from public.tienda_ofertas where product_id = v_id) or exists (select 1 from public.tienda_oferta_lineas where product_id = v_id) then
          raise exception '«%» lo tiene alguien: di a qué producto pasa lo suyo.', v_fila.name using errcode = '23503';
        end if;
        delete from public.tcg_product_contenido where contenido_tipo = 'product' and contenido_id = v_id;
        delete from public.tcg_correcciones where tabla = 'tcg_products' and id = v_id::text;
        delete from public.tcg_products where id = v_id;
        if v_fila.origen is distinct from 'mano' then
          insert into public.tcg_correcciones (tabla, id, market, columna, valor, anterior, autor)
          values ('tcg_products', v_id::text, p_market, '__borrada', 'true'::jsonb, to_jsonb(v_fila), auth.uid());
        end if;
        v_borrados := v_borrados + 1;
        continue;
      end if;

      if coalesce((x->>'devolver')::boolean, false) then
        select jsonb_object_agg(columna, anterior) into v_antes from public.tcg_correcciones where tabla = 'tcg_products' and id = v_id::text and columna <> '__contenido';
        delete from public.tcg_correcciones where tabla = 'tcg_products' and id = v_id::text;
        if v_antes is not null then
          v_fila := jsonb_populate_record(v_fila, v_antes);
          update public.tcg_products set name = v_fila.name, tipo = v_fila.tipo, image = v_fila.image, release_date = v_fila.release_date, pvp_eur = v_fila.pvp_eur,
            cardmarket_id = v_fila.cardmarket_id, tcgplayer_id = v_fila.tcgplayer_id, episode_id = v_fila.episode_id where id = v_id;
        end if;
        v_cambiados := v_cambiados + 1;
        continue;
      end if;

      if coalesce(x->>'mover_a', '') <> '' then
        v_campos := v_campos || jsonb_build_object('episode_id', public.catalogo_episodio_de(x->>'mover_a', p_market));
      end if;
      if v_campos <> '{}'::jsonb then
        if v_fila.origen is distinct from 'mano' then
          -- Un precio puesto a mano se quedaria fijo para siempre.
          if v_campos ? 'cm_lowest' then raise exception 'El precio de «%» lo trae TCGGO cada día: no se pone a mano.', v_fila.name using errcode = '22023'; end if;
          v_antes := to_jsonb(v_fila);
          for v_k in select jsonb_object_keys(v_campos) loop
            insert into public.tcg_correcciones (tabla, id, market, columna, valor, anterior, autor)
            values ('tcg_products', v_id::text, p_market, v_k, v_campos->v_k, v_antes->v_k, auth.uid())
            on conflict (tabla, id, market, columna) do update set valor = excluded.valor, autor = excluded.autor, updated_at = now();
          end loop;
        end if;
        v_fila := jsonb_populate_record(v_fila, v_campos);
        update public.tcg_products set name = left(trim(v_fila.name), 300), tipo = v_fila.tipo, image = nullif(v_fila.image, ''), release_date = v_fila.release_date, pvp_eur = v_fila.pvp_eur,
          cardmarket_id = v_fila.cardmarket_id, tcgplayer_id = v_fila.tcgplayer_id, cm_lowest = v_fila.cm_lowest, episode_id = v_fila.episode_id, updated_at = now()
         where id = v_id;
      end if;
      v_cambiados := v_cambiados + 1;
    end if;

    if jsonb_typeof(x->'contenido') = 'array' then
      if jsonb_array_length(x->'contenido') > 60 then raise exception 'Como mucho 60 cosas distintas dentro de un producto.' using errcode = '22023'; end if;
      select origen into v_k from public.tcg_products where id = v_id;
      if v_k is distinct from 'mano' then
        insert into public.tcg_correcciones (tabla, id, market, columna, valor, autor)
        values ('tcg_products', v_id::text, p_market, '__contenido', x->'contenido', auth.uid())
        on conflict (tabla, id, market, columna) do update set valor = excluded.valor, autor = excluded.autor, updated_at = now();
      end if;
      -- Lo que no se reconozca (una carta que solo conoce TCGGO) conserva su nombre, su foto y su precio.
      with antes as (delete from public.tcg_product_contenido where product_id = v_id returning *),
      puestas as (
        select distinct on (e->>'tipo', (e->>'id')::bigint) e->>'tipo' as tipo, (e->>'id')::bigint as cid, least(10000, greatest(1, coalesce((e->>'cantidad')::int, 1))) as n
          from jsonb_array_elements(x->'contenido') e where e->>'tipo' in ('product', 'card') and (e->>'id')::bigint <> 0 and not (e->>'tipo' = 'product' and (e->>'id')::bigint = v_id))
      select jsonb_agg(jsonb_build_object('contenido_tipo', s.tipo, 'contenido_id', s.cid, 'cantidad', s.n, 'nombre', coalesce(p.name, k.nombre, a.nombre),
               'image', coalesce(p.image, a.image, k.foto), 'cm_lowest', coalesce(p.cm_lowest, a.cm_lowest), 'tp_market', a.tp_market))
        into v_antes
        from puestas s
        left join public.tcg_products p on s.tipo = 'product' and p.id = s.cid
        left join lateral (select coalesce(c.name_en, c.name) || ' ' || c.local_id as nombre, coalesce(c.image_tcggo, c.image_scrydex) as foto
                             from public.tcg_cards c where s.tipo = 'card' and c.tcggo_id = s.cid and c.market = p_market limit 1) k on true
        left join antes a on a.contenido_tipo = s.tipo and a.contenido_id = s.cid;
      insert into public.tcg_product_contenido (product_id, contenido_tipo, contenido_id, cantidad, nombre, image, cm_lowest, tp_market)
      select v_id, r.contenido_tipo, r.contenido_id, r.cantidad, r.nombre, r.image, r.cm_lowest, r.tp_market
        from jsonb_to_recordset(coalesce(v_antes, '[]'::jsonb)) as r(contenido_tipo text, contenido_id bigint, cantidad int, nombre text, image text, cm_lowest numeric, tp_market numeric)
       where r.nombre is not null;
    end if;
    v_ids := v_ids || to_jsonb(v_id);
  end loop;
  perform set_config('pokedoc.mesa', '', true);
  return jsonb_build_object('nuevos', v_nuevos, 'cambiados', v_cambiados, 'borrados', v_borrados, 'ids', v_ids);
end;
$$;
revoke all on function public.catalogo_guardar_productos(text, text, jsonb) from public, anon;
grant execute on function public.catalogo_guardar_productos(text, text, jsonb) to authenticated, service_role;

-- Una vez al dia, detras de los precios: lo que va dentro de un producto hecho
-- o tocado a mano coge el nombre, la foto y el precio que tenga hoy.
create or replace function public.catalogo_contenido_al_dia() returns integer
language plpgsql security definer set search_path to 'public' as $$
declare n int;
begin
  perform set_config('pokedoc.mesa', '1', true);
  update public.tcg_product_contenido c set nombre = p.name, image = p.image, cm_lowest = p.cm_lowest, updated_at = now()
    from public.tcg_products p
   where c.contenido_tipo = 'product' and p.id = c.contenido_id
     and (c.nombre, c.image, c.cm_lowest) is distinct from (p.name, p.image, p.cm_lowest)
     and (exists (select 1 from public.tcg_products m where m.id = c.product_id and m.origen = 'mano')
       or exists (select 1 from public.tcg_correcciones k where k.tabla = 'tcg_products' and k.id = c.product_id::text and k.columna = '__contenido'));
  get diagnostics n = row_count;
  perform set_config('pokedoc.mesa', '', true);
  return n;
end;
$$;
revoke all on function public.catalogo_contenido_al_dia() from public, anon, authenticated;
grant execute on function public.catalogo_contenido_al_dia() to service_role;

select to_regprocedure('public.catalogo_guardar_productos(text, text, jsonb)') is not null as guardar_productos,
       to_regprocedure('public.catalogo_productos_mesa(bigint[])') is not null as leer_productos,
       exists (select 1 from information_schema.columns where table_name = 'tcg_products' and column_name = 'origen') as columna_origen;
