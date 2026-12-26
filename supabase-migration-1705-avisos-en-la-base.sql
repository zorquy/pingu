-- Tanda 1705: los avisos del foro y de seguidores los pone la base, los mensajes suenan también en el navegador y de
-- noche hay silencio. Se puede ejecutar dos veces. Hace falta ANTES que la web de esta tanda.
-- Hasta aquí los ponía el navegador de quien escribía: al responder, reaccionar o seguir desde la app no se enteraba nadie.

-- 1. El silencio: de 23 a 9 de España solo suena lo que no puede esperar (tu torneo). Los mensajes privados van aparte.
-- La misma cuenta está en `netlify/lib/avisos-horas.mjs`: si cambia una, cambia la otra.
create or replace function public.aviso_suena_ya(p_tipo text, p_ahora timestamptz default now())
returns boolean
language sql
stable
set search_path = public, pg_catalog
as $$
  select (coalesce(p_tipo, '') like 'torneo\_%' and p_tipo not in ('torneo_apertura', 'torneo_final'))
      or extract(hour from p_ahora at time zone 'Europe/Madrid') between 9 and 22
$$;
revoke all on function public.aviso_suena_ya(text, timestamptz) from public, anon, authenticated;

-- 2. El timbre no llama de noche por algo que tiene que esperar.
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
    return exists (select 1 from public.user_notifications
                    where pushed_at is null and created_at > now() - interval '24 hours' and public.aviso_suena_ya(type))
      or exists (select 1 from public.iphone_cola);
  end if;
  return false;
end $$;
revoke all on function public.timbre_hay_trabajo(text) from public, anon, authenticated;

create or replace function public.timbre_ya_push()
returns trigger
language plpgsql
security definer
set search_path = public, pg_catalog
as $$
begin
  if public.timbre_hay_trabajo('push') then
    perform public.timbre_ya('push');
  end if;
  return null;
exception when others then
  return null;
end $$;
revoke all on function public.timbre_ya_push() from public, anon, authenticated;

-- 3. Los mensajes privados, también para quien tiene los avisos puestos en un navegador, y para nadie que los apague.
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
       and (exists (select 1 from public.iphone_avisos a where a.user_id = cp.user_id)
         or exists (select 1 from public.push_subscriptions s where s.user_id = cp.user_id))
       and not exists (select 1 from public.user_profiles u where u.id = cp.user_id and 'private_message' = any (u.notification_prefs_disabled))
     limit 1
    on conflict (id) do nothing;
  exception when others then
    raise warning 'iphone_cola_mensaje: %', sqlerrm;
  end;
  return null;
end $$;
revoke all on function public.iphone_cola_mensaje() from public, anon, authenticated;

-- 4. Poner un aviso desde la base: mira que no lo tenga apagado, que no haya un bloqueo y que no sea para uno mismo.
create or replace function public.aviso_poner(p_para uuid, p_de uuid, p_tipo text, p_titulo text, p_texto text, p_link text)
returns boolean
language plpgsql
security definer
set search_path = public, pg_catalog
as $$
begin
  if p_para is null or p_para = p_de or public.hay_bloqueo(p_para, p_de)
     or not exists (select 1 from public.user_profiles u where u.id = p_para and not coalesce(u.is_banned, false)
                      and not (p_tipo = any (coalesce(u.notification_prefs_disabled, '{}')))) then
    return false;
  end if;
  perform set_config('pokedoc.avisa', '1', true);
  insert into public.user_notifications (recipient_id, type, title, body, link)
  values (p_para, p_tipo, left(p_titulo, 200), left(p_texto, 200), p_link);
  perform set_config('pokedoc.avisa', '', true);
  return true;
end $$;
revoke all on function public.aviso_poner(uuid, uuid, text, text, text, text) from public, anon, authenticated;

-- Quién lo hace, como sale en la campana: su usuario delante, que es de donde se saca la cara.
create or replace function public.aviso_quien(p_id uuid)
returns text
language sql
stable
security definer
set search_path = public, pg_catalog
as $$
  select coalesce((select coalesce(p.username, nullif(btrim(p.display_name), '')) from public.user_profiles p where p.id = p_id), 'Alguien')
$$;
revoke all on function public.aviso_quien(uuid) from public, anon, authenticated;

