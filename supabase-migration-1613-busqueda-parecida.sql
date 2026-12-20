-- Tanda 1613: busqueda parecida de cartas.
--
-- PINGU: estaria guay que busques algo y sea busqueda relativa, si buscas algo
-- parecido que te salga (por ejemplo rayquaza dominio delta).
-- La busqueda de siempre pide que TODAS las palabras esten en el nombre. Cuando
-- asi no sale nada, la web pregunta aqui: cada carta suma lo que se le parece cada
-- palabra (pg_trgm, word_similarity), asi que una errata (rayqaza) o una palabra
-- de mas (dominio) ya no dejan la lista vacia. La palabra delta cuenta tambien
-- como el simbolo griego de las cartas delta. tcg_cards ya tiene su indice
-- trigram en name_search (tcg_cards_name_search_trgm_idx).
-- Sin palabras con INTO a proposito: el editor de Supabase las confunde con crear
-- una tabla (tanda 1281). Se puede ejecutar mas de una vez.

create extension if not exists pg_trgm;

create or replace function public.buscar_cartas_parecidas(p_texto text, p_market text default 'WEST', p_limite integer default 60)
returns table(id text, puntos real)
language plpgsql stable security invoker set search_path = public, pg_catalog as $$
declare
  v_q text := regexp_replace(public.immutable_unaccent(lower(coalesce(p_texto, ''))), '[[:punct:]]+', ' ', 'g');
  v_palabras text[];
  v_delta boolean;
begin
  v_palabras := array(
    select distinct w from regexp_split_to_table(btrim(v_q), '\s+') w
    where char_length(w) >= 2 and w <> 'delta'
    limit 6
  );
  v_delta := v_q ~ '(^|\s)delta(\s|$)';
  if coalesce(array_length(v_palabras, 1), 0) = 0 and not v_delta then
    return;
  end if;
  perform set_config('pg_trgm.word_similarity_threshold', '0.5', true);
  return query
    select c.id,
      ((select coalesce(sum(word_similarity(w, c.name_search)), 0) from unnest(v_palabras) w)
        + case when v_delta and (c.name_search like '%δ%' or c.name_search like '%delta%') then 0.5 else 0 end)::real as puntos
    from public.tcg_cards c
    where c.market = coalesce(p_market, 'WEST')
      and (
        exists (select 1 from unnest(v_palabras) w where w <% c.name_search)
        or (v_delta and (c.name_search like '%δ%' or c.name_search like '%delta%'))
      )
    order by puntos desc, c.name_search, c.id
    limit least(greatest(coalesce(p_limite, 60), 1), 200);
end $$;

revoke all on function public.buscar_cartas_parecidas(text, text, integer) from public;
grant execute on function public.buscar_cartas_parecidas(text, text, integer) to anon, authenticated;
