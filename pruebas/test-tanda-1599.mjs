// Tanda 1599 — `mercado_gradeadas`: para las cartas que se ven en el Mercado, el mejor
// gradeo que alguien ofrece (con los mismos filtros que intercambios_de_carta): sin
// las tuyas, sin las que no están a cambio o están reservadas, sin baneados; y la
// nota más alta primero.
import { readFileSync } from 'node:fs'
import { spawnSync } from 'node:child_process'
const RAIZ = process.env.PD_RAIZ || '/home/user/pingu'
let fails = 0
const check = (l, ok, extra = '') => {
  if (!ok) fails++
  console.log(`${ok ? '  ok ' : '  FALLA '} ${l}${extra ? ' — ' + String(extra).slice(0, 300) : ''}`)
}
const PG = ['-h', '/var/tmp', '-p', '5433', '-U', 'postgres', '-X', '-q']
const BD = 'prueba1599'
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
const r = f(`insert into auth.users (id) values ('${U(1)}'), ('${U(2)}'), ('${U(3)}'), ('${U(4)}') on conflict do nothing;
insert into user_profiles (id, username) values ('${U(1)}', 'yo'), ('${U(2)}', 'ana'), ('${U(3)}', 'leo'), ('${U(4)}', 'malo') on conflict (id) do nothing;
update user_profiles set is_banned = true where id = '${U(4)}';
insert into user_collection (user_id, card_id, idioma, estado, cantidad, cambio, gradeo) values
  ('${U(2)}', 'mew', 'en', 'NM', 1, 1, 'PSA 8'),
  ('${U(3)}', 'mew', 'en', 'NM', 1, 1, 'PSA 10'),
  ('${U(3)}', 'mew', 'es', 'NM', 1, 1, null),
  ('${U(2)}', 'lugia', 'es', 'NM', 2, 0, 'PSA 9'),
  ('${U(1)}', 'mia', 'es', 'NM', 1, 1, 'PSA 10'),
  ('${U(4)}', 'baneada', 'es', 'NM', 1, 1, 'BGS 9.5'),
  ('${U(2)}', 'cgc', 'ja', 'NM', 1, 1, 'CGC 9.5'),
  ('${U(3)}', 'cruda', 'es', 'NM', 1, 1, null);`)
check('los datos de prueba entran', r.status === 0, r.stderr)

const texto = readFileSync(`${RAIZ}/supabase-migration-1599-mercado-gradeadas.sql`, 'utf8')
const partes = sentencias(texto)
let mal = ''
for (let vez = 0; vez < 2; vez++) for (const s of partes) { const x = f(s); if (x.status) mal ||= `${s.slice(0, 80)} → ${x.stderr}` }
check('la 1599 entra, y otra vez', !mal, mal)
const cadenas = texto.replace(/--[^\n]*/g, '').match(/'(?:[^']|'')*'/g) || []
check('  …sin «into» ni «from» escondidos en una cadena', !cadenas.some((c) => /\b(into|from)\b/i.test(c)), cadenas.join(' '))

console.log('── 2. Lo que devuelve ──')
const ver = (rol, uid) => q(`${uid ? `set prueba.uid = '${uid}'; ` : ''}set role ${rol}; select card_id || '=' || gradeo from mercado_gradeadas(array['mew','lugia','mia','baneada','cgc','cruda','nada']) order by 1`)
const anon = ver('anon')
check('sin cuenta: Mew con su PSA 10 (la nota más alta), y la CGC 9.5', anon.stdout.trim().split('\n').join(',') === 'cgc=CGC 9.5,mew=PSA 10,mia=PSA 10', anon.stdout + anon.stderr)
check('  …no sale la que no está a cambio, la de un baneado ni la cruda', !/lugia|baneada|cruda/.test(anon.stdout))
const yo = ver('authenticated', U(1))
check('con cuenta, tus propias cartas no salen (como en el Mercado)', !/mia/.test(yo.stdout) && /mew=PSA 10/.test(yo.stdout), yo.stdout + yo.stderr)
const vacio = q(`set role anon; select count(*) from mercado_gradeadas(null)`)
check('sin cartas, nada (y sin error)', vacio.status === 0 && vacio.stdout.trim() === '0', vacio.stdout + vacio.stderr)

console.log(fails ? `\n❌ ${fails} FALLAN` : '\n✅ TODO BIEN')
process.exit(fails ? 1 : 0)
