-- Tanda 1742 — «Para ti» en Inicio (web y apps).
--
-- Inicio decía «Sigue leyendo» a quien ya lo había leído todo, y nada a quien acaba de llegar.
-- `para_ti_de` elige hasta seis tarjetas con algo TUYO, por orden: alguien te espera, lo que dejaste
-- a medias, tus cartas y, si no hay más, algo que leer. La pantalla enseña tres (las otras son por si
-- escondes alguna con «Ahora no»). Va dentro de `portada_hoy`, que ya se pide una vez al entrar.
--
-- Se puede ejecutar dos veces. No borra ni cambia ningún dato.

-- 1. Lo que hace falta de una carta para pintarla, en la forma en que la web y las apps la leen.
create or replace function public.para_ti_carta(p_id text, p_market text default null)
returns jsonb
language sql
stable
set search_path = public, pg_catalog
as $$
  select jsonb_build_object('id', k.id, 'market', k.market, 'set_id', k.set_id, 'local_id', k.local_id, 'name', k.name, 'name_es', k.name_es, 'name_en', k.name_en,
           'image_path', k.image_path, 'image_scrydex', k.image_scrydex, 'image_tcggo', k.image_tcggo)
    from public.tcg_cards k where k.id = p_id and (p_market is null or k.market = p_market)
   order by k.market desc limit 1
$$;
revoke all on function public.para_ti_carta(text, text) from public, anon, authenticated;

-- 2. Las tarjetas de una persona. `clave` es la que se guarda al decir «Ahora no».
create or replace function public.para_ti_de(p_user uuid, p_ahora timestamptz default now())
returns jsonb
language plpgsql
stable
security definer
set search_path = public, pg_catalog
as $$
declare
  v jsonb := '[]'::jsonb;
  -- El mismo día que `portada_hoy` y los retos: el de la base, en UTC.
  v_hoy date := (p_ahora at time zone 'UTC')::date;
  v_cartas boolean;
  v_juega boolean;
  v_n int;
  r record;
