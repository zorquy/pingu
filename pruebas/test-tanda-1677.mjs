// Tanda 1676/1677 — la base que piden el escáner («No era esta») y la app de las tiendas (la caja
// y el recibo público), sentencia a sentencia como el editor, y la página /recibo en móvil y PC.
import { chromium, devices } from '/opt/node22/lib/node_modules/playwright/index.mjs'
import { readFileSync } from 'node:fs'
import { spawnSync } from 'node:child_process'
const RAIZ = process.env.PD_RAIZ || '/home/user/pingu', BASE = process.env.PD_BASE || 'http://localhost:8892', SAL = process.env.SALIDA
let fails = 0
const check = (l, ok, extra = '') => { if (!ok) fails++; console.log(`${ok ? '  ok ' : '  FALLA '} ${l}${extra ? ' — ' + String(extra).slice(0, 300) : ''}`) }
const PG = ['-h', '/var/tmp', '-p', '5433', '-U', 'postgres', '-X', '-q'], BD = 'prueba1677'
const q = (sql, db = BD) => spawnSync('psql', [...PG, '-d', db, '-At', '-c', sql], { encoding: 'utf8' })
const f = (sql) => spawnSync('psql', [...PG, '-d', BD, '-v', 'ON_ERROR_STOP=1', '-At'], { encoding: 'utf8', input: sql })
function sentencias(texto) {
  const sin = texto.replace(/^\s*--[^\n]*$/gm, ''), out = []; let a = '', d = null, c = false
  for (let i = 0; i < sin.length; i++) { const x = sin[i]
    if (!c && x === '$') { const m = sin.slice(i).match(/^\$[A-Za-z_]*\$/); if (m) { d = d === null ? m[0] : d === m[0] ? null : d; a += m[0]; i += m[0].length - 1; continue } }
    if (d === null && x === "'") c = !c
    a += x; if (x === ';' && d === null && !c) { if (a.trim() !== ';') out.push(a.trim()); a = '' } }
  if (a.trim()) out.push(a.trim()); return out
}
console.log('── 1. Las migraciones ──')
if (q('select 1', 'postgres').status) { check('hay un PostgreSQL en /var/tmp:5433', false); process.exit(1) }
q(`drop database if exists ${BD}`, 'postgres'); q(`create database ${BD}`, 'postgres')
f(`create extension if not exists unaccent; create extension if not exists pg_trgm; create extension if not exists pgcrypto;
do $$ begin create role anon; exception when duplicate_object then null; end $$;
do $$ begin create role authenticated; exception when duplicate_object then null; end $$;
do $$ begin create role service_role; exception when duplicate_object then null; end $$;
create schema if not exists auth;
create table auth.users (id uuid primary key, email text, raw_user_meta_data jsonb, created_at timestamptz default now(), email_confirmed_at timestamptz, last_sign_in_at timestamptz);
create table auth.identities (user_id uuid); create table auth.sessions (user_id uuid); create table auth.mfa_factors (user_id uuid, status text, factor_type text);
create function auth.uid() returns uuid language sql stable as $f$ select nullif(current_setting('prueba.uid', true), '')::uuid $f$;
create function auth.role() returns text language sql stable as $f$ select 'authenticated' $f$;
create function auth.jwt() returns jsonb language sql stable as $f$ select '{}'::jsonb $f$;
create schema if not exists storage;
create table storage.buckets (id text primary key, name text, public boolean, file_size_limit bigint, allowed_mime_types text[]);
create table storage.objects (id uuid default gen_random_uuid(), bucket_id text, name text);
alter table storage.objects enable row level security;
create function storage.foldername(name text) returns text[] language sql as $f$ select string_to_array(name, '/') $f$;`)
spawnSync('psql', [...PG, '-d', BD, '-f', `${RAIZ}/supabase-esquema-actual.sql`], { encoding: 'utf8' })
f('grant usage on schema public, storage, auth to anon, authenticated; grant select on user_profiles, tcg_cards to anon, authenticated; grant insert, select on storage.objects to authenticated;')
for (const m of ['supabase-migration-1676-escaner-fallos.sql', 'supabase-migration-1677-tiendas-app.sql']) {
  let mal = ''
  for (let vez = 0; vez < 2; vez++) for (const s of sentencias(readFileSync(`${RAIZ}/${m}`, 'utf8'))) { const x = f(s); if (x.status) mal ||= `${s.slice(0, 80)} → ${x.stderr}` }
  check(`${m} entra sentencia a sentencia, y dos veces`, !mal, mal)
}
const T = '00000000-0000-0000-0000-000000000001', P = '00000000-0000-0000-0000-000000000002', TK = '11111111-2222-4333-8444-555555555555'
const listo = f(`insert into auth.users (id) values ('${T}'), ('${P}');
insert into user_profiles (id, username, display_name) values ('${T}', 'kanto', 'Kanto Cards'), ('${P}', 'ash', 'Ash') on conflict (id) do update set username = excluded.username, display_name = excluded.display_name;
alter table user_profiles disable trigger user; update user_profiles set tipo = 'tienda' where id = '${T}'; alter table user_profiles enable trigger user;
insert into tiendas (user_id, ciudad) values ('${T}', 'Pueblo Paleta') on conflict (user_id) do update set ciudad = excluded.ciudad;
insert into tcg_sets (id, market, name) values ('sv8', 'WEST', 'Surging Sparks');
insert into tcg_cards (id, market, set_id, local_id, name) values ('sv8-1', 'WEST', 'sv8', '1', 'Pikachu ex');
insert into tienda_ventas (tienda_id, ticket, card_id, market, idioma, estado, unidades, precio, coste, pago) values ('${T}', '${TK}', 'sv8-1', 'WEST', 'es', 'NM', 2, 10, 4, 'bizum'), ('${T}', '${TK}', 'sv8-1', 'WEST', 'en', 'EX', 1, 30.5, 9, 'bizum');`)
check('los datos de la prueba entran', !listo.status, listo.stderr)
const como = (rol, uid, sql) => f(`set role ${rol}; set prueba.uid = '${uid}'; ${sql}`)
const rec = como('anon', '', `select recibo_publico('${TK}')`); const R = (() => { try { return JSON.parse(rec.stdout.trim().split('\n').pop()) } catch { return null } })()
check('el recibo lo abre quien no tiene cuenta: total, tienda y dos líneas', R?.total === 50.5 && R.tienda.nombre === 'Kanto Cards' && R.tienda.ciudad === 'Pueblo Paleta' && R.lineas.length === 2 && R.pago === 'bizum', rec.stderr || rec.stdout)
check('  …y no dice lo que costó, ni cuánto se gana, ni el id de la tienda', !/coste|benef|0000-0000/.test(rec.stdout), rec.stdout)
check('un código que no existe no da nada', !como('anon', '', `select recibo_publico('${T}')`).stdout.trim())
check('sin cuenta no se leen las ventas ni las cajas', como('anon', '', 'select * from tienda_cajas').status !== 0 && !como('anon', '', 'select count(*) from tienda_ventas').stdout.trim().match(/[1-9]/))
const caja = (uid, de = uid, n = 100) => como('authenticated', uid, `insert into tienda_cajas (tienda_id, dia, esperado, contado) values ('${de}', '2026-12-23', 100, ${n}) on conflict (tienda_id, dia) do update set contado = excluded.contado`)
check('la tienda cierra su caja, y puede volver a contarla', caja(T).status === 0 && caja(T, T, 98.5).status === 0 && como('authenticated', T, 'select contado from tienda_cajas').stdout.trim() === '98.50')
check('una persona no puede cerrar cajas, ni la de la tienda ni una suya', caja(P).status !== 0 && caja(P, T).status !== 0)
check('  …ni verlas', como('authenticated', P, 'select count(*) from tienda_cajas').stdout.trim() === '0')
const fallo = (uid, de = uid) => como('authenticated', uid, `insert into escaner_fallos (user_id, dicha, buena, foto) values ('${de}', 'a', 'b', 'x.jpg')`)
check('«No era esta»: se manda lo propio, no en nombre de otro, y no se lee', fallo(P).status === 0 && fallo(P, T).status !== 0 && como('authenticated', P, 'select 1 from escaner_fallos').status !== 0)
check('la foto entra con nombre al azar y no con una ruta', como('authenticated', P, `insert into storage.objects (bucket_id, name) values ('escaner', '1b9d6bcd-bbfd-4b2d-9b5d-ab8dfbbd4bed.jpg')`).status === 0 && como('authenticated', P, `insert into storage.objects (bucket_id, name) values ('escaner', '${P}/a.jpg')`).status !== 0)
check('  …y es un cajón privado de 1 MB', q(`select public, file_size_limit from storage.buckets where id = 'escaner'`).stdout.trim() === 'f|1048576')

