// Tanda 1596 — Las lecturas de cada guía (`sumar_lectura_de_guia`): contra PostgreSQL
// con el esquema de hoy. Los datos van ANTES de la migración, para ver que recupera
// las visitas de page_views (sin robots, de /guia/ y /noticias/) sin bajar ninguna
// cuenta; después, que cualquiera (también anon) suma una, solo en guías publicadas,
// y sin que la guía parezca «actualizada».
import { readFileSync } from 'node:fs'
import { spawnSync } from 'node:child_process'
const RAIZ = process.env.PD_RAIZ || '/home/user/pingu'
let fails = 0
const check = (l, ok, extra = '') => {
  if (!ok) fails++
  console.log(`${ok ? '  ok ' : '  FALLA '} ${l}${extra ? ' — ' + String(extra).slice(0, 300) : ''}`)
}
const PG = ['-h', '/var/tmp', '-p', '5433', '-U', 'postgres', '-X', '-q']
const BD = 'prueba1596'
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
const U = (n) => `00000000-0000-0000-0000-00000000000${n}`
const G1 = '11111111-1111-1111-1111-111111111111', G2 = '22222222-2222-2222-2222-222222222222', G3 = '33333333-3333-3333-3333-333333333333', G4 = '44444444-4444-4444-4444-444444444444'
const r = f(`insert into auth.users (id) values ('${U(1)}') on conflict do nothing;
insert into user_profiles (id, username) values ('${U(1)}', 'a1') on conflict (id) do nothing;
insert into guides (id, slug, title, published_at, review_status, view_count, author_id, kind) values
  ('${G1}', 'falsas', 'Falsas', now(), 'approved', 0, '${U(1)}', 'guide'),
  ('${G2}', 'mucha', 'Mucha', now(), 'approved', 500, '${U(1)}', 'guide'),
  ('${G3}', 'borrador', 'Borrador', null, 'draft', 0, '${U(1)}', 'guide'),
  ('${G4}', 'una-noticia', 'Noticia', now(), 'approved', 0, '${U(1)}', 'news');
insert into page_views (path, is_bot) select '/guia/falsas', false from generate_series(1, 12);
insert into page_views (path, is_bot) select '/guia/falsas', true from generate_series(1, 30);
insert into page_views (path, is_bot) select '/guia/falsas', null from generate_series(1, 3);
insert into page_views (path, is_bot) select '/guia/mucha', false from generate_series(1, 7);
insert into page_views (path, is_bot) select '/guia/borrador', false from generate_series(1, 9);
insert into page_views (path, is_bot) select '/noticias/una-noticia', false from generate_series(1, 4);`)
check('los datos de prueba entran', r.status === 0, r.stderr)

const texto = readFileSync(`${RAIZ}/supabase-migration-1596-lecturas-de-guias.sql`, 'utf8')
const partes = sentencias(texto)
let mal = ''
for (let vez = 0; vez < 2; vez++) for (const s of partes) { const x = f(s); if (x.status) mal ||= `${s.slice(0, 80)} → ${x.stderr}` }
check('la 1596 entra, y otra vez', !mal, mal)
const cadenas = texto.replace(/--[^\n]*/g, '').match(/'(?:[^']|'')*'/g) || []
check('  …sin «into» ni «from» escondidos en una cadena', !cadenas.some((c) => /\b(into|from)\b/i.test(c)), cadenas.join(' '))

console.log('── 2. Lo de antes ──')
const vc = (id) => q(`select view_count from guides where id = '${id}'`).stdout.trim()
check('la guía toma sus visitas de la analítica: 15 (los robots no cuentan)', vc(G1) === '15', vc(G1))
check('  …la que ya tenía más se queda como estaba (nunca baja)', vc(G2) === '500', vc(G2))
check('  …el borrador no toma nada', vc(G3) === '0', vc(G3))
check('  …y una noticia, las de /noticias/', vc(G4) === '4', vc(G4))

console.log('── 3. Contar una lectura ──')
const antes = q(`select updated_at from guides where id = '${G1}'`).stdout.trim()
const anon = q(`set role anon; select sumar_lectura_de_guia('${G1}')`)
check('alguien sin cuenta suma una', anon.status === 0 && vc(G1) === '16', anon.stderr + vc(G1))
const con = q(`set prueba.uid = '${U(1)}'; set role authenticated; select sumar_lectura_de_guia('${G1}')`)
check('  …y con cuenta, otra', con.status === 0 && vc(G1) === '17', con.stderr + vc(G1))
check('  …sin que la guía parezca actualizada', q(`select updated_at from guides where id = '${G1}'`).stdout.trim() === antes)
q(`set role anon; select sumar_lectura_de_guia('${G3}')`)
check('un borrador no suma', vc(G3) === '0', vc(G3))
const directo = q(`set role anon; update guides set view_count = 999 where id = '${G1}'`)
check('y nadie puede escribir la cifra a mano', vc(G1) === '17', directo.stdout + directo.stderr)

console.log(fails ? `\n❌ ${fails} FALLAN` : '\n✅ TODO BIEN')
process.exit(fails ? 1 : 0)
