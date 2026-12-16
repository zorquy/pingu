-- Tanda 1591 — Insignia por tema («Cursos por temas», los motivos para hacer cursos).
-- Un logro por cada tema de Aprender: se consigue al completar TODOS sus cursos.
-- Lo comprueba la web al acabar un curso (`cursos_tema` en js/gamification.js),
-- y si lo pones de logro destacado, tu foto del perfil lleva el aro de su color.
-- Se puede ejecutar dos veces: un tema nuevo saca su logro al volver a pasarla.
-- Sin tablas nuevas ni funciones: solo filas en achievement_definitions.

insert into public.achievement_definitions (id, title, description, emoji, rarity, xp_reward, is_active, condition, objetivo)
select
  'tema_' || c.slug,
  'Tema completo: ' || c.name,
  'Completaste todos los cursos de «' || c.name || '».',
  'graduationCap',
  'gold',
  100,
  true,
  jsonb_build_object('type', 'cursos_tema', 'tema', c.slug, 'count', 1),
  'Completa todos los cursos de «' || c.name || '».'
from public.categories c
where coalesce(trim(c.slug), '') <> '' and coalesce(trim(c.name), '') <> ''
on conflict (id) do update set
  title = excluded.title,
  description = excluded.description,
  emoji = excluded.emoji,
  rarity = excluded.rarity,
  xp_reward = excluded.xp_reward,
  condition = excluded.condition,
  objetivo = excluded.objetivo;
