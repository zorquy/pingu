-- 1745: LOS ÁLBUMES DE UNA TIENDA.
-- Muchas tiendas venden sus singles en álbumes. Aquí los montan con las cartas de su stock: cada hueco apunta a una LÍNEA
-- del stock, no a una carta. Por eso no hay que tocar ninguna función de venta: al quedarse la línea a cero el hueco está
-- vacío, y al deshacer la venta la carta vuelve sola a su sitio. Tres copias iguales son una línea y un hueco.
-- Una línea está en un solo álbum (la carta de verdad también). Se puede ejecutar dos veces sin problema.

create table if not exists public.tienda_albumes (
  id uuid primary key default gen_random_uuid(),
  tienda_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  nombre text not null,
  rejilla text not null default '3x3',
  paginas integer not null default 10,
  tapa text not null default 'azul',
  portada uuid references public.tienda_stock (id) on delete set null,
  visible boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint tienda_albumes_nombre check (char_length(btrim(nombre)) between 1 and 80),
  constraint tienda_albumes_rejilla check (rejilla in ('2x2', '3x3', '3x4', '4x4')),
  constraint tienda_albumes_paginas check (paginas between 1 and 120),
  constraint tienda_albumes_tapa check (char_length(tapa) <= 20)
);
create index if not exists tienda_albumes_tienda_idx on public.tienda_albumes (tienda_id, created_at);

create table if not exists public.tienda_album_huecos (
  stock_id uuid primary key references public.tienda_stock (id) on delete cascade,
  album_id uuid not null references public.tienda_albumes (id) on delete cascade,
  tienda_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  posicion integer not null,
  constraint tienda_album_huecos_posicion check (posicion between 0 and 1919),
  constraint tienda_album_huecos_sitio unique (album_id, posicion) deferrable initially immediate
);
create index if not exists tienda_album_huecos_tienda_idx on public.tienda_album_huecos (tienda_id);

alter table public.tienda_albumes enable row level security;
alter table public.tienda_album_huecos enable row level security;
drop policy if exists tienda_albumes_suyos on public.tienda_albumes;
create policy tienda_albumes_suyos on public.tienda_albumes for all to authenticated
  using (tienda_id = auth.uid()) with check (tienda_id = auth.uid() and public.soy_tienda());
drop policy if exists tienda_album_huecos_suyos on public.tienda_album_huecos;
create policy tienda_album_huecos_suyos on public.tienda_album_huecos for select to authenticated using (tienda_id = auth.uid());
drop policy if exists tienda_album_huecos_quitar on public.tienda_album_huecos;
create policy tienda_album_huecos_quitar on public.tienda_album_huecos for delete to authenticated using (tienda_id = auth.uid());
revoke all on public.tienda_albumes from anon, authenticated;
revoke all on public.tienda_album_huecos from anon, authenticated;
grant select, insert, update, delete on public.tienda_albumes to authenticated;
-- Meter y mover va por sus funciones (hay que mirar qué hueco está libre); sacar una carta, a pelo.
grant select, delete on public.tienda_album_huecos to authenticated;

create or replace function public.tienda_album_por_pagina(p_rejilla text) returns integer
    language sql immutable
    as $$ select case p_rejilla when '2x2' then 4 when '3x4' then 12 when '4x4' then 16 else 9 end $$;

-- Una línea ocupa su hueco mientras le quede una copia o la tenga alguien reservada.
create or replace function public.tienda_linea_ocupa(p_stock uuid, p_unidades integer) returns boolean
    language sql stable security definer
    set search_path to 'public'
    as $$ select p_unidades > 0 or exists (select 1 from tienda_reservas r where r.stock_id = p_stock) $$;
revoke all on function public.tienda_linea_ocupa(uuid, integer) from public, anon, authenticated;

-- La estantería: cada álbum con lo que lleva, y los «Dónde está» que se pueden convertir en álbum.
create or replace function public.tienda_albumes_lista() returns jsonb
    language plpgsql stable security definer
    set search_path to 'public'
    as $$
declare
  v_uid uuid := auth.uid();
  v_res jsonb;
