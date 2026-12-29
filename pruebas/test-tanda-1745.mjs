// Tanda 1745 — Los álbumes de una tienda, contra PostgreSQL con el esquema de hoy.
import { readFileSync } from 'node:fs'
import { spawnSync } from 'node:child_process'
const RAIZ = process.env.PD_RAIZ || '/home/user/pingu'
let fails = 0
const check = (l, ok, extra = '') => {
  if (!ok) fails++
  console.log(`${ok ? '  ok ' : '  FALLA '} ${l}${!ok && extra ? ' — ' + String(extra).slice(0, 400) : ''}`)
}
const PG = ['-h', '/var/tmp', '-p', '5433', '-U', 'postgres', '-X', '-q']
const BD = 'prueba1745'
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
const texto = readFileSync(`${RAIZ}/supabase-migration-1745-albumes-de-tienda.sql`, 'utf8')
let mal = ''
for (let vez = 0; vez < 2; vez++) for (const s of sentencias(texto)) { const r = f(s); if (r.status) mal ||= `${s.slice(0, 90)} → ${r.stderr}` }
check('entra sentencia a sentencia, y otra vez encima', !mal, mal)
check('sin tablas temporales', !/create\s+temp/i.test(texto))

const [T, O, ANE] = ['b1', 'b2', 'c1'].map((x) => `00000000-0000-0000-0000-0000000000${x}`)
const S = (n) => `00000000-0000-0000-0000-00000000a0${String(n).padStart(2, '0')}`
const d = f(`insert into auth.users (id) values ('${T}'), ('${O}'), ('${ANE}') on conflict do nothing;
insert into user_profiles (id, username, display_name) values ('${T}', 'ryu', 'RyuCards'), ('${O}', 'otra', 'Otra'), ('${ANE}', 'ane', 'Ane') on conflict (id) do update set username = excluded.username;
set session_replication_role = replica;
update user_profiles set tipo = 'tienda' where id in ('${T}', '${O}');
insert into tiendas (user_id, precio_visible) values ('${T}', true), ('${O}', true) on conflict (user_id) do update set precio_visible = true;
insert into tcg_sets (id, market, name) values ('sv3', 'WEST', 'Obsidian Flames') on conflict do nothing;
insert into tcg_cards (id, market, set_id, local_id, name, name_es) select 'sv3-' || n, 'WEST', 'sv3', n::text, 'Carta ' || n, 'Carta ' || n from generate_series(1, 30) n;
insert into tcg_products (id, name) values (77, 'ETB') on conflict do nothing;
insert into tienda_stock (id, tienda_id, card_id, market, idioma, estado, unidades, coste, precio, visible, ubicacion)
  select ('00000000-0000-0000-0000-00000000a0' || lpad(n::text, 2, '0'))::uuid, '${T}', 'sv3-' || n, 'WEST', 'es', 'NM', case when n = 2 then 3 else 1 end, 1, n, n <> 5, case when n between 20 and 24 then 'Carpeta A' end from generate_series(1, 25) n;
insert into tienda_stock (id, tienda_id, product_id, market, idioma, estado, unidades, precio) values ('${S(40)}', '${T}', 77, 'WEST', 'es', 'sellado', 1, 50);
insert into tienda_stock (id, tienda_id, card_id, market, idioma, estado, unidades, precio) values ('${S(50)}', '${O}', 'sv3-1', 'WEST', 'es', 'NM', 1, 5);
insert into user_wants (user_id, card_id) values ('${ANE}', 'sv3-3');`)
check('los datos de la prueba entran', d.status === 0, d.stderr)
const como = (u) => `set prueba.uid = '${u}'; set role authenticated;`
const anon = `set prueba.uid = ''; set role anon;`
const js = (u, sql) => { const x = q(`${u} select ${sql}`); if (!x.ok) return { error: x.err }; try { return JSON.parse(x.out || 'null') } catch { return { error: x.out } } }
const arr = (...n) => `array[${n.map((x) => `'${S(x)}'`).join(',')}]::uuid[]`
const pos = (al) => q(`select string_agg(posicion || ':' || right(stock_id::text, 2), ' ' order by posicion) from tienda_album_huecos where album_id = '${al}'`).out
const crear = (u, n, r = '3x3', p = 2) => q(`${como(u)} insert into tienda_albumes (nombre, rejilla, paginas) values ('${n}', '${r}', ${p}) returning id`)
const vender = (n, u = 1) => js(como(T), `tienda_vender('[{"stock_id":"${S(n)}","unidades":${u},"precio":${n}}]'::jsonb, 'mostrador', 'efectivo')`)

