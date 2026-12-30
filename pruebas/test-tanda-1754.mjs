// Tanda 1754 — Quién usa la app: lo que apunta la app, la lista del equipo, los correos de los testers y el borrado, contra PostgreSQL con el esquema de hoy.
import { readFileSync } from 'node:fs'
import { spawnSync } from 'node:child_process'
const RAIZ = process.env.PD_RAIZ || '/home/user/pingu'
let fails = 0
const check = (l, ok, extra = '') => { if (!ok) fails++; console.log(`${ok ? '  ok ' : '  FALLA '} ${l}${!ok && extra ? ' — ' + String(extra).slice(0, 400) : ''}`) }
const PG = ['-h', '/var/tmp', '-p', '5433', '-U', 'postgres', '-X', '-q']
const BD = 'prueba1754'
const q = (sql, db = BD) => { const r = spawnSync('psql', [...PG, '-d', db, '-v', 'ON_ERROR_STOP=1', '-At', '-c', sql], { encoding: 'utf8' }); return { ok: r.status === 0, out: (r.stdout || '').trim(), err: (r.stderr || '').trim() } }
const f = (sql) => spawnSync('psql', [...PG, '-d', BD, '-v', 'ON_ERROR_STOP=1'], { encoding: 'utf8', input: sql })
function sentencias(texto) {
  const sin = texto.replace(/^\s*--[^\n]*$/gm, '')
  const out = []
  let actual = '', dolar = null, comilla = false
  for (let i = 0; i < sin.length; i++) {
    const c = sin[i]
    if (!comilla && c === '$') {
      const m = sin.slice(i).match(/^\$[A-Za-z_]*\$/)
      if (m) { if (dolar === null) dolar = m[0]; else if (dolar === m[0]) dolar = null; actual += m[0]; i += m[0].length - 1; continue }
    }
    if (dolar === null && c === "'") comilla = !comilla
    actual += c
    if (c === ';' && dolar === null && !comilla) { if (actual.trim() !== ';') out.push(actual.trim()); actual = '' }
  }
  if (actual.trim()) out.push(actual.trim())
  return out
}

console.log('── La migración ──')
const hay = q('select 1', 'postgres')
check('hay un PostgreSQL en /var/tmp:5433', hay.ok, hay.err)
if (!hay.ok) process.exit(1)
q(`drop database if exists ${BD}`, 'postgres'); q(`create database ${BD}`, 'postgres')
f(`create extension if not exists unaccent; create extension if not exists pg_trgm; create extension if not exists pgcrypto;
do $$ begin create role anon; exception when duplicate_object then null; end $$;
do $$ begin create role authenticated; exception when duplicate_object then null; end $$;
do $$ begin create role service_role; exception when duplicate_object then null; end $$;
create schema if not exists auth;
create table if not exists auth.users (id uuid primary key, email text, raw_user_meta_data jsonb, created_at timestamptz default now(), email_confirmed_at timestamptz, last_sign_in_at timestamptz);
create table if not exists auth.identities (user_id uuid, identity_data jsonb); create table if not exists auth.sessions (user_id uuid); create table if not exists auth.mfa_factors (user_id uuid, status text, factor_type text);
create or replace function auth.uid() returns uuid language sql stable as $f$ select nullif(current_setting('prueba.uid', true), '')::uuid $f$;
create or replace function auth.role() returns text language sql stable as $f$ select 'authenticated' $f$;
create or replace function auth.jwt() returns jsonb language sql stable as $f$ select '{}'::jsonb $f$;
create or replace function auth.email() returns text language sql stable as $f$ select null::text $f$;
grant usage on schema auth to anon, authenticated;
create schema if not exists storage;
create table if not exists storage.buckets (id text primary key, name text, public boolean, file_size_limit bigint, allowed_mime_types text[]);
create table if not exists storage.objects (id uuid default gen_random_uuid(), bucket_id text, name text);
alter table storage.objects enable row level security;
create or replace function storage.foldername(name text) returns text[] language sql as $f$ select string_to_array(name, '/') $f$;`)
spawnSync('psql', [...PG, '-d', BD, '-f', `${RAIZ}/supabase-esquema-actual.sql`], { encoding: 'utf8' })
f('grant usage on schema public, storage to anon, authenticated;')
const texto = readFileSync(`${RAIZ}/supabase-migration-1754-quien-usa-la-app.sql`, 'utf8')
let mal = ''
for (let vez = 0; vez < 2; vez++) for (const s of sentencias(texto)) { const r = f(s); if (r.status) mal ||= `${s.slice(0, 90)} → ${r.stderr}` }
check('entra sentencia a sentencia, y otra vez encima', !mal, mal)
const ult = sentencias(texto).at(-1)
check('la comprobación da tres true', q(ult).out === 't|t|t', q(ult).out + q(ult).err)

