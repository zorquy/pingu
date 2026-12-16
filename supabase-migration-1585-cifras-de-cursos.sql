-- Tanda 1585 — Las cifras de cada curso, a la vista (PINGU eligió lo recomendado de
-- «Cursos por temas»): cuántas personas han completado cada curso y cuántas con
-- oro. Están en user_progress (completed_at) y course_attempts (medal), pero la RLS
-- solo deja leer las filas propias; esta función da los TOTALES, sin decir quién.
-- Se puede ejecutar más de una vez.

create or replace function public.cifras_de_cursos(p_ids uuid[] default null)
returns table (guide_id uuid, completados bigint, oros bigint)
language sql
stable
security definer
set search_path = public, pg_catalog
as $$
  select
    g.id,
    (select count(*) from user_progress up where up.guide_id = g.id and up.completed_at is not null),
    (select count(distinct a.user_id) from course_attempts a where a.guide_id = g.id and a.medal = 'oro')
  from guides g
  where g.published_at is not null
    and g.review_status = 'approved'
    and (p_ids is null or g.id = any (p_ids))
$$;

revoke all on function public.cifras_de_cursos(uuid[]) from public;
grant execute on function public.cifras_de_cursos(uuid[]) to anon, authenticated;