begin
  if v_uid is null or not soy_tienda() then
    raise exception 'Solo una cuenta de tienda tiene álbumes de tienda.' using errcode = '42501';
  end if;
  with huecos as (
    select h.album_id, h.posicion, s.id as stock_id, s.card_id, s.market, s.unidades,
      public.tienda_linea_ocupa(s.id, s.unidades) as ocupa,
      public.tienda_precio_de(s.precio, s.oferta_precio, s.oferta_hasta) as precio
    from tienda_album_huecos h join tienda_stock s on s.id = h.stock_id
    where h.tienda_id = v_uid
  ),
  sueltas as (
    select s.id, nullif(btrim(s.ubicacion), '') as sitio
    from tienda_stock s
    where s.tienda_id = v_uid and s.card_id is not null and s.unidades > 0
      and not exists (select 1 from tienda_album_huecos h where h.stock_id = s.id)
  )
  select jsonb_build_object(
    'albumes', coalesce((select jsonb_agg(jsonb_build_object(
        'id', a.id, 'nombre', a.nombre, 'rejilla', a.rejilla, 'paginas', a.paginas, 'tapa', a.tapa, 'portada', a.portada,
        'visible', a.visible, 'created_at', a.created_at,
        'cartas', (select count(*) from huecos h where h.album_id = a.id and h.ocupa),
        'copias', (select coalesce(sum(h.unidades), 0) from huecos h where h.album_id = a.id),
        'vendidas', (select count(*) from huecos h where h.album_id = a.id and not h.ocupa),
        'valor', (select coalesce(sum(h.precio * h.unidades), 0) from huecos h where h.album_id = a.id),
        'ultima', (select max(h.posicion) from huecos h where h.album_id = a.id),
        'muestra', coalesce((select jsonb_agg(jsonb_build_object('stock_id', m.stock_id, 'card_id', m.card_id, 'market', m.market) order by m.puesto)
          from (select h.stock_id, h.card_id, h.market, row_number() over (order by (h.stock_id = a.portada) desc nulls last, h.posicion) as puesto
            from huecos h where h.album_id = a.id and h.ocupa) m where m.puesto <= 4), '[]'::jsonb)
      ) order by a.created_at, a.id) from tienda_albumes a where a.tienda_id = v_uid), '[]'::jsonb),
    'sueltas', (select count(*) from sueltas),
    'sitios', coalesce((select jsonb_agg(jsonb_build_object('sitio', x.sitio, 'cartas', x.n) order by x.n desc, x.sitio)
      from (select sitio, count(*) as n from sueltas where sitio is not null group by sitio order by count(*) desc, sitio limit 30) x), '[]'::jsonb)
  ) into v_res;
  return v_res;
end;
$$;

-- Un álbum abierto, para la tienda. El hueco de lo vendido recuerda cuándo y a cuánto.
create or replace function public.tienda_album_abrir(p_album uuid) returns jsonb
    language sql stable security definer
    set search_path to 'public'
    as $$
  select jsonb_build_object(
    'id', a.id, 'nombre', a.nombre, 'rejilla', a.rejilla, 'paginas', a.paginas, 'tapa', a.tapa, 'portada', a.portada,
    'visible', a.visible,
    'huecos', coalesce((select jsonb_agg(jsonb_build_object(
        'posicion', h.posicion, 'id', s.id, 'card_id', s.card_id, 'market', s.market, 'idioma', s.idioma, 'estado', s.estado,
        'variante', s.variante, 'gradeo', s.gradeo, 'unidades', s.unidades, 'visible', s.visible, 'por_poner', s.por_poner,
        'precio', public.tienda_precio_de(s.precio, s.oferta_precio, s.oferta_hasta),
        'nombre', coalesce(c.name_es, c.name), 'numero', c.local_id, 'set_id', c.set_id,
        'reservadas', (select coalesce(sum(r.unidades), 0) from tienda_reservas r where r.stock_id = s.id),
        'vendida', case when not public.tienda_linea_ocupa(s.id, s.unidades) then (
          select jsonb_build_object('el', v.vendida_el, 'precio', v.precio) from tienda_ventas v
          where v.stock_id = s.id and v.tienda_id = a.tienda_id order by v.vendida_el desc limit 1) end
      ) order by h.posicion)
      from tienda_album_huecos h
      join tienda_stock s on s.id = h.stock_id
      left join tcg_cards c on c.id = s.card_id and c.market = s.market
      where h.album_id = a.id), '[]'::jsonb)
  )
  from tienda_albumes a where a.id = p_album and a.tienda_id = auth.uid()
