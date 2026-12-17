-- Tanda 1596: las lecturas de cada guía, contadas de verdad.
--
-- La guía sumaba su lectura desde el navegador con un update a guides que nunca
-- salía (la consulta no se esperaba, y supabase-js no la manda hasta entonces) y
-- que, aunque saliera, la RLS solo deja al autor. Así que view_count se quedó
-- casi a cero y «N lecturas» (que sale desde 10) no se veía en ninguna guía.
--
-- Ahora la suma una función, como forum_ver_tema con los temas del foro. Y para
-- no empezar de cero, cada guía publicada toma las visitas a su página que ya
-- guarda la analítica (page_views, sin robots), si son más que las que tiene.

create or replace function public.sumar_lectura_de_guia(p_guia uuid)
returns void
language sql
security definer
set search_path = public, pg_catalog
as $$
  update guides
  set view_count = coalesce(view_count, 0) + 1
  where id = p_guia
    and published_at is not null;
$$;

revoke all on function public.sumar_lectura_de_guia(uuid) from public;
grant execute on function public.sumar_lectura_de_guia(uuid) to anon, authenticated;

update guides g
set view_count = v.visitas
from (
  select g2.id, count(pv.id) as visitas
  from guides g2
  join page_views pv
    on pv.path in ('/guia/' || g2.slug, '/noticias/' || g2.slug)
   and coalesce(pv.is_bot, false) = false
  where g2.published_at is not null
    and g2.slug is not null
  group by g2.id
) v
where g.id = v.id
  and v.visitas > coalesce(g.view_count, 0);
