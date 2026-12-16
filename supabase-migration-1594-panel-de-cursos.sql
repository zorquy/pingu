-- Tanda 1594: el panel de cursos de /admin.
--
-- Cuántos EMPIEZAN cada curso, cuántos lo ACABAN, sus medallas y en qué pantalla
-- lo dejan los que no lo acaban. Son filas de user_progress y course_attempts de
-- TODA la gente, y su RLS solo deja ver las propias; por eso va en una función
-- que comprueba que quien pregunta es del equipo (is_admin, con su doble factor).
-- Solo devuelve cuentas: ni quién ni cuándo.
--
-- Empezar un curso es la fila con status started o completed (markCourseStarted);
-- leer la guía crea la fila sin ese status y no cuenta. La pantalla en la que lo
-- dejan es current_block de los que lo empezaron y no lo han acabado.

create or replace function public.panel_de_cursos()
returns table (
  guide_id uuid,
  empezados bigint,
  acabados bigint,
  intentos bigint,
  oros bigint,
  platas bigint,
  bronces bigint,
  dejan jsonb
)
language plpgsql
stable
security definer
set search_path = public, pg_catalog
as $$
begin
  if not public.is_admin() then
    raise exception 'Solo para el equipo' using errcode = '42501';
  end if;
  return query
  select
    g.id,
    (select count(*) from user_progress up
      where up.guide_id = g.id and (up.status in ('started', 'completed') or up.completed_at is not null)),
    (select count(*) from user_progress up where up.guide_id = g.id and up.completed_at is not null),
    (select count(*) from course_attempts a where a.guide_id = g.id),
    (select count(distinct a.user_id) from course_attempts a where a.guide_id = g.id and a.medal = 'oro'),
    (select count(distinct a.user_id) from course_attempts a where a.guide_id = g.id and a.medal = 'plata'),
    (select count(distinct a.user_id) from course_attempts a where a.guide_id = g.id and a.medal = 'bronce'),
    coalesce((
      select jsonb_object_agg(d.pantalla, d.n)
      from (
        select up.current_block as pantalla, count(*) as n
        from user_progress up
        where up.guide_id = g.id
          and up.status = 'started'
          and up.completed_at is null
          and up.current_block is not null
        group by up.current_block
      ) d
    ), '{}'::jsonb)
  from guides g
  where g.published_at is not null
    and coalesce(g.kind, 'guide') = 'guide';
end;
$$;

revoke all on function public.panel_de_cursos() from public;
grant execute on function public.panel_de_cursos() to authenticated;
