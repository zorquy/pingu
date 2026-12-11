// Tanda 1561 — Una noticia firmada como creador de contenido (PINGU: «que en el
// editor de la noticia haya… firmada por la gente del equipo o firmada como
// creador de contenido si tienes el rol»). Contra PostgreSQL con el esquema de
// hoy y la 1556 antes: la migración entra sentencia a sentencia y dos veces, la
// firma nace «equipo», solo un creador firma como creador y solo en una noticia.
import { readFileSync } from 'node:fs'
import { spawnSync } from 'node:child_process'
const RAIZ = process.env.PD_RAIZ || '/home/user/pingu'
let fails = 0
const check = (l, ok, extra = '') => {
  if (!ok) fails++
  console.log(`${ok ? '  ok ' : '  FALLA '} ${l}${extra ? ' — ' + String(extra).slice(0, 300) : ''}`)
}
const PG = ['-h', '/var/tmp', '-p', '5433', '-U', 'postgres', '-X', '-q']
const BD = 'prueba1561'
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
const texto = readFileSync(`${RAIZ}/supabase-migration-1556-creadores.sql`, 'utf8')
const partes = sentencias(texto.replace(/notify pgrst[^;]*;/, ''))
let mal = ''
for (let vez = 0; vez < 2; vez++) for (const s of partes) { const r = f(s); if (r.status) mal ||= `${s.slice(0, 80)} → ${r.stderr}` }
check('la 1556 entra (va antes)', !mal, mal)
const texto2 = readFileSync(`${RAIZ}/supabase-migration-1561-noticia-firmada-como-creador.sql`, 'utf8')
const partes2 = sentencias(texto2)
let mal2 = ''
for (let vez = 0; vez < 2; vez++) for (const s of partes2) { const r = f(s); if (r.status) mal2 ||= `${s.slice(0, 80)} → ${r.stderr}` }
check(`la 1561 entra sentencia a sentencia (${partes2.length}) y dos veces`, !mal2 && partes2.length >= 6, mal2)
const comentarios = texto2.split('\n').filter((l) => /^\s*--/.test(l))
check('sin comillas en los comentarios', !comentarios.some((l) => /['"]/.test(l)), comentarios.find((l) => /['"]/.test(l)))
check('sin «into» (el editor de Supabase lo confunde)', !/\binto\b/i.test(texto2))


console.log('── 2. La firma ──')
const A = '00000000-0000-0000-0000-0000000000a1', B = '00000000-0000-0000-0000-0000000000b2'
const r0 = f(`insert into auth.users (id, email) values ('${A}','a@x'), ('${B}','b@x');
insert into user_profiles (id, username, is_creator) values ('${A}','pingu', true), ('${B}','otra', false) on conflict (id) do update set username = excluded.username;
update user_profiles set is_creator = true where id = '${A}';`)
check('el andamio', r0.status === 0, r0.stderr)
const art = (id, autor, kind, firma) => f(`insert into guides (id, slug, title, kind, author_id, review_status, firma) values ('${id}', 's-${id.slice(-4)}', 'T', '${kind}', '${autor}', 'draft', ${firma ? `'${firma}'` : 'default'});`)
const firma = (id) => q(`select firma from guides where id = '${id}'`).stdout.trim()
const g = (n) => `00000000-0000-0000-0000-00000000f${String(n).padStart(3, '0')}`
art(g(1), A, 'news', null)
check('sin decir nada, firma el equipo', firma(g(1)) === 'equipo', firma(g(1)))
art(g(2), A, 'news', 'creador')
check('un creador firma su noticia como creador', firma(g(2)) === 'creador', firma(g(2)))
art(g(3), B, 'news', 'creador')
check('quien no es creador, no: se queda en equipo', firma(g(3)) === 'equipo', firma(g(3)))
art(g(4), A, 'guide', 'creador')
check('una guía no lleva firma de creador (ya es suya)', firma(g(4)) === 'equipo', firma(g(4)))
const malo = f(`update guides set firma = 'otra' where id = '${g(1)}';`)
check('solo «equipo» o «creador»', malo.status !== 0)
f(`update guides set firma = 'creador' where id = '${g(1)}';`)
check('se puede cambiar después', firma(g(1)) === 'creador', firma(g(1)))
f(`update guides set kind = 'guide' where id = '${g(2)}';`)
check('si deja de ser noticia, vuelve a equipo', firma(g(2)) === 'equipo', firma(g(2)))
q(`drop database if exists ${BD}`, 'postgres')
console.log(fails ? `❌ ${fails} FALLAN` : '✅ TODO BIEN')
process.exit(fails ? 1 : 0)
