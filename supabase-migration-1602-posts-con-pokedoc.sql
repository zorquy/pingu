-- Tanda 1602 — Solo posts donde sale PokeDoc.
--
-- PINGU: hay creadores que cuelgan posts que no tienen que ver con PokeDoc (una
-- apertura de sobres para traer gente a su canal). Eligió lo recomendado: al
-- colgar un post hay que decir COMO sale PokeDoc (sus datos, la web, una mencion
-- o una colaboracion) y, si es una mencion en un video, el minuto. Los posts
-- que ya hay se quedan sin decir: su dueño lo dice en un toque. Quitar un post
-- de otro ya lo dejaba la 1556 al equipo (creador_posts_quita).
-- Se puede ejecutar dos veces. SCHEMA 1602.

alter table public.creador_posts add column if not exists como text;
alter table public.creador_posts add column if not exists minuto integer;

do $$
begin
  alter table public.creador_posts add constraint creador_posts_como_ok
    check (como is null or como in ('datos', 'web', 'mencion', 'colab'));
exception when duplicate_object then null;
end $$;

-- El minuto va en segundos (3:20 son 200), y solo con sentido en una mencion.
do $$
begin
  alter table public.creador_posts add constraint creador_posts_minuto_ok
    check (minuto is null or (minuto between 0 and 86400 and como = 'mencion'));
exception when duplicate_object then null;
end $$;

-- Lo nuevo tiene que decirlo: un post colgado sin decir como sale PokeDoc no
-- entra. Los de antes se quedan como estaban (la regla mira solo al insertar).
create or replace function public.creador_post_dice_como()
returns trigger language plpgsql set search_path = public as $$
begin
  if new.como is null then
    raise exception 'Di como sale PokeDoc en este post' using errcode = '23514';
  end if;
  return new;
end $$;

drop trigger if exists creador_posts_dice_como on public.creador_posts;
create trigger creador_posts_dice_como before insert on public.creador_posts
  for each row execute function public.creador_post_dice_como();

-- Quitar un post y avisar SIEMPRE (PINGU eligio lo recomendado de la propuesta del aviso):
-- el porque segun el motivo, la nota del equipo si la hay (obligatoria con otro motivo),
-- un aviso en la web y un correo. Solo el equipo, con su doble factor (is_admin).
-- Los textos son los mismos que la vista previa de js/perfil-creador.js (TEXTO_DE_MOTIVO).
create or replace function public.quitar_post_de_creador(p_post uuid, p_motivo text, p_nota text default null)
returns void language plpgsql security definer set search_path = public as $$
declare
  v_user uuid;
  v_titulo text;
  v_nota text := nullif(btrim(coalesce(p_nota, '')), '');
  v_texto text;
begin
  if not public.is_admin() then
    raise exception 'Solo el equipo puede quitar un post' using errcode = '42501';
  end if;
  if p_motivo is null or p_motivo not in ('no-sale', 'publicidad', 'roto', 'otro') then
    raise exception 'Motivo desconocido' using errcode = '22023';
  end if;
  if p_motivo = 'otro' and v_nota is null then
    raise exception 'Con otro motivo, escribe la nota' using errcode = '22023';
  end if;
  if v_nota is not null and char_length(v_nota) > 280 then
    raise exception 'La nota, como mucho 280 letras' using errcode = '22023';
  end if;
  v_user := (select p.user_id from public.creador_posts p where p.id = p_post);
  v_titulo := (select p.titulo from public.creador_posts p where p.id = p_post);
  if v_user is null then
    raise exception 'Ese post ya no existe' using errcode = 'P0002';
  end if;
  v_texto := case p_motivo
    when 'no-sale' then '«' || v_titulo || '» no es un post con PokeDoc: en tu perfil van los posts donde sale la web, sus datos o una mención.'
    when 'publicidad' then '«' || v_titulo || '» es publicidad: en tu perfil no van sorteos ni anuncios, solo posts donde sale PokeDoc.'
    when 'roto' then '«' || v_titulo || '» tenía el enlace roto o ya estaba colgado. Si fue un error, vuelve a colgarlo con el enlace bueno.'
    else '«' || v_titulo || '» no cumple lo que cuenta como post con PokeDoc.'
  end || coalesce(chr(10) || '«' || v_nota || '»', '');

  delete from public.creador_posts where id = p_post;
  insert into public.user_notifications (recipient_id, type, title, body, link)
    values (v_user, 'creador_post_quitado', 'Hemos quitado un post de tu perfil', v_texto, '/creadores/unete#cuenta');
  perform public.enqueue_email(v_user, 'creador_post_quitado', 'Hemos quitado un post de tu perfil', v_texto, '/creadores/unete#cuenta', null);
end $$;
revoke all on function public.quitar_post_de_creador(uuid, text, text) from public;
grant execute on function public.quitar_post_de_creador(uuid, text, text) to authenticated;