$$;

-- Lo que se puede meter: las cartas del stock, por defecto las que no están en ningún álbum.
create or replace function public.tienda_album_candidatas(p_q text default null, p_todas boolean default false, p_orden text default 'recientes', p_desde integer default 0, p_cuantas integer default 60) returns jsonb
    language sql stable security definer
    set search_path to 'public'
    as $$
  with base as (
    select s.id, s.card_id, s.market, s.idioma, s.estado, s.variante, s.gradeo, s.unidades, s.ubicacion, s.entro_el,
      public.tienda_precio_de(s.precio, s.oferta_precio, s.oferta_hasta) as precio,
      coalesce(c.name_es, c.name) as nombre, c.local_id as numero, c.set_id, a.nombre as album,
      lower(coalesce(c.name_search, '') || ' ' || coalesce(s.ubicacion, '')) as texto
    from tienda_stock s
    left join tcg_cards c on c.id = s.card_id and c.market = s.market
    left join tienda_album_huecos h on h.stock_id = s.id
    left join tienda_albumes a on a.id = h.album_id
    where s.tienda_id = auth.uid() and s.card_id is not null and s.unidades > 0
      and (coalesce(p_todas, false) or h.stock_id is null)
  ),
  filtrada as (
    select b.*, row_number() over (order by
        case when p_orden = 'precio' then b.precio end desc nulls last,
        case when p_orden = 'nombre' then b.nombre end asc nulls last,
        case when p_orden = 'numero' then b.set_id end asc nulls last,
        case when p_orden = 'numero' then nullif(substring(b.numero from '[0-9]+'), '')::bigint end asc nulls last,
        b.entro_el desc, b.id) as puesto
    from base b
    where coalesce(btrim(p_q), '') = '' or not exists (
      select 1 from unnest(regexp_split_to_array(lower(btrim(p_q)), '\s+')) palabra
      where palabra <> '' and position(palabra in b.texto) = 0 and lower(coalesce(b.numero, '')) <> palabra)
  )
  select jsonb_build_object(
    'total', (select count(*) from filtrada),
    'filas', coalesce((select jsonb_agg(jsonb_build_object(
        'id', f.id, 'card_id', f.card_id, 'market', f.market, 'idioma', f.idioma, 'estado', f.estado, 'variante', f.variante,
        'gradeo', f.gradeo, 'unidades', f.unidades, 'precio', f.precio, 'nombre', f.nombre, 'numero', f.numero, 'set_id', f.set_id,
        'ubicacion', f.ubicacion, 'album', f.album) order by f.puesto)
      from filtrada f
      where f.puesto > greatest(coalesce(p_desde, 0), 0)
        and f.puesto <= greatest(coalesce(p_desde, 0), 0) + least(greatest(coalesce(p_cuantas, 60), 1), 300)), '[]'::jsonb))
$$;

-- Meter cartas, en el orden en que llegan. Sin posiciones van a los huecos libres (o desde una página nueva); con ellas,
-- cada una a la suya. La que ya estuviera en otro sitio se mueve. El hueco de una vendida cuenta como libre.
create or replace function public.tienda_album_meter(p_album uuid, p_stock uuid[], p_pagina_nueva boolean default false, p_posiciones integer[] default null) returns jsonb
    language plpgsql security definer
    set search_path to 'public'
    as $$
declare
  v_uid uuid := auth.uid();
  v_album tienda_albumes%rowtype;
  v_por integer;
  v_stock uuid;
  v_pos integer := 0;
  v_primera integer;
  v_metidas integer := 0;
  v_max integer := -1;
  i integer := 0;
