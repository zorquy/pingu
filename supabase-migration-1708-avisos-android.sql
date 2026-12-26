-- Tanda 1708: los avisos de Android al momento, por Firebase. Se puede ejecutar dos veces.
-- Hasta aquí la app los iba a buscar cada cuarto de hora, cuando el móvil la dejaba.

-- 1. Qué móvil es de quién, como `iphone_avisos`. Sin políticas: se escribe solo por las dos funciones de abajo.
create table if not exists public.android_avisos (
  token text primary key,
  user_id uuid not null references auth.users(id) on delete cascade,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists android_avisos_user on public.android_avisos (user_id);
alter table public.android_avisos enable row level security;
revoke all on public.android_avisos from anon, authenticated;
grant all on public.android_avisos to service_role;

create or replace function public.android_avisos_apuntar(p_token text)
returns boolean
language plpgsql
security definer
set search_path = public, pg_catalog
as $$
declare
  v_uid uuid := auth.uid();
begin
  if v_uid is null then
    raise exception 'Hace falta entrar.' using errcode = '42501';
  end if;
  if p_token is null or length(p_token) not between 60 and 500 or p_token !~ '^[0-9A-Za-z_:-]+$' then
    raise exception 'Esa seña no es de un Android.' using errcode = '22023';
  end if;
  insert into public.android_avisos (token, user_id) values (p_token, v_uid)
  on conflict (token) do update set user_id = excluded.user_id, updated_at = now();
  delete from public.android_avisos a where a.user_id = v_uid and a.token in (
    select b.token from public.android_avisos b where b.user_id = v_uid order by b.updated_at desc offset 10);
  return true;
end $$;

create or replace function public.android_avisos_quitar(p_token text)
returns boolean
language plpgsql
security definer
set search_path = public, pg_catalog
as $$
begin
  delete from public.android_avisos where token = p_token and user_id = auth.uid();
  return found;
end $$;
revoke all on function public.android_avisos_apuntar(text) from public, anon;
revoke all on function public.android_avisos_quitar(text) from public, anon;
grant execute on function public.android_avisos_apuntar(text) to authenticated;
grant execute on function public.android_avisos_quitar(text) to authenticated;

-- 2. Quién tiene dónde recibir un aviso con PokeDoc cerrado. En un solo sitio: lo miran los mensajes y la racha.
create or replace function public.tiene_donde_avisar(p_user uuid)
returns boolean
language sql
stable
security definer
set search_path = public, pg_catalog
as $$
  select exists (select 1 from public.iphone_avisos a where a.user_id = p_user)
      or exists (select 1 from public.android_avisos a where a.user_id = p_user)
      or exists (select 1 from public.push_subscriptions s where s.user_id = p_user)
$$;
revoke all on function public.tiene_donde_avisar(uuid) from public, anon, authenticated;

create or replace function public.iphone_cola_mensaje()
returns trigger
language plpgsql
security definer
set search_path = public, pg_catalog
as $$
declare
  v_nombre text;
begin
  begin
    v_nombre := (select left(regexp_replace(coalesce(nullif(btrim(p.display_name), ''), p.username, 'Alguien'), '\s+', ' ', 'g'), 60)
      from public.user_profiles p where p.id = new.sender_id);
    insert into public.iphone_cola (id, user_id, conversation_id, titulo, texto)
    select new.id, cp.user_id, new.conversation_id, coalesce(v_nombre, 'Alguien'),
           coalesce(nullif(left(btrim(regexp_replace(new.body, '\s+', ' ', 'g')), 140), ''), 'Te ha mandado una foto')
      from public.conversation_participants cp
     where cp.conversation_id = new.conversation_id and cp.user_id <> new.sender_id and public.tiene_donde_avisar(cp.user_id)
       and not exists (select 1 from public.user_profiles u where u.id = cp.user_id and 'private_message' = any (u.notification_prefs_disabled))
     limit 1
    on conflict (id) do nothing;
  exception when others then
    raise warning 'iphone_cola_mensaje: %', sqlerrm;
  end;
  return null;
end $$;
revoke all on function public.iphone_cola_mensaje() from public, anon, authenticated;

create or replace function public.racha_reservar(p_ids uuid[])
returns setof uuid
language sql
security definer
set search_path = public, pg_catalog
as $$
  insert into public.avisos_volver (user_id, dia, tipo)
  select u.id, (now() at time zone 'Europe/Madrid')::date, 'racha' from public.user_profiles u
   where u.id = any (p_ids) and not ('reto_dia' = any (coalesce(u.notification_prefs_disabled, '{}'))) and public.tiene_donde_avisar(u.id)
  on conflict (user_id, dia) do update set tipo = 'racha' where public.avisos_volver.tipo = 'nada'
  returning user_id
$$;
revoke all on function public.racha_reservar(uuid[]) from public, anon, authenticated;
grant execute on function public.racha_reservar(uuid[]) to service_role;

-- 3. Al borrar una cuenta, también esto.
do $$
declare
  v_def text := pg_get_functiondef('public.cuenta_borrar(uuid)'::regprocedure);
  v_ya constant text := 'array[''push_subscriptions'', ''user_id''],';
begin
  if position('android_avisos' in v_def) = 0 then
    if position(v_ya in v_def) = 0 then
      raise exception 'cuenta_borrar no es la que se esperaba: avisa a Claude';
    end if;
    execute replace(v_def, v_ya, v_ya || ' array[''android_avisos'', ''user_id''],');
  end if;
end $$;

notify pgrst, 'reload schema';

-- Comprobación: tiene que dar dos veces true.
select to_regclass('public.android_avisos') is not null as moviles, to_regprocedure('public.tiene_donde_avisar(uuid)') is not null as funcion;
