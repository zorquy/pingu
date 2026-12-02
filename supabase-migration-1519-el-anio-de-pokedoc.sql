-- ═══════════════════════════════════════════════════════════════════
-- EL 2026 DE POKEDOC, Y TU FRENTE A LA COMUNIDAD (tanda 1519)
--
-- PINGU eligio lo recomendado de la propuesta Tu 2026 en PokeDoc: comparar
-- con la comunidad (el Top 3 por ciento) y una pagina El 2026 de PokeDoc
-- para todo el mundo. Las cifras de todos no las puede sacar el navegador
-- (solo ve lo suyo), asi que las calcula la base UNA vez por noche y las
-- deja en tu_anio_comunidad, que lee todo el mundo:
--   coleccionistas y cartas del ano, los cortes de cuantas cartas anadio
--   cada persona (mediana, top 25, 10, 5, 3 y 1 por ciento), los Pokemon,
--   las energias y las expansiones que mas se anadieron, el mes mas fuerte
--   y la carta mas anadida.
-- Solo personas (las tiendas meten su stock y lo desharian todo), y solo
-- lo anadido ese ano en hora de Espana.
--
-- El freno: fuera del 1 de diciembre al 20 de enero la funcion sale sin
-- leer nada, asi que el cron diario no cuesta nada el resto del ano. Y no
-- gasta en Netlify: va con pg_cron, como el timbre (1310).
-- Re-ejecutable.
-- ═══════════════════════════════════════════════════════════════════

create table if not exists public.tu_anio_comunidad (
  anio integer primary key,
  datos jsonb not null,
  calculado timestamptz not null default now()
);

alter table public.tu_anio_comunidad enable row level security;

drop policy if exists tu_anio_comunidad_leer on public.tu_anio_comunidad;
create policy tu_anio_comunidad_leer on public.tu_anio_comunidad
  for select using (true);

grant select on public.tu_anio_comunidad to anon, authenticated;

create or replace function public.tu_anio_comunidad_calcular(p_anio integer default 2026, p_siempre boolean default false)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_desde timestamptz := make_timestamptz(p_anio, 1, 1, 0, 0, 0, 'Europe/Madrid');
  v_hasta timestamptz := make_timestamptz(p_anio + 1, 1, 1, 0, 0, 0, 'Europe/Madrid');
  v_datos jsonb;
begin
  if not p_siempre and (now() < make_timestamptz(p_anio, 12, 1, 0, 0, 0, 'Europe/Madrid') or now() > make_timestamptz(p_anio + 1, 1, 20, 0, 0, 0, 'Europe/Madrid')) then
    return null;
  end if;

  v_datos := (
    with lineas as (
      select c.user_id, c.card_id, c.market, greatest(c.cantidad, 1) as n, c.created_at
      from public.user_collection c
      join public.user_profiles p on p.id = c.user_id and p.tipo = 'persona'
      where c.created_at >= v_desde and c.created_at < v_hasta
    ),
    por_persona as (
      select user_id, sum(n)::int as n from lineas group by user_id
    ),
    con_carta as (
      select l.n, l.created_at, t.id, t.set_id, t.market, t.types, t.dex_ids
      from lineas l
      join public.tcg_cards t on t.id = l.card_id and t.market = l.market
    )
    select jsonb_build_object(
      'anio', p_anio,
      'coleccionistas', (select count(*) from por_persona),
      'cartas', (select coalesce(sum(n), 0) from por_persona),
      'cortes', (
        select jsonb_build_object(
          'mediana', percentile_disc(0.5) within group (order by n),
          'top25', percentile_disc(0.75) within group (order by n),
          'top10', percentile_disc(0.9) within group (order by n),
          'top5', percentile_disc(0.95) within group (order by n),
          'top3', percentile_disc(0.97) within group (order by n),
          'top1', percentile_disc(0.99) within group (order by n)
        ) from por_persona
      ),
      'pokemon', (
        select coalesce(jsonb_agg(jsonb_build_object('dex', dex, 'cartas', cartas) order by cartas desc, dex), '[]'::jsonb)
        from (
          select d as dex, sum(cc.n)::int as cartas
          from con_carta cc, unnest(cc.dex_ids) d
          group by d order by cartas desc, d limit 5
        ) x
      ),
      'energias', (
        select coalesce(jsonb_agg(jsonb_build_object('tipo', tipo, 'cartas', cartas) order by cartas desc, tipo), '[]'::jsonb)
        from (
          select cc.types[1] as tipo, sum(cc.n)::int as cartas
          from con_carta cc
          where cc.types[1] is not null
          group by 1 order by cartas desc, 1 limit 5
        ) x
      ),
      'expansiones', (
        select coalesce(jsonb_agg(jsonb_build_object('set_id', set_id, 'nombre', nombre, 'cartas', cartas) order by cartas desc, set_id), '[]'::jsonb)
        from (
          select cc.set_id, max(coalesce(s.name, s.name_en, cc.set_id)) as nombre, sum(cc.n)::int as cartas
          from con_carta cc
          left join public.tcg_sets s on s.id = cc.set_id and s.market = cc.market
          group by cc.set_id order by cartas desc, cc.set_id limit 3
        ) x
      ),
      'meses', (
        select jsonb_agg(coalesce(m.cartas, 0) order by g.mes)
        from generate_series(1, 12) as g(mes)
        left join (
          select extract(month from (l.created_at at time zone 'Europe/Madrid'))::int as mes, sum(l.n)::int as cartas
          from lineas l group by 1
        ) m on m.mes = g.mes
      ),
      'carta', (
        select jsonb_build_object('id', t.id, 'market', t.market, 'set_id', t.set_id, 'local_id', t.local_id, 'name', t.name, 'name_es', t.name_es, 'image_path', t.image_path, 'cartas', x.cartas)
        from (
          select cc.id, cc.market, sum(cc.n)::int as cartas
          from con_carta cc group by cc.id, cc.market order by cartas desc, cc.id limit 1
        ) x
        join public.tcg_cards t on t.id = x.id and t.market = x.market
      )
    )
  );

  insert into public.tu_anio_comunidad (anio, datos, calculado)
  values (p_anio, v_datos, now())
  on conflict (anio) do update set datos = excluded.datos, calculado = excluded.calculado;

  return v_datos;
end;
$$;

revoke all on function public.tu_anio_comunidad_calcular(integer, boolean) from public, anon, authenticated;

-- Cada noche a las 4 y 17 (hora del servidor). El freno va dentro.
do $$
begin
  perform cron.schedule('pokedoc-tu-anio', '17 4 * * *', 'select public.tu_anio_comunidad_calcular(2026)');
exception when undefined_function or invalid_schema_name then
  raise notice 'pg_cron no esta activado: activalo en Supabase, Database, Extensions y vuelve a ejecutar esto.';
end $$;

-- Y la primera vez, ya: la pagina tiene cifras desde hoy.
select public.tu_anio_comunidad_calcular(2026, true);
