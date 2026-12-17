-- Tanda 1599: las cartas gradeadas, a la vista en el Mercado.
--
-- PINGU: «esta carta está en PSA 8, lo sé porque si la abres te pone PSA 8…
-- debería estar con la etiqueta roja de PSA», como en el escaparate de una tienda.
-- La lista del Mercado (mercado_con_tiendas) no trae el gradeo de cada copia, y
-- cambiarle lo que devuelve obliga a rehacerla entera. Esta función, aparte, da
-- para las cartas que se ven el mejor gradeo que alguien ofrece de cada una, con
-- los mismos filtros que intercambios_de_carta (lo que ya se ve al abrirla).

create or replace function public.mercado_gradeadas(p_ids text[])
returns table (card_id text, gradeo text)
language sql
stable
security definer
set search_path = public, pg_catalog
as $$
  select distinct on (c.card_id) c.card_id, c.gradeo
  from public.user_collection c
  join public.user_profiles p on p.id = c.user_id
  where c.card_id = any ((coalesce(p_ids, array[]::text[]))[1:200])
    and c.gradeo is not null
    and c.cambio > 0
    and public.cambio_libres_de(c.id, c.cambio, c.cantidad) > 0
    and not coalesce(p.is_banned, false)
    and c.user_id is distinct from auth.uid()
  order by c.card_id, (regexp_match(c.gradeo, '[0-9]+(?:[.][0-9]+)?'))[1]::numeric desc nulls last, c.updated_at desc;
$$;

revoke all on function public.mercado_gradeadas(text[]) from public;
grant execute on function public.mercado_gradeadas(text[]) to anon, authenticated;
