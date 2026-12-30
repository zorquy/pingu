// Tanda 1748 — La mesa de cartas: guardar versiones, moverlas y borrarlas, contra
// PostgreSQL con el esquema de hoy. Y que la web (variantesDeCarta) ofrezca
// EXACTAMENTE lo que la mesa enseña después de guardar.
import { readFileSync } from 'node:fs'
import { spawnSync } from 'node:child_process'
const RAIZ = process.env.PD_RAIZ || '/home/user/pingu'
let fails = 0
const check = (l, ok, extra = '') => {
  if (!ok) fails++
  console.log(`${ok ? '  ok ' : '  FALLA '} ${l}${!ok && extra ? ' — ' + String(extra).slice(0, 400) : ''}`)
}
const PG = ['-h', '/var/tmp', '-p', '5433', '-U', 'postgres', '-X', '-q']
const BD = 'prueba1748'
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
const texto = readFileSync(`${RAIZ}/supabase-migration-1748-mesa-de-cartas.sql`, 'utf8')
let mal = ''
for (let vez = 0; vez < 2; vez++) for (const s of sentencias(texto)) { const r = f(s); if (r.status) mal ||= `${s.slice(0, 90)} → ${r.stderr}` }
check('entra sentencia a sentencia, y otra vez encima', !mal, mal)
check('sin tablas temporales', !/create\s+temp/i.test(texto))

