-- Tanda 1759 — La Pokédex por mecánica: ex, VMAX, GX, TAG TEAM…
-- Las cartas de una mecánica salen de su nombre inglés, con las mismas reglas que
-- js/mecanicas.js: si cambia una, cambia la otra. No guarda nada ni toca ninguna tabla.

create or replace function public.tcg_mecanicas_de(p_nombre text, p_clase text, p_dia date, p_dex integer[])
returns text[] language sql immutable parallel safe as $$
  select case
    when n is null or n = '' or coalesce(p_clase, '') in ('Trainer', 'Entrenador', 'Energy', 'Energía') then '{}'::text[]
    else array_remove(array[
      case
        when n ~ 'GX$' then case when position('&' in n) > 0 or coalesce(cardinality(p_dex), 0) > 1 then 'tag-team' else 'gx' end
        when n ~ 'V-UNION' then 'v-union'
        when n ~ ' VMAX$' then 'vmax'
        when n ~ ' VSTAR$' then 'vstar'
        when n ~ ' V$' and n !~ '^Unown' then 'v'
        when n ~ '^Radiant ' then 'radiante'
        when n ~ ' BREAK$' then 'turbo'
        when n ~ 'LEGEND$' then 'leyenda'
        when n ~* 'LV\.? ?X$' then 'nivel-x'
        when n ~ '^Shining ' then 'shining'
        when n ~ '[- ]EX$' then case when n ~ '^M ?[A-Z]' then 'mega-ex-xy' else 'ex-xy' end
        when n ~ ' ex( δ| Delta Species)*$' then case
          when n ~ 'δ|Delta' or p_dia < date '2009-01-01' then 'ex-2003'
          when p_dia < date '2019-01-01' then case when n ~ '^(M ?[A-Z]|Mega )' then 'mega-ex-xy' else 'ex-xy' end
          when n ~ '^Mega ' then 'mega-ex' else 'ex' end
      end,
      case when n ~ '★|☆' or (n ~ ' Star$' and n !~ 'Prism Star$') then 'estrella' end,
      case when n ~ 'δ|Delta Species' then 'delta' end
    ], null) end
  from (select split_part(coalesce(nullif(p_nombre, ''), ''), ' — ', 1) as n) x;
$$;

-- El primer filtro, barato: de 49.000 cartas deja unas 8.000, y solo a esas se les mira el resto.
create or replace function public.cartas_de_mecanica(p_mecanica text, p_market text default 'WEST')
returns setof public.tcg_cards language sql stable set search_path = public as $$
  select c.*
    from public.tcg_cards c join public.tcg_sets s on s.id = c.set_id and s.market = c.market
   where c.market = p_market and not s.oculto and coalesce(s.serie_id, '') <> 'tcgp'
     and coalesce(nullif(c.name_en, ''), c.name) ~* '(ex|gx|v|vmax|vstar|break|legend|x|star|★|☆|δ|species)($| — )|v-union|^radiant |^shining |δ|★|☆'
     and p_mecanica = any (public.tcg_mecanicas_de(coalesce(nullif(c.name_en, ''), c.name), c.category, s.release_date, c.dex_ids));
$$;

create or replace function public.mecanicas_resumen(p_market text default 'WEST')
returns table(mecanica text, cartas integer) language sql stable set search_path = public as $$
  select m.id, count(*)::int
    from public.tcg_cards c join public.tcg_sets s on s.id = c.set_id and s.market = c.market
    cross join lateral unnest(public.tcg_mecanicas_de(coalesce(nullif(c.name_en, ''), c.name), c.category, s.release_date, c.dex_ids)) as m(id)
   where c.market = p_market and not s.oculto and coalesce(s.serie_id, '') <> 'tcgp'
     and coalesce(nullif(c.name_en, ''), c.name) ~* '(ex|gx|v|vmax|vstar|break|legend|x|star|★|☆|δ|species)($| — )|v-union|^radiant |^shining |δ|★|☆'
   group by m.id;
$$;

revoke all on function public.cartas_de_mecanica(text, text), public.mecanicas_resumen(text) from public;
grant execute on function public.tcg_mecanicas_de(text, text, date, integer[]), public.cartas_de_mecanica(text, text), public.mecanicas_resumen(text) to anon, authenticated, service_role;

notify pgrst, 'reload schema';

-- Comprobación: tienen que salir tres true.
select (select cartas from public.mecanicas_resumen('WEST') where mecanica = 'vmax') > 200 as occidental,
       (select cartas from public.mecanicas_resumen('JP') where mecanica = 'vmax') > 200 as japones,
       (select count(*) from public.cartas_de_mecanica('tag-team', 'WEST')) > 100 as cartas;
