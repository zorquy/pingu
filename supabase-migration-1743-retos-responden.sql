-- 1743: los retos te contestan. Es solo el árbitro de ¿Qué carta es?: no toca ninguna partida ni ninguna carta.
--   1. El tipo se compara igual este escrito en español o en ingles (unas 4.400 cartas lo tienen en español,
--      y con ellas un tipo acertado contaba como fallo). La rareza, igual: Común es Common, y Rare Ultra es Ultra Rare.
--   2. Una pista ya no se gasta en algo que has acertado: se abre la siguiente.
-- Se puede ejecutar dos veces. Al final tienen que salir tres true.

create or replace function public.retos_tipo_clave(p text) returns text
    language sql immutable
    set search_path to 'public'
    as $$
  select case lower(coalesce(p, ''))
    when 'planta' then 'grass' when 'fuego' then 'fire' when 'agua' then 'water'
    when 'rayo' then 'lightning' when 'eléctrico' then 'lightning'
    when 'psíquico' then 'psychic' when 'psíquica' then 'psychic' when 'lucha' then 'fighting'
    when 'oscura' then 'darkness' when 'oscuro' then 'darkness' when 'oscuridad' then 'darkness'
    when 'metálica' then 'metal' when 'metálico' then 'metal' when 'acero' then 'metal'
    when 'hada' then 'fairy' when 'dragón' then 'dragon'
    when 'incolora' then 'colorless' when 'incoloro' then 'colorless'
    else lower(coalesce(p, '')) end;
$$;

create or replace function public.retos_rareza_clave(p text) returns text
    language sql immutable
    set search_path to 'public'
    as $$
  select case lower(coalesce(p, ''))
    when 'none' then '' when 'ninguno' then '' when 'común' then 'common'
    when 'poco común' then 'uncommon' when 'infrecuente' then 'uncommon' when 'rara' then 'rare'
    else lower(coalesce(p, '')) end;
$$;

create or replace function public.retos_palabras(p text) returns text
    language sql immutable
    set search_path to 'public'
    as $$
  select coalesce(string_agg(w, ' ' order by w collate "C"), '') from unnest(string_to_array(coalesce(p, ''), ' ')) as w;
$$;

create or replace function public.retos_carta_det(p_id text, p_r jsonb) RETURNS jsonb
    LANGUAGE plpgsql STABLE
    SET search_path TO 'public'
    AS $$
declare
  g record;
  v_misma boolean;
  v_mismo_nombre boolean;
  v_familia boolean;
  v_nombre text;
  v_ei text;
  v_er text;
  v_fi date;
  v_fr date;
  v_misma_era boolean;
  v_ti text;
  v_tr text;
  v_zi text;
  v_zr text;
  v_ri int;
  v_rr int;
  v_misma_rareza boolean;