const { variantesDeCarta } = await import(`${RAIZ}/js/mi-coleccion/variantes.js`)
const [ADM, ANE, TI] = ['a1', 'c1', 'b1'].map((x) => `00000000-0000-0000-0000-0000000000${x}`)
const d = f(`insert into auth.users (id) values ('${ADM}'), ('${ANE}'), ('${TI}') on conflict do nothing;
insert into user_profiles (id, username, display_name) values ('${ADM}', 'jefe', 'Jefe'), ('${ANE}', 'ane', 'Ane'), ('${TI}', 'ryu', 'Ryu') on conflict (id) do update set username = excluded.username;
set session_replication_role = replica;
update user_profiles set is_admin = true where id = '${ADM}';
insert into tcg_sets (id, market, name, release_date) values ('dp1', 'WEST', 'Diamond & Pearl', '2007-05-23'), ('sv1', 'WEST', 'Scarlet', '2023-03-31'), ('dpt_ja', 'JP', 'プラチナ', '2008-10-13'), ('sv3', 'WEST', 'Obsidian', '2023-08-11') on conflict do nothing;
insert into tcg_cards (id, market, set_id, local_id, name, name_en, category, types, trainer_type, dex_ids, rarity) values
 ('dp1-1', 'WEST', 'dp1', '1', 'Magnemite', 'Magnemite', 'Pokemon', '{Metal}', null, '{81}', 'Common'),
 ('sv1-1', 'WEST', 'sv1', '1', 'Magnemite', 'Magnemite', 'Pokemon', '{Lightning}', null, '{81}', 'Common'),
 ('dpt-9', 'JP', 'dpt_ja', '9', 'コイル', 'Magnemite', 'Pokemon', '{鋼}', null, '{81}', null),
 ('dp1-2', 'WEST', 'dp1', '2', 'Switch', 'Switch', 'Trainer', null, 'Item', null, 'Common'),
 ('sv1-9', 'WEST', 'sv1', '9', 'Charizard-GX', 'Charizard-GX', 'Pokemon', '{Fire}', null, '{6}', 'Rare Holo GX'),
 ('dp1-31', 'WEST', 'dp1', '31', 'Nidoran♀', 'Nidoran♀', 'Pokemon', '{Psychic}', null, '{29}', 'Common'),
 ('dp1-32', 'WEST', 'dp1', '32', 'Nidoran♂', 'Nidoran♂', 'Pokemon', '{Psychic}', null, '{32}', 'Common'),
 ('sv3-1', 'WEST', 'sv3', '1', 'Oddish', 'Oddish', 'Pokemon', '{Grass}', null, '{43}', 'Common'),
 ('sv3-2', 'WEST', 'sv3', '2', 'Gloom', 'Gloom', 'Pokemon', '{Grass}', null, '{44}', 'Uncommon'),
 ('sv3-3', 'WEST', 'sv3', '3', 'Vileplume ex', 'Vileplume ex', 'Pokemon', '{Grass}', null, '{45}', 'Double rare');
insert into tcg_card_versions (tcggo_id, market, card_id, set_id, etiqueta, clase, origen) values (500, 'WEST', 'sv3-1', 'sv3', 'Standard', null, null), (501, 'WEST', 'sv3-1', 'sv3', 'Reverse Holo', 'impresion', null), (502, 'WEST', 'sv3-1', 'sv3', 'Poké Ball Pattern', 'impresion', null), (-900001, 'WEST', 'sv3-2', 'sv3', 'Prerelease', 'sello', 'mano');
insert into user_collection (user_id, card_id, market, idioma, variante, cantidad) values ('${ANE}', 'sv3-1', 'WEST', 'es', 'normal', 2), ('${ANE}', 'sv3-1', 'WEST', 'es', 'reverse', 1);
insert into tienda_stock (tienda_id, card_id, market, variante, unidades) values ('${TI}', 'sv3-1', 'WEST', 'normal', 3);
insert into user_wants (user_id, card_id, variante) values ('${ANE}', 'sv3-1', 'normal'), ('${ANE}', 'sv3-1', 'holo');`)
check('los datos de la prueba entran', d.status === 0, d.stderr)
const como = (u) => `set prueba.uid = '${u}'; set role authenticated;`
const anon = `set prueba.uid = ''; set role anon;`
const js = (u, sql) => { const x = q(`${u} select ${sql}`); if (!x.ok) return { error: x.err }; try { return JSON.parse(x.out || 'null') } catch { return { error: x.out } } }
const guardar = (set, datos, market = 'WEST', u = como(ADM)) => js(u, `catalogo_guardar_mesa('${set}', '${market}', $j$${JSON.stringify(datos)}$j$::jsonb)`)
// Lo que ofrece la web de una carta, con lo que CUALQUIERA puede leer.
const ofrece = (id) => {
  const c = js('', `to_jsonb(c) from tcg_cards c where id = '${id}'`)
  c.versiones = js(anon, `coalesce(jsonb_agg(to_jsonb(v) order by v.tcggo_id), '[]') from tcg_card_versions v where v.card_id = '${id}'`)
  if (!Array.isArray(c.versiones)) return JSON.stringify(c.versiones)
  return variantesDeCarta({ ...c, tcg_sets: { release_date: '2023-08-11' } }).map((v) => v.nuestro).join()
}
const E = (...l) => l.map((etiqueta) => ({ etiqueta }))

console.log('── Lo que el catálogo sabe ──')
const sabe = js(como(ADM), `catalogo_conoce(array['Magnemite', 'Switch', 'CharizardGX', 'Nidoran♀', 'Nadie'], '2009-01-01')`)
check('Magnemite de 2009 es de Metal, no de Rayo, y trae su nombre japonés', sabe.Magnemite?.types?.join() === 'Metal' && sabe.Magnemite?.name_ja === 'コイル' && sabe.Magnemite?.dex_ids?.[0] === 81, JSON.stringify(sabe))
check('un Entrenador, con su clase', sabe.Switch?.category === 'Trainer' && sabe.Switch?.trainer_type === 'Item', JSON.stringify(sabe.Switch))
check('«CharizardGX» pegado encuentra al Charizard-GX', sabe.CharizardGX?.types?.join() === 'Fire' && sabe.CharizardGX?.name_en === 'Charizard-GX', JSON.stringify(sabe.CharizardGX))
check('Nidoran hembra no es el macho', sabe['Nidoran♀']?.dex_ids?.[0] === 29, JSON.stringify(sabe['Nidoran♀']))
check('lo que no conoce, no sale', !('Nadie' in sabe))
check('solo el admin', /Solo el admin/.test(js(como(ANE), `catalogo_conoce(array['Switch'])`).error || '') && /Solo el admin/.test(js(como(ANE), `catalogo_mesa('sv3', 'WEST')`).error || ''))