const [ADM, ANE, LEO, BEA, IRI] = ['a1', 'c1', 'b1', 'd1', 'e1'].map((x) => `00000000-0000-0000-0000-0000000000${x}`)
const d = f(`insert into auth.users (id, email) values ('${ADM}', 'jefe@ejemplo.com'), ('${ANE}', 'ane.ruiz@gmail.com'), ('${LEO}', 'leo@ejemplo.com'), ('${BEA}', 'Bea@Ejemplo.com'), ('${IRI}', 'x@privado.ejemplo.com') on conflict do nothing;
insert into user_profiles (id, username, display_name) values ('${ADM}', 'jefe', 'Jefe'), ('${ANE}', 'ane', 'Ane'), ('${LEO}', 'leo', 'Leo'), ('${BEA}', 'bea', 'Bea'), ('${IRI}', 'iris', 'Iris') on conflict (id) do update set username = excluded.username, display_name = excluded.display_name;
insert into auth.identities (user_id, identity_data) values ('${IRI}', '{"email":"iris@ejemplo.com"}');
set session_replication_role = replica;
update user_profiles set is_admin = true where id = '${ADM}';
insert into android_avisos (token, user_id, updated_at) values ('t1', '${ANE}', now() - interval '2 days'), ('t2', '${ANE}', now() - interval '9 days'), ('t3', '${BEA}', now() - interval '1 day');
insert into iphone_avisos (token, user_id, updated_at) values ('i1', '${LEO}', now() - interval '3 hours');
insert into client_errors (user_id, message, page_url, user_agent, status, created_at) values
 ('${BEA}', 'x is undefined', '/app/Inicio', 'PokeDoc app 25 · motorola moto g22 android 12', 'new', now() - interval '3 days'),
 ('${BEA}', 'otro', '/app/Inicio', 'PokeDoc app 24 · motorola moto g22 android 12', 'new', now() - interval '5 days'),
 ('${BEA}', 'IDEA (app): un tema rosa', '/app/ajustes', 'PokeDoc app 25 · motorola moto g22 android 12', 'new', now() - interval '4 days'),
 ('${BEA}', 'viejo', '/app/Inicio', 'PokeDoc app 20 · motorola moto g22 android 12', 'new', now() - interval '50 days'),
 ('${BEA}', 'descartado', '/app/Inicio', 'PokeDoc app 25 · motorola moto g22 android 12', 'dismissed', now() - interval '3 days'),
 ('${LEO}', 'de la web', '/foro', 'Mozilla/5.0 (iPhone)', 'new', now()),
 (null, 'sin cuenta', '/app/Inicio', 'PokeDoc app 25 · phone ios 18.6', 'new', now()),
 ('${IRI}', 'uno', '/app/Carta', 'PokeDoc app 25 · phone ios 18.6', 'new', now() - interval '6 days');`)
check('los datos entran', !d.status, d.stderr)
const como = (u, sql, rol = 'authenticated') => { const r = q(`set role ${rol}; set prueba.uid = '${u}'; ${sql}`); return { ...r, out: r.out.split('\n').pop() } }
const lista = () => JSON.parse(como(ADM, `select coalesce(jsonb_agg(to_jsonb(x)), '[]') from panel_de_la_app() x`).out)
const apuntar = (u, s, m, so, n) => como(u, `select app_movil_apuntar('${s}', '${m}', '${so}', ${n})`)

console.log('── Antes de la 129 ──')
let L = lista(), de = (n) => L.filter((x) => x.username === n)
check('sale quien tiene avisos o le ha fallado, una vez por sistema', L.length === 4 && de('ane').length === 1 && de('leo')[0]?.sistema === 'iphone', JSON.stringify(L))
check('la última vez es la más reciente de sus señas', Date.now() - Date.parse(de('ane')[0].ultima) < 3 * 864e5)
check('los fallos: ni ideas, ni descartados, ni de hace más de un mes', de('bea')[0].fallos === 2 && de('leo')[0].fallos === 0, JSON.stringify(de('bea')))
check('de quien le falló, el último agente', de('bea')[0].agente.startsWith('PokeDoc app 25') && de('ane')[0].agente === null)
check('un fallo del iPhone cuenta como iPhone y sin avisos', de('iris')[0]?.sistema === 'iphone' && de('iris')[0].avisos === false)

