-- 1693: VARIAS CARTAS EN UN PEDIDO A UNA TIENDA.
-- Hasta ahora cada carta era una compra con su envío. Un pedido es una oferta (`tienda_ofertas`) con varias líneas
-- (`tienda_oferta_lineas`): un solo total, un solo envío, un solo pago y, al cerrarla, una sola venta.
-- Las compras de una carta que ya haya siguen igual. Se puede ejecutar dos veces sin problema.

alter table public.tienda_ofertas add column if not exists cartas integer;
comment on column public.tienda_ofertas.cartas is 'Solo en un pedido (1693): cuántas unidades suman sus líneas. Vacío en una compra de una carta.';

create table if not exists public.tienda_oferta_lineas (
  id uuid primary key default gen_random_uuid(),
  oferta_id uuid not null references public.tienda_ofertas (id) on delete cascade,
  orden integer not null default 0,
  stock_id uuid references public.tienda_stock (id) on delete set null,
  card_id text,
  market text,
  product_id bigint,
  idioma text,
  estado_carta text,
  variante text,
  gradeo text,
  unidades integer not null default 1,
  precio_tienda numeric(10,2) not null,
  precio numeric(10,2),
  reserva_id uuid references public.tienda_reservas (id) on delete set null,
  quitada boolean not null default false,
  constraint tienda_oferta_lineas_unidades check (unidades between 1 and 99),
  constraint tienda_oferta_lineas_precio check (precio_tienda >= 0)
);
create index if not exists tienda_oferta_lineas_oferta_idx on public.tienda_oferta_lineas (oferta_id, orden);
create index if not exists tienda_oferta_lineas_stock_idx on public.tienda_oferta_lineas (stock_id);
alter table public.tienda_oferta_lineas enable row level security;
drop policy if exists tienda_oferta_lineas_las_suyas on public.tienda_oferta_lineas;
create policy tienda_oferta_lineas_las_suyas on public.tienda_oferta_lineas for select to authenticated
  using (exists (select 1 from public.tienda_ofertas o where o.id = oferta_id and (o.tienda_id = auth.uid() or o.comprador_id = auth.uid())));
revoke all on public.tienda_oferta_lineas from anon, authenticated;
grant select on public.tienda_oferta_lineas to authenticated;

-- Las líneas de un pedido para quien las mira: el coste, solo a la tienda.
create or replace function public.tienda_pedido_lineas(p_oferta uuid, p_con_coste boolean) returns jsonb
    language sql stable security definer
    set search_path to 'public'
    as $$
  select jsonb_agg(jsonb_build_object(
      'id', l.id, 'stock_id', l.stock_id, 'card_id', l.card_id, 'market', l.market, 'product_id', l.product_id,
      'idioma', l.idioma, 'estado', l.estado_carta, 'variante', l.variante, 'gradeo', l.gradeo, 'unidades', l.unidades,
      'precio_tienda', l.precio_tienda, 'precio', l.precio, 'quitada', l.quitada,
      'nombre', coalesce(c.name_es, c.name, pr.name),
      'quedan', coalesce(s.unidades, 0),
      'coste', case when p_con_coste then s.coste end
    ) order by l.orden, l.id)
  from tienda_oferta_lineas l
  left join tienda_stock s on s.id = l.stock_id
  left join tcg_cards c on c.id = l.card_id and c.market = coalesce(l.market, 'WEST')
  left join tcg_products pr on pr.id = l.product_id
  where l.oferta_id = p_oferta
$$;
revoke all on function public.tienda_pedido_lineas(uuid, boolean) from public, anon, authenticated;

-- `pedidos`: la web y la app solo enseñan el «+» si la base sabe de pedidos.
create or replace function public.tienda_condiciones(p_tienda uuid) returns jsonb
    language sql stable security definer
    set search_path to 'public'
    as $$
  select jsonb_build_object(
    'pagos', coalesce((select to_jsonb(c.pagos) from tienda_cobros c where c.tienda_id = p_tienda), '["bizum","paypal","efectivo"]'::jsonb),
    'minimo', (select c.minimo from tienda_cobros c where c.tienda_id = p_tienda),
    'pedidos', true
  )
$$;

-- Quien la tiene en un pedido ve sus fotos, como quien tiene una oferta por ella.
create or replace function public.tienda_foto_se_ve(p_stock uuid) returns boolean
    language sql stable security definer
    set search_path to 'public'
    as $$
  select exists (
      select 1 from tienda_stock s
      where s.id = p_stock and (s.tienda_id = auth.uid() or (s.visible and s.unidades > 0))
    )
    or exists (select 1 from tienda_fotos_pedidas f where f.stock_id = p_stock and f.comprador_id = auth.uid())
    or exists (select 1 from tienda_ofertas o where o.stock_id = p_stock and o.comprador_id = auth.uid())
    or exists (select 1 from tienda_oferta_lineas l join tienda_ofertas o on o.id = l.oferta_id where l.stock_id = p_stock and o.comprador_id = auth.uid());
