// Tanda 1693 — Varias cartas en un pedido a una tienda, contra PostgreSQL con el esquema de hoy.
// Un pedido: un total, un envío, un pago y una sola venta. Los precios los pone la base (no quien compra); el mínimo
// de la tienda mira el total; quitar una carta baja el total en lo que valía; aceptar reserva TODAS o ninguna (y dice
// cuál falta); vender, cancelar, alargar y vencer van juntas; nadie de fuera lee sus líneas y el coste solo lo ve la
// tienda. Y una compra de una carta sigue como en la 1250.
import { readFileSync } from 'node:fs'
import { spawnSync } from 'node:child_process'
const RAIZ = process.env.PD_RAIZ || '/home/user/pingu'
let fails = 0
const check = (l, ok, extra = '') => {
  if (!ok) fails++
  console.log(`${ok ? '  ok ' : '  FALLA '} ${l}${!ok && extra ? ' — ' + String(extra).slice(0, 400) : ''}`)
}
const PG = ['-h', '/var/tmp', '-p', '5433', '-U', 'postgres', '-X', '-q']
const BD = 'prueba1693'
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
const texto = readFileSync(`${RAIZ}/supabase-migration-1693-pedido-a-tienda.sql`, 'utf8')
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

console.log('── Pedir ──')
check('la web sabe que hay pedidos', js(anon, `tienda_condiciones('${T}')`)?.pedidos === true)
check('sin cuenta, no', !q(`${anon} select tienda_pedido_enviar('${T}', '${lin([1])}'::jsonb, 'mano', 'bizum')`).ok)
check('una tienda no compra', /no compra/.test(pedir(O, lin([1])).error || ''))
check('vacío, no', /alguna carta/.test(pedir(ANE, '[]').error || ''))
check('más de las que hay, no (y dice cuántas quedan)', /solo quedan 1/.test(pedir(ANE, lin([1], [2, 2])).error || ''))
check('  …ni repitiéndola en dos líneas', /solo quedan 1/.test(pedir(ANE, lin([2], [2])).error || ''), pedir(ANE, lin([2], [2])).error)
check('una sin precio, no', /no tiene precio/.test(pedir(ANE, lin([1], [4])).error || ''))
check('una que no está a la vista, no', /ya no está en la tienda/.test(pedir(ANE, lin([1], [5])).error || ''))
check('una de OTRA tienda, no', /ya no está en la tienda/.test(pedir(ANE, lin([1], [6])).error || ''))
check('una forma de cobro que no usa, no', /no cobra así/.test(pedir(ANE, lin([1]), { pago: 'paypal' }).error || ''))
check('efectivo por correo, no', /solo en mano/.test(pedir(ANE, lin([1]), { pago: 'efectivo' }).error || ''))
check('por debajo del mínimo (80 % de 24 = 19,20)', /por debajo de 19\.20/.test(pedir(ANE, lin([1, 2], [2], [3]), { total: 19 }).error || ''), pedir(ANE, lin([1, 2], [2], [3]), { total: 19 }).error)
const p1 = pedir(ANE, lin([1, 2], [2], [3]))
let o = of(p1.id)
check('dos Oddish, un Gloom y un Vileplume: 4 cartas a 24 €, a su precio', p1.cartas === 4 && Number(p1.precio) === 24 && p1.que === 'pide' && Number(o.precio_tienda) === 24 && o.cartas === 4, JSON.stringify(p1))
check('  …UN envío, el de 24 € y 4 cartas', Number(o.envio_precio) === tarifa(24, 4) && Number(o.envio_precio) > 0, o.envio_precio)
check('  …el precio lo pone la base: tres líneas con lo que pide la tienda', q(`select string_agg(unidades || 'x' || precio_tienda, ' ' order by orden) from tienda_oferta_lineas where oferta_id = '${p1.id}'`).out === '2x6.00 1x9.00 1x3.00')
check('  …pedir no reserva', uds(1) === 3 && uds(2) === 1)
check('  …un solo mensaje con su adjunto y un aviso', q(`select count(*) from private_messages where adjuntos @> '[{"tipo":"oferta_tienda"}]'`).out === '1' && /4 cartas/.test(q(`select title from user_notifications where recipient_id = '${T}' order by created_at desc limit 1`).out))
const p1b = pedir(ANE, lin([1, 2], [2], [3]), { total: 20, oferta: p1.id })
check('cambiarlo antes de que conteste es el MISMO pedido, a 20 €', p1b.id === p1.id && Number(p1b.precio) === 20 && p1b.que === 'ofrece' && q(`select count(*) from tienda_oferta_lineas where oferta_id = '${p1.id}'`).out === '3', JSON.stringify(p1b))
check('Bea no cambia el de Ane', /ya no se puede cambiar/.test(pedir(BEA, lin([1]), { oferta: p1.id }).error || ''))

