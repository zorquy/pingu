// Tanda 1585 — Las cifras de cada curso (`cifras_de_cursos`): contra PostgreSQL con
// el esquema de hoy. La migración entra sentencia a sentencia y dos veces; da los
// TOTALES (completados y oros) sin dejar leer las filas de nadie, también a anon;
// y solo de guías publicadas.
import { readFileSync } from 'node:fs'
import { spawnSync } from 'node:child_process'
const RAIZ = process.env.PD_RAIZ || '/home/user/pingu'
let fails = 0
const check = (l, ok, extra = '') => {
  if (!ok) fails++
  console.log(`${ok ? '  ok ' : '  FALLA '} ${l}${extra ? ' — ' + String(extra).slice(0, 300) : ''}`)
}
const PG = ['-h', '/var/tmp', '-p', '5433', '-U', 'postgres', '-X', '-q']
const BD = 'prueba1585'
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
const texto = readFileSync(`${RAIZ}/supabase-migration-1585-cifras-de-cursos.sql`, 'utf8')
const partes = sentencias(texto)
let mal = ''
for (let vez = 0; vez < 2; vez++) for (const s of partes) { const r = f(s); if (r.status) mal ||= `${s.slice(0, 80)} → ${r.stderr}` }
check('la 1585 entra, y otra vez', !mal, mal)

console.log('── 2. Los totales ──')
const U = (n) => `00000000-0000-0000-0000-00000000000${n}`
const G1 = '11111111-1111-1111-1111-111111111111', G2 = '22222222-2222-2222-2222-222222222222', G3 = '33333333-3333-3333-3333-333333333333'
const r = f(`insert into auth.users (id) values ('${U(1)}'), ('${U(2)}'), ('${U(3)}') on conflict do nothing;
insert into user_profiles (id, username) values ('${U(1)}', 'a1'), ('${U(2)}', 'a2'), ('${U(3)}', 'a3') on conflict (id) do nothing;
insert into guides (id, slug, title, published_at, review_status) values ('${G1}', 'uno', 'Uno', now(), 'approved'), ('${G2}', 'dos', 'Dos', now(), 'approved'), ('${G3}', 'borrador', 'Borrador', null, 'draft');
insert into user_progress (user_id, guide_id, status, completed_at) values ('${U(1)}', '${G1}', 'completed', now()), ('${U(2)}', '${G1}', 'completed', now()), ('${U(3)}', '${G1}', 'in_progress', null), ('${U(1)}', '${G3}', 'completed', now());
insert into course_attempts (user_id, guide_id, score, correct, total, medal) values ('${U(1)}', '${G1}', 100, 5, 5, 'oro'), ('${U(1)}', '${G1}', 100, 5, 5, 'oro'), ('${U(2)}', '${G1}', 50, 4, 5, 'plata');`)
check('los datos de prueba entran', r.status === 0, r.stderr)
const como = (rol, sql) => q(`set role ${rol}; ${sql}`)
const todas = como('anon', `select guide_id || ':' || completados || ':' || oros from cifras_de_cursos(null) order by guide_id`)
check('anon ve los totales: 2 completados y 1 oro en la primera (el oro de dos intentos cuenta una vez)', todas.stdout.trim().split('\n').includes(`${G1}:2:1`), todas.stdout + todas.stderr)
check('  …la otra en cero', todas.stdout.includes(`${G2}:0:0`), todas.stdout)
check('  …y el borrador no sale', !todas.stdout.includes(G3), todas.stdout)
const una = como('authenticated', `select count(*) from cifras_de_cursos(array['${G2}']::uuid[])`)
check('con ids, solo esas', una.stdout.trim() === '1', una.stdout + una.stderr)
// user_progress ya es público para la actividad del perfil (salvo quien la esconde);
// lo que importa es que la función no diga QUIÉN: solo id de guía y dos cuentas.
const cols = q(`select string_agg(parameter_name, ',' order by ordinal_position) from information_schema.parameters where specific_name like 'cifras_de_cursos%' and parameter_mode = 'OUT'`)
check('la función solo devuelve la guía y dos totales (nunca quién)', cols.stdout.trim() === 'guide_id,completados,oros', cols.stdout + cols.stderr)
f(`update user_profiles set hide_activity = true where id = '${U(2)}'`)
const escondida = como('anon', `select completados from cifras_de_cursos(array['${G1}']::uuid[])`)
check('quien esconde su actividad cuenta en el total, sin que se le vea', escondida.stdout.trim() === '2', escondida.stdout + escondida.stderr)

console.log(fails ? `\n❌ ${fails} FALLAN` : '\n✅ TODO BIEN')
process.exit(fails ? 1 : 0)