$$;

-- MANDAR UN PEDIDO. `p_lineas`: [{ "stock": uuid, "unidades": n }]. `p_total`: lo que ofrece por todas las cartas, sin el
-- envío; vacío (o más) es al precio de la tienda. `p_oferta`: el suyo que aún está sin contestar, para cambiarlo entero.
create or replace function public.tienda_pedido_enviar(p_tienda uuid, p_lineas jsonb, p_envio text, p_pago text, p_total numeric default null, p_oferta uuid default null) returns jsonb
    language plpgsql security definer
    set search_path to 'public'
    as $$
declare
  v_uid uuid := auth.uid();
  v_cond jsonb;
  v_minimo int;
  v_envio text := coalesce(p_envio, 'mano');
  v_tipo text;
  v_coste_envio numeric := 0;
  v_suma numeric := 0;
  v_total numeric;
  v_n int := 0;
  v_l record;
  v_s tienda_stock%rowtype;
  v_pide numeric;
  v_o tienda_ofertas%rowtype;
  v_primera tienda_stock%rowtype;
  v_que text;
  v_orden int := 0;
  v_filas jsonb := '[]'::jsonb;
begin
  if v_uid is null then
    raise exception 'Entra con tu cuenta para comprar.' using errcode = '42501';
  end if;
  if soy_tienda() then
    raise exception 'Una cuenta de tienda no compra a otras tiendas.' using errcode = '42501';
  end if;
  if p_tienda = v_uid or not public.tienda_publica(p_tienda) then
    raise exception 'Esa tienda no está.' using errcode = 'P0002';
  end if;
  if p_lineas is null or jsonb_typeof(p_lineas) <> 'array' or jsonb_array_length(p_lineas) = 0 then
    raise exception 'Mete alguna carta en el pedido.' using errcode = '22023';
  end if;
  if jsonb_array_length(p_lineas) > 60 then
    raise exception 'Como mucho, 60 cartas distintas en un pedido.' using errcode = '22023';
  end if;
  if v_envio not in ('mano', 'correo') then
    raise exception 'Elige en mano o por correo.' using errcode = '22023';
  end if;
  v_cond := public.tienda_condiciones(p_tienda);
  if p_pago is null or not (v_cond->'pagos') ? p_pago then
    raise exception 'Esta tienda no cobra así.' using errcode = '22023';
  end if;
  if p_pago = 'efectivo' and v_envio <> 'mano' then
    raise exception 'En efectivo, solo en mano.' using errcode = '22023';
  end if;
  if p_oferta is not null then
    select * into v_o from tienda_ofertas where id = p_oferta and comprador_id = v_uid and tienda_id = p_tienda and cartas is not null for update;
    if not found or v_o.estado <> 'abierta' then
      raise exception 'Ese pedido ya no se puede cambiar.' using errcode = '22023';
    end if;
  elsif (select count(*) from tienda_ofertas where comprador_id = v_uid and tienda_id = p_tienda and estado = 'abierta' and cartas is not null) >= 5 then
    raise exception 'Ya tienes cinco pedidos esperando a esta tienda.' using errcode = '22023';
  end if;

  -- Cada carta, con lo que pide la tienda AHORA: el precio no lo dice quien compra.
  for v_l in
    select x.stock, sum(x.unidades)::int as unidades, min(x.i) as i
    from (
      select (e.v->>'stock')::uuid as stock, greatest(1, coalesce((e.v->>'unidades')::int, 1)) as unidades, e.i
      from jsonb_array_elements(p_lineas) with ordinality e(v, i)
    ) x
    group by x.stock order by min(x.i)
  loop
    select * into v_s from tienda_stock where id = v_l.stock and tienda_id = p_tienda;
    if not found or not v_s.visible or v_s.unidades < 1 then
      raise exception 'Una de las cartas ya no está en la tienda. Quítala del pedido.' using errcode = 'P0002', detail = coalesce(v_l.stock::text, '');
    end if;
    if v_l.unidades > v_s.unidades or v_l.unidades > 99 then
      raise exception 'De una de las cartas solo quedan %.', v_s.unidades using errcode = '22023', detail = v_s.id::text;
    end if;
    v_pide := public.tienda_precio_de(v_s.precio, v_s.oferta_precio, v_s.oferta_hasta);
    if v_pide is null or v_pide <= 0 or not coalesce((select t.precio_visible from tiendas t where t.user_id = p_tienda), true) then
      raise exception 'Una de las cartas no tiene precio: pregunta a la tienda.' using errcode = '22023', detail = v_s.id::text;
    end if;
    if v_orden = 0 then v_primera := v_s; end if;
    v_filas := v_filas || jsonb_build_array(jsonb_build_object('orden', v_orden, 'stock_id', v_s.id, 'card_id', v_s.card_id, 'market', v_s.market, 'product_id', v_s.product_id,
      'idioma', v_s.idioma, 'estado_carta', v_s.estado, 'variante', v_s.variante, 'gradeo', v_s.gradeo, 'unidades', v_l.unidades, 'precio_tienda', v_pide));
    v_orden := v_orden + 1;
    v_n := v_n + v_l.unidades;
    v_suma := v_suma + v_pide * v_l.unidades;
  end loop;

  v_total := least(coalesce(round(p_total, 2), v_suma), v_suma);
  if v_total <= 0 then
    raise exception 'Pon cuánto ofreces.' using errcode = '22023';
  end if;
  v_minimo := nullif(v_cond->>'minimo', '')::int;
  if v_minimo is not null and v_total < round(v_suma * v_minimo / 100.0, 2) then
    raise exception 'Esta tienda no mira ofertas por debajo de % €.', to_char(round(v_suma * v_minimo / 100.0, 2), 'FM999990.00') using errcode = '22023';
  end if;
  if v_envio = 'correo' then
    select t.tipo, t.precio into v_tipo, v_coste_envio from public.cambio_envio_tarifa(v_total, v_n) t;
  end if;
  v_que := case when v_total >= v_suma then 'pide' else 'ofrece' end;

  if p_oferta is not null then
    delete from tienda_oferta_lineas where oferta_id = v_o.id;
    update tienda_ofertas set card_id = v_primera.card_id, market = v_primera.market, product_id = v_primera.product_id, idioma = v_primera.idioma,
      estado_carta = v_primera.estado, variante = v_primera.variante, gradeo = v_primera.gradeo,
      cartas = v_n, precio_tienda = v_suma, precio = v_total, envio = v_envio, envio_tipo = v_tipo, envio_precio = coalesce(v_coste_envio, 0), pago = p_pago,
      turno = 'tienda', caduca_at = now() + interval '48 hours', updated_at = now(),
      pasos = public.tienda_oferta_con_paso(pasos, 'comprador', v_que, v_total)
    where id = v_o.id returning * into v_o;
  else
    insert into tienda_ofertas (tienda_id, comprador_id, stock_id, card_id, market, product_id, idioma, estado_carta, variante, gradeo, unidades, cartas,
      precio_tienda, precio, turno, pasos, envio, envio_tipo, envio_precio, pago, caduca_at)
    values (p_tienda, v_uid, null, v_primera.card_id, v_primera.market, v_primera.product_id, v_primera.idioma, v_primera.estado, v_primera.variante, v_primera.gradeo, 1, v_n,
      v_suma, v_total, 'tienda', public.tienda_oferta_con_paso('[]'::jsonb, 'comprador', v_que, v_total), v_envio, v_tipo, coalesce(v_coste_envio, 0), p_pago,
      now() + interval '48 hours')
    returning * into v_o;
  end if;
  insert into tienda_oferta_lineas (oferta_id, orden, stock_id, card_id, market, product_id, idioma, estado_carta, variante, gradeo, unidades, precio_tienda)
  select v_o.id, r.orden, r.stock_id, r.card_id, r.market, r.product_id, r.idioma, r.estado_carta, r.variante, r.gradeo, r.unidades, r.precio_tienda
  from jsonb_to_recordset(v_filas) as r(orden int, stock_id uuid, card_id text, market text, product_id bigint, idioma text, estado_carta text, variante text, gradeo text, unidades int, precio_tienda numeric);

  perform public.tienda_oferta_avisar(v_o.id, v_uid, p_tienda, case when p_oferta is null then 'oferta_nueva' else 'oferta_otra' end,
    case when p_oferta is not null then 'Han cambiado su pedido' when v_n = 1 then 'Te piden una carta' else 'Te piden ' || v_n || ' cartas' end,
    case when v_que = 'pide' then case when v_n = 1 then 'Te la compro a tu precio: ' else 'Te compro ' || v_n || ' cartas a tu precio: ' end
         else 'Te ofrezco por ' || case when v_n = 1 then 'ella ' else 'las ' || v_n || ' ' end end || to_char(v_total, 'FM999990.00') || ' €.');
  return jsonb_build_object('id', v_o.id, 'precio', v_o.precio, 'cartas', v_n, 'que', v_que, 'envio_precio', v_o.envio_precio);
