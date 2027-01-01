// Tanda 1762 — Imágenes propias en los álbumes: qué deja guardar la base, quién sube y quién quita.
import { readFileSync } from 'node:fs'
import { spawnSync } from 'node:child_process'
const RAIZ = process.env.PD_RAIZ || '/home/user/pingu', BD = 'prueba1762'
let fails = 0
const check = (l, ok, extra = '') => { if (!ok) fails++; console.log(`${ok ? '  ok ' : '  FALLA '} ${l}${!ok && extra ? ' — ' + String(extra).slice(0, 500) : ''}`) }
const PG = ['-h', '/var/tmp', '-p', '5433', '-U', 'postgres', '-X', '-q', '-v', 'ON_ERROR_STOP=1']
const corre = (sql, db = BD) => { const r = spawnSync('psql', [...PG, '-d', db, '-At'], { encoding: 'utf8', input: sql }); return { ok: !r.status, out: r.stdout.trim(), err: r.stderr.trim() } }
if (!corre('select 1', 'postgres').ok) { check('hay un PostgreSQL en /var/tmp:5433', false); process.exit(1) }
corre(`drop database if exists ${BD}`, 'postgres'); corre(`create database ${BD}`, 'postgres')
for (const r of ['anon', 'authenticated', 'service_role']) corre(`create role ${r}`)
const ANA = '00000000-0000-4000-8000-000000000001', LUIS = '00000000-0000-4000-8000-000000000002', JEFE = '00000000-0000-4000-8000-000000000003'
corre(`create extension if not exists unaccent; create extension if not exists pg_trgm; create extension if not exists pgcrypto;
create schema auth; create table auth.users (id uuid primary key, email text, created_at timestamptz default now());
create function auth.uid() returns uuid language sql stable as $f$ select nullif(current_setting('mi.yo', true), '')::uuid $f$;
create schema storage; create table storage.buckets (id text primary key, name text, public boolean, file_size_limit bigint, allowed_mime_types text[]);
create table storage.objects (id uuid default gen_random_uuid(), bucket_id text, name text); alter table storage.objects enable row level security;
create function storage.foldername(n text) returns text[] language sql immutable as $f$ select (string_to_array(n, '/'))[1:array_length(string_to_array(n, '/'), 1) - 1] $f$;
grant usage on schema auth, storage to anon, authenticated; grant all on storage.objects to anon, authenticated; grant execute on all functions in schema storage, auth to anon, authenticated;
create schema cron; create table cron.job (jobname text);`)
spawnSync('psql', ['-h', '/var/tmp', '-p', '5433', '-U', 'postgres', '-X', '-q', '-d', BD, '-f', `${RAIZ}/supabase-esquema-actual.sql`], { encoding: 'utf8' })
const s = corre(`grant usage on schema public to anon, authenticated; grant select, insert, update, delete on user_albums, content_reports to authenticated; grant select on user_albums to anon;
set session_replication_role = replica;
insert into auth.users (id, email) values ('${ANA}', 'a'), ('${LUIS}', 'l'), ('${JEFE}', 'j');
insert into user_profiles (id, username, is_admin) values ('${ANA}', 'ana', false), ('${LUIS}', 'luis', false), ('${JEFE}', 'jefe', true);
create or replace function public.is_admin() returns boolean language sql stable security definer set search_path to 'public' as $f$ select coalesce((select is_admin from user_profiles where id = auth.uid()), false) $f$;`)
check('datos de prueba dentro', s.ok, s.err)
// El editor de Supabase va sentencia a sentencia, cada una por su lado: la migración, dos veces.
const texto = readFileSync(`${RAIZ}/supabase-migration-1762-imagenes-de-album.sql`, 'utf8')
const m = corre(texto), m2 = corre(texto)
check('la migración entra dos veces y da tres true', m.ok && m2.ok && m2.out.endsWith('t|t|t'), m.err + m2.out + m2.err)
const como = (quien, sql) => corre(`set mi.yo = '${quien}'; set role ${quien ? 'authenticated' : 'anon'}; ${sql}`)
const foto = (u, n = 'aaaaaaaa-1') => `${u}/${n}.webp`
const fondos = (r, t = 'Mi pueblo') => JSON.stringify({ 0: { titulo: t, img: [{ r, x: 0, y: 0, c: 3, f: 2, px: 50, py: 50, z: 1 }] }, 3: { titulo: 'Solo el título' } })
const alta = como(ANA, `insert into user_albums (id, user_id, nombre, fondos) values ('10000000-0000-4000-8000-000000000001', '${ANA}', 'Viaje', '${fondos(foto(ANA))}');`)
check('Ana guarda una imagen suya y un título', alta.ok, alta.err)
check('un álbum sin nada de esto sigue entrando', como(ANA, `insert into user_albums (id, user_id, nombre) values ('10000000-0000-4000-8000-000000000002', '${ANA}', 'Otro');`).ok)
const guarda = (f) => como(ANA, `update user_albums set fondos = '${f}' where id = '10000000-0000-4000-8000-000000000001';`)
check('una imagen de otra persona, no', !guarda(fondos(foto(LUIS))).ok)
check('ni una dirección de otra web', !guarda(fondos('https://otra.web/x.webp')).ok)
check('ni un título de 61 letras', !guarda(fondos(foto(ANA), 'x'.repeat(61))).ok && guarda(fondos(foto(ANA), 'x'.repeat(60))).ok)
check('ni una lista, ni una página que no es un número', !guarda('[]').ok && !guarda('{"hola":{}}').ok)
const sube = (quien, n) => como(quien, `insert into storage.objects (bucket_id, name) values ('album-fotos', '${n}');`)
check('sube en su carpeta', sube(ANA, foto(ANA)).ok)
check('y no en la de otra persona, ni sin cuenta', !sube(ANA, foto(LUIS)).ok && !sube('', foto(ANA, 'bbbbbbbb-1')).ok)
for (let i = 2; i <= 20; i++) sube(ANA, foto(ANA, `aaaaaaaa-${i}`))
check('hasta veinte, y la 21 no', corre("select count(*) from storage.objects").out === '20' && !sube(ANA, foto(ANA, 'aaaaaaaa-21')).ok, corre("select count(*) from storage.objects").out)
check('nadie lista lo de otra persona; el equipo sí', como(LUIS, 'select count(*) from storage.objects').out === '0' && como(JEFE, 'select count(*) from storage.objects').out === '20')
guarda(fondos(foto(ANA)))
check('Luis no puede quitar la de Ana', !como(LUIS, `select album_foto_quitar('${foto(ANA)}')`).ok && !como('', `select album_foto_quitar('${foto(ANA)}')`).ok)
const q = como(ANA, `select album_foto_quitar('${foto(ANA)}')`)
const queda = corre("select fondos from user_albums where nombre = 'Viaje'").out
check('Ana la quita: se va de la página y el título se queda', q.out === '1' && /Mi pueblo/.test(queda) && /Solo el título/.test(queda) && !/webp/.test(queda), q.err + queda)
check('quitar la propia no manda aviso', corre("select count(*) from user_notifications where type = 'album_foto_quitada'").out === '0')
guarda(fondos(foto(ANA, 'aaaaaaaa-2')))
const r = como(LUIS, `insert into content_reports (reporter_id, content_type, content_id, reason) values ('${LUIS}', 'album', '10000000-0000-4000-8000-000000000001', 'No procede');`)
check('se puede reportar un álbum', r.ok, r.err)
check('el equipo lo ve aunque sea privado, y nadie más', como(JEFE, "select nombre from albumes_reportados(array['10000000-0000-4000-8000-000000000001']::uuid[])").out === 'Viaje' && !como(LUIS, "select nombre from albumes_reportados(array['10000000-0000-4000-8000-000000000001']::uuid[])").ok)
const j = como(JEFE, `select album_foto_quitar('${foto(ANA, 'aaaaaaaa-2')}')`)
check('el equipo quita la imagen y a Ana le llega un aviso', j.out === '1' && corre(`select recipient_id from user_notifications where type = 'album_foto_quitada'`).out === ANA, j.err)
check('el equipo puede borrar el archivo; Luis no', como(LUIS, `with d as (delete from storage.objects where name = '${foto(ANA, 'aaaaaaaa-2')}' returning 1) select count(*) from d`).out === '0' && como(JEFE, `with d as (delete from storage.objects where name = '${foto(ANA, 'aaaaaaaa-2')}' returning 1) select count(*) from d`).out === '1')
corre(`drop database if exists ${BD}`, 'postgres')
console.log(fails ? `\n❌ ${fails} FALLOS` : '\n✅ TODO BIEN'); process.exit(fails ? 1 : 0)
