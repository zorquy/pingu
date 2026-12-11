-- Tanda 1556 — Creadores: la marca en el perfil, las redes y sus posts.
--
-- PINGU eligió lo recomendado de la propuesta Perfil y Creadores: un solo
-- perfil con la marca de creador (que pone el equipo), las redes que cualquiera
-- puede poner en su perfil y los posts que un creador cuelga con PokeDoc
-- (enlace a su red y portada). Se puede ejecutar dos veces. SCHEMA 1556.

-- ── 1. La marca, los temas y las redes, en el perfil ──
alter table public.user_profiles add column if not exists is_creator boolean not null default false;
alter table public.user_profiles add column if not exists creador_temas text[] not null default '{}';
alter table public.user_profiles add column if not exists red_instagram text;
alter table public.user_profiles add column if not exists red_x text;
alter table public.user_profiles add column if not exists red_tiktok text;
alter table public.user_profiles add column if not exists red_youtube text;

-- Se guarda el nombre de la cuenta, nunca una dirección: la web arma el enlace.
do $$
begin
  alter table public.user_profiles add constraint user_profiles_red_instagram_ok check (red_instagram is null or red_instagram ~ '^[A-Za-z0-9._]{1,30}$');
exception when duplicate_object then null;
end $$;
do $$
begin
  alter table public.user_profiles add constraint user_profiles_red_x_ok check (red_x is null or red_x ~ '^[A-Za-z0-9_]{1,15}$');
exception when duplicate_object then null;
end $$;
do $$
begin
  alter table public.user_profiles add constraint user_profiles_red_tiktok_ok check (red_tiktok is null or red_tiktok ~ '^[A-Za-z0-9._]{2,24}$');
exception when duplicate_object then null;
end $$;
do $$
begin
  alter table public.user_profiles add constraint user_profiles_red_youtube_ok check (red_youtube is null or red_youtube ~ '^[A-Za-z0-9._-]{3,30}$');
exception when duplicate_object then null;
end $$;
do $$
begin
  alter table public.user_profiles add constraint user_profiles_creador_temas_ok check (creador_temas <@ array['precios', 'aperturas', 'japones', 'competitivo', 'coleccion', 'gradeo', 'noticias']::text[]);
exception when duplicate_object then null;
end $$;

-- ── 2. Que nadie se dé la marca a sí mismo ──
-- La de la 1282 con la marca. Los temas los elige el creador en su perfil.
create or replace function public.solo_admin_da_titulos()
returns trigger language plpgsql security definer set search_path = public, pg_catalog as $$
begin
  if auth.uid() is not null and not public.is_admin() then
    new.forum_title := old.forum_title;
    new.is_moderator := old.is_moderator;
    new.is_admin := old.is_admin;
    new.is_tournament_admin := coalesce(old.is_tournament_admin, false);
    new.is_news_writer := coalesce(old.is_news_writer, false);
    new.is_writer := coalesce(old.is_writer, false);
    new.is_creator := coalesce(old.is_creator, false);
  end if;
  return new;
end;
$$;

-- Y una fila nueva tampoco nace con ella: la de la 1282 con la marca.
create or replace function public.perfil_guarda_columnas()
returns trigger
language plpgsql
security invoker
set search_path = public, pg_catalog
as $$
begin
  if current_user not in ('authenticated', 'anon') then
    return new;
  end if;
  if public.is_admin() then
    return new;
  end if;

  if tg_op = 'INSERT' then
    new.is_admin := false;
    new.is_moderator := false;
    new.is_tournament_admin := false;
    new.is_news_writer := false;
    new.is_writer := false;
    new.is_creator := false;
    new.creador_temas := '{}';
    new.is_banned := false;
    new.is_muted := false;
    new.is_pro := false;
    new.forum_title := null;
    new.forum_title_color := null;
    new.total_xp := 0;
    new.level := public.nivel_de_xp(0);
    if not public.url_de_imagen_segura(new.avatar_url) then new.avatar_url := null; end if;
    if not public.url_de_imagen_segura(new.banner_url) then new.banner_url := null; end if;
    return new;
  end if;

  new.is_banned := old.is_banned;
  new.is_muted := old.is_muted;
  new.is_pro := old.is_pro;
  new.forum_title_color := old.forum_title_color;
  new.total_xp := old.total_xp;
  new.level := old.level;
  if new.avatar_url is distinct from old.avatar_url and not public.url_de_imagen_segura(new.avatar_url) then
    new.avatar_url := old.avatar_url;
  end if;
  if new.banner_url is distinct from old.banner_url and not public.url_de_imagen_segura(new.banner_url) then
    new.banner_url := old.banner_url;
  end if;
  return new;
end;
$$;

