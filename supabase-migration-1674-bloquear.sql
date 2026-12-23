-- Tanda 1674: bloquear a una persona. Lo piden la App Store y Google Play en
-- cualquier app donde la gente se escribe.
--
-- Quien bloquea y la persona bloqueada no pueden escribirse por privado ni
-- mandarse propuestas de cambio, en ninguno de los dos sentidos, y dejan de
-- seguirse. En el foro, sus mensajes salen plegados solo para quien bloquea.
-- La persona bloqueada no se entera: la tabla solo la lee su dueño.
-- Se puede ejecutar mas de una vez.

create table if not exists public.user_blocks (
  user_id uuid not null references auth.users (id) on delete cascade,
  bloqueado uuid not null references auth.users (id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (user_id, bloqueado),
  constraint user_blocks_no_uno_mismo check (user_id <> bloqueado)
);
create index if not exists user_blocks_bloqueado_idx on public.user_blocks (bloqueado);
alter table public.user_blocks enable row level security;
revoke all on public.user_blocks from anon, authenticated;
grant select, insert, delete on public.user_blocks to authenticated;

drop policy if exists user_blocks_ver on public.user_blocks;
create policy user_blocks_ver on public.user_blocks for select to authenticated using (user_id = (select auth.uid()));
drop policy if exists user_blocks_poner on public.user_blocks;
create policy user_blocks_poner on public.user_blocks for insert to authenticated with check (user_id = (select auth.uid()));
drop policy if exists user_blocks_quitar on public.user_blocks;
create policy user_blocks_quitar on public.user_blocks for delete to authenticated using (user_id = (select auth.uid()));

-- Solo la usan los disparadores: si se pudiera llamar desde fuera, diria a
-- cualquiera quien le ha bloqueado.
create or replace function public.hay_bloqueo(a uuid, b uuid)
returns boolean language sql stable security definer set search_path = public, pg_catalog as $$
  select exists (select 1 from public.user_blocks x
    where (x.user_id = a and x.bloqueado = b) or (x.user_id = b and x.bloqueado = a))
$$;
revoke all on function public.hay_bloqueo(uuid, uuid) from public, anon, authenticated;

create or replace function public.freno_de_bloqueo()
returns trigger language plpgsql security definer set search_path = public, pg_catalog as $$
begin
  if tg_table_name = 'private_messages' then
    if exists (select 1 from public.conversation_participants c
      where c.conversation_id = new.conversation_id and c.user_id <> new.sender_id
        and public.hay_bloqueo(new.sender_id, c.user_id)) then
      raise exception 'No puedes escribir a esta persona.' using errcode = '42501';
    end if;
  elsif public.hay_bloqueo(new.de, new.para) then
    raise exception 'No puedes proponer cambios a esta persona.' using errcode = '42501';
  end if;
  return new;
end $$;
revoke all on function public.freno_de_bloqueo() from public, anon, authenticated;

drop trigger if exists trg_freno_de_bloqueo on public.private_messages;
create trigger trg_freno_de_bloqueo before insert on public.private_messages for each row execute function public.freno_de_bloqueo();
drop trigger if exists trg_freno_de_bloqueo on public.trade_offers;
create trigger trg_freno_de_bloqueo before insert on public.trade_offers for each row execute function public.freno_de_bloqueo();

create or replace function public.al_bloquear()
returns trigger language plpgsql security definer set search_path = public, pg_catalog as $$
begin
  delete from public.user_follows f
    where (f.follower_id = new.user_id and f.following_id = new.bloqueado)
       or (f.follower_id = new.bloqueado and f.following_id = new.user_id);
  return new;
end $$;
revoke all on function public.al_bloquear() from public, anon, authenticated;
drop trigger if exists trg_al_bloquear on public.user_blocks;
create trigger trg_al_bloquear after insert on public.user_blocks for each row execute function public.al_bloquear();

notify pgrst, 'reload schema';