console.log('── Quién lo ve ──')
let v = ver(ANE, p1.id)
check('Ane ve sus líneas con nombre y estado, sin el coste', v.lineas?.length === 3 && v.lineas[1].nombre === 'Gloom' && v.lineas[1].estado === 'EX' && v.lineas.every((l) => l.coste === null) && v.coste === null, JSON.stringify(v.lineas))
v = ver(T, p1.id)
check('la tienda, con su coste de cada una y el total (2×2+4+1 = 9)', v.lineas.map((l) => Number(l.coste)).join() === '2,4,1' && Number(v.coste) === 9 && v.lineas[1].quedan === 1, JSON.stringify(v).slice(0, 300))
check('Bea, nada: ni por la función ni por la tabla', ver(BEA, p1.id) === null && q(`${como(BEA)} select count(*) from tienda_oferta_lineas`).out === '0' && q(`${como(ANE)} select count(*) from tienda_oferta_lineas`).out === '3')
check('  …y a `tienda_pedido_lineas` no se la llama desde fuera (enseñaría el coste)', !q(`${como(ANE)} select tienda_pedido_lineas('${p1.id}', true)`).ok)
check('  …ni se escribe en las líneas a mano', !q(`${como(ANE)} update tienda_oferta_lineas set precio_tienda = 0.01`).ok)
check('la lista de la tienda lo trae con sus líneas', js(como(T), `tienda_ofertas_lista('responder')`).filas?.[0]?.lineas?.length === 3)

console.log('── «Ya no tengo una» ──')
const idLinea = (n) => q(`select id from tienda_oferta_lineas where oferta_id = '${p1.id}' and stock_id = '${S(n)}'`).out
check('quitar todas no: para eso está rechazar', /rechaza el pedido/.test(js(como(T), `tienda_pedido_quitar('${p1.id}', array(select id from tienda_oferta_lineas where oferta_id = '${p1.id}'))`).error || ''))
check('quien compra no quita', /Solo la tienda/.test(js(como(ANE), `tienda_pedido_quitar('${p1.id}', array['${idLinea(2)}']::uuid[])`).error || ''))
const qt = js(como(T), `tienda_pedido_quitar('${p1.id}', array['${idLinea(2)}']::uuid[])`)
o = of(p1.id)
check('sin el Gloom: 3 cartas y 12,50 € (los 20 de 24, en proporción)', qt.cartas === 3 && Number(qt.precio) === 12.5 && Number(o.precio_tienda) === 15, JSON.stringify(qt))
check('  …le toca a Ane, y el aviso dice cuál', o.turno === 'comprador' && /Gloom/.test(q(`select body from user_notifications where recipient_id = '${ANE}' order by created_at desc limit 1`).out))
check('  …el envío se vuelve a mirar', Number(o.envio_precio) === tarifa(12.5, 3))
const c1 = resp(ANE, p1.id, 'contraoferta', 13)
check('Ane ofrece 13 por todo y le toca a la tienda', c1.turno === 'tienda' && Number(c1.precio) === 13, JSON.stringify(c1).slice(0, 200))

console.log('── Aceptar: todas o ninguna ──')
q(`update tienda_stock set unidades = 1 where id = '${S(1)}'`)
let a = resp(T, p1.id, 'aceptar')
check('si se ha vendido una, no reserva ninguna y dice cuál', /Ya no queda: Oddish/.test(a.error || '') && uds(1) === 1 && uds(3) === 2 && q('select count(*) from tienda_reservas').out === '0', a.error)
q(`update tienda_stock set unidades = 3 where id = '${S(1)}'`)
a = resp(T, p1.id, 'aceptar')
check('con todas, aceptado', a.estado === 'aceptada' && a.reserva_id, a.error)
check('  …una reserva por carta, a su nombre, y el quitado no', uds(1) === 1 && uds(3) === 1 && uds(2) === 1 && q('select count(*) from tienda_reservas').out === '2')
check('  …y el reparto suma los 13 €', Math.abs(Number(q(`select sum(precio * unidades) from tienda_reservas`).out) - 13) < 0.011, q(`select string_agg(unidades || 'x' || precio, ' ') from tienda_reservas`).out)
check('Ane ve ya el Bizum', ver(ANE, p1.id).cobro === '600 11 22 33')