end;
$$;
revoke all on function public.tienda_pedido_enviar(uuid, jsonb, text, text, numeric, uuid) from public, anon;
grant execute on function public.tienda_pedido_enviar(uuid, jsonb, text, text, numeric, uuid) to authenticated;

-- «YA NO TENGO UNA»: la tienda la quita, el total baja en lo que valía y contesta quien compra.
create or replace function public.tienda_pedido_quitar(p_oferta uuid, p_lineas uuid[]) returns jsonb
    language plpgsql security definer
    set search_path to 'public'
    as $$
declare
  v_uid uuid := auth.uid();
  v_o tienda_ofertas%rowtype;
  v_suma numeric;
  v_n int;
  v_precio numeric;
  v_tipo text;
  v_envio numeric := 0;
  v_nombres text;
begin
  if v_uid is null or not soy_tienda() then
    raise exception 'Solo la tienda.' using errcode = '42501';
  end if;
  select * into v_o from tienda_ofertas where id = p_oferta and tienda_id = v_uid and cartas is not null for update;
  if not found then
    raise exception 'Ese pedido no existe.' using errcode = 'P0002';
  end if;
  if v_o.estado <> 'abierta' or v_o.turno <> 'tienda' or v_o.caduca_at <= now() then
    raise exception 'Ahora no se puede cambiar ese pedido.' using errcode = '22023';
  end if;
  select string_agg(coalesce(c.name_es, c.name, pr.name, 'una carta'), ', ' order by l.orden) into v_nombres
  from tienda_oferta_lineas l
  left join tcg_cards c on c.id = l.card_id and c.market = coalesce(l.market, 'WEST')
  left join tcg_products pr on pr.id = l.product_id
  where l.oferta_id = v_o.id and l.id = any (p_lineas) and not l.quitada;
  if v_nombres is null then
    raise exception 'Elige cuál no tienes.' using errcode = '22023';
  end if;
  select sum(precio_tienda * unidades), sum(unidades)::int into v_suma, v_n from tienda_oferta_lineas
  where oferta_id = v_o.id and not quitada and not (id = any (p_lineas));
  if v_n is null then
    raise exception 'Si no tienes ninguna, rechaza el pedido.' using errcode = '22023';
  end if;
  update tienda_oferta_lineas set quitada = true where oferta_id = v_o.id and id = any (p_lineas);
  v_precio := case when v_o.precio >= v_o.precio_tienda then v_suma else greatest(0.01, round(v_o.precio * v_suma / v_o.precio_tienda, 2)) end;
  if v_o.envio = 'correo' then
    select t.tipo, t.precio into v_tipo, v_envio from public.cambio_envio_tarifa(v_precio, v_n) t;
  end if;
  update tienda_ofertas set cartas = v_n, precio_tienda = v_suma, precio = v_precio, envio_tipo = coalesce(v_tipo, envio_tipo), envio_precio = coalesce(v_envio, 0),
    turno = 'comprador', caduca_at = now() + interval '48 hours', updated_at = now(),
    pasos = public.tienda_oferta_con_paso(pasos, 'tienda', 'quita', v_precio)
  where id = v_o.id returning * into v_o;
  perform public.tienda_oferta_avisar(v_o.id, v_uid, v_o.comprador_id, 'oferta_quitada', 'Falta algo de tu pedido',
    left('Ya no tengo: ' || v_nombres, 300) || '. Lo demás se queda en ' || to_char(v_precio, 'FM999990.00') || ' €.');
  return jsonb_build_object('id', v_o.id, 'precio', v_o.precio, 'cartas', v_n);
