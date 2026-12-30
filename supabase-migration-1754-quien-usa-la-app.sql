-- Tanda 1754 — /admin → La app: quién la usa, en qué móvil y con qué versión.
-- Se ejecuta ANTES de subir la web. Se puede ejecutar dos veces.

-- 1. En qué móviles abre cada persona la app. Sin ningún identificador del
-- móvil: solo el modelo, su sistema y la versión de la app, con su cuenta.
create table if not exists public.app_moviles (
  user_id uuid not null references auth.users (id) on delete cascade,
  sistema text not null check (sistema in ('android', 'iphone')),
  modelo text not null,
  so text,
  numero integer not null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  primary key (user_id, sistema, modelo)
);
alter table public.app_moviles enable row level security;
revoke all on public.app_moviles from public, anon, authenticated;
grant all on public.app_moviles to service_role;

-- 2. La app lo dice al abrirse (desde la 129).
create or replace function public.app_movil_apuntar(p_sistema text, p_modelo text, p_so text, p_numero integer)
returns boolean
language plpgsql
security definer
set search_path = public, pg_catalog
as $$
declare
  v_uid uuid := auth.uid();
  v_modelo text := left(btrim(regexp_replace(coalesce(p_modelo, ''), '[^[:alnum:] ._,()+/-]', '', 'g')), 80);
  v_so text := left(btrim(regexp_replace(coalesce(p_so, ''), '[^[:alnum:] ._]', '', 'g')), 20);
begin
  if v_uid is null then
    raise exception 'Hace falta entrar.' using errcode = '42501';
  end if;
  if p_sistema is null or p_sistema not in ('android', 'iphone') or p_numero is null or p_numero not between 1 and 99999 then
    raise exception 'Eso no lo manda la app.' using errcode = '22023';
  end if;
  insert into public.app_moviles (user_id, sistema, modelo, so, numero)
  values (v_uid, p_sistema, coalesce(nullif(v_modelo, ''), 'Sin nombre'), nullif(v_so, ''), p_numero)
  on conflict (user_id, sistema, modelo) do update set so = excluded.so, numero = excluded.numero, updated_at = now();
  -- Como mucho diez por cuenta: los más viejos, fuera.
  delete from public.app_moviles a where a.user_id = v_uid and (a.sistema, a.modelo) in (
    select b.sistema, b.modelo from public.app_moviles b where b.user_id = v_uid order by b.updated_at desc, b.modelo offset 10);
  return true;
end $$;
revoke all on function public.app_movil_apuntar(text, text, text, integer) from public, anon;
grant execute on function public.app_movil_apuntar(text, text, text, integer) to authenticated;

-- 3. La lista. Quien aún no tiene la 129 sale por la seña de sus avisos o por
-- un fallo que le dio la app: de ahí se sabe el sistema y cuándo, y del fallo
-- (agente), el modelo y la versión que tenía ese día.
create or replace function public.panel_de_la_app()
returns table (user_id uuid, username text, display_name text, avatar_url text, tipo text, sistema text, modelo text, so text, numero integer, ultima timestamptz, avisos boolean, fallos bigint, agente text)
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
  with fallo as (
    select e.user_id as quien, case when e.user_agent ~* '(ios|ipados) [0-9.]+$' then 'iphone' else 'android' end as sis,
           e.user_agent as ua, e.created_at as cuando, e.message as que, e.status as estado
      from public.client_errors e
     where e.user_id is not null and e.page_url like '/app/%' and e.user_agent like 'PokeDoc app %'
  ), senas as (
    select a.user_id as quien, 'android'::text as sis, max(a.updated_at) as cuando from public.android_avisos a group by a.user_id
    union all
    select i.user_id, 'iphone'::text, max(i.updated_at) from public.iphone_avisos i group by i.user_id
  ), moviles as (
    select m.user_id as quien, m.sistema as sis, m.modelo as mod, m.so as vers, m.numero as num, m.updated_at as cuando from public.app_moviles m
    union all
    select x.quien, x.sis, null::text, null::text, null::integer, max(x.cuando)
      from (select s.quien, s.sis, s.cuando from senas s union all select f.quien, f.sis, f.cuando from fallo f) x
     where not exists (select 1 from public.app_moviles m where m.user_id = x.quien and m.sistema = x.sis)
     group by x.quien, x.sis
  )
  select p.id, p.username, p.display_name, p.avatar_url, p.tipo, v.sis, v.mod, v.vers, v.num, v.cuando,
         exists (select 1 from senas s where s.quien = v.quien and s.sis = v.sis),
         (select count(*) from fallo f where f.quien = v.quien and f.sis = v.sis and f.estado <> 'dismissed'
             and f.cuando > now() - interval '30 days' and f.que not like 'IDEA (app)%'),
         (select f.ua from fallo f where f.quien = v.quien and f.sis = v.sis order by f.cuando desc limit 1)
    from moviles v
    join public.user_profiles p on p.id = v.quien
   where p.borrado_at is null
   order by v.cuando desc;