-- ── 3. Los posts de un creador con PokeDoc ──
-- Lo que cuelga: el enlace a su post (Instagram, TikTok, YouTube o X), un
-- título y la portada, que sube a su carpeta del cubo creadores. Los ve todo
-- el mundo mientras sea creador y no esté vetado; los toca solo él (o el equipo).
create table if not exists public.creador_posts (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.user_profiles(id) on delete cascade,
  enlace text not null check (char_length(enlace) <= 300 and enlace ~ '^https://(www[.]|m[.])?(instagram[.]com|tiktok[.]com|youtube[.]com|youtu[.]be|x[.]com|twitter[.]com)/[A-Za-z0-9_./?=&%@~-]+$'),
  titulo text not null check (char_length(btrim(titulo)) between 1 and 120),
  portada text check (portada is null or public.url_de_imagen_segura(portada)),
  publicado_el date not null default current_date,
  created_at timestamptz not null default now()
);
create index if not exists creador_posts_de on public.creador_posts (user_id, publicado_el desc);
alter table public.creador_posts enable row level security;

create or replace function public.es_creador(p_user uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.user_profiles p where p.id = p_user and p.is_creator and not coalesce(p.is_banned, false))
$$;
grant execute on function public.es_creador(uuid) to anon, authenticated;

drop policy if exists creador_posts_lee on public.creador_posts;
create policy creador_posts_lee on public.creador_posts for select to anon, authenticated
  using (public.es_creador(user_id) or public.is_admin());
drop policy if exists creador_posts_pone on public.creador_posts;
create policy creador_posts_pone on public.creador_posts for insert to authenticated
  with check ((user_id = auth.uid() and public.es_creador(auth.uid())) or public.is_admin());
drop policy if exists creador_posts_cambia on public.creador_posts;
create policy creador_posts_cambia on public.creador_posts for update to authenticated
  using ((user_id = auth.uid() and public.es_creador(auth.uid())) or public.is_admin())
  with check ((user_id = auth.uid() and public.es_creador(auth.uid())) or public.is_admin());
drop policy if exists creador_posts_quita on public.creador_posts;
create policy creador_posts_quita on public.creador_posts for delete to authenticated
  using (user_id = auth.uid() or public.is_admin());
grant select on public.creador_posts to anon, authenticated;
grant insert, update, delete on public.creador_posts to authenticated;

-- ── 4. El cubo de las portadas: público para leer, cada creador en su carpeta ──
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('creadores', 'creadores', true, 2097152, array['image/webp', 'image/jpeg', 'image/png'])
on conflict (id) do update set public = true, file_size_limit = excluded.file_size_limit, allowed_mime_types = excluded.allowed_mime_types;
drop policy if exists "creadores_portada_sube" on storage.objects;
create policy "creadores_portada_sube" on storage.objects for insert to authenticated
  with check (bucket_id = 'creadores' and (storage.foldername(name))[1] = auth.uid()::text and public.es_creador(auth.uid()));
drop policy if exists "creadores_portada_cambia" on storage.objects;
create policy "creadores_portada_cambia" on storage.objects for update to authenticated
  using (bucket_id = 'creadores' and (storage.foldername(name))[1] = auth.uid()::text);
drop policy if exists "creadores_portada_borra" on storage.objects;
create policy "creadores_portada_borra" on storage.objects for delete to authenticated
  using (bucket_id = 'creadores' and ((storage.foldername(name))[1] = auth.uid()::text or public.is_admin()));

-- ── 5. Borrar la cuenta también se lleva sus posts y sus redes ──
-- La de la 1314 con creador_posts y las cuatro redes.
create or replace function public.cuenta_borrar(p_user uuid) returns jsonb
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO 'public', 'pg_catalog'
    AS $_$