-- 5. Un mensaje nuevo en el foro: mención, cita, tu tema o un tema que sigues, en ese orden y una vez por persona.
create or replace function public.foro_avisar()
returns trigger
language plpgsql
security definer
set search_path = public, pg_catalog
as $$
declare
  v_texto text;
  v_quien text;
  v_titulo text;
  v_autor uuid;
  v_nombres text[];
  v record;
  v_ya uuid[] := '{}';
begin
  if new.author_id is null or new.oculto_spam_at is not null then
    return null;
  end if;
  begin
    v_titulo := (select t.title from public.forum_threads t where t.id = new.thread_id);
    v_autor := (select t.author_id from public.forum_threads t where t.id = new.thread_id);
    v_quien := public.aviso_quien(new.author_id);
    -- Las etiquetas fuera igual que en `on_forum_post_email`: las de bloque dejan un espacio y las de dentro de una frase, nada.
    v_texto := regexp_replace(coalesce(new.body_html, ''), '</?(p|div|br|li|ul|ol|h[1-6]|blockquote|tr|td|pre|hr)( [^>]*)?/?>', ' ', 'gi');
    v_texto := regexp_replace(v_texto, '<[^>]*>', '', 'g');
    v_nombres := (public.menciones_de(v_texto))[1:5];
    for v in
      select x.id, min(x.orden) as orden from (
        select u.id, 1 as orden from unnest(v_nombres) as n join public.user_profiles u on lower(u.username) = lower(n)
        union all select p.author_id, 2 from public.forum_posts p where p.id = new.reply_to_id
        union all select v_autor, 3
        union all select s.user_id, 4 from public.forum_subscriptions s where s.thread_id = new.thread_id
      ) x where x.id is not null and x.id <> new.author_id group by x.id
    loop
      -- Quien tiene apagadas las menciones pero sigue el tema se entera como los demás.
      if v.orden = 1 and public.aviso_poner(v.id, new.author_id, 'forum_mention', v_quien || ' te ha mencionado', v_titulo, '/tema/' || new.thread_id || '#mensaje-' || new.id) then
        v_ya := v_ya || v.id;
      end if;
    end loop;
    for v in
      select x.id, min(x.orden) as orden from (
        select p.author_id as id, 2 as orden from public.forum_posts p where p.id = new.reply_to_id
        union all select v_autor, 3
        union all select s.user_id, 4 from public.forum_subscriptions s where s.thread_id = new.thread_id
      ) x where x.id is not null and x.id <> new.author_id and not (x.id = any (v_ya)) group by x.id
    loop
      perform public.aviso_poner(v.id, new.author_id, 'forum_reply',
        v_quien || case v.orden when 2 then ' te ha citado' when 3 then ' ha respondido en tu tema' else ' ha respondido en un tema que sigues' end,
        v_titulo, '/tema/' || new.thread_id);
    end loop;
  exception when others then
    raise warning 'foro_avisar: %', sqlerrm;
  end;
  return null;
end $$;
revoke all on function public.foro_avisar() from public, anon, authenticated;
drop trigger if exists trg_foro_avisar on public.forum_posts;
create trigger trg_foro_avisar after insert on public.forum_posts for each row execute function public.foro_avisar();

-- 6. Una reacción, un seguidor y una mención en el comentario de una guía. Quitar y volver a poner no avisa dos veces.
create or replace function public.reaccion_avisar()
returns trigger
language plpgsql
security definer
set search_path = public, pg_catalog
as $$
declare
  v_para uuid;
  v_tema uuid;
  v_link text;
  v_titulo text;
begin
  begin
    v_para := (select p.author_id from public.forum_posts p where p.id = new.post_id);
    v_tema := (select p.thread_id from public.forum_posts p where p.id = new.post_id);
    v_link := '/tema/' || v_tema || '#mensaje-' || new.post_id;
    v_titulo := public.aviso_quien(new.user_id) || ' ha reaccionado a tu mensaje';
    if not exists (select 1 from public.user_notifications n where n.recipient_id = v_para and n.type = 'forum_reaction'
                     and n.link = v_link and n.title = v_titulo and n.created_at > now() - interval '7 days') then
      perform public.aviso_poner(v_para, new.user_id, 'forum_reaction', v_titulo, (select t.title from public.forum_threads t where t.id = v_tema), v_link);
    end if;
  exception when others then
    raise warning 'reaccion_avisar: %', sqlerrm;
  end;
  return null;
end $$;
revoke all on function public.reaccion_avisar() from public, anon, authenticated;
drop trigger if exists trg_reaccion_avisar on public.forum_post_reactions;
create trigger trg_reaccion_avisar after insert on public.forum_post_reactions for each row execute function public.reaccion_avisar();