console.log('── Crear una colección entera ──')
const nueva = { set: { crear: true, campos: { name: 'Dialga Half Deck', release_date: '2009-01-01' } }, cartas: [
  { id: 'mano-dia-001', nueva: true, campos: { local_id: '001', name: 'コイル', name_en: 'Magnemite', category: 'Pokemon', types: ['Metal'] }, versiones: E('Normal') },
  { id: 'mano-dia-007', nueva: true, campos: { local_id: '007', name: 'Dialga', category: 'Pokemon', types: ['Metal'] }, versiones: E('Holo') },
  { id: 'mano-dia-008', nueva: true, campos: { local_id: '008', name: 'Pachirisu ex', category: 'Pokemon', types: ['Lightning'] }, versiones: E('Normal', '1st Edition') }] }
let r = guardar('dia_ja', nueva, 'JP')
check('entra de una vez', r.nuevas === 3, JSON.stringify(r))
check('la web ofrece justo lo marcado: Normal, solo Holo, y Normal aunque sea «ex»', ofrece('mano-dia-001') === 'normal' && ofrece('mano-dia-007') === 'holo' && ofrece('mano-dia-008').split(',').sort().join() === 'normal,primera', [ofrece('mano-dia-001'), ofrece('mano-dia-007'), ofrece('mano-dia-008')].join(' | '))
r = guardar('dia_ja', { set: { crear: true, campos: { name: 'Otra' } }, cartas: [] }, 'JP')
check('no pisa una colección que ya está', /Ya hay una colección/.test(r.error || ''), JSON.stringify(r))
r = guardar('dia_ja', { cartas: [{ id: 'mano-dia-009', nueva: true, campos: { local_id: '009', name: 'Bien' }, versiones: E('Normal') }, { id: 'mano-dia-010', nueva: true, campos: { local_id: '010', name: 'Mal' }, versiones: [] }] }, 'JP')
check('si una falla, no entra ninguna', /sin ninguna versión/.test(r.error || '') && q(`select count(*) from tcg_cards where set_id = 'dia_ja'`).out === '3', JSON.stringify(r))

