// Tanda 1747 — «Me ha llegado» en una compra a una tienda, contra PostgreSQL. Solo quien compra y solo cuando la tienda ya la
// ha mandado; entra en su colección una vez (dos toques no la doblan) con lo que pagó, sale de «La quiero», el sellado
// va al sellado, lo que la tienda quitó no entra, y la tienda recibe su aviso. La venta y el stock de la tienda, igual.
import { readFileSync } from 'node:fs'
import { spawnSync } from 'node:child_process'
const RAIZ = process.env.PD_RAIZ || '/home/user/pingu'
let fails = 0
const check = (l, ok, extra = '') => {
  if (!ok) fails++
  console.log(`${ok ? '  ok ' : '  FALLA '} ${l}${!ok && extra ? ' — ' + String(extra).slice(0, 400) : ''}`)
}
const PG = ['-h', '/var/tmp', '-p', '5433', '-U', 'postgres', '-X', '-q']
const BD = 'prueba1747'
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
const texto = readFileSync(`${RAIZ}/supabase-migration-1747-compra-recibida.sql`, 'utf8')
let mal = ''
for (let vez = 0; vez < 2; vez++) for (const s of sentencias(texto)) { const r = f(s); if (r.status) mal ||= `${s.slice(0, 90)} → ${r.stderr}` }
check('entra sentencia a sentencia, y otra vez encima', !mal, mal)
check('sin tablas temporales', !/create\s+temp/i.test(texto))

const [T, O, ANE, BEA] = ['b1', 'b2', 'c1', 'c2'].map((x) => `00000000-0000-0000-0000-0000000000${x}`)
const S = (n) => `00000000-0000-0000-0000-00000000a00${n}`
const d = f(`insert into auth.users (id) values ('${T}'), ('${O}'), ('${ANE}'), ('${BEA}') on conflict do nothing;
insert into user_profiles (id, username, display_name) values ('${T}', 'ryu', 'RyuCards'), ('${O}', 'otra', 'Otra'), ('${ANE}', 'ane', 'Ane'), ('${BEA}', 'bea', 'Bea') on conflict (id) do update set username = excluded.username, display_name = excluded.display_name;
set session_replication_role = replica;
update user_profiles set tipo = 'tienda' where id in ('${T}', '${O}');
insert into tiendas (user_id, precio_visible) values ('${T}', true), ('${O}', true) on conflict (user_id) do update set precio_visible = true;
insert into tcg_sets (id, market, name) values ('sv3', 'WEST', 'Obsidian Flames') on conflict do nothing;
insert into tcg_cards (id, market, set_id, local_id, name, name_es) values ('sv3-1', 'WEST', 'sv3', '1', 'Oddish', 'Oddish'), ('sv3-2', 'WEST', 'sv3', '2', 'Gloom', 'Gloom'), ('sv3-3', 'WEST', 'sv3', '3', 'Vileplume', 'Vileplume');
insert into tienda_stock (id, tienda_id, card_id, market, idioma, estado, variante, unidades, coste, precio, visible) values
 ('${S(1)}', '${T}', 'sv3-1', 'WEST', 'es', 'NM', 'normal', 3, 2, 6, true),
 ('${S(2)}', '${T}', 'sv3-2', 'WEST', 'es', 'EX', 'normal', 1, 4, 9, true),
 ('${S(3)}', '${T}', 'sv3-3', 'WEST', 'en', 'GD', 'normal', 2, 1, 3, true),
 ('${S(4)}', '${T}', 'sv3-3', 'WEST', 'es', 'NM', 'normal', 1, 1, null, true),
 ('${S(5)}', '${T}', 'sv3-3', 'WEST', 'fr', 'NM', 'normal', 1, 1, 5, false),
 ('${S(6)}', '${O}', 'sv3-3', 'WEST', 'es', 'NM', 'normal', 1, 1, 5, true);
insert into tienda_cobros (tienda_id, pagos, bizum, minimo) values ('${T}', array['bizum','efectivo'], '600 11 22 33', 80);`)
check('los datos de la prueba entran', d.status === 0, d.stderr)

