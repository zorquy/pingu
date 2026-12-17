// Tanda 1602 — Solo posts donde sale PokeDoc: la base (columnas `como` y `minuto`,
// sus límites y el disparador que no deja colgar sin decir cómo sale PokeDoc) y lo
// puro de js/perfil-creador.js (el minuto, el enlace que salta y el aviso al quitar).
import { readFileSync } from 'node:fs'
import { spawnSync } from 'node:child_process'
const RAIZ = process.env.PD_RAIZ || '/home/user/pingu'
let fails = 0
const check = (l, ok, extra = '') => {
  if (!ok) fails++
  console.log(`${ok ? '  ok ' : '  FALLA '} ${l}${extra ? ' — ' + String(extra).slice(0, 300) : ''}`)
}
const PG = ['-h', '/var/tmp', '-p', '5433', '-U', 'postgres', '-X', '-q']
const BD = 'prueba1602'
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
const aplicar = (fichero) => {
  let mal = ''
  for (const s of sentencias(readFileSync(`${RAIZ}/${fichero}`, 'utf8'))) { const x = f(s); if (x.status) mal ||= `${s.slice(0, 80)} → ${x.stderr}` }
  return mal
}
const m1556 = aplicar('supabase-migration-1556-creadores.sql')
check('la 1556 (los posts) se aplica sobre el esquema', !m1556, m1556)
f(`insert into auth.users (id) values ('${U(1)}') on conflict do nothing;
insert into user_profiles (id, username, is_creator) values ('${U(1)}', 'misty', true) on conflict (id) do update set is_creator = true;
insert into creador_posts (user_id, enlace, titulo) values ('${U(1)}', 'https://www.youtube.com/watch?v=viejo', 'Uno de antes');`)
let mal = ''
for (let vez = 0; vez < 2; vez++) { const m = aplicar('supabase-migration-1602-posts-con-pokedoc.sql'); mal ||= m }
check('la 1602 entra sentencia a sentencia, y dos veces', !mal, mal)
check('los posts de antes se quedan, sin decir cómo', q(`select count(*) from creador_posts where como is null`).stdout.trim() === '1')
const ins = (extra) => f(`insert into creador_posts (user_id, enlace, titulo${extra ? ', ' + extra[0] : ''}) values ('${U(1)}', 'https://www.instagram.com/p/abc/', 'Top bajadas'${extra ? ', ' + extra[1] : ''});`)
const sin = ins(null)
check('uno nuevo sin decir cómo sale PokeDoc no entra', sin.status !== 0 && /Di como sale PokeDoc/.test(sin.stderr), sin.stderr)
check('con «datos» sí entra', ins(['como', "'datos'"]).status === 0)
check('un «cómo» que no existe, no', ins(['como', "'sorteo'"]).status !== 0)
check('el minuto solo en una mención', ins(['como, minuto', "'datos', 200"]).status !== 0 && ins(['como, minuto', "'mencion', 200"]).status === 0)
check('y con un minuto que tenga sentido', ins(['como, minuto', "'mencion', -5"]).status !== 0)
check('el de antes se puede decir después (update)', f(`update creador_posts set como = 'web' where titulo = 'Uno de antes';`).status === 0 && q(`select como from creador_posts where titulo = 'Uno de antes'`).stdout.trim() === 'web')
q(`drop database if exists ${BD}`, 'postgres')

console.log('── 2. Lo puro ──')
const c = await import(`${RAIZ}/js/perfil-creador.js`).catch((e) => ({ error: e }))
if (c.error) {
  check('js/perfil-creador.js se importa en node', false, c.error.message)
} else {
  check('segundosDe: 3:20, 1:02:05 y 95', c.segundosDe('3:20') === 200 && c.segundosDe('1:02:05') === 3725 && c.segundosDe('95') === 95)
  check('  …vacío es nada, y lo raro no vale', c.segundosDe('') === null && Number.isNaN(c.segundosDe('3:75')) && Number.isNaN(c.segundosDe('tres')))
  check('minutoDe: 200 → 3:20 y 3725 → 1:02:05', c.minutoDe(200) === '3:20' && c.minutoDe(3725) === '1:02:05')
  check('el enlace de YouTube salta al minuto', c.enlaceConMinuto('https://www.youtube.com/watch?v=abc', 200) === 'https://www.youtube.com/watch?v=abc&t=200s' && c.enlaceConMinuto('https://youtu.be/abc', 65) === 'https://youtu.be/abc?t=65s')
  check('  …los de otra red, sin tocar', c.enlaceConMinuto('https://www.tiktok.com/@a/video/1', 200) === 'https://www.tiktok.com/@a/video/1' && c.enlaceConMinuto('https://youtu.be/abc', null) === 'https://youtu.be/abc')
  const a = c.avisoDeQuitado('Abro una caja', 'publicidad')
  check('el aviso al quitar dice cuál, por qué y dónde mirar', a.type === 'creador_post_quitado' && /Abro una caja/.test(a.title) && /^Es publicidad\./.test(a.body) && a.link === '/creadores/unete#cuenta', JSON.stringify(a))
  check('cuatro formas de salir PokeDoc, las mismas que deja la base', c.COMO.map((x) => x.id).join() === 'datos,web,mencion,colab')
}

console.log(fails ? `\n${fails} FALLAN` : '\nTODO BIEN')
process.exit(fails ? 1 : 0)