begin
  select * into v_album from tienda_albumes where id = p_album and tienda_id = v_uid for update;
  if not found or not soy_tienda() then
    raise exception 'Ese álbum ya no está.' using errcode = 'P0002';
  end if;
  if coalesce(cardinality(p_stock), 0) = 0 then
    raise exception 'Elige alguna carta.' using errcode = '22023';
  end if;
  if cardinality(p_stock) > 1920 then
    raise exception 'Son demasiadas cartas de una vez.' using errcode = '22023';
  end if;
  if p_posiciones is not null and cardinality(p_posiciones) <> cardinality(p_stock) then
    raise exception 'Falta el hueco de alguna carta.' using errcode = '22023';
  end if;
  if (select count(*) from tienda_stock s where s.id = any(p_stock) and s.tienda_id = v_uid and s.card_id is not null)
     <> (select count(distinct x) from unnest(p_stock) x) then
    raise exception 'Alguna de esas cartas ya no está en tu stock.' using errcode = 'P0002';
  end if;
  v_por := public.tienda_album_por_pagina(v_album.rejilla);

  -- Las que se recolocan sueltan antes su hueco: así no se estorban entre ellas.
  delete from tienda_album_huecos where tienda_id = v_uid and stock_id = any(p_stock);

  if p_posiciones is null and p_pagina_nueva then
    select coalesce(max(h.posicion) / v_por + 1, 0) * v_por into v_pos
      from tienda_album_huecos h join tienda_stock s on s.id = h.stock_id
      where h.album_id = p_album and public.tienda_linea_ocupa(s.id, s.unidades);
  end if;

  foreach v_stock in array p_stock loop
    i := i + 1;
    continue when exists (select 1 from tienda_album_huecos h where h.stock_id = v_stock);
    if p_posiciones is not null then
      v_pos := p_posiciones[i];
      if v_pos is null or v_pos < 0 then
        raise exception 'Ese hueco no existe.' using errcode = '22023';
      end if;
      if exists (select 1 from tienda_album_huecos h join tienda_stock s on s.id = h.stock_id
                 where h.album_id = p_album and h.posicion = v_pos and public.tienda_linea_ocupa(s.id, s.unidades)) then
        raise exception 'Ese hueco ya tiene una carta.' using errcode = '22023';
      end if;
    else
      while exists (select 1 from tienda_album_huecos h join tienda_stock s on s.id = h.stock_id
                    where h.album_id = p_album and h.posicion = v_pos and public.tienda_linea_ocupa(s.id, s.unidades)) loop
        v_pos := v_pos + 1;
      end loop;
    end if;
    if v_pos >= 120 * v_por then
      raise exception 'El álbum está lleno: no cabe más de 120 páginas.' using errcode = '22023';
    end if;
    delete from tienda_album_huecos where album_id = p_album and posicion = v_pos;
    insert into tienda_album_huecos (stock_id, album_id, tienda_id, posicion) values (v_stock, p_album, v_uid, v_pos);
    v_primera := least(coalesce(v_primera, v_pos), v_pos);
    v_max := greatest(v_max, v_pos);
    v_metidas := v_metidas + 1;
    v_pos := v_pos + 1;
  end loop;

  update tienda_albumes set paginas = greatest(paginas, v_max / v_por + 1), updated_at = now() where id = p_album;
  return jsonb_build_object('metidas', v_metidas, 'primera', v_primera, 'paginas', greatest(v_album.paginas, v_max / v_por + 1));
end;
$$;

-- Cambiar una carta de hueco: si el otro está ocupado, se intercambian.
create or replace function public.tienda_album_mover(p_album uuid, p_de integer, p_a integer) returns boolean
    language plpgsql security definer
    set search_path to 'public'
    as $$
declare
  v_album tienda_albumes%rowtype;
