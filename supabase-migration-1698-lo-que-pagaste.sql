-- Tanda 1698: lo que pagaste por una carta y tus notas, solo para ti.
--
-- `user_collection` se lee entera si tu colección es pública (así se ve en tu perfil), y con ella salían
-- `precio_compra` y `notas`: la web no los enseña, pero cualquiera podía pedirlos a la API. La RLS tapa filas,
-- no columnas, así que esos dos datos se mudan a una tabla que solo lee su dueño.
--
-- Las columnas de siempre se quedan, vacías: una app o una pestaña de antes sigue escribiendo ahí y un
-- disparador lo muda. Un vacío que llegue por ahí NO borra nada (quien no ha visto el dato lo manda vacío al
-- guardar otra cosa); para borrarlo se escribe en la tabla nueva.
--
-- Re-ejecutable, y cada sentencia vale por sí sola.

create table if not exists public.user_collection_privado (
  linea_id uuid primary key references public.user_collection (id) on delete cascade deferrable initially deferred,
  user_id uuid not null,
  precio_compra numeric(10,2) check (precio_compra is null or precio_compra >= 0),
  notas text check (notas is null or char_length(notas) <= 280)
);

create index if not exists user_collection_privado_dueno_idx on public.user_collection_privado (user_id);

alter table public.user_collection_privado enable row level security;

drop policy if exists user_collection_privado_ver on public.user_collection_privado;
create policy user_collection_privado_ver on public.user_collection_privado
  for select using ((select auth.uid()) = user_id);

drop policy if exists user_collection_privado_editar on public.user_collection_privado;
create policy user_collection_privado_editar on public.user_collection_privado
  for update using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);

revoke all on public.user_collection_privado from anon, authenticated;

-- Anon también: la web la pide junto a la línea, y sin permiso fallaría la consulta entera. Filas, no ve ninguna.
grant select on public.user_collection_privado to anon, authenticated;

grant update (precio_compra, notas) on public.user_collection_privado to authenticated;

create or replace function public.user_collection_guardar_privado() returns trigger
language plpgsql security definer set search_path to 'public' as $$
begin
  -- Una inserción con el id de una línea que ya existe no llega a entrar (o acaba en un update, que pasa por
  -- aquí otra vez): sin esto dejaría su dato puesto en la línea de otra persona.
  if tg_op = 'INSERT' and exists (select 1 from user_collection where id = new.id) then return new; end if;
  if new.precio_compra is not null or new.notas is not null then
    insert into user_collection_privado as p (linea_id, user_id, precio_compra, notas)
    values (new.id, new.user_id, new.precio_compra, new.notas)
    on conflict (linea_id) do update
      set precio_compra = coalesce(excluded.precio_compra, p.precio_compra),
          notas = coalesce(excluded.notas, p.notas)
      where p.user_id = excluded.user_id;
    new.precio_compra := null;
    new.notas := null;
  end if;
  return new;
end;
$$;

revoke all on function public.user_collection_guardar_privado() from public, anon, authenticated;

-- Lo que ya hay. Sin tocar updated_at: no has cambiado nada tú.
do $$
begin
  drop trigger if exists user_collection_z_privado on public.user_collection;
  insert into user_collection_privado (linea_id, user_id, precio_compra, notas)
    select id, user_id, precio_compra, left(notas, 280) from user_collection
    where precio_compra is not null or notas is not null
  on conflict (linea_id) do nothing;
  set constraints all immediate;
  alter table public.user_collection disable trigger user_collection_tocar;
  update user_collection set precio_compra = null, notas = null where precio_compra is not null or notas is not null;
  alter table public.user_collection enable trigger user_collection_tocar;
  create trigger user_collection_z_privado before insert or update on public.user_collection
    for each row execute function public.user_collection_guardar_privado();
end;
$$;

notify pgrst, 'reload schema';

-- Comprobación: la primera tiene que dar 0.
select (select count(*) from public.user_collection where precio_compra is not null or notas is not null) as a_la_vista,
       (select count(*) from public.user_collection_privado) as guardadas;
