// Tanda 1591 — la insignia por tema, contra PostgreSQL con el esquema de hoy: un
// logro por tema con su regla `cursos_tema` y su objetivo; entra sentencia a
// sentencia y dos veces; un tema nuevo saca el suyo al volver a pasarla. Y lo de
// la web: el valor de la regla, el diploma y el aro.
import { readFileSync } from 'node:fs'
import { spawnSync } from 'node:child_process'
const RAIZ = process.env.PD_RAIZ || '/home/user/pingu'
let fails = 0
const check = (l, ok, extra = '') => {
  if (!ok) fails++
  console.log(`${ok ? '  ok ' : '  FALLA '} ${l}${extra ? ' — ' + String(extra).slice(0, 300) : ''}`)
}
const PG = ['-h', '/var/tmp', '-p', '5433', '-U', 'postgres', '-X', '-q']
const BD = 'prueba1591'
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

// Antes de la migración, los temas de la web (como los de verdad).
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
f("insert into public.categories (slug, name, order_pos) values ('primeros-pasos', 'Primeros pasos', 1), ('mazos', 'Mazos & estrategia', 2), ('', 'Sin slug', 3)")
const texto = readFileSync(`${RAIZ}/supabase-migration-1591-insignias-de-temas.sql`, 'utf8')
const partes = sentencias(texto)
let mal = ''
for (let vez = 0; vez < 2; vez++) for (const s of partes) { const r = f(s); if (r.status) mal ||= `${s.slice(0, 80)} → ${r.stderr}` }
check('la 1591 entra, y otra vez', !mal, mal)


console.log('── 2. Los logros ──')
const filas = q("select id, title, condition::text, objetivo, rarity, xp_reward from public.achievement_definitions where id like 'tema_%' order by id").stdout.trim().split('\n')
check('uno por tema con slug (el sin slug, no)', filas.length === 2 && /^tema_mazos\|Tema completo: Mazos & estrategia\|/.test(filas[0]) && /^tema_primeros-pasos\|/.test(filas[1]), filas.join(' || '))
check('  …con su regla, su objetivo y su premio', /"type": "cursos_tema"/.test(filas[0]) && /"tema": "mazos"/.test(filas[0]) && /Completa todos los cursos de «Mazos & estrategia»\./.test(filas[0]) && /\|gold\|100$/.test(filas[0]), filas[0])
f("insert into public.categories (slug, name, order_pos) values ('historia', 'Historia & curiosidades', 4)")
for (const s of partes) f(s)
check('un tema nuevo saca el suyo al volver a pasarla', q("select count(*) from public.achievement_definitions where id like 'tema_%'").stdout.trim() === '3')
q(`drop database if exists ${BD}`, 'postgres')

console.log('── 3. La web ──')
{
  const g = await import(`${RAIZ}/js/logro-objetivo.js`)
  check('la regla tiene su frase y su familia (Cursos)', g.TIPOS_CON_FRASE.includes('cursos_tema') && g.TIPOS.some((t) => t.tipo === 'cursos_tema' && t.familia === 'cursos'))
  check('  …y el objetivo propio manda', g.objetivoDeLogro({ id: 'tema_mazos', objetivo: 'Completa todos los cursos de «Mazos & estrategia».', condition: { type: 'cursos_tema', tema: 'mazos' } }) === 'Completa todos los cursos de «Mazos & estrategia».')
  const c = await import(`${RAIZ}/js/logro-compartir.js`)
  const logro = { id: 'tema_mazos', title: 'Tema completo: Mazos & estrategia', condition: { type: 'cursos_tema', tema: 'mazos' } }
  check('el diploma: es de tema, con el tema en grande', c.esDeTema(logro) && c.temaDelLogro(logro) === 'Mazos & estrategia' && /todos los cursos de «Mazos & estrategia»/.test(c.textoDeDiploma(logro)) && !c.esDeTema({ id: 'x', condition: { type: 'total_xp' } }))
  const a = await import(`${RAIZ}/js/perfil-aro.js`)
  check('el aro: el color de su tema; otro logro, sin aro', a.aroDeLogro(logro)?.color === '#9b7bff' && a.aroDeLogro({ condition: { type: 'total_xp' } }) === null)
  const src = readFileSync(`${RAIZ}/js/gamification.js`, 'utf8')
  check('gamification cuenta `cursos_tema` con lo que dice el curso (temasCompletos)', /case 'cursos_tema':\s*\n\s*return \(stats\.temasCompletos \|\| \[\]\)\.includes\(condition\.tema\)/.test(src) && /temasCompletos: extra\?\.temasCompletos/.test(src))
}

console.log(fails ? `\n❌ FALLAN ${fails}` : '\n✅ TODO BIEN')
process.exit(fails ? 1 : 0)
