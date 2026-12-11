// Tanda 1556 — Creadores: la marca en el perfil, las redes y sus posts
// (PINGU eligió lo recomendado de «Perfil y Creadores»). Contra PostgreSQL con
// el esquema de hoy: la migración entra sentencia a sentencia y dos veces (631),
// nadie se pone la marca a sí mismo, las redes son nombres de cuenta y no
// direcciones, solo un creador cuelga posts, lo de un vetado no se ve y borrar
// la cuenta se lleva sus posts y sus redes.
import { readFileSync } from 'node:fs'
import { spawnSync } from 'node:child_process'
const RAIZ = process.env.PD_RAIZ || '/home/user/pingu'
let fails = 0
const check = (l, ok, extra = '') => {
  if (!ok) fails++
  console.log(`${ok ? '  ok ' : '  FALLA '} ${l}${extra ? ' — ' + String(extra).slice(0, 300) : ''}`)
}
const PG = ['-h', '/var/tmp', '-p', '5433', '-U', 'postgres', '-X', '-q']
const BD = 'prueba1556'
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
check(`entra sentencia a sentencia (${partes.length}) y dos veces`, !mal && partes.length > 20, mal)
const comentarios = texto.split('\n').filter((l) => /^\s*--/.test(l))
check('sin comillas en los comentarios', !comentarios.some((l) => /['"]/.test(l)), comentarios.find((l) => /['"]/.test(l)))
check('«into» solo en el insert de verdad', (texto.match(/\binto\b/gi) || []).length === 1 && /insert into storage\.buckets/.test(texto))

console.log('── 2. La marca y las redes ──')
const A = '00000000-0000-0000-0000-0000000000a1', B = '00000000-0000-0000-0000-0000000000b2', ADM = '00000000-0000-0000-0000-0000000000ad'
const r0 = f(`insert into auth.users (id, email) values ('${A}','a@x'), ('${B}','b@x'), ('${ADM}','adm@x'), ('00000000-0000-0000-0000-0000000000c3','c@x');
insert into user_profiles (id, username) values ('${A}','pingucollects'), ('${B}','otra') on conflict (id) do update set username = excluded.username;
insert into user_profiles (id, username, is_admin) values ('${ADM}','equipo', true) on conflict (id) do update set is_admin = true;`)
check('el andamio', r0.status === 0, r0.stderr)
const como = (uid, sql) => f(`set role authenticated; set prueba.uid = '${uid}'; ${sql}`)
como(A, `update user_profiles set is_creator = true, creador_temas = '{precios}' where id = '${A}';`)
check('nadie se pone la marca a sí mismo (los temas, sí: son suyos)', q(`select is_creator, cardinality(creador_temas) from user_profiles where id = '${A}'`).stdout.trim() === 'f|1', q(`select is_creator, creador_temas from user_profiles where id = '${A}'`).stdout)
const pone = como(ADM, `update user_profiles set is_creator = true, creador_temas = '{precios,japones}' where id = '${A}';`)
check('el equipo sí', pone.status === 0 && q(`select is_creator from user_profiles where id = '${A}'`).stdout.trim() === 't', pone.stderr)
const malTema = como(ADM, `update user_profiles set creador_temas = '{memes}' where id = '${A}';`)
check('  …y solo con los temas de la lista', malTema.status !== 0)
const red = como(A, `update user_profiles set red_instagram = 'pingucollects', red_youtube = 'PinguCollects', red_x = 'pingu_tcg', red_tiktok = 'pingu.collects' where id = '${A}';`)
check('cada uno pone sus redes (nombres de cuenta)', red.status === 0, red.stderr)
const url = como(A, `update user_profiles set red_instagram = 'https://instagram.com/x' where id = '${A}';`)
check('  …y una dirección no entra', url.status !== 0)
const nueva = como('00000000-0000-0000-0000-0000000000c3', `insert into user_profiles (id, username, is_creator) values ('00000000-0000-0000-0000-0000000000c3', 'nueva', true);`)
check('una fila nueva no nace con la marca', nueva.status === 0 && q(`select is_creator from user_profiles where username = 'nueva'`).stdout.trim() === 'f', nueva.stderr)

console.log('── 3. Los posts ──')
const post = (uid, enlace) => como(uid, `insert into creador_posts (user_id, enlace, titulo, portada) values ('${uid}', '${enlace}', 'Top 10 Umbreon', null);`)
check('un creador cuelga su post de Instagram', post(A, 'https://www.instagram.com/p/C1abc/').status === 0)
check('  …y de YouTube', post(A, 'https://youtu.be/abc123').status === 0)
check('quien no es creador, no', post(B, 'https://www.instagram.com/p/C2/').status !== 0)
check('un enlace a otra web no entra', post(A, 'https://ejemplo.com/p/1').status !== 0)
check('ni con comillas', post(A, 'https://www.instagram.com/p/a"b').status !== 0)
const vistos = () => q(`set role anon; select count(*) from creador_posts`).stdout.trim()
check('sin cuenta se ven', vistos() === '2', vistos())
q(`update user_profiles set is_banned = true where id = '${A}'`)
check('los de un vetado no se ven', q(`set role anon; select count(*) from creador_posts`).stdout.trim() === '0')
q(`update user_profiles set is_banned = false where id = '${A}'`)
check('otro no le borra los suyos', (como(B, `delete from creador_posts where user_id = '${A}';`), q(`select count(*) from creador_posts`).stdout.trim() === '2'))

console.log('── 4. Borrar la cuenta ──')
const borra = f(`select public.cuenta_borrar('${A}');`)
const quedan = q(`select count(*) || '|' || coalesce(red_instagram, '-') || coalesce(red_youtube, '-') from creador_posts, user_profiles where user_profiles.id = '${A}' group by red_instagram, red_youtube`).stdout.trim()
check('se lleva sus posts y sus redes', borra.status === 0 && (quedan === '' || quedan === '0|--'), `${borra.stderr} ${quedan}`)
q(`drop database if exists ${BD}`, 'postgres')
console.log(fails ? `❌ ${fails} FALLAN` : '✅ TODO BIEN')
process.exit(fails ? 1 : 0)
