// Tanda 1753 — Productos a mano: guardar, corregir, borrar y que ninguna pasada lo pise, contra PostgreSQL con el esquema de hoy.
import { readFileSync } from 'node:fs'
import { spawnSync } from 'node:child_process'
const RAIZ = process.env.PD_RAIZ || '/home/user/pingu'
let fails = 0
const check = (l, ok, extra = '') => { if (!ok) fails++; console.log(`${ok ? '  ok ' : '  FALLA '} ${l}${!ok && extra ? ' — ' + String(extra).slice(0, 400) : ''}`) }
const PG = ['-h', '/var/tmp', '-p', '5433', '-U', 'postgres', '-X', '-q']
const BD = 'prueba1753'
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
const texto = readFileSync(`${RAIZ}/supabase-migration-1753-productos-a-mano.sql`, 'utf8')
let mal = ''
for (let vez = 0; vez < 2; vez++) for (const s of sentencias(texto)) { const r = f(s); if (r.status) mal ||= `${s.slice(0, 90)} → ${r.stderr}` }
check('entra sentencia a sentencia, y otra vez encima', !mal, mal)
check('sin tablas temporales', !/create\s+temp/i.test(texto))

const [ADM, ANE, TI, BEA] = ['a1', 'c1', 'b1', 'd1'].map((x) => `00000000-0000-0000-0000-0000000000${x}`)
const d = f(`insert into auth.users (id) values ('${ADM}'), ('${ANE}'), ('${TI}'), ('${BEA}') on conflict do nothing;
insert into user_profiles (id, username, display_name) values ('${ADM}', 'jefe', 'Jefe'), ('${ANE}', 'ane', 'Ane'), ('${TI}', 'ryu', 'Ryu'), ('${BEA}', 'bea', 'Bea') on conflict (id) do update set username = excluded.username;
set session_replication_role = replica;
update user_profiles set is_admin = true where id = '${ADM}';
insert into tcg_sets (id, market, name, release_date, tcggo_id, origen) values ('sv8', 'WEST', 'Surging Sparks', '2024-11-08', 300, null), ('dialga_ja', 'JP', 'Dialga', '2008-10-13', null, 'mano') on conflict do nothing;
insert into tcg_products (id, episode_id, lang, name, tipo, image, cm_lowest, market) values (500, 300, 'en', 'Surging Sparks Booster Pack', 'sobre', 'https://x/s.png', 5, 'WEST'), (501, 300, 'en', 'Surging Sparks Booster Bx', 'otro', null, 150, 'WEST'), (502, 300, 'en', 'Surging Sparks Tin', 'lata', null, 20, 'WEST');
insert into tcg_product_contenido (product_id, contenido_tipo, contenido_id, cantidad, nombre, cm_lowest) values (501, 'product', 500, 36, 'Surging Sparks Booster Pack', 5), (501, 'card', 777, 1, 'Pikachu ex 238', 90);
insert into user_products (user_id, product_id, cantidad, idioma) values ('${ANE}', 502, 2, 'es'), ('${BEA}', 502, 1, 'en'), ('${ANE}', 501, 1, 'es');
insert into tienda_stock (tienda_id, product_id, estado, idioma, unidades) values ('${TI}', 502, 'sellado', 'es', 4);`)
check('los datos entran', !d.status, d.stderr)
const como = (u, sql) => q(`set role authenticated; set prueba.uid = '${u}'; ${sql}`)
const guardar = (u, set, m, datos) => { const r = como(u, `select catalogo_guardar_productos(${set ? `'${set}'` : 'null'}, '${m}', '${JSON.stringify(datos).replace(/'/g, "''")}'::jsonb)`); return { ...r, j: r.ok ? JSON.parse(r.out.split('\n').pop()) : null } }

