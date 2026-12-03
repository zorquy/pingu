-- ============================================================
-- Migración (tanda 1527, D de la propuesta «PokeDoc como una app»): lo que
-- tarda cada página EN EL MÓVIL, comparado con el periodo de antes.
--
-- /admin ya pintaba el p75 por página (la 821, vitales_resumen), pero
-- mezclando móvil y PC y sin decir si iba a mejor o a peor. Esta función da,
-- por página, el p75 de LCP, INP y CLS del periodo elegido (los últimos N
-- días) y el del periodo igual de largo justo anterior, solo de móvil, solo
-- de PC o de todo (p_movil nulo). Lo que empeora lo decide /admin
-- (admin/js/velocidad.js), que es lo que se prueba en node.
--
-- Va con los permisos de quien llama (security invoker): page_vitals solo la
-- lee el equipo, así que a cualquier otro le contesta vacío.
-- Cada sentencia va por su lado (la 631): nada de tablas temporales.
-- ============================================================

create or replace function vitales_comparar(p_dias integer default 7, p_movil boolean default true)
returns table (
  path text,
  visitas bigint,
  lcp_p75 integer,
  inp_p75 integer,
  cls_p75 numeric,
  visitas_antes bigint,
  lcp_antes integer,
  inp_antes integer,
  cls_antes numeric
)
language sql stable security invoker
set search_path = public
as $$
  with periodo as (
    select greatest(1, least(coalesce(p_dias, 7), 45)) as n
  ),
  filas as (
    select
      v.path, v.lcp_ms, v.inp_ms, v.cls_mil,
      (v.created_at > now() - make_interval(days => (select n from periodo))) as ahora
    from page_vitals v
    where v.created_at > now() - make_interval(days => 2 * (select n from periodo))
      and (p_movil is null or v.movil = p_movil)
  )
  select
    f.path,
    count(*) filter (where f.ahora) as visitas,
    (percentile_cont(0.75) within group (order by f.lcp_ms) filter (where f.ahora))::integer as lcp_p75,
    (percentile_cont(0.75) within group (order by f.inp_ms) filter (where f.ahora))::integer as inp_p75,
    round((percentile_cont(0.75) within group (order by f.cls_mil) filter (where f.ahora))::numeric / 1000, 3) as cls_p75,
    count(*) filter (where not f.ahora) as visitas_antes,
    (percentile_cont(0.75) within group (order by f.lcp_ms) filter (where not f.ahora))::integer as lcp_antes,
    (percentile_cont(0.75) within group (order by f.inp_ms) filter (where not f.ahora))::integer as inp_antes,
    round((percentile_cont(0.75) within group (order by f.cls_mil) filter (where not f.ahora))::numeric / 1000, 3) as cls_antes
  from filas f
  group by f.path
  having count(*) filter (where f.ahora) > 0
  order by count(*) filter (where f.ahora) desc
  limit 60
$$;

grant execute on function vitales_comparar(integer, boolean) to authenticated;

notify pgrst, 'reload schema';
