-- Tanda 1762 — Imágenes propias en los álbumes (el «Michi method»).
--
-- Cada página de un álbum puede llevar un título e imágenes que ocupan varios
-- bolsillos. Solo las sube su dueño: PokeDoc no ofrece ninguna.
--
-- `fondos` guarda, por número de página (desde 0):
--   { "0": { "titulo": "…", "img": [ { "r": "<uid>/<nombre>.webp", "x": 0, "y": 0,
--     "c": 3, "f": 2, "px": 50, "py": 50, "z": 1, "e": true } ] } }
-- r, el archivo; x e y, el primer bolsillo; c y f, cuántos ocupa; px, py y z, el
-- encuadre; e, si se ve entera. Se guarda la RUTA y nunca una dirección: así nadie
-- puede colar en un álbum público una imagen de otra web.
--
-- El cubo es público con nombre al azar (como las fotos de tienda): sin eso la web no
-- puede dibujar la página para compartirla. Nadie puede listar lo de otra persona.
-- Se puede ejecutar más de una vez.

create or replace function public.album_fondos_valen(f jsonb, dueno uuid)
returns boolean
language plpgsql
immutable
set search_path to 'public', 'pg_catalog'
as $$
declare
  k text;
  p jsonb;
  i jsonb;
begin
  if f is null or jsonb_typeof(f) <> 'object' or length(f::text) > 40000 then return false; end if;
  for k, p in select * from jsonb_each(f) loop
    if k !~ '^[0-9]{1,3}$' or jsonb_typeof(p) <> 'object' then return false; end if;
    if p ? 'titulo' and (jsonb_typeof(p->'titulo') <> 'string' or length(p->>'titulo') > 60) then return false; end if;
    if p ? 'img' then
      if jsonb_typeof(p->'img') <> 'array' or jsonb_array_length(p->'img') > 16 then return false; end if;
      for i in select * from jsonb_array_elements(p->'img') loop
        if coalesce(i->>'r', '') !~ ('^' || dueno::text || '/[0-9a-z-]{8,60}[.](jpg|png|webp)$') then return false; end if;
      end loop;
    end if;
  end loop;
  return true;
end $$;

alter table public.user_albums add column if not exists fondos jsonb not null default '{}'::jsonb;
alter table public.user_albums drop constraint if exists user_albums_fondos_check;
alter table public.user_albums add constraint user_albums_fondos_check check (public.album_fondos_valen(fondos, user_id));

-- ── El cubo ──
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('album-fotos', 'album-fotos', true, 5242880, array['image/jpeg', 'image/png', 'image/webp'])
on conflict (id) do update set public = excluded.public, file_size_limit = excluded.file_size_limit, allowed_mime_types = excluded.allowed_mime_types;

-- Veinte por persona: sobra para un álbum entero y el almacén se paga.
create or replace function public.album_fotos_caben()
returns boolean
language sql
stable
security definer
set search_path to 'public', 'pg_catalog'
as $$
  select auth.uid() is not null and (select count(*) from storage.objects o
    where o.bucket_id = 'album-fotos' and o.name like auth.uid()::text || '/%') < 20
$$;
revoke all on function public.album_fotos_caben() from public, anon;
grant execute on function public.album_fotos_caben() to authenticated;

drop policy if exists "album_fotos_ver" on storage.objects;
create policy "album_fotos_ver" on storage.objects for select to authenticated
  using (bucket_id = 'album-fotos' and ((storage.foldername(name))[1] = auth.uid()::text or public.is_admin()));

drop policy if exists "album_fotos_subir" on storage.objects;
create policy "album_fotos_subir" on storage.objects for insert to authenticated
  with check (bucket_id = 'album-fotos' and (storage.foldername(name))[1] = auth.uid()::text
    and not public.is_banned() and public.album_fotos_caben());

drop policy if exists "album_fotos_borrar" on storage.objects;
create policy "album_fotos_borrar" on storage.objects for delete to authenticated
  using (bucket_id = 'album-fotos' and ((storage.foldername(name))[1] = auth.uid()::text or public.is_admin()));

-- ── Quitar una imagen de todos los álbumes de su dueño ──
-- La usan su dueño («Tus imágenes») y el equipo desde /admin, que además avisa. El
-- archivo lo borra después quien llama, con el cubo: la base no puede tocarlo.
create or replace function public.album_foto_quitar(p_ruta text)
returns integer
language plpgsql
security definer
set search_path to 'public', 'pg_catalog'
as $$
declare
  v_uid uuid := auth.uid();
  v_dueno uuid;
  v_n integer;
begin
  if coalesce(p_ruta, '') !~ '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/[0-9a-z-]{8,60}[.](jpg|png|webp)$' then
    raise exception 'Esa imagen no es de un álbum.' using errcode = '22023';
  end if;
  v_dueno := split_part(p_ruta, '/', 1)::uuid;
  if v_uid is null or (v_uid <> v_dueno and not public.is_admin()) then
    raise exception 'Esa imagen no es tuya.' using errcode = '42501';
  end if;
  update user_albums a set fondos = (
    select coalesce(jsonb_object_agg(z.clave, z.hoja), '{}'::jsonb)
    from (
      select e.key as clave, case when e.value ? 'img' then jsonb_set(e.value, '{img}', (
        select coalesce(jsonb_agg(x.una order by x.orden), '[]'::jsonb)
        from jsonb_array_elements(e.value->'img') with ordinality as x(una, orden)
        where x.una->>'r' <> p_ruta)) else e.value end as hoja
      from jsonb_each(a.fondos) e
    ) z)
  where a.user_id = v_dueno and a.fondos::text like '%' || p_ruta || '%';
  get diagnostics v_n = row_count;
  if v_uid <> v_dueno then
    insert into user_notifications (recipient_id, type, title, body, link)
    values (v_dueno, 'album_foto_quitada', 'Hemos quitado una imagen de tu álbum',
      'La hemos revisado y no cumple las normas. Si crees que es un error, escríbenos a info@pokedoc.es.', '/terminos.html');
  end if;
  return v_n;
end $$;
revoke all on function public.album_foto_quitar(text) from public, anon;
grant execute on function public.album_foto_quitar(text) to authenticated;

-- Lo que el equipo ve de un álbum reportado, aunque su dueño lo haya hecho privado.
create or replace function public.albumes_reportados(p_ids uuid[])
returns table (id uuid, nombre text, user_id uuid, is_public boolean, fondos jsonb)
language plpgsql
stable
security definer
set search_path to 'public', 'pg_catalog'
as $$
begin
  if not public.is_admin() then
    raise exception 'Solo el equipo.' using errcode = '42501';
  end if;
  return query select a.id, a.nombre::text, a.user_id, a.is_public, a.fondos from user_albums a where a.id = any(p_ids);
end $$;
revoke all on function public.albumes_reportados(uuid[]) from public, anon;
grant execute on function public.albumes_reportados(uuid[]) to authenticated;

-- ── Reportar un álbum ──
alter table public.content_reports drop constraint if exists content_reports_content_type_check;
alter table public.content_reports add constraint content_reports_content_type_check
  check (content_type in ('guide', 'profile_comment', 'guide_comment', 'profile_review', 'private_message', 'forum_post', 'trade_offer', 'user', 'valoracion', 'album')) not valid;

notify pgrst, 'reload schema';

-- Si sale todo true, está puesto.
select exists (select 1 from information_schema.columns where table_schema = 'public' and table_name = 'user_albums' and column_name = 'fondos') as columna,
  exists (select 1 from storage.buckets where id = 'album-fotos') as cubo,
  to_regprocedure('public.album_foto_quitar(text)') is not null as quitar;