console.log('── Nuevos ──')
check('sin ser admin, no', !guardar(ANE, 'sv8', 'WEST', [{ nueva: true, campos: { name: 'X' } }]).ok)
let r = guardar(ADM, 'sv8', 'WEST', [{ nueva: true, campos: { name: 'Caja de Pikachu', tipo: 'coleccion', cardmarket_id: 9001, cm_lowest: 30, pvp_eur: 24.99 }, contenido: [{ tipo: 'product', id: 500, cantidad: 4 }] }])
const nuevo = r.j?.ids?.[0]
check('uno nuevo, con su número propio y en su expansión', nuevo > 2e9 && q(`select episode_id, lang, origen, market from tcg_products where id = ${nuevo}`).out === '300|en|mano|WEST', r.err || JSON.stringify(r.j))
check('lo que lleva dentro coge nombre, foto y precio', q(`select nombre, image, cm_lowest, cantidad from tcg_product_contenido where product_id = ${nuevo}`).out === 'Surging Sparks Booster Pack|https://x/s.png|5|4')
r = guardar(ADM, 'dialga_ja', 'JP', [{ nueva: true, campos: { name: 'Dialga Half Deck', tipo: 'mazo' } }, { nueva: true, campos: { name: 'Otro' } }])
const ep = q(`select tcggo_id from tcg_sets where id = 'dialga_ja'`).out
check('una colección hecha a mano recibe un número negativo, uno', Number(ep) < -1 && q(`select count(*) from tcg_products where episode_id = ${ep} and lang = 'ja' and market = 'JP'`).out === '2', ep + r.err)
check('la estantería de la web los cuenta', q(`select productos from productos_por_expansion('JP') where episode_id = ${ep}`).out === '2')
r = guardar(ADM, null, 'WEST', [{ nueva: true, campos: { name: 'Suelto' } }])
check('sin colección va a los especiales', q(`select episode_id from tcg_products where name = 'Suelto'`).out === '-1', r.err)
check('sin nombre no entra nada (todo o nada)', !guardar(ADM, 'sv8', 'WEST', [{ nueva: true, campos: { name: 'Bueno' } }, { nueva: true, campos: { name: ' ' } }]).ok && q(`select count(*) from tcg_products where name = 'Bueno'`).out === '0')

console.log('── Corregir uno de TCGGO ──')
r = guardar(ADM, 'sv8', 'WEST', [{ id: 501, campos: { name: 'Surging Sparks Booster Box', tipo: 'caja' }, contenido: [{ tipo: 'product', id: 500, cantidad: 36 }, { tipo: 'card', id: 777, cantidad: 1 }, { tipo: 'product', id: 502, cantidad: 1 }] }])
check('se guarda', r.ok, r.err)
const pasada = `insert into tcg_products (id, episode_id, lang, name, tipo, cm_lowest, market) values (501, 300, 'en', 'Surging Sparks Booster Bx', 'otro', 160, 'WEST') on conflict (id) do update set episode_id = excluded.episode_id, lang = excluded.lang, name = excluded.name, tipo = excluded.tipo, cm_lowest = excluded.cm_lowest, market = excluded.market;
delete from tcg_product_contenido where product_id in (501, 502);
insert into tcg_product_contenido (product_id, contenido_tipo, contenido_id, cantidad, nombre) values (501, 'product', 500, 1, 'mal'), (502, 'product', 500, 4, 'Sobre');`
let p = f(pasada)
check('la pasada no pisa lo corregido y sí pone el precio', !p.status && q('select name, tipo, cm_lowest from tcg_products where id = 501').out === 'Surging Sparks Booster Box|caja|160', p.stderr)
check('ni lo que lleva dentro; en los demás sí escribe', q('select count(*), sum(cantidad) from tcg_product_contenido where product_id = 501').out === '3|38' && q('select count(*) from tcg_product_contenido where product_id = 502').out === '1')
check('una carta que solo conoce TCGGO conserva su nombre y su precio', q(`select nombre, cm_lowest from tcg_product_contenido where product_id = 501 and contenido_tipo = 'card'`).out === 'Pikachu ex 238|90')
check('su precio no se pone a mano', !guardar(ADM, 'sv8', 'WEST', [{ id: 501, campos: { cm_lowest: 1 } }]).ok)
const mesa = JSON.parse(como(ADM, 'select catalogo_productos_mesa(array[501, 502]::bigint[])').out.split('\n').pop())
check('la mesa sabe quién lo tiene y qué está corregido', mesa.gente['502'] === 3 && mesa.corregido['501'].includes('name'), JSON.stringify(mesa))
check('y solo el admin', !como(ANE, 'select catalogo_productos_mesa(array[501]::bigint[])').ok)
r = guardar(ADM, 'sv8', 'WEST', [{ id: 501, devolver: true }])
check('volver a lo de TCGGO', r.ok && q('select name, tipo from tcg_products where id = 501').out === 'Surging Sparks Booster Bx|otro' && q(`select count(*) from tcg_correcciones where id = '501'`).out === '0', r.err)