console.log('── Con la 129 ──')
check('la app lo dice', apuntar(ANE, 'android', 'samsung SM-S911B', '15', 129).out === 't')
apuntar(ANE, 'android', 'samsung SM-S911B', '16', 130)
L = lista()
check('una fila por móvil, con lo último', de('ane').length === 1 && de('ane')[0].numero === 130 && de('ane')[0].so === '16' && de('ane')[0].avisos === true, JSON.stringify(de('ane')))
apuntar(ANE, 'iphone', 'iPhone16,1', '18.6', 129); L = lista()
check('con dos móviles salen los dos', de('ane').length === 2)
apuntar(LEO, 'iphone', `<img src=x onerror=1>${'a'.repeat(200)}`, '18.6;drop', 129); L = lista()
check('lo que manda se limpia y se corta', !/[<>=;]/.test(de('leo')[0].modelo + de('leo')[0].so) && de('leo')[0].modelo.length <= 80, de('leo')[0]?.modelo)
check('sin modelo también vale', apuntar(BEA, 'android', '', '', 129).out === 't' && q(`select modelo from app_moviles where user_id = '${BEA}'`).out === 'Sin nombre')
for (let i = 0; i < 12; i++) apuntar(IRI, 'android', `m${i}`, '14', 129)
check('como mucho diez móviles por cuenta', q(`select count(*) from app_moviles where user_id = '${IRI}'`).out === '10')
check('un sistema o un número raros, no', !apuntar(ANE, 'windows', 'x', '1', 129).ok && !apuntar(ANE, 'android', 'x', '1', 0).ok)

console.log('── Quién puede ──')
check('sin cuenta no se apunta', !como('', `select app_movil_apuntar('android','x','1',129)`).ok && !como('', `select app_movil_apuntar('android','x','1',129)`, 'anon').ok)
check('la lista, solo el equipo', !como(ANE, 'select * from panel_de_la_app()').ok && !como('', 'select * from panel_de_la_app()', 'anon').ok)
check('los correos, solo el equipo', !como(ANE, `select * from panel_de_la_app_correos(array['leo@ejemplo.com'])`).ok && !como('', `select * from panel_de_la_app_correos(array['leo@ejemplo.com'])`, 'anon').ok)
check('la tabla no la lee nadie más', !como(ANE, 'select * from app_moviles').ok && !como(ADM, 'select * from app_moviles').ok && !como(ANE, `insert into app_moviles (user_id, sistema, modelo, numero) values ('${ANE}', 'android', 'x', 1)`).ok)

console.log('── Los testers ──')
const C = JSON.parse(como(ADM, `select jsonb_agg(to_jsonb(x)) from panel_de_la_app_correos(array['aneruiz+play@gmail.com', 'BEA@ejemplo.com', 'iris@ejemplo.com', 'nadie@ejemplo.com', 'bea@ejemplo.com', 'basura']) x`).out)
const quien = (c) => C.find((x) => x.correo.toLowerCase() === c)?.username
check('Gmail con puntos y con +', quien('aneruiz+play@gmail.com') === 'ane', JSON.stringify(C))
check('mayúsculas, y el repetido una vez', C.filter((x) => x.username === 'bea').length === 1)
check('el correo con el que entra, aunque sea otro', quien('iris@ejemplo.com') === 'iris')
check('el que no tiene cuenta sale sin nadie', C.some((x) => x.correo === 'nadie@ejemplo.com' && x.user_id === null) && C.length === 4)
check('más de 500, no', !como(ADM, `select * from panel_de_la_app_correos((select array_agg('a' || g || '@b.es') from generate_series(1, 501) g))`).ok)

console.log('── Borrar la cuenta ──')
const b = f(`select public.cuenta_borrar('${ANE}');`)
check('se lleva sus móviles y sale de la lista', q(`select count(*) from app_moviles where user_id = '${ANE}'`).out === '0' && !lista().some((x) => x.user_id === ANE), b.stderr)
q(`drop database if exists ${BD}`, 'postgres')
console.log(fails ? `\n❌ ${fails} fallos` : '\n✅ 1754: todo bien')
process.exit(fails ? 1 : 0)
