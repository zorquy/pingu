-- Tanda 1561 — Una noticia firmada como creador de contenido.
--
-- PINGU: en el editor de una noticia, quien es del equipo y ademas tiene la
-- marca de creador elige como firma: como equipo de PokeDoc (lo de siempre: no
-- cuenta como suya en Creadores) o como creador de contenido (sale con su
-- nombre y cuenta como aportacion suya en Creadores y en Con PokeDoc).
-- Se puede ejecutar dos veces. SCHEMA 1561.

-- ── 1. La firma, en el articulo ──
alter table public.guides add column if not exists firma text not null default 'equipo';
do $$
begin
  alter table public.guides add constraint guides_firma_valida check (firma in ('equipo', 'creador'));
exception when duplicate_object then null;
end $$;

-- ── 2. Solo firma como creador quien tiene la marca (y solo en noticias) ──
-- Si no, la base la deja en equipo: el candado de verdad esta aqui, el editor
-- solo esconde la opcion a quien no puede usarla.
create or replace function public.guides_firma_de_creador()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  if new.firma = 'creador' and (new.kind is distinct from 'news' or not public.es_creador(new.author_id)) then
    new.firma := 'equipo';
  end if;
  return new;
end;
$$;
revoke all on function public.guides_firma_de_creador() from public;

drop trigger if exists guides_firma_de_creador on public.guides;
create trigger guides_firma_de_creador before insert or update of firma, kind, author_id on public.guides
  for each row execute function public.guides_firma_de_creador();