console.log('── Borrar ──')
r = guardar(ADM, 'sv8', 'WEST', [{ id: 502, borrar: true }])
check('el que tiene alguien pide a cuál pasa', !r.ok && /di a qué producto/.test(r.err))
f(`insert into user_products (user_id, product_id, cantidad, idioma) values ('${ANE}', ${nuevo}, 1, 'es')`)
r = guardar(ADM, 'sv8', 'WEST', [{ id: 502, borrar: true, pasa_a: nuevo }])
check('y se lo pasa, sumando', r.ok && q(`select string_agg(idioma || cantidad, ',' order by idioma) from user_products where product_id = ${nuevo}`).out === 'en1,es3' && q(`select unidades from tienda_stock where product_id = ${nuevo}`).out === '4', r.err)
p = f(`insert into tcg_products (id, episode_id, name) values (502, 300, 'Surging Sparks Tin') on conflict (id) do update set name = excluded.name; insert into tcg_product_contenido (product_id, contenido_tipo, contenido_id, cantidad, nombre) values (502, 'product', 500, 4, 'Sobre');`)
check('la pasada no lo vuelve a crear, ni se para por lo de dentro', !p.status && q('select count(*) from tcg_products where id = 502').out === '0', p.stderr)

console.log('── Llega el número de TCGGO, o cambia de catálogo ──')
r = guardar(ADM, 'sv8', 'WEST', [{ id: 501, mover_a: 'sv8' }])
check('mover a una colección', r.ok, r.err)
f(`update tcg_sets set market = 'WEST' where id = 'dialga_ja'`)
check('del japonés al occidental, con sus productos', q(`select count(*) from tcg_products where episode_id = ${ep} and market = 'WEST' and lang = 'en'`).out === '2')
f(`update tcg_sets set tcggo_id = 888 where id = 'dialga_ja'`)
check('y con el número de verdad', q('select count(*) from tcg_products where episode_id = 888').out === '2')

console.log('── El precio de cada día ──')
const { procesar } = await import(`${RAIZ}/netlify/functions/cardmarket-precios.mjs`)
const pedidas = []
const j = await procesar({ env: { SUPABASE_SERVICE_ROLE_KEY: 'x' }, guia: [{ idProduct: 9001, low: 31.5, avg30: 33 }], estadoImpl: async () => ({}), guardarEstadoImpl: async () => {}, guardarImpl: async () => {},
  restImpl: async (ruta, o) => { pedidas.push([ruta, o]); return ruta.startsWith('tcg_products?select') ? [{ id: nuevo, cardmarket_id: 9001, cm_lowest: 30 }, { id: 2000000099, cardmarket_id: 5, cm_lowest: 8 }] : [] } })
const parche = pedidas.filter(([, o]) => o?.method === 'PATCH')
check('el hecho a mano coge el precio de Cardmarket; sin precio en la guía, se queda el suyo', j.ok && j.productos === 1 && parche.length === 1 && JSON.parse(parche[0][1].body).cm_lowest === 31.5, JSON.stringify(j))
f(`update tcg_products set cm_lowest = 6 where id = 500; select catalogo_contenido_al_dia();`)
check('y lo de dentro se pone al día', q(`select cm_lowest from tcg_product_contenido where product_id = ${nuevo} and contenido_id = 500`).out === '6')

q(`drop database if exists ${BD}`, 'postgres')
console.log(fails ? `\n❌ ${fails} FALLA` : '\n✅ Tanda 1753: todo bien')
process.exit(fails ? 1 : 0)