end;
$$;
revoke all on function public.tienda_pedido_quitar(uuid, uuid[]) from public, anon;
grant execute on function public.tienda_pedido_quitar(uuid, uuid[]) to authenticated;

-- Contestar: la de siempre (1250), y en un pedido se reservan todas sus cartas o ninguna.
create or replace function public.tienda_oferta_responder(p_oferta uuid, p_accion text, p_precio numeric default null::numeric) returns jsonb
    language plpgsql security definer
    set search_path to 'public'
    as $$
declare
  v_uid uuid := auth.uid();
  v_o tienda_ofertas%rowtype;
  v_s tienda_stock%rowtype;
  v_soy text;
  v_otro uuid;
  v_precio numeric := round(p_precio, 2);
  v_para text;
  v_reserva uuid;
  v_texto text;
  v_titulo text;
  v_evento text;
  v_tipo text;
  v_envio numeric;
  v_pedido boolean;
  v_l record;
  v_faltan text;
  v_cada numeric[];
  v_i int := 0;
  v_una uuid;
begin
  if v_uid is null then
    raise exception 'Entra con tu cuenta.' using errcode = '42501';
  end if;
  select * into v_o from tienda_ofertas where id = p_oferta and (tienda_id = v_uid or comprador_id = v_uid) for update;
  if not found then
    raise exception 'Esa oferta no existe.' using errcode = 'P0002';
  end if;
  v_pedido := v_o.cartas is not null;
  v_soy := case when v_o.tienda_id = v_uid then 'tienda' else 'comprador' end;
  v_otro := case when v_soy = 'tienda' then v_o.comprador_id else v_o.tienda_id end;
  -- (Lo caducado lo apunta `tienda_ofertas_al_dia`: aquí un `update` antes
  -- del `raise` se desharía con él.)
  if v_o.estado = 'abierta' and v_o.caduca_at <= now() then
    raise exception 'Esa oferta ha caducado: pasaron 48 horas sin respuesta.' using errcode = '22023';
  end if;
  if v_o.estado <> 'abierta' then
    raise exception 'Esa oferta ya no está abierta.' using errcode = '22023';
  end if;

  if p_accion = 'retirar' then
    if v_soy <> 'comprador' then
      raise exception 'Solo quien ofrece la retira.' using errcode = '42501';
    end if;
    update tienda_ofertas set estado = 'retirada', updated_at = now(), pasos = public.tienda_oferta_con_paso(pasos, v_soy, 'retira', precio) where id = v_o.id returning * into v_o;
    perform public.tienda_oferta_avisar(v_o.id, v_uid, v_otro, 'oferta_retirada', case when v_pedido then 'Han retirado un pedido' else 'Han retirado una oferta' end,
      case when v_pedido then 'He retirado mi pedido.' else 'He retirado mi oferta.' end);
    return to_jsonb(v_o);
  end if;

  if v_o.turno <> v_soy then
    raise exception 'Ahora le toca contestar a la otra parte.' using errcode = '22023';
  end if;

  if p_accion = 'rechazar' then
    update tienda_ofertas set estado = 'rechazada', updated_at = now(), pasos = public.tienda_oferta_con_paso(pasos, v_soy, 'rechaza', precio) where id = v_o.id returning * into v_o;
    v_evento := 'oferta_rechazada'; v_titulo := case when v_pedido then 'Pedido rechazado' else 'Oferta rechazada' end;
    v_texto := case when v_pedido then 'No me cuadra este pedido.' else 'No me cuadra esta oferta.' end;
  elsif p_accion = 'contraoferta' then
    if v_precio is null or v_precio <= 0 then
      raise exception 'Pon tu precio.' using errcode = '22023';
    end if;
    if v_precio = v_o.precio then
      raise exception 'Es el mismo precio: acéptala.' using errcode = '22023';
    end if;
    if v_soy = 'tienda' and v_o.precio_tienda is not null and v_precio > v_o.precio_tienda then
      raise exception 'Como mucho, tu precio: % €.', to_char(v_o.precio_tienda, 'FM999990.00') using errcode = '22023';
    end if;
    if v_o.envio = 'correo' then
      select t.tipo, t.precio into v_tipo, v_envio from public.cambio_envio_tarifa(v_precio * v_o.unidades, coalesce(v_o.cartas, v_o.unidades)) t;
    end if;
    update tienda_ofertas set precio = v_precio, turno = case when v_soy = 'tienda' then 'comprador' else 'tienda' end,
      envio_tipo = coalesce(v_tipo, envio_tipo), envio_precio = coalesce(v_envio, envio_precio),
      caduca_at = now() + interval '48 hours', updated_at = now(), pasos = public.tienda_oferta_con_paso(pasos, v_soy, 'contraoferta', v_precio)
    where id = v_o.id returning * into v_o;
    v_evento := 'oferta_contraoferta'; v_titulo := 'Te han hecho una contraoferta';
    v_texto := case when v_pedido then 'Te lo dejo todo en ' else 'Te la dejo en ' end || to_char(v_precio, 'FM999990.00') || ' €.';
    if v_soy = 'comprador' then v_titulo := 'Te han hecho otra oferta'; v_texto := 'Te ofrezco ' || to_char(v_precio, 'FM999990.00') || ' €.'; end if;
  elsif p_accion = 'aceptar' then
    select '@' || coalesce(username, 'cliente') into v_para from user_profiles where id = v_o.comprador_id;
    if v_pedido then
      -- Todas o ninguna: se bloquean siempre en el mismo orden y se dice cuál falta.
      perform 1 from tienda_stock where id in (select stock_id from tienda_oferta_lineas where oferta_id = v_o.id and not quitada) order by id for update;
      select string_agg(coalesce(c.name_es, c.name, pr.name, 'una carta'), ', ' order by l.orden) into v_faltan
      from tienda_oferta_lineas l
      left join tienda_stock s on s.id = l.stock_id and s.tienda_id = v_o.tienda_id
      left join tcg_cards c on c.id = l.card_id and c.market = coalesce(l.market, 'WEST')
      left join tcg_products pr on pr.id = l.product_id
      where l.oferta_id = v_o.id and not l.quitada and coalesce(s.unidades, 0) < l.unidades;
      if v_faltan is not null then
        raise exception 'Ya no queda: %.', left(v_faltan, 200) using errcode = '22023',
          hint = case when v_soy = 'tienda' then 'Quítala del pedido con «No tengo una».' else 'Escribe a la tienda.' end;
      end if;
      -- El total, repartido entre sus cartas según lo que pedía la tienda: así cada una se apunta en la venta con su precio.
      v_cada := public.tienda_repartir(v_o.precio, (select jsonb_agg(jsonb_build_object('unidades', unidades, 'cm', precio_tienda) order by orden, id) from tienda_oferta_lineas where oferta_id = v_o.id and not quitada));
      for v_l in select * from tienda_oferta_lineas where oferta_id = v_o.id and not quitada order by orden, id loop
        v_i := v_i + 1;
        update tienda_stock set unidades = unidades - v_l.unidades, updated_at = now() where id = v_l.stock_id;
        insert into tienda_reservas (tienda_id, stock_id, unidades, precio, para, para_usuario, nota, hasta)
        values (v_o.tienda_id, v_l.stock_id, v_l.unidades, v_cada[v_i], left(coalesce(v_para, '@cliente'), 80), v_o.comprador_id, 'Pedido en PokeDoc', now() + interval '7 days')
        returning id into v_una;
        update tienda_oferta_lineas set reserva_id = v_una, precio = v_cada[v_i] where id = v_l.id;
        v_reserva := coalesce(v_reserva, v_una);
      end loop;
    else
      -- Aceptar reserva: las unidades salen del stock a nombre de quien compra.
      select * into v_s from tienda_stock where id = v_o.stock_id and tienda_id = v_o.tienda_id for update;
      if not found or v_s.unidades < v_o.unidades then
        raise exception 'Ya no quedan: se ha vendido mientras tanto.' using errcode = '22023';
      end if;
      update tienda_stock set unidades = unidades - v_o.unidades, updated_at = now() where id = v_s.id;
      insert into tienda_reservas (tienda_id, stock_id, unidades, precio, para, para_usuario, nota, hasta)
      values (v_o.tienda_id, v_s.id, v_o.unidades, v_o.precio, left(coalesce(v_para, '@cliente'), 80), v_o.comprador_id, 'Oferta en PokeDoc', now() + interval '7 days')
      returning id into v_reserva;
    end if;
    update tienda_ofertas set estado = 'aceptada', reserva_id = v_reserva, reservada_hasta = now() + interval '7 days', updated_at = now(),
      pasos = public.tienda_oferta_con_paso(pasos, v_soy, 'acepta', precio)
    where id = v_o.id returning * into v_o;
    v_evento := 'oferta_aceptada'; v_titulo := case when v_pedido then 'Pedido aceptado' else 'Oferta aceptada' end;
    v_texto := 'Hecho: ' || to_char(v_o.precio, 'FM999990.00') || ' €. ' || case when v_pedido then 'Queda todo reservado 7 días.' else 'Queda reservada 7 días.' end;
  else
    raise exception 'No sé hacer eso con una oferta.' using errcode = '22023';
  end if;
  perform public.tienda_oferta_avisar(v_o.id, v_uid, v_otro, v_evento, v_titulo, v_texto);
  return to_jsonb(v_o);