console.log('── Crear y llenar ──')
const A = crear(T, 'Vintage').out
check('una tienda crea su álbum', /^[0-9a-f-]{36}$/.test(A), A)
check('una persona no crea álbumes de tienda', !crear(ANE, 'Mío').ok)
check('una medida que no hay, no', !crear(T, 'x', '9x9').ok)
let r = js(como(T), `tienda_album_meter('${A}', ${arr(3, 1, 2)})`)
check('entran en el orden en que llegan', r.metidas === 3 && r.primera === 0 && pos(A) === '0:03 1:01 2:02', JSON.stringify(r) + pos(A))
check('un sellado no va a un álbum', !!js(como(T), `tienda_album_meter('${A}', ${arr(40)})`).error)
check('una de otra tienda tampoco', !!js(como(T), `tienda_album_meter('${A}', ${arr(50)})`).error)
check('otra tienda no mete en el mío', !!js(como(O), `tienda_album_meter('${A}', ${arr(50)})`).error)
r = js(como(T), `tienda_album_meter('${A}', ${arr(4)}, true)`)
check('desde una página nueva', r.primera === 9 && pos(A).endsWith('9:04'), pos(A))
r = js(como(T), `tienda_album_meter('${A}', ${arr(6, 7)}, false, array[12, 30])`)
check('cada una a su hueco, y el álbum crece hasta esa página', r.paginas === 4 && /12:06 30:07/.test(pos(A)), JSON.stringify(r))
check('un hueco ocupado, no', /ya tiene una carta/.test(js(como(T), `tienda_album_meter('${A}', ${arr(8)}, false, array[0])`).error || ''))
check('  …y no se pierde nada', pos(A).startsWith('0:03'))
r = js(como(T), `tienda_album_meter('${A}', ${arr(8)})`)
check('los huecos libres se llenan de delante a atrás', r.primera === 3, JSON.stringify(r))
check('mover a un hueco vacío', js(como(T), `to_jsonb(tienda_album_mover('${A}', 3, 5))`) === true && /5:08/.test(pos(A)))
check('  …y a uno ocupado: se intercambian', js(como(T), `to_jsonb(tienda_album_mover('${A}', 0, 1))`) === true && pos(A).startsWith('0:01 1:03'), pos(A))
check('  …fuera del álbum, no', !!js(como(T), `to_jsonb(tienda_album_mover('${A}', 0, 900))`).error)
check('otra tienda no mueve las mías', !!js(como(O), `to_jsonb(tienda_album_mover('${A}', 0, 1))`).error)

console.log('── Vender y deshacer ──')
const v1 = vender(1); if (v1.error) console.log(v1.error)
let ab = js(como(T), `tienda_album_abrir('${A}')`)
let h0 = ab.huecos.find((h) => h.posicion === 0)
check('vendida: el hueco se queda vacío y recuerda cuándo y a cuánto', h0.unidades === 0 && Number(h0.vendida?.precio) === 1 && !!h0.vendida.el, JSON.stringify(h0))
check('  …y las demás no se mueven', pos(A).startsWith('0:01 1:03 2:02 5:08'))
check('quien vende sabe dónde ir a sacarla', js(como(T), `tienda_album_sitios(${arr(1)})`)[0]?.posicion === 0)
check('quien lo hojea ve «Vendida» hoy, sin precio', (() => { const x = js(anon, `tienda_album_ver('${A}')`).huecos.find((h) => h.posicion === 0); return x?.pasa === 'vendida' && !('precio' in x) })())
q(`update tienda_ventas set vendida_el = now() - interval '2 days' where stock_id = '${S(1)}'`)
check('  …y al día siguiente, un hueco vacío', !js(anon, `tienda_album_ver('${A}')`).huecos.some((h) => h.posicion === 0))
js(como(T), `tienda_deshacer_venta('${v1.ticket}')`)
ab = js(como(T), `tienda_album_abrir('${A}')`)
check('deshacer la venta: vuelve a su hueco', ab.huecos.find((h) => h.posicion === 0)?.unidades === 1 && !ab.huecos.find((h) => h.posicion === 0)?.vendida)
vender(2)
check('de tres copias quedan dos y el hueco sigue ocupado', js(como(T), `tienda_album_abrir('${A}')`).huecos.find((h) => h.posicion === 2)?.unidades === 2)
vender(3)
r = js(como(T), `tienda_album_meter('${A}', ${arr(9)})`)
check('el hueco de una vendida se puede volver a usar', r.primera === 1 && /1:09/.test(pos(A)), pos(A))
js(como(T), `tienda_apartar('${S(4)}', 1, 'Ane', now() + interval '3 days')`)
ab = js(como(T), `tienda_album_abrir('${A}')`)
check('reservada: sigue en su hueco', ab.huecos.find((h) => h.posicion === 9)?.reservadas === 1 && !ab.huecos.find((h) => h.posicion === 9)?.vendida)
check('  …y quien mira ve «Reservada»', js(anon, `tienda_album_ver('${A}')`).huecos.find((h) => h.posicion === 9)?.pasa === 'reservada')
check('  …y ese hueco no se pisa', /ya tiene/.test(js(como(T), `tienda_album_meter('${A}', ${arr(10)}, false, array[9])`).error || ''))