declare
  v_par text[];
  v_n integer;
  v_hecho jsonb := '{}'::jsonb;
  v_col text;
  -- Lo privado: se borra entero. (tabla, columna con el usuario)
  v_borrar text[][] := array[
    array['user_collection', 'user_id'], array['user_collection_value', 'user_id'],
    array['user_wants', 'user_id'], array['user_want_list_items', 'user_id'], array['user_want_lists', 'user_id'],
    array['user_products', 'user_id'], array['user_albums', 'user_id'], array['user_decks', 'user_id'],
    array['user_direcciones', 'user_id'], array['user_cobros', 'user_id'], array['user_cumple', 'user_id'],
    array['user_privado', 'user_id'], array['user_follows', 'follower_id'], array['user_follows', 'following_id'],
    array['push_subscriptions', 'user_id'], array['user_price_alerts', 'user_id'], array['user_release_alerts', 'user_id'],
    array['user_showcase', 'user_id'], array['user_play_pokemon', 'user_id'],
    array['match_log', 'user_id'], array['match_log_ajustes', 'user_id'], array['match_log_torneos', 'user_id'],
    array['user_notifications', 'recipient_id'], array['forum_subscriptions', 'user_id'], array['forum_thread_reads', 'user_id'],
    array['collection_folders', 'user_id'], array['collection_favorite_sets', 'user_id'], array['online_now', 'user_id'],
    array['trade_offer_direcciones', 'quien'], array['trade_offer_cobros', 'quien'],
    array['retos_partidas', 'user_id'], array['evento_asistentes', 'user_id'], array['aviso_participantes', 'user_id'],
    array['course_attempts', 'user_id'], array['course_review_queue', 'user_id'], array['daily_challenge_results', 'user_id'],
    array['guide_helpful', 'user_id'], array['forum_post_likes', 'user_id'], array['forum_post_reactions', 'user_id'],
    array['private_message_reactions', 'user_id'], array['tienda_avisos', 'user_id'], array['adviento_casillas', 'user_id'],
    array['replay_puzzle_answers', 'user_id'], array['user_cumple', 'user_id'], array['creador_posts', 'user_id']
  ];
  -- Del perfil: lo que se vacía (si existe).
  v_vaciar text[] := array['avatar_url', 'banner_url', 'banner_color', 'bio', 'birthday_md', 'forum_title', 'showcase_achievement',
    'website', 'instagram', 'twitter', 'location', 'ciudad', 'favorite_pokemon', 'pokemon_favorito', 'tcg_live_name', 'play_pokemon_id',
    'red_instagram', 'red_x', 'red_tiktok', 'red_youtube'];
begin
  if p_user is null then
    return '{}'::jsonb;
  end if;
  foreach v_par slice 1 in array v_borrar loop
    if exists (select 1 from information_schema.columns where table_schema = 'public' and table_name = v_par[1] and column_name = v_par[2]) then
      execute format('delete from public.%I where %I = $1', v_par[1], v_par[2]) using p_user;
      get diagnostics v_n = row_count;
      if v_n > 0 then v_hecho := v_hecho || jsonb_build_object(v_par[1], coalesce((v_hecho ->> v_par[1])::int, 0) + v_n); end if;
    end if;
  end loop;
  -- Los mensajes privados: vacíos y marcados, para que la conversación del
  -- otro no se rompa.
  if to_regclass('public.private_messages') is not null then
    update public.private_messages set body = '', adjuntos = '[]'::jsonb, deleted_at = coalesce(deleted_at, now()) where sender_id = p_user;
    get diagnostics v_n = row_count;
    v_hecho := v_hecho || jsonb_build_object('mensajes_vaciados', v_n);
  end if;
  -- El perfil, anónimo.
  update public.user_profiles set
    username = 'borrado-' || left(replace(p_user::text, '-', ''), 10),
    display_name = 'Usuario borrado',
    borrado_at = now()
  where id = p_user;
  foreach v_col in array v_vaciar loop
    if exists (select 1 from information_schema.columns where table_schema = 'public' and table_name = 'user_profiles' and column_name = v_col) then
      execute format('update public.user_profiles set %I = null where id = $1', v_col) using p_user;
    end if;
  end loop;
  if exists (select 1 from information_schema.columns where table_schema = 'public' and table_name = 'user_profiles' and column_name = 'hide_activity') then
    update public.user_profiles set hide_activity = true where id = p_user;
  end if;
  if exists (select 1 from information_schema.columns where table_schema = 'public' and table_name = 'user_profiles' and column_name = 'coleccion_publica') then
    update public.user_profiles set coleccion_publica = false where id = p_user;
  end if;
  -- El acceso: sin email de verdad, sin contraseña, sin Google, sin sesiones.
  begin
    update auth.users set
      email = 'borrado+' || replace(p_user::text, '-', '') || '@pokedoc.invalid',
      encrypted_password = null,
      phone = null,
      raw_user_meta_data = '{}'::jsonb,
      banned_until = 'infinity'
    where id = p_user;
  exception when others then
    v_hecho := v_hecho || jsonb_build_object('auth_users', sqlerrm);
  end;
  begin execute 'delete from auth.identities where user_id = $1' using p_user; exception when others then null; end;
  begin execute 'delete from auth.sessions where user_id = $1' using p_user; exception when others then null; end;
  begin execute 'delete from auth.mfa_factors where user_id = $1' using p_user; exception when others then null; end;
  update public.account_deletion_requests set status = 'done' where user_id = p_user and status = 'pending';
  return v_hecho;
end $_$;


revoke all on function public.cuenta_borrar(uuid) from public, anon, authenticated;

-- ── 6. Para empezar: a PINGU y a Ibai se les pone la marca en /admin → Usuarios ──

notify pgrst, 'reload schema';