end;
$$;

-- Los pasos de la tienda con lo aceptado. En un pedido, las reservas de todas sus cartas van juntas y la venta es una.
create or replace function public.tienda_oferta_paso(p_oferta uuid, p_paso text, p_seguimiento text default null::text) returns jsonb
    language plpgsql security definer
    set search_path to 'public'
    as $$
declare
  v_uid uuid := auth.uid();
  v_o tienda_ofertas%rowtype;
  v_r tienda_reservas%rowtype;
  v_s tienda_stock%rowtype;
  v_ticket uuid := gen_random_uuid();
  v_seg text := nullif(left(btrim(coalesce(p_seguimiento, '')), 80), '');
  v_ids uuid[];
  v_x record;
  v_hasta timestamptz;
  v_pedido boolean;
begin
  if v_uid is null or not soy_tienda() then
    raise exception 'Solo la tienda.' using errcode = '42501';
  end if;
  select * into v_o from tienda_ofertas where id = p_oferta and tienda_id = v_uid for update;
  if not found then
    raise exception 'Esa oferta no existe.' using errcode = 'P0002';
  end if;
  if v_o.estado not in ('aceptada', 'pagada') then
    raise exception 'Esa oferta no está aceptada.' using errcode = '22023';
  end if;
  v_pedido := v_o.cartas is not null;
  if v_pedido then
    select array_agg(reserva_id) filter (where reserva_id is not null) into v_ids from tienda_oferta_lineas where oferta_id = v_o.id and not quitada;
    if v_ids is null then
      raise exception 'Las reservas ya vencieron y las cartas volvieron al stock.' using errcode = '22023';
    end if;
    -- Alguna suelta (la quitaste en Reservas): cancelar sí, que devuelve las demás; vender, no.
    if p_paso <> 'cancelar' and exists (select 1 from tienda_oferta_lineas where oferta_id = v_o.id and not quitada and reserva_id is null) then
      raise exception 'Una de las cartas ya no está reservada: cancela el pedido y que te lo haga otra vez.' using errcode = '22023';
    end if;
  else
    v_ids := array[v_o.reserva_id];
  end if;
  if v_ids[1] is not null then
    select * into v_r from tienda_reservas where id = v_ids[1] for update;
    perform 1 from tienda_reservas where id = any (v_ids) order by id for update;
  end if;
  if v_ids[1] is null or v_r.id is null then
    raise exception 'La reserva ya venció y la carta volvió al stock.' using errcode = '22023';
  end if;

  if p_paso = 'pagada' then
    update tienda_ofertas set estado = 'pagada', updated_at = now(), pasos = public.tienda_oferta_con_paso(pasos, 'tienda', 'pagada', precio) where id = v_o.id returning * into v_o;
    perform public.tienda_oferta_avisar(v_o.id, v_uid, v_o.comprador_id, 'oferta_pagada', 'Pago recibido', 'Me ha llegado el pago, gracias.');
  elsif p_paso = 'hecha' then
    -- La VENTA, como «Recogida» (1092): con el coste de cada línea y «PokeDoc». Un pedido, un ticket.
    for v_x in
      select r.id, r.stock_id, r.unidades, case when v_pedido then r.precio else v_o.precio end as precio
      from tienda_reservas r left join tienda_oferta_lineas l on l.reserva_id = r.id and l.oferta_id = v_o.id
      where r.id = any (v_ids) order by l.orden nulls first, r.id
    loop
      select * into v_s from tienda_stock where id = v_x.stock_id;
      insert into tienda_ventas (tienda_id, ticket, stock_id, card_id, market, product_id, idioma, estado, variante, gradeo, unidades, precio, coste, donde)
      values (v_uid, v_ticket, v_s.id, v_s.card_id, v_s.market, v_s.product_id, v_s.idioma, v_s.estado, v_s.variante, v_s.gradeo, v_x.unidades, coalesce(v_x.precio, 0), v_s.coste, 'pokedoc');
    end loop;
    delete from tienda_reservas where id = any (v_ids);
    update tienda_ofertas set estado = 'hecha', ticket = v_ticket, seguimiento = coalesce(v_seg, seguimiento), updated_at = now(),
      pasos = public.tienda_oferta_con_paso(pasos, 'tienda', case when envio = 'correo' then 'enviada' else 'entregada' end, precio)
    where id = v_o.id returning * into v_o;
    perform public.tienda_oferta_avisar(v_o.id, v_uid, v_o.comprador_id, 'oferta_hecha',
      case when v_o.envio = 'correo' then case when v_pedido then 'Tu pedido va de camino' else 'Tu carta va de camino' end else 'Venta hecha' end,
      case when v_o.envio = 'correo' then case when v_pedido then 'Te lo he mandado.' else 'Te la he mandado.' end || coalesce(' Seguimiento: ' || v_o.seguimiento || '.', '')
           when v_pedido then '¡Que las disfrutes!' else '¡Que la disfrutes!' end);
  elsif p_paso = 'alargar' then
    v_hasta := v_r.hasta + interval '7 days';
    if v_hasta > now() + interval '60 days' then
      raise exception 'Como mucho, dos meses.' using errcode = '22023';
    end if;
    update tienda_reservas set hasta = v_hasta where id = any (v_ids);
    update tienda_ofertas set reservada_hasta = v_hasta, updated_at = now() where id = v_o.id returning * into v_o;
  elsif p_paso = 'cancelar' then
    update tienda_stock s set unidades = s.unidades + x.n, updated_at = now()
    from (select stock_id, sum(unidades)::int as n from tienda_reservas where id = any (v_ids) group by stock_id) x where s.id = x.stock_id;
    delete from tienda_reservas where id = any (v_ids);
    update tienda_ofertas set estado = 'cancelada', updated_at = now(), pasos = public.tienda_oferta_con_paso(pasos, 'tienda', 'cancela', precio) where id = v_o.id returning * into v_o;
    perform public.tienda_oferta_avisar(v_o.id, v_uid, v_o.comprador_id, 'oferta_cancelada', 'Venta cancelada',
      case when v_pedido then 'He cancelado este pedido: las cartas vuelven a la tienda.' else 'He cancelado esta venta: la carta vuelve a la tienda.' end);
  else
    raise exception 'No sé hacer eso con una oferta.' using errcode = '22023';
  end if;
  return jsonb_build_object('id', v_o.id, 'estado', v_o.estado, 'ticket', v_o.ticket, 'reservada_hasta', v_o.reservada_hasta);
