// Tanda 1594 — El panel de cursos de /admin (`panel_de_cursos`): contra PostgreSQL con
// el esquema de hoy. Entra sentencia a sentencia y dos veces; solo la puede usar el
// equipo; cuenta empezados (no las lecturas), acabados, intentos y medallas por persona,
// y en qué pantalla lo dejan los que no lo acaban; y solo cursos publicados.
import { readFileSync } from 'node:fs'
import { spawnSync } from 'node:child_process'
const RAIZ = process.env.PD_RAIZ || '/home/user/pingu'
let fails = 0
const check = (l, ok, extra = '') => {
  if (!ok) fails++
  console.log(`${ok ? '  ok ' : '  FALLA '} ${l}${extra ? ' — ' + String(extra).slice(0, 300) : ''}`)
}
const PG = ['-h', '/var/tmp', '-p', '5433', '-U', 'postgres', '-X', '-q']
const BD = 'prueba1594'
const q = (sql, db = BD) => spawnSync('psql', [...PG, '-d', db, '-At', '-c', sql], { encoding: 'utf8' })
const f = (sql) => spawnSync('psql', [...PG, '-d', BD, '-v', 'ON_ERROR_STOP=1'], { encoding: 'utf8', input: sql })

// Parte el SQL como el editor: por `;` de final de sentencia, fuera de las
// cadenas con dólar ($$, $_$) y de las de comilla simple.
function sentencias(texto) {
  const sin = texto.replace(/^\s*--[^\n]*$/gm, '')
  const out = []
  let actual = ''
  let dolar = null
  let comilla = false
  for (let i = 0; i < sin.length; i++) {
    const c = sin[i]
    if (!comilla && c === '$') {
      const m = sin.slice(i).match(/^\$[A-Za-z_]*\$/)
      if (m) {
        if (dolar === null) dolar = m[0]
        else if (dolar === m[0]) dolar = null
        actual += m[0]
        i += m[0].length - 1
        continue
      }
    }
    if (dolar === null && c === "'") comilla = !comilla
    actual += c
    if (c === ';' && dolar === null && !comilla) {
      if (actual.trim() !== ';') out.push(actual.trim())
      actual = ''
    }
  }
  if (actual.trim()) out.push(actual.trim())
  return out
}

console.log('── 1. La migración ──')
const hay = q('select 1', 'postgres')
check('hay un PostgreSQL en /var/tmp:5433', hay.status === 0, hay.stderr)
if (hay.status !== 0) process.exit(1)
q(`drop database if exists ${BD}`, 'postgres')
q(`create database ${BD}`, 'postgres')
f(`create extension if not exists unaccent; create extension if not exists pg_trgm; create extension if not exists pgcrypto;
do $$ begin create role anon; exception when duplicate_object then null; end $$;
do $$ begin create role authenticated; exception when duplicate_object then null; end $$;
do $$ begin create role service_role; exception when duplicate_object then null; end $$;
create schema if not exists auth;
create table if not exists auth.users (id uuid primary key, email text, raw_user_meta_data jsonb, created_at timestamptz default now(), email_confirmed_at timestamptz, last_sign_in_at timestamptz);
create table if not exists auth.identities (user_id uuid); create table if not exists auth.sessions (user_id uuid); create table if not exists auth.mfa_factors (user_id uuid, status text, factor_type text);
create or replace function auth.uid() returns uuid language sql stable as $f$ select nullif(current_setting('prueba.uid', true), '')::uuid $f$;
create or replace function auth.role() returns text language sql stable as $f$ select 'authenticated' $f$;
create or replace function auth.jwt() returns jsonb language sql stable as $f$ select '{}'::jsonb $f$;
create schema if not exists storage;
create table if not exists storage.buckets (id text primary key, name text, public boolean, file_size_limit bigint, allowed_mime_types text[]);
create table if not exists storage.objects (id uuid default gen_random_uuid(), bucket_id text, name text);
alter table storage.objects enable row level security;
create or replace function storage.foldername(name text) returns text[] language sql as $f$ select string_to_array(name, '/') $f$;`)
spawnSync('psql', [...PG, '-d', BD, '-f', `${RAIZ}/supabase-esquema-actual.sql`], { encoding: 'utf8' })
f('grant usage on schema public, storage to anon, authenticated; grant select on all tables in schema public to anon, authenticated; grant insert, update on public.user_profiles to authenticated;')
const texto = readFileSync(`${RAIZ}/supabase-migration-1594-panel-de-cursos.sql`, 'utf8')
const partes = sentencias(texto)
let mal = ''
for (let vez = 0; vez < 2; vez++) for (const s of partes) { const r = f(s); if (r.status) mal ||= `${s.slice(0, 80)} → ${r.stderr}` }
check('la 1594 entra, y otra vez', !mal, mal)
const cadenas = texto.replace(/--[^\n]*/g, '').match(/'(?:[^']|'')*'/g) || []
check('  …sin «into» ni «from» escondidos en una cadena (el editor de Supabase los lee mal)', !cadenas.some((c) => /\b(into|from)\b/i.test(c)), cadenas.join(' '))

