-- ============================================================
-- Migración (tanda 1531, B de la propuesta «PokeDoc como una app»): la ficha
-- de otra persona en UNA consulta.
--
-- /usuario pedía la persona por su nombre y, con su id ya sabido, su
-- reputación y lo que da y busca: dos viajes seguidos, y la tarjeta de Cambios
-- llegaba tarde y empujaba las pestañas (la 1526 lo dejó dicho). Esta función
-- lo trae todo de una vez: la fila del perfil, la reputación (reputacion_de) y
-- las dos cuentas de la tarjeta, contadas COMO LA WEB (perfil-cambios.js):
-- lo que da, cartas distintas por carta y catálogo de las 500 primeras filas de
-- intercambios_de_persona; lo que busca, cartas distintas de sus 1000 deseos
-- más recientes.
--
-- Va con los permisos de quien llama (security invoker): cada trozo pasa por
-- las mismas reglas que las consultas sueltas de antes. El nombre se compara
-- sin mayúsculas y sin comodines (el ilike de antes trataba el guion bajo de un
-- nombre como comodín).
-- Cada sentencia va por su lado (la 631): nada de tablas temporales.
-- ============================================================

create or replace function ficha_de_persona(p_usuario text)
returns jsonb
language sql stable security invoker
set search_path = public
as $$
  with persona as (
    select up.* from user_profiles up
    where lower(up.username) = lower(trim(p_usuario))
    limit 1
  )
  select case when not exists (select 1 from persona) then null else jsonb_build_object(
    'perfil', (select to_jsonb(p) from persona p),
    'rep', (select to_jsonb(r) from persona p, reputacion_de(p.id) r limit 1),
    'da', (select count(distinct (d.card_id, coalesce(d.market, 'WEST'))) from persona p, intercambios_de_persona(p.id, 500) d),
    'busca', (select count(distinct w.card_id) from (
      select uw.card_id from user_wants uw, persona p
      where uw.user_id = p.id
      order by uw.created_at desc
      limit 1000
    ) w)
  ) end
$$;

grant execute on function ficha_de_persona(text) to anon, authenticated;

notify pgrst, 'reload schema';