const como = (u) => `set prueba.uid = '${u}'; set role authenticated;`
const anon = `set prueba.uid = ''; set role anon;`
const js = (u, sql) => { const x = q(`${u} select ${sql}`); if (!x.ok) return { error: x.err }; try { return JSON.parse(x.out || 'null') } catch { return { error: x.out } } }
const uds = (n) => Number(q(`select unidades from tienda_stock where id = '${S(n)}'`).out)
const of = (id) => JSON.parse(q(`select to_jsonb(o) from tienda_ofertas o where id = '${id}'`).out || 'null')
const lin = (...xs) => JSON.stringify(xs.map(([n, u]) => ({ stock: S(n), unidades: u ?? 1 })))
const pedir = (u, lineas, { total = 'null', envio = 'correo', pago = 'bizum', oferta = 'null', tienda = T } = {}) => js(como(u), `tienda_pedido_enviar('${tienda}', '${lineas}'::jsonb, '${envio}', '${pago}', ${total}, ${oferta === 'null' ? 'null' : `'${oferta}'`})`)
const resp = (u, id, a, p = 'null') => js(como(u), `tienda_oferta_responder('${id}', '${a}', ${p})`)
const paso = (id, a, s = 'null') => js(como(T), `tienda_oferta_paso('${id}', '${a}', ${s})`)
const ver = (u, id) => js(como(u), `tienda_oferta_ver('${id}')`)
const tarifa = (v, n) => Number(q(`select precio from cambio_envio_tarifa(${v}, ${n})`).out)


const recibe = (u, id, g = 'true') => js(como(u), `tienda_oferta_recibida('${id}', ${g})`)
const col = (u) => q(`select string_agg(concat_ws(' ', c.card_id, c.idioma, c.estado, c.variante, 'x' || c.cantidad, coalesce(p.precio_compra::text, '-')), ' | ' order by c.card_id, c.idioma, c.estado) from user_collection c left join user_collection_privado p on p.linea_id = c.id where c.user_id = '${u}'`).out
const quiere = (u) => q(`select string_agg(card_id || ':' || coalesce(idioma, '*'), ' ' order by card_id, idioma) from user_wants where user_id = '${u}'`).out
const prep = f(`insert into tcg_products (id, name) values (77, 'ETB') on conflict do nothing;
insert into tienda_stock (id, tienda_id, product_id, market, idioma, estado, unidades, coste, precio, visible) values ('${S(7)}', '${T}', 77, 'WEST', 'es', 'sellado', 2, 30, 50, true);
insert into tienda_stock (id, tienda_id, card_id, market, idioma, estado, variante, unidades, coste, precio, visible) values ('${S(8)}', '${T}', 'sv3-2', 'WEST', 'tw', 'NM', 'Rara Suelta', 1, 1, 4, true);
insert into user_wants (user_id, card_id, idioma) values ('${ANE}', 'sv3-1', null), ('${ANE}', 'sv3-3', 'fr'), ('${BEA}', 'sv3-1', null);
insert into user_collection (user_id, card_id, market, idioma, estado, variante, cantidad, precio_compra) values ('${ANE}', 'sv3-1', 'WEST', 'es', 'NM', 'normal', 1, 3);`)
check('los datos de esta entran', prep.status === 0, prep.stderr)