begin
  -- UNO. Alguien te espera: una propuesta sin contestar, un envío, un pago o una dirección que faltan.
  -- Las mismas reglas que `estadoDe` (js/cambio-propuesta-puro.js), sin lo que solo es esperar.
  for r in
    with mio as (
      select o.*, o.de = p_user as soy_de, case when o.de = p_user then o.para else o.de end as otro,
             case when o.de = p_user then o.recibido_de_at else o.recibido_para_at end as ya_lo_tengo,
             case when o.de = p_user then o.recibido_para_at else o.recibido_de_at end as ya_lo_tiene,
             case when o.de = p_user then o.enviado_de_at else o.enviado_para_at end as lo_mande,
             case when o.de = p_user then o.pagado_de_at else o.pagado_para_at end as lo_pague,
             case when o.dinero > 0 then (o.dinero_paga = 'de') = (o.de = p_user) end as pago_yo,
             coalesce(o.envio = 'correo' and o.envio_tipo is distinct from 'mano', false) as por_correo,
             exists (select 1 from public.trade_offer_items i where i.oferta = o.id and i.quien = p_user) as doy,
             exists (select 1 from public.trade_offer_items i where i.oferta = o.id and i.quien <> p_user) as recibo
        from public.trade_offers o
       where (o.de = p_user or o.para = p_user) and o.estado in ('enviada', 'aceptada') and o.problema_at is null and o.updated_at > p_ahora - interval '60 days'
    ), que as (
      select m.*, case
          when m.estado = 'enviada' then case when m.para = p_user then 'propone' end
          when not m.por_correo then null
          when m.recibo and m.ya_lo_tengo is null and not exists (select 1 from public.trade_offer_direcciones d where d.oferta = m.id and d.quien = p_user) then 'direccion'
          when m.pago_yo and m.lo_pague is null and m.ya_lo_tiene is null and exists (select 1 from public.trade_offer_cobros c where c.oferta = m.id and c.quien = m.otro) then 'paga'
          when m.doy and m.lo_mande is null and m.ya_lo_tiene is null and exists (select 1 from public.trade_offer_direcciones d where d.oferta = m.id and d.quien = m.otro)
               and (m.pago_yo is distinct from false or m.recibo or m.ya_lo_tengo is not null) then 'manda'
        end as paso from mio m
    )
    select q.id, q.paso, q.dinero, u.username,
           (select jsonb_agg(public.para_ti_carta(i.card_id, i.market)) from (select x.card_id, x.market from public.trade_offer_items x where x.oferta = q.id and (x.quien = p_user) = (q.paso = 'manda') order by x.precio desc nulls last, x.id limit 2) i) as cartas,
           (select count(*) from public.trade_offer_items x where x.oferta = q.id and x.quien <> p_user) as suyas,
           (select count(*) from public.trade_offer_items x where x.oferta = q.id and x.quien = p_user) as mias
      from que q join public.user_profiles u on u.id = q.otro
     where q.paso is not null and u.username is not null and not public.hay_bloqueo(p_user, q.otro)
     order by q.updated_at limit 2
  loop
    v := v || jsonb_build_object('clave', 'trato:' || r.id || ':' || r.paso, 'tipo', 'trato', 'de', 'cambio', 'icono', case when r.paso = 'manda' then 'package' when r.paso = 'direccion' then 'mapPin' when r.paso = 'paga' then 'coins' else 'arrowLeftRight' end,
      'ceja', 'Te toca a ti',
      'titulo', case r.paso when 'propone' then '@' || r.username || case when r.mias = 0 then ' te propone una venta' when r.suyas = 0 then ' te quiere comprar' else ' te propone un cambio' end
                            when 'manda' then 'Mándale lo suyo a @' || r.username when 'paga' then 'Págale a @' || r.username else 'Pon tu dirección para @' || r.username end,
      'texto', case r.paso when 'propone' then case when r.suyas = 0 then 'Por ' || public.euros_texto(r.dinero) when r.mias = 0 then 'Por ' || public.euros_texto(r.dinero) else r.suyas || case when r.suyas = 1 then ' suya' else ' suyas' end || ' por ' || r.mias || case when r.mias = 1 then ' tuya' else ' tuyas' end end
                           when 'manda' then 'Y dilo cuando esté en camino' when 'paga' then 'Mira cuánto y cómo' else 'Y te lo podrá enviar' end,
      'cartas', coalesce(r.cartas, '[]'::jsonb), 'link', '/mi-coleccion?ver=cambios#oferta-' || r.id);
  end loop;

  -- Tu mesa, con la ronda en marcha.
  for r in
    select m.id, m.table_number, d.round_number, t.slug, t.name, coalesce(o.username, 'tu rival') as rival
      from public.tournament_matches m
      join public.rounds d on d.id = m.round_id and d.status = 'active'
      join public.tournaments t on t.id = d.tournament_id
      left join public.user_profiles o on o.id = case when m.player_a_id = p_user then m.player_b_id else m.player_a_id end
     where (m.player_a_id = p_user or m.player_b_id = p_user) and not m.is_bye and m.status in ('pending', 'active', 'awaiting_confirmation') and d.started_at > p_ahora - interval '2 days'
     order by d.started_at desc limit 1
  loop
    v := jsonb_build_array(jsonb_build_object('clave', 'mesa:' || r.id, 'tipo', 'mesa', 'de', 'jugar', 'icono', 'trophy', 'ceja', 'Ronda ' || r.round_number || ', mesa ' || r.table_number,
      'titulo', 'Juegas contra ' || case when r.rival = 'tu rival' then r.rival else '@' || r.rival end, 'texto', r.name, 'arte', r.slug, 'link', '/torneo/' || r.slug || '/mesa')) || v;
  end loop;

  -- DOS. A medias de verdad: empezada y sin leer entera, de los últimos noventa días.
  for r in
    select g.id, g.slug, g.title, g.cover_image, g.estimated_mins, b.total, least(coalesce(p.current_block, 0), b.total) as voy
      from public.user_progress p
      join public.guides g on g.id = p.guide_id and g.kind = 'guide' and g.published_at <= p_ahora and g.review_status = 'approved'
      cross join lateral (select case when jsonb_typeof(g.blocks) = 'array' then jsonb_array_length(g.blocks) else 0 end as total) b
     where p.user_id = p_user and p.status <> 'completed' and p.read_at is null and p.started_at > p_ahora - interval '90 days'
     order by p.started_at desc limit 1
  loop
    v := v || jsonb_build_object('clave', 'guia:' || r.id, 'tipo', 'sigue', 'de', 'aprender', 'icono', 'bookOpen', 'ceja', 'Sigue leyendo', 'titulo', r.title,
      'texto', case when coalesce(r.estimated_mins, 0) = 0 then 'La dejaste a medias'
                    else (select case when m = 1 then 'Te queda 1 minuto' else 'Te quedan ' || m || ' minutos' end from (select greatest(1, round(r.estimated_mins * (1 - r.voy::numeric / greatest(r.total, 1))))::int as m) x) end,
      'pct', case when r.total > 0 and r.voy > 0 then round(100.0 * r.voy / r.total)::int end, 'foto', r.cover_image, 'link', '/guia/' || r.slug);
  end loop;
  for r in
    select d.id, d.name, n.total, d.cards, d.cover_card
      from public.user_decks d
      cross join lateral (select coalesce(sum((x ->> 'n')::numeric), 0)::int as total from jsonb_array_elements(d.cards) x where (x ->> 'n') ~ '^[0-9]+$') n
     where d.user_id = p_user and d.updated_at > p_ahora - interval '90 days' and n.total between 1 and 59
     order by d.updated_at desc limit 1
  loop
    v := v || jsonb_build_object('clave', 'mazo:' || r.id, 'tipo', 'mazo', 'de', 'jugar', 'icono', 'layers', 'ceja', 'Mazo a medias', 'titulo', r.name, 'texto', r.total || ' de 60 cartas', 'pct', round(100.0 * r.total / 60)::int,
      'cartas', coalesce((select jsonb_agg(z.c) from (select public.para_ti_carta(k.id, k.market) as c
                  from (select x ->> 'id' as id, min(i) as i from jsonb_array_elements(r.cards) with ordinality as y(x, i) group by 1) e join public.tcg_cards k on k.id = e.id and k.market = 'WEST'
                 where k.image_path is not null or k.image_scrydex is not null or k.image_tcggo is not null
                 order by (e.id = r.cover_card) desc nulls last, (k.category = 'Pokemon') desc nulls last, e.i limit 3) z), '[]'::jsonb),
      'link', '/constructor?mazo=' || r.id);
  end loop;

  v_cartas := exists (select 1 from public.user_collection c where c.user_id = p_user);

  -- TRES. Tus cartas. Con tres o más ya puestas no hace falta mirar los precios.
  -- Cambio redondo: te da una que buscas y busca una que das (la regla de `aviso_para_volver`).
  for r in
    select da.otro, u.username, da.card as suya, busca.card as mia from (
      select c.user_id as otro, min(w.card_id) as card from public.user_wants w
        join public.user_collection c on c.card_id = w.card_id and c.cambio > 0 and c.user_id <> p_user
         and (w.idioma is null or w.idioma = c.idioma) and (w.variante is null or w.variante = coalesce(c.variante, 'normal'))
       where w.user_id = p_user group by c.user_id) da
      join (
      select w.user_id as otro, min(c.card_id) as card from public.user_collection c
        join public.user_wants w on w.card_id = c.card_id and w.user_id <> p_user
         and (w.idioma is null or w.idioma = c.idioma) and (w.variante is null or w.variante = coalesce(c.variante, 'normal'))
       where c.user_id = p_user and c.cambio > 0 group by w.user_id) busca on busca.otro = da.otro
      join public.user_profiles u on u.id = da.otro
     where u.username is not null and coalesce(u.tipo, 'persona') = 'persona' and not coalesce(u.is_banned, false) and u.borrado_at is null
       and u.last_active_date > v_hoy - 30 and not public.hay_bloqueo(p_user, da.otro)
       and not exists (select 1 from public.trade_offers t where ((t.de = p_user and t.para = da.otro) or (t.de = da.otro and t.para = p_user)) and t.created_at > p_ahora - interval '60 days')
     order by u.last_active_date desc, da.otro limit 1
  loop
    v := v || jsonb_build_object('clave', 'redondo:' || r.otro, 'tipo', 'redondo', 'de', 'cambio', 'icono', 'arrowLeftRight', 'ceja', 'Cambio redondo', 'titulo', 'Con @' || r.username, 'texto', 'Tiene una que buscas y busca una tuya',
      'cartas', jsonb_build_array(public.para_ti_carta(r.suya), public.para_ti_carta(r.mia)), 'link', '/mi-coleccion?ver=cambios#cruce-' || r.otro);
  end loop;

  if v_cartas and jsonb_array_length(v) < 5 then
    -- Te faltan cinco o menos: el set completo sin las secretas, como lo cuenta la web.
    for r in
      select s.id, s.market, coalesce(nullif(s.name, ''), s.name_en) as nombre, coalesce(s.logo_scrydex, s.logo_tcggo) as logo, x.tengo, t.total from (
        select k.set_id, k.market, count(distinct k.id) as tengo from public.user_collection c
          join public.tcg_cards k on k.id = c.card_id and k.market = c.market
          join public.tcg_sets s1 on s1.id = k.set_id and s1.market = k.market and not s1.oculto and s1.card_count_official >= 20
         where c.user_id = p_user and (k.local_id !~ '^\d{1,6}$' or k.local_id::int <= s1.card_count_official)
         group by k.set_id, k.market, s1.card_count_official having count(distinct k.id) >= s1.card_count_official * 0.85) x
        join public.tcg_sets s on s.id = x.set_id and s.market = x.market
        cross join lateral (select count(*) as total from public.tcg_cards k where k.set_id = s.id and k.market = s.market
                              and (k.local_id !~ '^\d{1,6}$' or k.local_id::int <= s.card_count_official)) t
       where t.total - x.tengo between 1 and 5 and x.tengo >= t.total * 0.9
       order by t.total - x.tengo, s.release_date desc nulls last limit 1
    loop
      v := v || jsonb_build_object('clave', 'casi:' || r.id, 'tipo', 'casi', 'de', 'cartas', 'icono', 'cards', 'ceja', case when r.total - r.tengo = 1 then 'Te falta 1' else 'Te faltan ' || (r.total - r.tengo) end, 'titulo', 'Acaba ' || r.nombre,
        'texto', (select case count(distinct c.user_id) when 0 then r.tengo || ' de ' || r.total when 1 then 'Una persona da alguna' else count(distinct c.user_id) || ' personas dan alguna' end
           from public.tcg_cards k join public.user_collection c on c.card_id = k.id and c.market = k.market and c.cambio > 0 and c.user_id <> p_user
          where k.set_id = r.id and k.market = r.market and (k.local_id !~ '^\d{1,6}$' or k.local_id::int <= (select s2.card_count_official from public.tcg_sets s2 where s2.id = r.id and s2.market = r.market))
            and not exists (select 1 from public.user_collection m where m.user_id = p_user and m.card_id = k.id and m.market = k.market)),
        'pct', floor(100.0 * r.tengo / r.total)::int, 'logo', r.logo, 'link', '/cartas?set=' || r.id || case when r.market = 'JP' then '&catalogo=JP' else '' end);
    end loop;
  end if;

  if jsonb_array_length(v) < 5 then
    -- Baja una que quieres, frente a hace un mes. Las ochenta que más quieres.
    for r in
      select w.card_id, m.antes, m.ahora, k.market, coalesce(k.name_es, k.name) as nombre
        from (select z.* from (select distinct on (y.card_id) y.* from public.user_wants y where y.user_id = p_user order by y.card_id, y.prioridad desc) z order by z.prioridad desc, z.created_at desc limit 80) w
        join lateral (select z.* from public.tcg_cards z where z.id = w.card_id order by z.market desc limit 1) k on true
        cross join lateral public.precio_movido(w.card_id, coalesce(w.idioma, case when k.market = 'JP' then 'ja' else 'es' end), v_hoy, 30, false) m
       order by w.prioridad desc, m.antes - m.ahora desc limit 1
    loop
      v := v || jsonb_build_object('clave', 'baja:' || r.card_id, 'tipo', 'baja', 'de', 'cartas', 'icono', 'arrowDown', 'ceja', 'Baja una que quieres', 'titulo', r.nombre || ', ' || public.euros_texto(r.antes - r.ahora) || ' menos',
        'texto', 'Está en ' || public.euros_texto(r.ahora), 'cartas', jsonb_build_array(public.para_ti_carta(r.card_id, r.market)), 'link', '/carta?id=' || r.card_id || case when r.market = 'JP' then '&catalogo=JP' else '' end);
    end loop;
  end if;

  if v_cartas and jsonb_array_length(v) < 5 then
    -- Sube una tuya, frente a hace una semana. Ni gradeadas ni con el precio puesto a mano.
    for r in
      select c.card_id, m.antes, m.ahora, c.market, k.nombre
        from (select y.card_id, y.idioma, y.market from public.user_collection y
                join public.tcg_card_prices p on p.card_id = y.card_id and greatest(p.cm_low_es, p.cm_low_en, p.cm_low_de, p.cm_low_fr, p.cm_low_it, p.cm_low_ja) >= 8
               where y.user_id = p_user and y.gradeo is null and y.valor_manual is null
                 and coalesce(y.variante, 'normal') in ('normal', 'holo') and y.idioma in ('es', 'en', 'de', 'fr', 'it', 'ja')
               group by 1, 2, 3 order by max(greatest(p.cm_low_es, p.cm_low_en, p.cm_low_de, p.cm_low_fr, p.cm_low_it, p.cm_low_ja)) desc limit 60) c
        join lateral (select coalesce(z.name_es, z.name) as nombre from public.tcg_cards z where z.id = c.card_id and z.market = c.market limit 1) k on true
        cross join lateral public.precio_movido(c.card_id, c.idioma, v_hoy, 7, true) m
       order by m.ahora - m.antes desc limit 1
    loop
      v := v || jsonb_build_object('clave', 'sube:' || r.card_id, 'tipo', 'sube', 'de', 'cartas', 'icono', 'trendingUp', 'ceja', 'Sube una tuya', 'titulo', 'Tu ' || r.nombre || ', ' || public.euros_texto(r.ahora - r.antes) || ' más',
        'texto', 'En una semana', 'cartas', jsonb_build_array(public.para_ti_carta(r.card_id, r.market)), 'link', '/carta?id=' || r.card_id || case when r.market = 'JP' then '&catalogo=JP' else '' end);
    end loop;
  end if;

  -- CUATRO. Algo que leer: una guía que no has abierto, de lo que te va, y otra cada día.
  v_juega := exists (select 1 from public.user_decks d where d.user_id = p_user) or exists (select 1 from public.tournament_registrations t where t.user_id = p_user);
  v_n := 0;
  for r in
    select g.id, g.slug, g.title, g.cover_image, g.estimated_mins
      from public.guides g left join public.categories c on c.id = g.category_id
     where g.kind = 'guide' and g.published_at <= p_ahora and g.review_status = 'approved' and g.slug is not null
       and not exists (select 1 from public.user_progress p where p.user_id = p_user and p.guide_id = g.id and (p.read_at is not null or p.status = 'completed' or p.started_at is not null))
     order by case when not v_cartas and not v_juega then c.slug = 'conceptos' and g.level = 'beginner'
                   when v_juega and not v_cartas then c.slug = 'play_pokemon'
                   when v_cartas and not v_juega then c.slug in ('market_and_trading', 'fake_detection', 'card_identification', 'history')
                   else true end desc nulls last, md5(g.id::text || v_hoy::text) limit 1
  loop
    v_n := 1;
    v := v || jsonb_build_object('clave', 'lee:' || r.id, 'tipo', 'lee', 'de', 'aprender', 'icono', 'bookOpen', 'ceja', 'Guías de la comunidad', 'titulo', r.title,
      'texto', case when coalesce(r.estimated_mins, 0) > 0 then r.estimated_mins || ' min de lectura' else 'Nueva para ti' end, 'foto', r.cover_image, 'link', '/guia/' || r.slug);
  end loop;

  -- CINCO. Las has leído todas (y ninguna a medias).
  if v_n = 0 and not exists (select 1 from public.user_progress p join public.guides g on g.id = p.guide_id and g.kind = 'guide' and g.published_at <= p_ahora and g.review_status = 'approved'
                              where p.user_id = p_user and p.read_at is null and p.status <> 'completed') then
    v_n := (select count(*) from public.guides g where g.kind = 'guide' and g.published_at <= p_ahora and g.review_status = 'approved');
    if v_n > 0 then
      v := v || jsonb_build_object('clave', 'escribe', 'tipo', 'escribe', 'de', 'aprender', 'icono', 'edit', 'ceja', v_n || ' de ' || v_n || ' guías leídas', 'titulo', 'Te las has leído todas. ¿Escribes la siguiente?', 'texto', 'Elige tema y empieza', 'dex', 235, 'link', '/editor-guia');
    end if;
  end if;

  return (select coalesce(jsonb_agg(x order by i), '[]'::jsonb) from jsonb_array_elements(v) with ordinality as y(x, i) where i <= 6);
