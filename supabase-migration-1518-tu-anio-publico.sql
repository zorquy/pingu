-- ═══════════════════════════════════════════════════════════════════
-- TU 2026, CON ENLACE PUBLICO SI LO ACTIVAS (tanda 1518)
--
-- PINGU eligio lo recomendado de la propuesta Tu 2026 en PokeDoc: el enlace
-- publico de tu ano, /tu-2026/<usuario>, solo si lo activas al compartir.
-- Al activarlo la web guarda aqui una FOTO de tu resumen (lo de las
-- historias, sin euros salvo que los ensenes); al apagarlo, se borra.
-- Quien abre el enlace, con cuenta o sin ella, lee esa foto y nada mas: tu
-- coleccion sigue siendo tuya.
--
-- Una fila por persona y ano. Se lee todo el mundo (es lo que has hecho
-- publico); se escribe y se borra solo lo tuyo. El resumen va acotado de
-- tamano para que nadie lo use de almacen.
-- Re-ejecutable.
-- ═══════════════════════════════════════════════════════════════════

create table if not exists public.tu_anio_publico (
  user_id uuid not null references auth.users (id) on delete cascade,
  anio integer not null check (anio between 2026 and 2100),
  resumen jsonb not null check (jsonb_typeof(resumen) = 'object' and pg_column_size(resumen) < 16384),
  actualizado timestamptz not null default now(),
  primary key (user_id, anio)
);

alter table public.tu_anio_publico enable row level security;

drop policy if exists tu_anio_publico_leer on public.tu_anio_publico;
create policy tu_anio_publico_leer on public.tu_anio_publico
  for select using (true);

drop policy if exists tu_anio_publico_poner on public.tu_anio_publico;
create policy tu_anio_publico_poner on public.tu_anio_publico
  for insert to authenticated with check (auth.uid() = user_id);

drop policy if exists tu_anio_publico_cambiar on public.tu_anio_publico;
create policy tu_anio_publico_cambiar on public.tu_anio_publico
  for update to authenticated using (auth.uid() = user_id) with check (auth.uid() = user_id);

drop policy if exists tu_anio_publico_quitar on public.tu_anio_publico;
create policy tu_anio_publico_quitar on public.tu_anio_publico
  for delete to authenticated using (auth.uid() = user_id);

grant select on public.tu_anio_publico to anon, authenticated;
grant insert, update, delete on public.tu_anio_publico to authenticated;