begin
  select c.id, c.set_id, c.local_id, c.name, c.dex_ids, c.types, c.rarity, c.rarity_en, s.serie_id, s.release_date
    into g
    from public.tcg_cards c
    left join public.tcg_sets s on s.id = c.set_id and s.market = c.market
   where c.id = p_id and c.market = 'WEST';
  if not found then raise exception 'reto: esa carta no está en el catálogo'; end if;

  v_mismo_nombre := public.retos_clave_nombre(g.name) = public.retos_clave_nombre(p_r->>'name');
  v_misma := g.id = p_r->>'id'
    or (coalesce(g.set_id, '') <> '' and g.set_id = p_r->>'set_id'
        and public.retos_numero_limpio(g.local_id) = public.retos_numero_limpio(p_r->>'local_id')
        and v_mismo_nombre);
  v_familia := coalesce(g.dex_ids && array(select jsonb_array_elements_text(coalesce(p_r->'familia', '[]'::jsonb))::int), false);
  v_nombre := case when v_misma then 'si' when v_mismo_nombre or v_familia then 'casi' else 'no' end;

  v_ei := lower(coalesce(g.serie_id, ''));
  v_er := lower(coalesce(p_r->>'serie_id', ''));
  v_misma_era := v_ei <> '' and v_ei = v_er;
  v_fi := g.release_date;
  v_fr := nullif(left(coalesce(p_r->>'release_date', ''), 10), '')::date;

  v_ti := public.retos_tipo_clave(g.types[1]);
  v_tr := public.retos_tipo_clave(p_r->'types'->>0);

  v_zi := public.retos_rareza_clave(coalesce(nullif(g.rarity_en, ''), g.rarity));
  v_zr := public.retos_rareza_clave(coalesce(nullif(p_r->>'rarity_en', ''), p_r->>'rarity'));
  v_ri := public.retos_rango_rareza(v_zi);
  v_rr := public.retos_rango_rareza(v_zr);
  -- «Rare Ultra» y «Ultra Rare» son la misma: se comparan por sus palabras, sin mirar el orden.
  v_misma_rareza := v_zi <> '' and public.retos_palabras(v_zi) = public.retos_palabras(v_zr);

  return jsonb_build_object(
    'nombre', jsonb_build_object('estado', v_nombre, 'flecha', null)
              || case when v_nombre = 'casi' and v_mismo_nombre then jsonb_build_object('motivo', 'impresion') else '{}'::jsonb end,
    'era', jsonb_build_object(
      'estado', case when v_misma_era then 'si' when v_fi is not null and v_fr is not null and abs(v_fi - v_fr) <= 365 then 'casi' else 'no' end,
      'flecha', case when not v_misma_era and v_fi is not null and v_fr is not null and v_fi <> v_fr then case when v_fr > v_fi then 'nueva' else 'antigua' end end),
    'tipo', jsonb_build_object('estado', case when v_ti <> '' and v_ti = v_tr then 'si' else 'no' end, 'flecha', null),
    'rareza', jsonb_build_object(
      'estado', case when v_misma_rareza then 'si' when v_ri is not null and v_rr is not null and abs(v_ri - v_rr) = 1 then 'casi' else 'no' end,
      'flecha', case when not v_misma_rareza and v_ri is not null and v_rr is not null and v_ri <> v_rr then case when v_rr > v_ri then 'rara' else 'comun' end end)
  );
end;
$$;

create or replace function public.retos_vista(p_juego text, p_datos jsonb, e jsonb) RETURNS jsonb
    LANGUAGE plpgsql STABLE
    SET search_path TO 'public'
    AS $$
declare
  v_fin boolean := public.retos_terminada(p_juego, p_datos, e);
  v_n int;
  v_pub jsonb := e - 'mesa' - 'abierta' - 'cerrada';
  v_pistas jsonb := '{}'::jsonb;
  v_k text;
  v_it jsonb;
  v_sabe text[] := '{}';