end $$;
revoke all on function public.panel_de_la_app() from public, anon;
grant execute on function public.panel_de_la_app() to authenticated;

-- 4. Los correos de los testers contra las cuentas. No guarda ninguno.
-- En Gmail los puntos y lo que va tras un + no cuentan: es el mismo buzón.
create or replace function public.correo_llano(p_correo text)
returns text
language sql
immutable
set search_path = pg_catalog
as $$
  select case when c ~ '@(gmail|googlemail)\.com$'
    then replace(split_part(split_part(c, '@', 1), '+', 1), '.', '') || '@gmail.com' else c end
  from (select lower(btrim(coalesce(p_correo, ''))) as c) x
$$;
revoke all on function public.correo_llano(text) from public, anon, authenticated;

create or replace function public.panel_de_la_app_correos(p_correos text[])
returns table (correo text, user_id uuid, username text, display_name text)
language plpgsql
stable
security definer
set search_path = public, pg_catalog
as $$
begin
  if not public.is_admin() then
    raise exception 'Solo para el equipo' using errcode = '42501';
  end if;
  if coalesce(array_length(p_correos, 1), 0) > 500 then
    raise exception 'Como mucho 500 correos de una vez.' using errcode = '22023';
  end if;
  return query
  with pegados as (
    select distinct on (public.correo_llano(c)) btrim(c) as dicho, public.correo_llano(c) as llano
      from unnest(p_correos) as c where c like '%@%'
  ), cuentas as (
    -- También el correo con el que entra (Google o Apple), que puede ser otro.
    select public.correo_llano(u.email::text) as llano, u.id as quien from auth.users u where u.email is not null
    union
    select public.correo_llano(i.identity_data ->> 'email'), i.user_id from auth.identities i where i.identity_data ->> 'email' is not null
  )
  select distinct on (g.llano) g.dicho, p.id, p.username, p.display_name
    from pegados g
    left join cuentas c on c.llano = g.llano
    left join public.user_profiles p on p.id = c.quien and p.borrado_at is null
   order by g.llano, p.id nulls last;
end $$;
revoke all on function public.panel_de_la_app_correos(text[]) from public, anon;
grant execute on function public.panel_de_la_app_correos(text[]) to authenticated;

-- 5. Al borrar una cuenta, también esto.
do $$
declare
  v_def text := pg_get_functiondef('public.cuenta_borrar(uuid)'::regprocedure);
  v_ya constant text := 'array[''push_subscriptions'', ''user_id''],';
begin
  if position('app_moviles' in v_def) = 0 then
    if position(v_ya in v_def) = 0 then
      raise exception 'cuenta_borrar no es la que se esperaba: avisa a Claude';
    end if;
    execute replace(v_def, v_ya, v_ya || ' array[''app_moviles'', ''user_id''],');
  end if;
end $$;

notify pgrst, 'reload schema';

-- Comprobación: tienen que salir tres true.
select to_regclass('public.app_moviles') is not null as moviles,
       to_regprocedure('public.panel_de_la_app()') is not null and to_regprocedure('public.panel_de_la_app_correos(text[])') is not null as panel,
       position('app_moviles' in pg_get_functiondef('public.cuenta_borrar(uuid)'::regprocedure)) > 0 as borrar;