console.log('── 2. Las cuentas ──')
const U = (n) => `00000000-0000-0000-0000-00000000000${n}`
const ADMIN = U(9)
const G1 = '11111111-1111-1111-1111-111111111111', G2 = '22222222-2222-2222-2222-222222222222', G3 = '33333333-3333-3333-3333-333333333333'
const r = f(`insert into auth.users (id) values ('${U(1)}'), ('${U(2)}'), ('${U(3)}'), ('${U(4)}'), ('${U(5)}'), ('${ADMIN}') on conflict do nothing;
insert into user_profiles (id, username) values ('${U(1)}', 'a1'), ('${U(2)}', 'a2'), ('${U(3)}', 'a3'), ('${U(4)}', 'a4'), ('${U(5)}', 'a5'), ('${ADMIN}', 'equipo') on conflict (id) do nothing;
update user_profiles set is_admin = true where id = '${ADMIN}';
insert into guides (id, slug, title, published_at, review_status) values ('${G1}', 'uno', 'Uno', now(), 'approved'), ('${G2}', 'dos', 'Dos', now(), 'approved'), ('${G3}', 'borrador', 'Borrador', null, 'draft');
insert into user_progress (user_id, guide_id, status, completed_at, current_block, read_at) values
  ('${U(1)}', '${G1}', 'completed', now(), 7, null),
  ('${U(2)}', '${G1}', 'started', null, 0, null),
  ('${U(3)}', '${G1}', 'started', null, 3, null),
  ('${U(4)}', '${G1}', 'started', null, 3, null),
  ('${U(5)}', '${G1}', null, null, 0, now()),
  ('${U(1)}', '${G3}', 'started', null, 1, null);
insert into course_attempts (user_id, guide_id, score, correct, total, medal) values ('${U(1)}', '${G1}', 100, 5, 5, 'oro'), ('${U(1)}', '${G1}', 100, 5, 5, 'oro'), ('${U(2)}', '${G1}', 50, 4, 5, 'plata'), ('${U(2)}', '${G1}', 20, 1, 5, null);`)
check('los datos de prueba entran', r.status === 0, r.stderr)
// El doble factor de la sesión no existe aquí: se da por cumplido para el equipo.
f(`create or replace function public.sesion_cumple_mfa() returns boolean language sql stable as $f$ select true $f$;`)
const como = (rol, uid, sql) => q(`set prueba.uid = '${uid}'; set role ${rol}; ${sql}`)
const nadie = como('authenticated', U(1), 'select count(*) from panel_de_cursos()')
check('alguien que no es del equipo no la puede usar', nadie.status !== 0 || /Solo para el equipo/.test(nadie.stderr), nadie.stdout + nadie.stderr)
const anon = q(`set role anon; select count(*) from panel_de_cursos()`)
check('  …ni anon', anon.status !== 0 || /permission denied|Solo para el equipo/.test(anon.stderr), anon.stdout + anon.stderr)
const fila = como('authenticated', ADMIN, `select empezados || ':' || acabados || ':' || intentos || ':' || oros || ':' || platas || ':' || bronces || '|' || dejan::text from panel_de_cursos() where guide_id = '${G1}'`)
check('el equipo ve el primero: 4 empezados (la lectura no cuenta), 1 acabado, 4 intentos, 1 oro, 1 plata', fila.stdout.startsWith('4:1:4:1:1:0|'), fila.stdout + fila.stderr)
check('  …y lo dejan dos en la pantalla 3 y uno en la 0 (el que lo acabó no cuenta)', /"3": 2/.test(fila.stdout) && /"0": 1/.test(fila.stdout) && !/"7"/.test(fila.stdout), fila.stdout)
const otra = como('authenticated', ADMIN, `select empezados || ':' || dejan::text from panel_de_cursos() where guide_id = '${G2}'`)
check('el que nadie ha empezado sale en cero y sin pantallas', otra.stdout.trim() === '0:{}', otra.stdout + otra.stderr)
const borr = como('authenticated', ADMIN, `select count(*) from panel_de_cursos() where guide_id = '${G3}'`)
check('el borrador no sale', borr.stdout.trim() === '0', borr.stdout + borr.stderr)
const cols = q(`select string_agg(parameter_name, ',' order by ordinal_position) from information_schema.parameters where specific_name like 'panel_de_cursos%' and parameter_mode = 'OUT'`)
check('solo cuentas, nunca quién', cols.stdout.trim() === 'guide_id,empezados,acabados,intentos,oros,platas,bronces,dejan', cols.stdout + cols.stderr)

console.log(fails ? `\n❌ ${fails} FALLAN` : '\n✅ TODO BIEN')
process.exit(fails ? 1 : 0)
