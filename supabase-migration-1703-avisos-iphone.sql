-- Tanda 1703: los avisos del iPhone con la app cerrada. Se puede ejecutar dos veces.
-- Hasta aquí la app los iba a buscar cada cuarto de hora, cuando el iPhone quería. Ahora Apple los entrega: la app deja
-- aquí la seña de su móvil y la función `enviar-push` de Netlify se los manda.

-- 1. Qué iPhone es de quién. Sin políticas: nadie la lee, y se escribe solo por las dos funciones de abajo.
create table if not exists public.iphone_avisos (
  token text primary key,
  user_id uuid not null references auth.users(id) on delete cascade,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists iphone_avisos_user on public.iphone_avisos (user_id);
alter table public.iphone_avisos enable row level security;
revoke all on public.iphone_avisos from anon, authenticated;
grant all on public.iphone_avisos to service_role;

-- 2. Los mensajes privados por mandar. No pasan por `user_notifications`: tienen su propio contador. Solo se apuntan si
-- quien lo recibe tiene un iPhone, y la función los borra al pasar.
create table if not exists public.iphone_cola (
  id uuid primary key,
  user_id uuid not null references auth.users(id) on delete cascade,
  conversation_id uuid not null,
  titulo text not null,
  texto text not null,
  created_at timestamptz not null default now()
);
alter table public.iphone_cola enable row level security;
revoke all on public.iphone_cola from anon, authenticated;
grant all on public.iphone_cola to service_role;

-- 3. Un móvil es de quien ha entrado el último: si cambias de cuenta, los avisos de la de antes dejan de llegar a él.
create or replace function public.iphone_avisos_apuntar(p_token text)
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
  if p_token is null or p_token !~ '^[0-9a-f]{64,200}$' then
    raise exception 'Esa seña no es de un iPhone.' using errcode = '22023';
  end if;
  insert into public.iphone_avisos (token, user_id) values (p_token, v_uid)
  on conflict (token) do update set user_id = excluded.user_id, updated_at = now();
  -- Como mucho diez móviles por cuenta: los más viejos, fuera.
  delete from public.iphone_avisos a where a.user_id = v_uid and a.token in (
    select b.token from public.iphone_avisos b where b.user_id = v_uid order by b.updated_at desc offset 10);
  return true;
end $$;

create or replace function public.iphone_avisos_quitar(p_token text)
returns boolean
language plpgsql
security definer
set search_path = public, pg_catalog
as $$
begin
  delete from public.iphone_avisos where token = p_token and user_id = auth.uid();
  return found;
end $$;

revoke all on function public.iphone_avisos_apuntar(text) from public, anon;
revoke all on function public.iphone_avisos_quitar(text) from public, anon;
grant execute on function public.iphone_avisos_apuntar(text) to authenticated;
grant execute on function public.iphone_avisos_quitar(text) to authenticated;

-- 4. Al llegar un mensaje. Si algo falla aquí, el mensaje se manda igual.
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
     where cp.conversation_id = new.conversation_id and cp.user_id <> new.sender_id
       and exists (select 1 from public.iphone_avisos a where a.user_id = cp.user_id)
     limit 1
    on conflict (id) do nothing;
  exception when others then
    raise warning 'iphone_cola_mensaje: %', sqlerrm;
  end;
  return null;
end $$;
revoke all on function public.iphone_cola_mensaje() from public, anon, authenticated;

drop trigger if exists private_message_iphone on public.private_messages;
create trigger private_message_iphone after insert on public.private_messages
  for each row execute function public.iphone_cola_mensaje();

-- 5. El timbre (1310) llama a la función también cuando hay mensajes por mandar.
create or replace function public.timbre_hay_trabajo(p_que text)
returns boolean
language plpgsql
stable
security definer
set search_path = public, pg_catalog
as $$
begin
  if p_que = 'torneos' then
    return exists (select 1 from public.rounds where status = 'active')
      or exists (select 1 from public.tournaments t where
           (t.status = 'registration_open' and t.registration_notified_at is null)
        or (t.status = 'cancelled' and t.cancel_notified_at is null)
        or (t.status in ('registration_open', 'registration_closed') and t.reminder_notified_at is null
            and t.start_at between now() and now() + interval '61 minutes')
        or (t.status = 'finished' and t.podium is not null and t.xp_awarded_at is null)
        or (t.status = 'finished' and t.finish_notified_at is null))
      or exists (select 1 from public.judge_calls j where j.status = 'open' and j.notified_at is null)
      or exists (select 1 from public.tournament_registrations r join public.tournaments t on t.id = r.tournament_id
                  where r.status = 'waitlisted' and t.status in ('registration_open', 'registration_closed'));
  elsif p_que = 'correos' then
    return exists (select 1 from public.email_outbox where status = 'pending')
      or exists (select 1 from public.email_outbox where status = 'sending' and claimed_at < now() - interval '10 minutes');
  elsif p_que = 'push' then
    return exists (select 1 from public.user_notifications where pushed_at is null and created_at > now() - interval '24 hours')
      or exists (select 1 from public.iphone_cola);
  end if;
  return false;
end $$;
revoke all on function public.timbre_hay_trabajo(text) from public, anon, authenticated;

-- 6. Al borrar una cuenta, también esto. Se añade a la lista que ya recorre `cuenta_borrar`, junto a los avisos del navegador.
do $$
declare
  v_def text := pg_get_functiondef('public.cuenta_borrar(uuid)'::regprocedure);
  v_ya constant text := 'array[''push_subscriptions'', ''user_id''],';
begin
  if position('iphone_avisos' in v_def) = 0 then
    if position(v_ya in v_def) = 0 then
      raise exception 'cuenta_borrar no es la que se esperaba: avisa a Claude';
    end if;
    execute replace(v_def, v_ya, v_ya || ' array[''iphone_avisos'', ''user_id''], array[''iphone_cola'', ''user_id''],');
  end if;
end $$;

notify pgrst, 'reload schema';

-- Comprobación: tiene que dar tres veces true.
select to_regclass('public.iphone_avisos') is not null as moviles,
       to_regclass('public.iphone_cola') is not null as cola,
       exists (select 1 from pg_trigger where tgname = 'private_message_iphone') as mensajes;