console.log('── Lo que ve la gente ──')
js(como(T), `tienda_album_meter('${A}', ${arr(5, 3)})`)
q(`update tienda_stock set unidades = 1 where id = '${S(3)}'`)
let ver = js(como(ANE), `tienda_album_ver('${A}')`)
check('la que no se enseña no sale', !ver.huecos.some((h) => h.card_id === 'sv3-5'))
check('la que busca, marcada', ver.de_tu_lista === 1 && ver.huecos.find((h) => h.card_id === 'sv3-3')?.de_tu_lista === true)
check('nunca el coste ni el «Dónde está»', !/coste|ubicacion/.test(JSON.stringify(ver)))
q(`update tiendas set precio_visible = false where user_id = '${T}'`)
check('sin precios si la tienda no los enseña', js(anon, `tienda_album_ver('${A}')`).huecos.every((h) => h.precio == null))
q(`update tiendas set precio_visible = true where user_id = '${T}'`)
check('sale en el escaparate, con cuatro cartas de muestra', (() => { const x = js(anon, `tienda_albumes_publicos('${T}')`); return x.length === 1 && x[0].muestra.length === 4 && x[0].cartas >= 5 })())
q(`update tienda_albumes set visible = false where id = '${A}'`)
check('uno que no se enseña, solo lo abre la tienda', js(anon, `tienda_album_ver('${A}')`) === null && js(anon, `tienda_albumes_publicos('${T}')`).length === 0 && js(como(T), `tienda_album_ver('${A}')`)?.id === A)
check('nadie lee las tablas a pelo', !q(`${anon} select * from tienda_albumes`).ok && q(`${como(ANE)} select count(*) from tienda_albumes`).out === '0' && q(`${como(O)} select count(*) from tienda_album_huecos`).out === '0')
check('la lista y el álbum por dentro, solo la tienda', !!js(como(ANE), 'tienda_albumes_lista()').error && js(como(O), `tienda_album_abrir('${A}')`) === null)

console.log('── La estantería ──')
const li = js(como(T), 'tienda_albumes_lista()')
check('cada álbum con sus cartas, lo vendido y su valor', li.albumes.length === 1 && li.albumes[0].cartas > 5 && Number(li.albumes[0].valor) > 0 && li.albumes[0].muestra.length === 4, JSON.stringify(li).slice(0, 300))
check('«Carpeta A» se puede convertir en álbum', li.sitios[0]?.sitio === 'Carpeta A' && li.sitios[0].cartas === 5)
let ca = js(como(T), "tienda_album_candidatas(null, false, 'numero')")
check('para meter salen las que no están en ninguno, por número', ca.filas.every((x) => !x.album) && ca.filas[0].numero === '10' && ca.total === li.sueltas, `${ca.total} ${li.sueltas} ${ca.filas[0].numero}`)
check('  …se busca por nombre o por «Dónde está»', js(como(T), "tienda_album_candidatas('carpeta a')").total === 5 && js(como(T), "tienda_album_candidatas('25')").filas[0]?.numero === '25')
check('  …y con todas, dice en cuál está', js(como(T), 'tienda_album_candidatas(null, true)').filas.some((x) => x.album === 'Vintage'))
check('borrar el álbum no toca el stock', q(`${como(T)} delete from tienda_albumes where id = '${A}' returning 1`).ok && q('select count(*) from tienda_album_huecos').out === '0' && q(`select count(*) from tienda_stock where tienda_id = '${T}'`).out === '26')
q(`drop database if exists ${BD}`, 'postgres')
console.log(fails ? `\n${fails} FALLOS` : '\nTODO BIEN')
process.exit(fails ? 1 : 0)