begin
  select * into v_album from tienda_albumes where id = p_album and tienda_id = auth.uid() for update;
  if not found then
    raise exception 'Ese álbum ya no está.' using errcode = 'P0002';
  end if;
  if p_de is null or p_a is null or p_a < 0 or p_a >= v_album.paginas * public.tienda_album_por_pagina(v_album.rejilla) then
    raise exception 'Ese hueco no existe.' using errcode = '22023';
  end if;
  if p_de = p_a then return true; end if;
  set constraints tienda_album_huecos_sitio deferred;
  update tienda_album_huecos set posicion = case when posicion = p_de then p_a else p_de end
    where album_id = p_album and posicion in (p_de, p_a);
  set constraints tienda_album_huecos_sitio immediate;
  update tienda_albumes set updated_at = now() where id = p_album;
  return true;
end;
$$;

-- Dónde está cada carta que se acaba de vender, para ir a sacarla.
create or replace function public.tienda_album_sitios(p_stock uuid[]) returns jsonb
    language sql stable security definer
    set search_path to 'public'
    as $$
  select coalesce(jsonb_agg(jsonb_build_object('stock_id', h.stock_id, 'album_id', a.id, 'album', a.nombre, 'tapa', a.tapa,
      'rejilla', a.rejilla, 'posicion', h.posicion, 'card_id', s.card_id, 'market', s.market, 'idioma', s.idioma, 'quedan', s.unidades,
      'nombre', coalesce(c.name_es, c.name), 'numero', c.local_id) order by a.nombre, h.posicion), '[]'::jsonb)
  from tienda_album_huecos h
  join tienda_albumes a on a.id = h.album_id
  join tienda_stock s on s.id = h.stock_id
  left join tcg_cards c on c.id = s.card_id and c.market = s.market
  where h.tienda_id = auth.uid() and h.stock_id = any(p_stock)
$$;

-- Los álbumes que enseña una tienda en su escaparate.
create or replace function public.tienda_albumes_publicos(p_tienda uuid) returns jsonb
    language sql stable security definer
    set search_path to 'public'
    as $$
  with h as (
    select h.album_id, s.card_id, s.market, row_number() over (partition by h.album_id order by (s.id = a.portada) desc nulls last, h.posicion) as puesto
    from tienda_albumes a
    join tienda_album_huecos h on h.album_id = a.id
    join tienda_stock s on s.id = h.stock_id and s.visible and s.unidades > 0
    where a.tienda_id = p_tienda and a.visible and public.tienda_publica(p_tienda)
      and exists (select 1 from user_profiles u where u.id = p_tienda and u.tipo = 'tienda' and not coalesce(u.is_banned, false))
  )
  select coalesce(jsonb_agg(jsonb_build_object('id', a.id, 'nombre', a.nombre, 'tapa', a.tapa, 'rejilla', a.rejilla,
      'cartas', (select count(*) from h where h.album_id = a.id),
      'muestra', (select jsonb_agg(jsonb_build_object('card_id', h.card_id, 'market', h.market) order by h.puesto) from h where h.album_id = a.id and h.puesto <= 4)
    ) order by a.created_at, a.id), '[]'::jsonb)
  from tienda_albumes a where a.tienda_id = p_tienda and exists (select 1 from h where h.album_id = a.id)
$$;

-- Un álbum para quien lo hojea. Las reglas son las del escaparate: nunca el coste ni lo oculto, y sin precios si la tienda
-- no los enseña. Lo vendido hoy se dice; lo de antes es un hueco vacío.
create or replace function public.tienda_album_ver(p_album uuid) returns jsonb
    language plpgsql stable security definer
    set search_path to 'public'
    as $$
declare
  v_album tienda_albumes%rowtype;
  v_precios boolean;