console.log('── 2. /recibo ──')
const carta = (id, n, name, set) => ({ id, market: 'WEST', set_id: id.split('-')[0], local_id: n, name, name_es: name, name_en: name, image_path: null, image_tcggo: 'https://images.tcggo.com/x.png', set: { name: set } })
const DATOS = { tienda: { nombre: 'Kanto Cards', username: 'kanto', avatar_url: null, ciudad: 'Pueblo Paleta' }, el: '2026-12-23T17:42:00Z', pago: 'bizum', total: 505.4, lineas: [
  { unidades: 1, precio: 310, idioma: 'es', estado: 'EX', variante: 'holo', gradeo: null, carta: carta('sv06-214', '214', 'Greninja ex', 'Twilight Masquerade') },
  { unidades: 1, precio: 180, idioma: 'en', estado: 'NM', variante: 'normal', gradeo: 'PSA 9', carta: carta('sv08-238', '238', 'Pikachu ex', 'Surging Sparks') },
  { unidades: 2, precio: 7.7, idioma: 'es', estado: 'NM', variante: 'normal', gradeo: null, producto: { name: 'Sobre de Surging Sparks', image: null } }] }
const b = await chromium.launch()
const abrir = async (movil, resp, ruta = `/recibo.html?t=${TK}`, tema = 'dark') => {
  const ctx = await b.newContext({ ...(movil ? devices['iPhone 13'] : { viewport: { width: 1360, height: 900 } }), colorScheme: tema })
  await ctx.addInitScript((r) => { window.__RPC_RESPUESTAS__ = { recibo_publico: r } }, resp)
  if (!process.env.FOTOS) await ctx.route(/tcggo\.com|tcgdex|scrydex/, (r) => r.fulfill({ status: 200, contentType: 'image/svg+xml', body: '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 63 88"><rect width="63" height="88" fill="#6af"/></svg>' }))
  const p = await ctx.newPage(); const errs = []; p.on('pageerror', (e) => errs.push(String(e).slice(0, 200)))
  await p.goto(BASE + ruta, { waitUntil: 'domcontentloaded' }); await p.waitForFunction(() => !document.getElementById('rcPapel')?.hasAttribute('aria-busy'), null, { timeout: 9000 }).catch(() => {}); await p.waitForTimeout(400); return { p, errs }
}
for (const movil of [true, false]) {
  const { p, errs } = await abrir(movil, DATOS, undefined, movil ? 'dark' : 'light'); const d = movil ? 'móvil' : 'PC'
  const v = await p.evaluate(() => ({ t: document.body.innerText, n: document.querySelectorAll('.rc-lineas li').length, tienda: document.querySelector('.rc-pie a')?.getAttribute('href'), ancho: document.documentElement.scrollWidth <= innerWidth, psa: document.querySelector('.chapa-gradeo')?.textContent, ban: getComputedStyle(document.querySelector('.pv-bandera')).width, papel: document.querySelector('.rc-papel').offsetWidth }))
  check(`${d}: el total, las tres líneas, el pago y la tienda`, /505,40/.test(v.t) && v.n === 3 && /Con Bizum/.test(v.t) && v.tienda === '/tiendas/kanto', JSON.stringify(v).slice(0, 280))
  check(`${d}: la PSA con su chapa, la bandera con sitio y sin desbordar`, /PSA/.test(v.psa) && parseFloat(v.ban) > 8 && v.ancho, JSON.stringify([v.psa, v.ban, v.ancho]))
  check(`${d}: sin errores`, !errs.length, errs.join(' · '))
  if (SAL) await p.screenshot({ path: `${SAL}/recibo-${movil ? 'movil' : 'pc'}.png` })
}
{ const { p, errs } = await abrir(true, null); check('un recibo que ya no está lo dice', /ya no está/.test(await p.innerText('#rcPapel')) && !errs.length) }
{ const { p } = await abrir(true, DATOS, '/recibo.html?t=<img>'); check('un código que no es un código no se pide', /ya no está/.test(await p.innerText('#rcPapel'))) }
check('/recibo no sale en Google', /noindex/.test(readFileSync(`${RAIZ}/recibo.html`, 'utf8')))
await b.close(); console.log(fails ? `${fails} FALLOS` : 'TODO BIEN'); process.exit(fails ? 1 : 0)