create or replace function public.seguidor_avisar()
returns trigger
language plpgsql
security definer
set search_path = public, pg_catalog
as $$
declare
  v_usuario text;
  v_link text;
begin
  begin
    v_usuario := (select p.username from public.user_profiles p where p.id = new.follower_id and not coalesce(p.is_banned, false));
    if v_usuario is null then
      return null;
    end if;
    v_link := (select case when p.tipo = 'tienda' then '/tiendas/' else '/usuario/' end from public.user_profiles p where p.id = new.follower_id) || v_usuario;
    if not exists (select 1 from public.user_notifications n where n.recipient_id = new.following_id and n.type = 'new_follower'
                     and n.link = v_link and n.created_at > now() - interval '7 days') then
      perform public.aviso_poner(new.following_id, new.follower_id, 'new_follower', v_usuario || ' te sigue', null, v_link);
    end if;
  exception when others then
    raise warning 'seguidor_avisar: %', sqlerrm;
  end;
  return null;
end $$;
revoke all on function public.seguidor_avisar() from public, anon, authenticated;
drop trigger if exists trg_seguidor_avisar on public.user_follows;
create trigger trg_seguidor_avisar after insert on public.user_follows for each row execute function public.seguidor_avisar();

create or replace function public.comentario_mencion_avisar()
returns trigger
language plpgsql
security definer
set search_path = public, pg_catalog
as $$
declare
  v_slug text;
  v record;
begin
  begin
    v_slug := (select g.slug from public.guides g where g.id = new.guide_id);
    for v in select u.id from unnest((public.menciones_de(new.body))[1:5]) as n join public.user_profiles u on lower(u.username) = lower(n) loop
      perform public.aviso_poner(v.id, new.author_id, 'guide_comment', public.aviso_quien(new.author_id) || ' te ha mencionado en un comentario', left(new.body, 140), '/guia/' || v_slug);
    end loop;
  exception when others then
    raise warning 'comentario_mencion_avisar: %', sqlerrm;
  end;
  return null;
end $$;
revoke all on function public.comentario_mencion_avisar() from public, anon, authenticated;
drop trigger if exists trg_comentario_mencion_avisar on public.guide_comments;
create trigger trg_comentario_mencion_avisar after insert on public.guide_comments for each row execute function public.comentario_mencion_avisar();

-- 7. Los mismos avisos puestos por un navegador (la web de antes, guardada en muchos móviles) sobran: se dejan pasar sin
-- guardar y sin error. Lo que solo sabe la web, citar a varios a la vez, entra si esa persona no lo tiene ya.
create or replace function public.aviso_de_la_web()
returns trigger
language plpgsql
security definer
set search_path = public, pg_catalog
as $$
begin
  if coalesce(current_setting('pokedoc.avisa', true), '') = '1' then
    return new;
  end if;
  if new.type in ('forum_mention', 'forum_reaction', 'new_follower') or (new.type = 'guide_comment' and new.title like 'Te han mencionado%') then
    return null;
  end if;
  if new.type = 'forum_reply' and (new.title <> 'Te han citado en el foro' or exists (
       select 1 from public.user_notifications n where n.recipient_id = new.recipient_id and n.type in ('forum_reply', 'forum_mention')
          and split_part(n.link, '#', 1) = split_part(new.link, '#', 1) and n.created_at > now() - interval '2 minutes')) then
    return null;
  end if;
  return new;
end $$;
revoke all on function public.aviso_de_la_web() from public, anon, authenticated;
drop trigger if exists trg_aviso_de_la_web on public.user_notifications;
create trigger trg_aviso_de_la_web before insert on public.user_notifications for each row execute function public.aviso_de_la_web();

-- Para que la web sepa que ya está, sin escribir nada.
create or replace function public.avisos_en_la_base()
returns boolean
language sql
stable
as $$ select true $$;
grant execute on function public.avisos_en_la_base() to anon, authenticated;

notify pgrst, 'reload schema';

-- Comprobación: tiene que dar 5 y true.
select count(*) as disparadores, public.avisos_en_la_base() as lista
  from pg_trigger where tgname in ('trg_foro_avisar', 'trg_reaccion_avisar', 'trg_seguidor_avisar', 'trg_comentario_mencion_avisar', 'trg_aviso_de_la_web') and not tgisinternal;