begin
  select * into v_album from tienda_albumes where id = p_album;
  if not found
    or (not v_album.visible and v_album.tienda_id is distinct from auth.uid())
    or not public.tienda_publica(v_album.tienda_id)
    or not exists (select 1 from user_profiles where id = v_album.tienda_id and tipo = 'tienda' and not coalesce(is_banned, false)) then
    return null;
  end if;
  v_precios := coalesce((select precio_visible from tiendas where user_id = v_album.tienda_id), true);
  return (
    with h as (
      select h.posicion, s.id, s.card_id, s.market, s.idioma, s.estado, s.variante, s.gradeo, s.unidades,
        public.tienda_precio_de(s.precio, s.oferta_precio, s.oferta_hasta) as precio,
        (v_precios and s.oferta_precio is not null and (s.oferta_hasta is null or s.oferta_hasta > now())) as en_oferta,
        s.precio as precio_lista, s.oferta_hasta, coalesce(c.name_es, c.name) as nombre, c.local_id as numero, c.set_id,
        exists (select 1 from tienda_reservas r where r.stock_id = s.id) as con_reserva,
        exists (select 1 from tienda_ventas v where v.stock_id = s.id
          and (v.vendida_el at time zone 'Europe/Madrid')::date = (now() at time zone 'Europe/Madrid')::date) as hoy,
        (auth.uid() is not null and exists (
          select 1 from user_wants w
          where w.user_id = auth.uid() and w.card_id = s.card_id
            and (w.idioma is null or w.idioma = s.idioma)
            and (w.variante is null or w.variante = s.variante))) as de_tu_lista
      from tienda_album_huecos h
      join tienda_stock s on s.id = h.stock_id and s.visible
      left join tcg_cards c on c.id = s.card_id and c.market = s.market
      where h.album_id = v_album.id
    )
    select jsonb_build_object(
      'id', v_album.id, 'tienda_id', v_album.tienda_id, 'nombre', v_album.nombre, 'rejilla', v_album.rejilla, 'tapa', v_album.tapa,
      'paginas', v_album.paginas, 'visible', v_album.visible, 'precios', v_precios,
      'cartas', (select count(*) from h where unidades > 0),
      'de_tu_lista', (select count(*) from h where unidades > 0 and de_tu_lista),
      'huecos', coalesce((select jsonb_agg(
          case when unidades > 0 then jsonb_build_object(
              'posicion', posicion, 'id', id, 'card_id', card_id, 'market', market, 'idioma', idioma, 'estado', estado, 'variante', variante,
              'gradeo', gradeo, 'unidades', unidades, 'nombre', nombre, 'numero', numero, 'set_id', set_id,
              'precio', case when v_precios then precio end, 'precio_antes', case when en_oferta then precio_lista end,
              'oferta_hasta', case when en_oferta then oferta_hasta end, 'de_tu_lista', de_tu_lista)
            else jsonb_build_object('posicion', posicion, 'card_id', card_id, 'market', market, 'idioma', idioma, 'nombre', nombre,
              'pasa', case when con_reserva then 'reservada' else 'vendida' end) end
          order by posicion)
        from h where unidades > 0 or con_reserva or hoy), '[]'::jsonb))
  );
end;
$$;

revoke all on function public.tienda_albumes_lista() from public, anon;
revoke all on function public.tienda_album_abrir(uuid) from public, anon;
revoke all on function public.tienda_album_candidatas(text, boolean, text, integer, integer) from public, anon;
revoke all on function public.tienda_album_meter(uuid, uuid[], boolean, integer[]) from public, anon;
revoke all on function public.tienda_album_mover(uuid, integer, integer) from public, anon;
revoke all on function public.tienda_album_sitios(uuid[]) from public, anon;
grant execute on function public.tienda_albumes_lista() to authenticated;
grant execute on function public.tienda_album_abrir(uuid) to authenticated;
grant execute on function public.tienda_album_candidatas(text, boolean, text, integer, integer) to authenticated;
grant execute on function public.tienda_album_meter(uuid, uuid[], boolean, integer[]) to authenticated;
grant execute on function public.tienda_album_mover(uuid, integer, integer) to authenticated;
grant execute on function public.tienda_album_sitios(uuid[]) to authenticated;
grant execute on function public.tienda_albumes_publicos(uuid) to anon, authenticated;
grant execute on function public.tienda_album_ver(uuid) to anon, authenticated;

notify pgrst, 'reload schema';

-- Tienen que salir dos «true»: las tablas están y nadie sin cuenta puede leerlas a pelo.
select (to_regclass('public.tienda_albumes') is not null and to_regclass('public.tienda_album_huecos') is not null) as tablas,
       (not has_table_privilege('anon', 'public.tienda_albumes', 'select') and has_function_privilege('anon', 'public.tienda_album_ver(uuid)', 'execute')) as permisos;