console.log('── Después ──')
const al = paso(p1.id, 'alargar')
check('alargar mueve todas las reservas a la vez', Math.abs(new Date(al.reservada_hasta) - Date.now() - 14 * 864e5) < 60e3 && q('select count(distinct hasta) from tienda_reservas').out === '1', JSON.stringify(al))
check('pagado', paso(p1.id, 'pagada').estado === 'pagada')
const h = paso(p1.id, 'hecha', `'PK9'`)
check('hecho: UNA venta (un ticket) con dos líneas, su coste y 13 €', h.estado === 'hecha' && q(`select count(*) || '|' || count(distinct ticket) || '|' || sum(unidades) || '|' || string_agg(distinct donde, ',') || '|' || sum(coste * unidades) from tienda_ventas`).out === '2|1|3|pokedoc|5.00' && Math.abs(Number(q('select sum(precio * unidades) from tienda_ventas').out) - 13) < 0.011, q('select unidades, precio, coste, ticket from tienda_ventas').out)
check('  …sin reservas y con el stock como estaba', q('select count(*) from tienda_reservas').out === '0' && uds(1) === 1)

console.log('── Cancelar, vencer y una suelta ──')
const p2 = pedir(BEA, lin([1], [2], [3]), { envio: 'mano', pago: 'efectivo' })
check('en mano, sin envío', Number(p2.envio_precio) === 0, JSON.stringify(p2))
resp(T, p2.id, 'aceptar')
check('aceptado', uds(1) === 0 && uds(2) === 0 && uds(3) === 0)
check('cancelar las devuelve todas', paso(p2.id, 'cancelar').estado === 'cancelada' && uds(1) === 1 && uds(2) === 1 && uds(3) === 1)
const p3 = pedir(BEA, lin([1], [2]))
resp(T, p3.id, 'aceptar')
q(`delete from tienda_reservas where stock_id = '${S(1)}'; update tienda_stock set unidades = 1 where id = '${S(1)}'`)
check('con una ya suelta, no se vende a medias', /ya no está reservada/.test(paso(p3.id, 'hecha').error || ''))
check('  …y sigue viva mientras quede otra', ver(BEA, p3.id).estado === 'aceptada')
check('  …se puede cancelar y vuelve la otra', paso(p3.id, 'cancelar').estado === 'cancelada' && uds(2) === 1)
const p4 = pedir(BEA, lin([1], [2]))
resp(T, p4.id, 'aceptar')
q(`update tienda_reservas set hasta = now() - interval '1 minute'`)
check('pasados los 7 días vuelven todas y el pedido caduca', ver(BEA, p4.id).estado === 'caducada' && uds(1) === 1 && uds(2) === 1)
const p5 = pedir(BEA, lin([1]))
check('retirar y rechazar', resp(BEA, p5.id, 'retirar').estado === 'retirada' && resp(T, pedir(BEA, lin([1])).id, 'rechazar').estado === 'rechazada')

console.log('── Las de una carta, como siempre ──')
const u1 = js(como(ANE), `tienda_oferta_enviar('${S(2)}', 8, 'mano', 'bizum')`)
check('se ofrece por una', u1.id && of(u1.id).cartas === null, JSON.stringify(u1))
check('  …y no choca con un pedido que la lleve', pedir(ANE, lin([1], [2])).id !== undefined)
check('  …sin líneas y con su «quedan»', ver(T, u1.id).lineas === null && ver(T, u1.id).quedan === 1)
check('  …se acepta y reserva una', resp(T, u1.id, 'aceptar').estado === 'aceptada' && uds(2) === 0)
check('  …y se vende', paso(u1.id, 'hecha').estado === 'hecha' && q(`select count(*) from tienda_ventas where precio = 8`).out === '1')
for (let i = 0; i < 6; i++) pedir(ANE, lin([1]))
check('como mucho cinco pedidos esperando', /cinco pedidos/.test(pedir(ANE, lin([1])).error || ''))

console.log(fails ? `\n❌ ${fails} FALLAN` : '\n✅ TODO BIEN')
process.exit(fails ? 1 : 0)
