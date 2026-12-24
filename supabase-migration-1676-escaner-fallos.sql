-- Tanda 1676: «No era esta». Cuando el escaner de la app se equivoca, quien
-- quiera manda la foto de esa carta para enseñarle. Solo la manda quien pulsa
-- el boton: nada sale del movil por su cuenta.
--
-- La foto va a un cajon privado: ni quien la manda puede volver a verla desde
-- la app, solo el equipo desde Supabase. Su nombre es al azar y no dice de quien
-- es: al borrar la cuenta cae la fila, y queda la foto de una carta sin dueño.
-- Se puede ejecutar mas de una vez.

create table if not exists public.escaner_fallos (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  dicha text,
  buena text,
  leido jsonb,
  foto text not null,
  version text,
  created_at timestamptz not null default now(),
  constraint escaner_fallos_corto check (length(coalesce(dicha, '')) <= 80 and length(coalesce(buena, '')) <= 80
    and length(foto) <= 200 and length(coalesce(version, '')) <= 60 and length(coalesce(leido::text, '')) <= 4000)
);
create index if not exists escaner_fallos_user_idx on public.escaner_fallos (user_id);
alter table public.escaner_fallos enable row level security;
revoke all on public.escaner_fallos from anon, authenticated;
grant insert on public.escaner_fallos to authenticated;
drop policy if exists escaner_fallos_mandar on public.escaner_fallos;
create policy escaner_fallos_mandar on public.escaner_fallos for insert to authenticated with check (user_id = (select auth.uid()));

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('escaner', 'escaner', false, 1048576, array['image/jpeg'])
on conflict (id) do update set public = false, file_size_limit = 1048576, allowed_mime_types = array['image/jpeg'];

-- Subir, sin leer ni cambiar lo mandado.
drop policy if exists escaner_subir on storage.objects;
create policy escaner_subir on storage.objects for insert to authenticated
  with check (bucket_id = 'escaner' and name ~ '^[0-9a-z-]{20,60}[.]jpg$');
