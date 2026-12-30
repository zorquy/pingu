// Tanda 1749 — Pasar una colección hecha a mano de un catálogo al otro, contra
// PostgreSQL con el esquema de hoy: cartas, versiones, correcciones y lo que la
// gente tiene apuntado, de una vez y sin cambiar ningún identificador.
import { readFileSync } from 'node:fs'
import { spawnSync } from 'node:child_process'
const RAIZ = process.env.PD_RAIZ || '/home/user/pingu'
let fails = 0
const check = (l, ok, extra = '') => {
  if (!ok) fails++
  console.log(`${ok ? '  ok ' : '  FALLA '} ${l}${!ok && extra ? ' — ' + String(extra).slice(0, 400) : ''}`)
}
const PG = ['-h', '/var/tmp', '-p', '5433', '-U', 'postgres', '-X', '-q']
const BD = 'prueba1749'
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
create table if not exists auth.identities (user_id uuid); create table if not exists auth.sessions (user_id uuid); create table if not exists auth.mfa_factors (user_id uuid, status text, factor_type text);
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
const texto = readFileSync(`${RAIZ}/supabase-migration-1749-cambiar-de-catalogo.sql`, 'utf8')
let mal = ''
for (let vez = 0; vez < 2; vez++) for (const s of sentencias(texto)) { const r = f(s); if (r.status) mal ||= `${s.slice(0, 90)} → ${r.stderr}` }
check('entra sentencia a sentencia, y otra vez encima', !mal, mal)
check('sin tablas temporales', !/create\s+temp/i.test(texto))


const [ADM, ANE, TI] = ['a1', 'c1', 'b1'].map((x) => `00000000-0000-0000-0000-0000000000${x}`)
const d = f(`insert into auth.users (id) values ('${ADM}'), ('${ANE}'), ('${TI}') on conflict do nothing;
insert into user_profiles (id, username, display_name) values ('${ADM}', 'jefe', 'Jefe'), ('${ANE}', 'ane', 'Ane'), ('${TI}', 'ryu', 'Ryu') on conflict (id) do update set username = excluded.username;
set session_replication_role = replica;
update user_profiles set is_admin = true where id = '${ADM}';
insert into tcg_eras (market, id, nombre, orden) values ('WEST', 'dp', 'Diamante y Perla', 1), ('JP', 'diamond-pearl', 'Diamante y Perla', 1) on conflict do nothing;
insert into tcg_sets (id, market, name, name_en, serie_id, origen, orden) values ('gd', 'WEST', 'Dialga Half', 'Dialga Half', 'dp', 'mano', 5), ('api', 'WEST', 'De la API', 'De la API', 'dp', null, null), ('doble', 'WEST', 'Doble', 'Doble', 'dp', 'mano', null), ('doble', 'JP', 'Doble', 'Doble', null, 'mano', null);
insert into tcg_cards (id, market, set_id, local_id, name, name_en, image_path, origen) values ('mano-gd-001', 'WEST', 'gd', '001', 'Magnemite', 'Magnemite', 'https://x/1.webp', 'mano'), ('mano-gd-002', 'WEST', 'gd', '002', 'Dialga', 'Dialga', 'https://x/2.webp', 'mano'), ('otra-1', 'WEST', 'api', '1', 'Otra', 'Otra', null, null);
insert into tcg_card_versions (tcggo_id, market, card_id, set_id, etiqueta, clase, origen) values (-1, 'WEST', 'mano-gd-001', 'gd', 'Normal', 'impresion', 'edicion'), (-2, 'WEST', 'mano-gd-002', 'gd', 'Holo', 'impresion', 'edicion'), (-3, 'WEST', 'mano-gd-002', 'gd', '1st Edition', 'impresion', 'edicion');
insert into tcg_correcciones (tabla, id, market, columna, valor) values ('tcg_sets', 'gd', 'WEST', 'serie_id', '"dp"'), ('tcg_sets', 'gd', 'WEST', 'name_en', '"Dialga Half Deck"'), ('tcg_cards', 'mano-gd-002', 'WEST', 'rarity', '"Rare Holo"'), ('tcg_cards', 'mano-gd-001', 'JP', '__borrada', 'true');
insert into tcg_set_idiomas_mano (set_id, market, idioma, hay) values ('gd', 'WEST', 'es', true), ('gd', 'WEST', 'ja', true);
insert into user_collection (user_id, card_id, market, idioma, variante, cantidad) values ('${ANE}', 'mano-gd-002', 'WEST', 'en', 'holo', 2), ('${ANE}', 'mano-gd-001', 'WEST', 'ja', 'normal', 1), ('${ANE}', 'otra-1', 'WEST', 'es', 'normal', 1);
insert into tienda_stock (tienda_id, card_id, market, idioma, variante, unidades) values ('${TI}', 'mano-gd-002', 'WEST', 'es', 'holo', 3);
insert into user_wants (user_id, card_id, idioma) values ('${ANE}', 'mano-gd-001', 'es'), ('${ANE}', 'mano-gd-001', 'en'), ('${ANE}', 'mano-gd-001', 'ja'), ('${ANE}', 'mano-gd-001', null), ('${ANE}', 'mano-gd-002', 'es'), ('${ANE}', 'mano-gd-002', 'fr');
insert into user_showcase (user_id, posicion, card_id, market) values ('${ANE}', 1, 'mano-gd-002', 'WEST');
insert into user_albums (user_id, nombre, tipo, cartas) values ('${ANE}', 'Mío', 'binder', '[{"id":"otra-1","p":0},{"id":"mano-gd-002","p":3}]');
insert into user_albums (user_id, nombre, tipo, set_id) values ('${ANE}', 'De set', 'set', 'gd');`)
check('los datos de la prueba entran', d.status === 0, d.stderr)
const como = (u) => `set prueba.uid = '${u}'; set role authenticated;`
const pasar = (set, de, a, serie = null, u = ADM) => { const x = q(`${como(u)} select catalogo_cambiar_de_catalogo('${set}', '${de}', '${a}', ${serie ? `'${serie}'` : 'null'})`); return x.ok ? JSON.parse(x.out) : { error: x.err } }
const v = (sql) => q(sql).out