end;
$$;

create or replace function public.tienda_oferta_ver(p_oferta uuid) returns jsonb
    language plpgsql security definer
    set search_path to 'public'
    as $$
declare
  v_uid uuid := auth.uid();
  v_o tienda_ofertas%rowtype;
  v_c tienda_cobros%rowtype;
  v_soy text;
begin
  select * into v_o from tienda_ofertas where id = p_oferta and (tienda_id = v_uid or comprador_id = v_uid);
  if not found then
    return null;
  end if;
  perform public.tienda_ofertas_al_dia(v_o.tienda_id);
  select * into v_o from tienda_ofertas where id = p_oferta;
  v_soy := case when v_o.tienda_id = v_uid then 'tienda' else 'comprador' end;
  select * into v_c from tienda_cobros where tienda_id = v_o.tienda_id;
  return to_jsonb(v_o) || jsonb_build_object(
    'soy', v_soy,
    'tienda', (select jsonb_build_object('id', p.id, 'username', p.username, 'nombre', coalesce(p.display_name, p.username), 'avatar_url', p.avatar_url) from user_profiles p where p.id = v_o.tienda_id),
    'comprador', (select jsonb_build_object('id', p.id, 'username', p.username, 'nombre', coalesce(p.display_name, p.username), 'avatar_url', p.avatar_url) from user_profiles p where p.id = v_o.comprador_id),
    'cobro', case when v_soy = 'comprador' and v_o.estado in ('aceptada', 'pagada') then
      case v_o.pago when 'bizum' then v_c.bizum when 'paypal' then v_c.paypal end end,
    'coste', case when v_soy <> 'tienda' then null
      -- El de un pedido, solo si se sabe el de todas: con uno a medias, el margen mentiría.
      when v_o.cartas is not null then (select case when bool_and(s.coste is not null) then sum(s.coste * l.unidades) end from tienda_oferta_lineas l left join tienda_stock s on s.id = l.stock_id where l.oferta_id = v_o.id and not l.quitada)
      else (select s.coste from tienda_stock s where s.id = v_o.stock_id) end,
    'quedan', (select s.unidades from tienda_stock s where s.id = v_o.stock_id),
    'lineas', case when v_o.cartas is not null then public.tienda_pedido_lineas(v_o.id, v_soy = 'tienda') end
  );