console.log('── Quitar versiones ──')
check('antes: Normal, Reverse y Poké Ball', ofrece('sv3-1').split(',').sort().join() === 'normal,poke-ball-pattern,reverse', ofrece('sv3-1'))
const mesa = js(como(ADM), `catalogo_mesa('sv3', 'WEST')`)
const n1 = mesa.copias?.find((x) => x.variante === 'normal')
check('dice quién la tiene en cada versión, tiendas incluidas', n1?.personas === 2 && Number(n1.copias) === 5 && mesa.apuntadas.join() === 'sv3-1', JSON.stringify(mesa))
r = guardar('sv3', { cartas: [{ id: 'sv3-1', versiones: E('Normal', 'Poké Ball Pattern'), mover: [{ de: 'reverse', a: 'normal' }] }] })
check('una de TCGGO se quita, y nadie la ve', ofrece('sv3-1').split(',').sort().join() === 'normal,poke-ball-pattern', ofrece('sv3-1') + JSON.stringify(r))
check('  …pero sigue ahí para que la pasada no la vuelva a crear', q(`select quitada from tcg_card_versions where tcggo_id = 501`).out === 't')
q(`set role service_role; insert into tcg_card_versions (tcggo_id, market, card_id, set_id, etiqueta, clase, cm_low) values (501, 'WEST', 'sv3-1', 'sv3', 'Reverse Holo', 'impresion', 3) on conflict (tcggo_id) do update set cm_low = excluded.cm_low, etiqueta = excluded.etiqueta`)
check('  …y tras la pasada de la noche sigue quitada', !ofrece('sv3-1').includes('reverse'), ofrece('sv3-1'))
check('  …y su copia pasó a Normal', q(`select count(*) from user_collection where card_id = 'sv3-1' and variante = 'normal'`).out === '2')
r = guardar('sv3', { cartas: [{ id: 'sv3-1', versiones: E('Holo'), mover: [{ de: 'normal', a: 'holo' }] }] })
check('solo Holo: copias, stock y deseo van a Holo, sin deseo doble', r.copias === 3 && ofrece('sv3-1') === 'holo' && q(`select count(*) from tienda_stock where variante = 'holo'`).out === '1' && q(`select string_agg(variante, ',') from user_wants`).out === 'holo', JSON.stringify(r) + ofrece('sv3-1'))
r = guardar('sv3', { cartas: [{ id: 'sv3-1', versiones: E('Holo', 'Reverse Holo', 'Poké Ball Pattern') }] })
check('volver a ponerlas recupera las filas de antes', ofrece('sv3-1').split(',').sort().join() === 'holo,poke-ball-pattern,reverse' && q(`select count(*) from tcg_card_versions where card_id = 'sv3-1' and etiqueta = 'Poké Ball Pattern'`).out === '1', ofrece('sv3-1'))
r = guardar('sv3', { cartas: [{ id: 'sv3-1', versiones: E('Holo'), mover: [{ de: 'normal', a: 'reverse' }] }] })
check('no mueve copias a una versión que no está', /no pueden pasar/.test(r.error || ''), JSON.stringify(r))
r = guardar('sv3', { cartas: [{ id: 'sv3-2', versiones: E('Prerelease') }] })
check('una carta que solo existe en Prerelease', ofrece('sv3-2') === 'prerelease', ofrece('sv3-2'))
r = guardar('sv3', { cartas: [{ id: 'sv3-3', versiones: [{ etiqueta: 'Normal' }, { etiqueta: 'Cosmos Holo', clase: 'impresion' }] }] })
check('una doble rara en Normal, si se dice', ofrece('sv3-3').split(',').sort().join() === 'cosmos-holo,normal' && q(`select clase from tcg_card_versions where card_id = 'sv3-3' and origen = 'mano'`).out === 'impresion', ofrece('sv3-3'))
r = guardar('sv3', { cartas: [{ id: 'sv3-3', versiones: E('Normal') }] })
check('y la hecha a mano, al quitarla, se borra', ofrece('sv3-3') === 'normal' && q(`select count(*) from tcg_card_versions where card_id = 'sv3-3' and origen = 'mano'`).out === '0')

console.log('── Borrar cartas y permisos ──')
r = guardar('sv3', { cartas: [{ id: 'sv3-1', borrar: true }] })
check('una que alguien tiene no se borra desde aquí', /Alguien la tiene/.test(r.error || ''), JSON.stringify(r))
r = guardar('sv3', { cartas: [{ id: 'sv3-3', borrar: true }, { id: 'sv3-2', campos: { rarity: 'Rare' } }] })
check('una de nadie, sí, y a la vez se corrige otra', r.borradas === 1 && q(`select rarity from tcg_cards where id = 'sv3-2'`).out === 'Rare', JSON.stringify(r))
check('una persona no puede guardar', /Solo el admin/.test(guardar('sv3', { cartas: [] }, 'WEST', como(ANE)).error || ''))
check('ni llamar a la función de dentro, ni sin cuenta', !q(`${como(ADM)} select catalogo_poner_versiones('sv3-1', 'WEST', '[]')`).ok && !q(`${anon} select catalogo_guardar_mesa('sv3', 'WEST', '{}')`).ok)
const t0 = Date.now()
r = guardar('gordo', { set: { crear: true, campos: { name: 'Gordo' } }, cartas: Array.from({ length: 300 }, (_, i) => ({ id: `mano-gordo-${i + 1}`, nueva: true, campos: { local_id: String(i + 1), name: `Carta ${i + 1}` }, versiones: E('Normal', 'Reverse Holo') })) })
check(`300 cartas con dos versiones, en ${Date.now() - t0} ms`, r.nuevas === 300 && Date.now() - t0 < 5000, JSON.stringify(r).slice(0, 200))

console.log(fails ? `\n❌ ${fails} FALLAN` : '\n✅ TODO BIEN')
process.exit(fails ? 1 : 0)