console.log('── Lo que no deja ──')
check('solo el admin', /Solo el admin/.test(pasar('gd', 'WEST', 'JP', null, ANE).error || ''))
check('una de TCGGO, no', /hechas a mano/.test(pasar('api', 'WEST', 'JP').error || ''))
check('ni si en el otro ya hay una igual', /ya hay una colección/.test(pasar('doble', 'WEST', 'JP').error || ''))
check('ni a una era de este catálogo', /Esa era no está/.test(pasar('gd', 'WEST', 'JP', 'dp').error || '') && v(`select market from tcg_sets where id = 'gd'`) === 'WEST')

console.log('── Al japonés ──')
let r = pasar('gd', 'WEST', 'JP', 'diamond-pearl')
check('pasa con sus dos cartas', r.cartas === 2 && r.copias === 2, JSON.stringify(r))
check('la colección, en su era nueva y sin el sitio de antes', v(`select market || '/' || serie_id || '/' || serie_name || '/' || coalesce(orden::text, '-') from tcg_sets where id = 'gd'`) === 'JP/diamond-pearl/Diamante y Perla/-', v(`select market || '/' || serie_id from tcg_sets where id = 'gd'`))
check('las cartas, con su foto y su mismo id', v(`select string_agg(id || ' ' || market || ' ' || image_path, ',' order by id) from tcg_cards where set_id = 'gd'`) === 'mano-gd-001 JP https://x/1.webp,mano-gd-002 JP https://x/2.webp', v(`select string_agg(id || market, ',') from tcg_cards where set_id = 'gd'`))
check('sus versiones', v(`select string_agg(market || etiqueta, ',' order by tcggo_id desc) from tcg_card_versions where set_id = 'gd'`) === 'JPNormal,JPHolo,JP1st Edition')
check('sus correcciones siguen valiendo', v(`select rarity from tcg_cards where id = 'mano-gd-002'`) === 'Rare Holo' && v(`select name_en from tcg_sets where id = 'gd'`) === 'Dialga Half Deck' && v(`select count(*) from tcg_correcciones where market = 'WEST'`) === '0')
check('las copias, en japonés; la que ya lo era, igual', v(`select string_agg(market || idioma, ',' order by card_id) from user_collection where card_id like 'mano-gd%'`) === 'JPja,JPja', v(`select string_agg(market || idioma, ',') from user_collection`))
check('lo de otra colección no se toca', v(`select market || idioma from user_collection where card_id = 'otra-1'`) === 'WESTes')
check('el stock de la tienda', v(`select market || idioma || unidades from tienda_stock`) === 'JPja3')
check('los deseos, sin dobles', v(`select string_agg(coalesce(idioma, '*'), ',' order by card_id, idioma nulls last) from user_wants`) === 'ja,*,ja', v(`select string_agg(card_id || coalesce(idioma, '*'), ',') from user_wants`))
check('la vitrina', v(`select market from user_showcase`) === 'JP')
check('el álbum: su hueco, y las demás igual', v(`select cartas->1->>'m' || (cartas->1->>'p') || (cartas->0 ? 'm')::text from user_albums where nombre = 'Mío'`) === 'JP3false' && v(`select set_market from user_albums where nombre = 'De set'`) === 'JP', v(`select cartas from user_albums where nombre = 'Mío'`))
check('los idiomas puestos a mano, solo los que caben', v(`select string_agg(market || idioma, ',') from tcg_set_idiomas_mano`) === 'JPja')

console.log('── Y de vuelta ──')
q(`update tcg_cards set name = 'コイル' where id = 'mano-gd-001'`)
r = pasar('gd', 'JP', 'WEST', 'dp')
check('vuelve, con el nombre occidental', r.cartas === 2 && v(`select market || name from tcg_cards where id = 'mano-gd-001'`) === 'WESTMagnemite', JSON.stringify(r) + v(`select market || name from tcg_cards where id = 'mano-gd-001'`))
check('y el álbum, sin la marca de japonés', v(`select (cartas->1 ? 'm')::text from user_albums where nombre = 'Mío'`) === 'false')
check('las copias quedan en inglés', v(`select string_agg(distinct market || idioma, ',') from user_collection where card_id like 'mano-gd%'`) === 'WESTen')

q(`drop database if exists ${BD}`, 'postgres')
console.log(fails ? `❌ ${fails} FALLOS` : '✅ TODO BIEN')
process.exit(fails ? 1 : 0)