end;
$$;

create or replace function public.tienda_ofertas_al_dia(p_tienda uuid default null::uuid) returns integer
    language plpgsql security definer
    set search_path to 'public'
    as $$
declare
  v_tienda uuid := coalesce(p_tienda, auth.uid());
  v_n int := 0;
  v_m int := 0;
begin
  if v_tienda is null then
    return 0;
  end if;
  perform public.tienda_reservas_al_dia(v_tienda);
  update tienda_ofertas set estado = 'caducada', updated_at = now(),
    pasos = public.tienda_oferta_con_paso(pasos, 'nadie', 'caducada', precio)
  where tienda_id = v_tienda and estado = 'abierta' and caduca_at <= now();
  get diagnostics v_n = row_count;
  -- Un pedido vence cuando ya no queda NINGUNA de sus reservas.
  update tienda_ofertas o set estado = 'caducada', updated_at = now(),
    pasos = public.tienda_oferta_con_paso(o.pasos, 'nadie', 'reserva_vencida', o.precio)
  where o.tienda_id = v_tienda and o.estado in ('aceptada', 'pagada')
    and case when o.cartas is null then o.reserva_id is null
             else not exists (select 1 from tienda_oferta_lineas l where l.oferta_id = o.id and l.reserva_id is not null) end;
  get diagnostics v_m = row_count;
  return v_n + v_m;