begin
  if p_juego = 'carta' then
    v_n := jsonb_array_length(coalesce(e->'intentos', '[]'));
    if v_fin then
      foreach v_k in array array['era', 'tipo', 'rareza', 'ilustrador', 'inicial'] loop
        v_pistas := v_pistas || jsonb_build_object(v_k, p_datos->'pistas'->v_k);
      end loop;
    else
      -- Una por fallo, y nunca de algo que ya has acertado (la misma cuenta que pistasAbiertas).
      for v_it in select x from jsonb_array_elements(coalesce(e->'intentos', '[]')) with ordinality as t(x, i) order by i loop
        v_sabe := v_sabe || array(select k from unnest(array['era', 'tipo', 'rareza']) as k where v_it->'det'->k->>'estado' = 'si');
        select t.k into v_k from unnest(array['era', 'tipo', 'rareza', 'ilustrador', 'inicial']) with ordinality as t(k, i)
          where not t.k = any(v_sabe) and not v_pistas ? t.k order by t.i limit 1;
        if v_k is not null then v_pistas := v_pistas || jsonb_build_object(v_k, p_datos->'pistas'->v_k); end if;
      end loop;
    end if;
    return v_pub || jsonb_build_object('terminada', v_fin, 'pistas', v_pistas,
      'foto', case when v_fin then null else p_datos->'fotos'->>least(v_n, 5) end,
      'respuesta', case when v_fin then p_datos->'respuesta'->>'id' end);
  elsif p_juego = 'caro' then
    v_n := jsonb_array_length(coalesce(e->'respuestas', '[]'));
    return v_pub || jsonb_build_object('terminada', v_fin,
      'precios', (select coalesce(jsonb_agg(p order by i), '[]'::jsonb) from jsonb_array_elements(p_datos->'precios') with ordinality as x(p, i) where i <= v_n + 1));
  elsif p_juego = 'silueta' then
    v_n := jsonb_array_length(coalesce(e->'elegidos', '[]')) - case when coalesce((e->>'acertada')::boolean, false) then 1 else 0 end;
    return v_pub || jsonb_build_object('terminada', v_fin,
      'foto', case when v_fin then null else p_datos->'fotos'->>least(v_n, 2) end,
      'buena', case when v_fin then (p_datos->>'buena')::int end);
  elsif p_juego = 'ordena' then
    return v_pub || jsonb_build_object('terminada', v_fin,
      'bien', (select coalesce(jsonb_agg(public.retos_ordena_bien(p_datos->'precios', o) order by i), '[]'::jsonb) from jsonb_array_elements(coalesce(e->'intentos', '[]')) with ordinality as x(o, i)),
      'precios', case when v_fin then p_datos->'precios' end);
  elsif p_juego = 'expansion' then
    v_n := jsonb_array_length(coalesce(e->'elegidas', '[]'));
    return v_pub || jsonb_build_object('terminada', v_fin,
      'buenas', (select coalesce(jsonb_agg(b order by i), '[]'::jsonb) from jsonb_array_elements(coalesce(p_datos->'buenas', '[]')) with ordinality as x(b, i) where i <= v_n));
  elsif p_juego = 'parejas' then
    return v_pub || jsonb_build_object('terminada', v_fin,
      -- Las que ya están hechas, en su hueco (para volver a la mesa a medias).
      'descubiertas', (select coalesce(jsonb_object_agg(h - 1, c), '{}'::jsonb) from jsonb_array_elements(coalesce(e->'mesa', '[]')) with ordinality as x(c, h) where coalesce(e->'hechas', '[]') @> c),
      'abierta', case when e->>'abierta' is not null then jsonb_build_object('hueco', (e->>'abierta')::int, 'carta', (e->'mesa'->>((e->>'abierta')::int))::int) end);
  end if;
  return v_pub || jsonb_build_object('terminada', v_fin);
end;
$$;

revoke all on function public.retos_tipo_clave(text) from public, anon, authenticated;
revoke all on function public.retos_rareza_clave(text) from public, anon, authenticated;
revoke all on function public.retos_palabras(text) from public, anon, authenticated;
revoke all on function public.retos_carta_det(text, jsonb) from public, anon, authenticated;
revoke all on function public.retos_vista(text, jsonb, jsonb) from public, anon, authenticated;

select
  public.retos_tipo_clave('Planta') = public.retos_tipo_clave('Grass') as tipo_igual,
  public.retos_palabras(public.retos_rareza_clave('Ultra Rare')) = public.retos_palabras(public.retos_rareza_clave('Rare Ultra')) as rareza_igual,
  (public.retos_vista('carta',
    '{"pistas":{"era":"sm","tipo":"Grass","rareza":{"rarity":"Common"},"ilustrador":"X","inicial":"P"},"fotos":["a","b","c","d","e","f"]}'::jsonb,
    '{"intentos":[{"id":"x","det":{"era":{"estado":"si"},"tipo":{"estado":"no"},"rareza":{"estado":"no"},"nombre":{"estado":"no"}}}]}'::jsonb)->'pistas') = '{"tipo":"Grass"}'::jsonb as pista_nueva;