-- Inicio no se cae por esto: si algo falla aquí, no hay tarjetas y ya está.
exception when others then
  raise warning 'para_ti_de: %', sqlerrm;
  return '[]'::jsonb;
end $$;
revoke all on function public.para_ti_de(uuid, timestamptz) from public, anon, authenticated;

-- 3. Con cuántas personas te cruzas y si juegas: el cuadro de «Torneo» es el de tus cruces para quien no juega nunca.
create or replace function public.para_ti_cruces(p_user uuid)
returns jsonb
language sql
stable
security definer
set search_path = public, pg_catalog
as $$
  with cruces as (
    select c.user_id as otro, w.card_id, w.prioridad from public.user_wants w
      join public.user_collection c on c.card_id = w.card_id and c.cambio > 0 and c.user_id <> p_user
       and (w.idioma is null or w.idioma = c.idioma) and (w.variante is null or w.variante = coalesce(c.variante, 'normal'))
     where w.user_id = p_user
    union all
    select w.user_id, null, null from public.user_collection c
      join public.user_wants w on w.card_id = c.card_id and w.user_id <> p_user
       and (w.idioma is null or w.idioma = c.idioma) and (w.variante is null or w.variante = coalesce(c.variante, 'normal'))
     where c.user_id = p_user and c.cambio > 0
  ), buenos as (
    select x.* from cruces x join public.user_profiles u on u.id = x.otro
     where u.username is not null and not coalesce(u.is_banned, false) and u.borrado_at is null and not public.hay_bloqueo(p_user, x.otro)
  )
  select jsonb_build_object(
    'juega', exists (select 1 from public.tournament_registrations t where t.user_id = p_user) or exists (select 1 from public.user_decks d where d.user_id = p_user),
    'personas', (select count(distinct otro) from buenos),
    'cartas', coalesce((select jsonb_agg(public.para_ti_carta(z.card_id)) from (select card_id from buenos where card_id is not null group by card_id order by max(prioridad) desc, card_id limit 3) z), '[]'::jsonb))