end;
$$;

create or replace function public.tienda_ofertas_lista(p_que text default 'responder'::text) returns jsonb
    language plpgsql security definer
    set search_path to 'public'
    as $$
declare
  v_uid uuid := auth.uid();
begin
  if v_uid is null or not soy_tienda() then
    raise exception 'Solo una cuenta de tienda.' using errcode = '42501';
  end if;
  perform public.tienda_ofertas_al_dia(v_uid);
  return jsonb_build_object(
    'cuentas', jsonb_build_object(
      'responder', (select count(*) from tienda_ofertas where tienda_id = v_uid and estado = 'abierta' and turno = 'tienda'),
      'esperando', (select count(*) from tienda_ofertas where tienda_id = v_uid and estado = 'abierta' and turno = 'comprador'),
      'reservadas', (select count(*) from tienda_ofertas where tienda_id = v_uid and estado in ('aceptada', 'pagada'))
    ),
    -- Lo reservado, lo que antes vence primero; lo demás, lo último arriba.
    'filas', coalesce((select jsonb_agg(x.f order by x.k) from (
      select to_jsonb(o) || jsonb_build_object(
        'comprador', (select jsonb_build_object('id', p.id, 'username', p.username, 'nombre', coalesce(p.display_name, p.username), 'avatar_url', p.avatar_url) from user_profiles p where p.id = o.comprador_id),
        'coste', case when o.cartas is null then s.coste else (select case when bool_and(z.coste is not null) then sum(z.coste * l.unidades) end from tienda_oferta_lineas l left join tienda_stock z on z.id = l.stock_id where l.oferta_id = o.id and not l.quitada) end,
        'quedan', s.unidades,
        'nombre', coalesce(c.name_es, c.name, pr.name),
        'lineas', case when o.cartas is not null then public.tienda_pedido_lineas(o.id, true) end
      ) f,
      case when p_que = 'reservadas' then extract(epoch from o.reservada_hasta) else -extract(epoch from o.updated_at) end k
      from tienda_ofertas o
      left join tienda_stock s on s.id = o.stock_id
      left join tcg_cards c on c.id = o.card_id
      left join tcg_products pr on pr.id = o.product_id
      where o.tienda_id = v_uid and case p_que
        when 'responder' then o.estado = 'abierta' and o.turno = 'tienda'
        when 'esperando' then o.estado = 'abierta' and o.turno = 'comprador'
        when 'reservadas' then o.estado in ('aceptada', 'pagada')
        else o.estado not in ('abierta', 'aceptada', 'pagada') and o.updated_at > now() - interval '60 days'
      end
      order by k
      limit 200
    ) x), '[]'::jsonb)
  );
end;
$$;

notify pgrst, 'reload schema';