console.log('── Una carta por correo ──')
const una = js(como(ANE), `tienda_oferta_enviar('${S(1)}', 6, 'correo', 'bizum', 2)`)
check('sin aceptar, no hay nada que confirmar', /aún no ha dicho/.test(recibe(ANE, una.id).error || ''), JSON.stringify(una))
resp(T, una.id, 'aceptar')
check('aceptada, tampoco', /aún no ha dicho/.test(recibe(ANE, una.id).error || ''))
paso(una.id, 'pagada'); paso(una.id, 'hecha', `'PK1'`)
let v = ver(ANE, una.id)
check('mandada: a quien compra le llega que falta confirmarla', v.estado === 'hecha' && 'recibida_at' in v && v.recibida_at === null, JSON.stringify(v).slice(0, 200))
check('ni la tienda, ni otra persona, ni sin cuenta', [T, BEA].every((u) => /no es tuya/.test(recibe(u, una.id).error || '')) && !q(`${anon} select tienda_oferta_recibida('${una.id}')`).ok)
const antesVentas = q('select count(*) || sum(precio) from tienda_ventas').out, antesStock = uds(1)
let r = recibe(ANE, una.id)
check('Ane la confirma: dos copias', r.guardadas === 2 && r.recibida_at, JSON.stringify(r))
check('  …se suman a la que tenía, y lo pagado es la media: (3 + 6×2) / 3 = 5', col(ANE) === 'sv3-1 es NM normal x3 5.00', col(ANE))
check('  …sale de «La quiero» de Ane; lo demás y lo de Bea, no', quiere(ANE) === 'sv3-3:fr' && quiere(BEA) === 'sv3-1:*', quiere(ANE) + '/' + quiere(BEA))
r = recibe(ANE, una.id)
check('otro toque no la dobla ni avisa otra vez', r.guardadas === 0 && col(ANE) === 'sv3-1 es NM normal x3 5.00' && q(`select count(*) from user_notifications where recipient_id = '${T}' and title = 'Compra recibida'`).out === '1', JSON.stringify(r))
check('  …la tienda recibe el aviso, a su pestaña', /tienda\?ver=ofertas#oferta-/.test(q(`select link from user_notifications where recipient_id = '${T}' and title = 'Compra recibida'`).out) && /Ya me han llegado/.test(q(`select body from user_notifications where recipient_id = '${T}' and title = 'Compra recibida'`).out))
check('  …y la ve como recibida, con su paso', ver(T, una.id).recibida_at && ver(T, una.id).pasos.at(-1).que === 'recibida')
check('  …su venta y su stock, igual', q('select count(*) || sum(precio) from tienda_ventas').out === antesVentas && uds(1) === antesStock)

console.log('── Un pedido con cartas, sellado y una quitada ──')
const p1 = pedir(ANE, lin([1], [2], [3, 2], [7]), { envio: 'mano', pago: 'efectivo' })
const quitada = q(`select id from tienda_oferta_lineas where oferta_id = '${p1.id}' and stock_id = '${S(2)}'`).out
js(como(T), `tienda_pedido_quitar('${p1.id}', array['${quitada}']::uuid[])`); resp(ANE, p1.id, 'aceptar')
check('aceptado y entregado en mano', paso(p1.id, 'hecha').estado === 'hecha', JSON.stringify(p1))
r = recibe(ANE, p1.id)
check('entran las tres cartas y la caja; la que no tenía, no', r.guardadas === 4 && col(ANE) === 'sv3-1 es NM normal x4 5.25 | sv3-3 en GD normal x2 3.00', col(ANE) + JSON.stringify(r))
check('  …la caja, al sellado con su precio e idioma', q(`select product_id || idioma || cantidad || '-' || pagado from user_products where user_id = '${ANE}'`).out === '77es1-50.00')
check('  …y como es en otro idioma, la que busca en francés sigue en «La quiero»', quiere(ANE) === 'sv3-3:fr')

console.log('── Ya la tenía apuntada, y lo que no cabe ──')
const p2 = pedir(BEA, lin([7]), { envio: 'mano', pago: 'efectivo' }); resp(T, p2.id, 'aceptar'); paso(p2.id, 'hecha')
r = recibe(BEA, p2.id, 'false')
check('confirmar sin guardar: recibida y su colección igual', r.recibida_at && r.guardadas === 0 && q(`select count(*) from user_products where user_id = '${BEA}'`).out === '0' && quiere(BEA) === 'sv3-1:*', JSON.stringify(r))
const p3 = pedir(BEA, lin([8]), { envio: 'mano', pago: 'efectivo' }); resp(T, p3.id, 'aceptar'); paso(p3.id, 'hecha')
r = recibe(BEA, p3.id)
check('un idioma o una versión raros de la tienda no la dejan sin confirmar', r.guardadas === 1 && col(BEA) === 'sv3-2 en NM normal x1 4.00', col(BEA) + JSON.stringify(r))
const p4 = pedir(BEA, lin([2])); resp(T, p4.id, 'aceptar'); paso(p4.id, 'cancelar')
check('una cancelada no se confirma', /aún no ha dicho/.test(recibe(BEA, p4.id).error || ''))
check('y nadie escribe `recibida_at` a mano', !q(`${como(ANE)} update tienda_ofertas set recibida_at = now()`).ok)

console.log(fails ? `\n❌ ${fails} FALLAN` : '\n✅ TODO BIEN')
process.exit(fails ? 1 : 0)