$$;
revoke all on function public.para_ti_cruces(uuid) from public, anon, authenticated;

-- 4. Dentro de `portada_hoy`, y sin las guías que ya has leído: cuatro leídas y sin curso acabado
-- tapaban la que tenías de verdad a medias.
do $$
declare
  v_def text := pg_get_functiondef('public.portada_hoy()'::regprocedure);
  v_guia constant text := 'where user_id = v_uid and status <> ''completed'' and started_at is not null';
  v_sitio constant text := '''dia'', v_hoy,';
begin
  if position('para_ti_de' in v_def) = 0 then
    if position(v_guia in v_def) = 0 or position(v_sitio in v_def) = 0 then
      raise exception 'portada_hoy no es la que se esperaba: avisa a Claude';
    end if;
    v_def := replace(v_def, v_guia, v_guia || ' and read_at is null');
    execute replace(v_def, v_sitio, v_sitio || '
    -- «Para ti» (1742) y tus cruces, para el cuadro de quien no juega torneos.
    ''para_ti'', public.para_ti_de(v_uid),
    ''cruces'', public.para_ti_cruces(v_uid),');
  end if;
end $$;

notify pgrst, 'reload schema';

-- Comprobación: tiene que dar dos veces true.
select to_regprocedure('public.para_ti_de(uuid, timestamptz)') is not null as funcion, position('para_ti_de' in pg_get_functiondef('public.portada_hoy()'::regprocedure)) > 0 as en_la_portada;
