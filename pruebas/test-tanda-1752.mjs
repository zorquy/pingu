// Tanda 1752 — Las cuatro Trainer Gallery repetidas (`X.5tg` y `Xtg`) se funden en
// la nueva, contra PostgreSQL con el esquema de hoy: lo de la gente pasa entero y
// ninguna pasada puede volver a crear la vieja.
import { readFileSync } from 'node:fs'
import { spawnSync } from 'node:child_process'
const RAIZ = process.env.PD_RAIZ || '/home/user/pingu'
let fails = 0
const check = (l, ok, extra = '') => {
  if (!ok) fails++
  console.log(`${ok ? '  ok ' : '  FALLA '} ${l}${!ok && extra ? ' — ' + String(extra).slice(0, 400) : ''}`)
}
const PG = ['-h', '/var/tmp', '-p', '5433', '-U', 'postgres', '-X', '-q']
const BD = 'prueba1752'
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
const texto = readFileSync(`${RAIZ}/supabase-migration-1752-trainer-gallery-repetidas.sql`, 'utf8')

const [ANE, TI, LEO] = ['c1', 'b1', 'd1'].map((x) => `00000000-0000-0000-0000-0000000000${x}`)
const HOLO = '{"holo":true,"normal":false,"reverse":false}'
const d = f(`insert into auth.users (id) values ('${ANE}'), ('${TI}'), ('${LEO}') on conflict do nothing;
insert into user_profiles (id, username, display_name) values ('${ANE}', 'ane', 'Ane'), ('${TI}', 'ryu', 'Ryu'), ('${LEO}', 'leo', 'Leo') on conflict (id) do update set username = excluded.username;
set session_replication_role = replica;
insert into tcg_sets (id, market, name, card_count_total) select 'swsh' || n || x, 'WEST', 'TG ' || n, 30 from generate_series(9, 12) n, unnest(array['tg', '.5tg']) x;
insert into tcg_sets (id, market, name) values ('swsh12', 'WEST', 'Silver Tempest');
insert into tcg_cards (id, market, set_id, local_id, name, regulation_mark, description, variants)
  select 'swsh' || n || x || '-TG' || lpad(k::text, 2, '0'), 'WEST', 'swsh' || n || x, 'TG' || lpad(k::text, 2, '0'), 'Carta ' || k,
         case when x = 'tg' then 'D' else 'F' end, case when x = 'tg' then null else 'Texto ' || k end, case when x = 'tg' then '${HOLO}'::jsonb end
    from generate_series(9, 12) n, unnest(array['tg', '.5tg']) x, generate_series(1, 30) k;
insert into user_collection (user_id, card_id, market, idioma, estado, variante, cantidad) values
  ('${ANE}', 'swsh12.5tg-TG20', 'WEST', 'es', 'NM', 'normal', 2), ('${ANE}', 'swsh12tg-TG01', 'WEST', 'es', 'NM', 'holo', 1), ('${LEO}', 'swsh9.5tg-TG01', 'WEST', 'en', 'EX', 'reverse', 1);
insert into user_wants (user_id, card_id, idioma, variante) values
  ('${ANE}', 'swsh12.5tg-TG05', 'es', 'normal'), ('${ANE}', 'swsh12.5tg-TG05', 'es', 'holo'), ('${ANE}', 'swsh12.5tg-TG06', null, null), ('${ANE}', 'swsh12tg-TG06', null, null), ('${LEO}', 'swsh10.5tg-TG02', 'en', null);
insert into user_albums (user_id, nombre, cartas, tipo, set_id, portada) values
  ('${ANE}', 'Mezcla', '[{"id":"swsh12.5tg-TG20"},{"id":"swsh12tg-TG01"},{"id":"base1-4"}]', 'binder', null, 'swsh12.5tg-TG20'), ('${LEO}', 'TG', '[]', 'set', 'swsh9.5tg', null);
insert into user_decks (user_id, name, cards, cover_card) values ('${ANE}', 'Rayo', '[{"id":"swsh12.5tg-TG20","n":2}]', 'swsh12.5tg-TG20');
insert into collection_favorite_sets (user_id, set_id) values ('${ANE}', 'swsh12.5tg'), ('${ANE}', 'swsh12tg'), ('${LEO}', 'swsh9.5tg');
insert into user_showcase (user_id, posicion, card_id) values ('${ANE}', 1, 'swsh11.5tg-TG03');
insert into user_price_alerts (user_id, card_id, market, idioma, tipo, umbral) values ('${ANE}', 'swsh12.5tg-TG20', 'WEST', 'es', 'baja', 50);
insert into tienda_stock (tienda_id, card_id, market, variante, unidades, precio) values ('${TI}', 'swsh10.5tg-TG02', 'WEST', 'normal', 3, 12);
insert into tienda_avisos (tienda_id, card_id, user_id) values ('${TI}', 'swsh10.5tg-TG02', '${ANE}'), ('${TI}', 'swsh10tg-TG02', '${ANE}');
insert into tcg_card_prices (card_id, cm_low) values ('swsh12.5tg-TG20', 140), ('swsh12tg-TG20', 146), ('swsh12.5tg-TG21', 7);
insert into tcg_card_history (card_id, dia, cm_low) values ('swsh12.5tg-TG20', '2026-08-10', 120), ('swsh12.5tg-TG20', '2026-12-01', 139), ('swsh12tg-TG20', '2026-12-01', 146);
insert into tcg_card_versions (tcggo_id, market, card_id, set_id, etiqueta) values (1, 'WEST', 'swsh12.5tg-TG04', 'swsh12.5tg', 'Standard'), (2, 'WEST', 'swsh12.5tg-TG05', 'swsh12.5tg', 'Standard'), (3, 'WEST', 'swsh12tg-TG05', 'swsh12tg', 'Standard');`)
check('los datos entran', !d.status, d.stderr)
let mal = ''
for (let vez = 0; vez < 2; vez++) for (const s of sentencias(texto)) { const r = f(s); if (r.status) mal ||= `${s.slice(0, 90)} → ${r.stderr}` }
check('entra sentencia a sentencia, y otra vez encima', !mal, mal)
check('sin tablas temporales', !/create\s+temp/i.test(texto))


const uno = (sql) => q(sql).out
console.log('── No queda ninguna repetida ──')
check('se van las cuatro y quedan 120 cartas', uno("select (select count(*) from tcg_sets where id like '%.5tg') || '/' || (select count(*) from tcg_cards where set_id like 'swsh%tg')") === '0/120', uno("select count(*) from tcg_cards"))
check('la que se queda gana la letra y el texto', uno("select regulation_mark || description from tcg_cards where id = 'swsh12tg-TG20'") === 'FTexto 20')
q("insert into tcg_sets (id, market, name) values ('swsh12.5tg', 'WEST', 'Otra vez') on conflict (id, market) do update set name = excluded.name")
q("insert into tcg_cards (id, market, set_id, local_id, name) values ('swsh12.5tg-TG20', 'WEST', 'swsh12.5tg', 'TG20', 'Otra vez') on conflict (id, market) do update set name = excluded.name")
check('una pasada no la puede volver a crear', uno("select (select count(*) from tcg_sets where id = 'swsh12.5tg') + (select count(*) from tcg_cards where id = 'swsh12.5tg-TG20')") === '0')
console.log('── Lo de la gente ──')
check('las copias pasan, y la «Normal» que no existe es la Holo', uno("select string_agg(card_id || ' ' || variante || ' ' || cantidad, ', ' order by card_id) from user_collection") === 'swsh12tg-TG01 holo 1, swsh12tg-TG20 holo 2, swsh9tg-TG01 reverse 1', uno("select string_agg(card_id || ' ' || variante || ' ' || cantidad, ', ' order by card_id) from user_collection"))
check('los deseos repetidos se quedan en uno', uno("select string_agg(card_id || ' ' || coalesce(variante, '-'), ', ' order by card_id) from user_wants") === 'swsh10tg-TG02 -, swsh12tg-TG05 holo, swsh12tg-TG06 -', uno("select string_agg(card_id || ' ' || coalesce(variante, '-'), ', ' order by card_id) from user_wants"))
check('los álbumes', uno("select cartas->0->>'id' || ' ' || (cartas->1->>'id') || ' ' || (cartas->2->>'id') || ' ' || portada from user_albums where nombre = 'Mezcla'") === 'swsh12tg-TG20 swsh12tg-TG01 base1-4 swsh12tg-TG20' && uno("select set_id from user_albums where nombre = 'TG'") === 'swsh9tg')
check('los mazos', uno("select cards->0->>'id' || ' ' || cover_card from user_decks") === 'swsh12tg-TG20 swsh12tg-TG20')
check('favoritas, vitrina y avisos', uno("select (select string_agg(set_id, ',' order by set_id) from collection_favorite_sets) || '|' || (select card_id from user_showcase) || '|' || (select card_id from user_price_alerts)") === 'swsh12tg,swsh9tg|swsh11tg-TG03|swsh12tg-TG20')
check('el stock y sus avisos', uno("select (select card_id || variante || unidades from tienda_stock) || '|' || (select count(*) || max(card_id) from tienda_avisos)") === 'swsh10tg-TG02holo3|1swsh10tg-TG02')
console.log('── Precios y versiones ──')
check('el precio es el de la nueva, y el que faltaba pasa', uno("select string_agg(card_id || ' ' || cm_low, ', ' order by card_id) from tcg_card_prices") === 'swsh12tg-TG20 146.00, swsh12tg-TG21 7.00')
check('la gráfica gana los días de antes', uno("select string_agg(card_id || ' ' || dia || ' ' || cm_low, ', ' order by dia) from tcg_card_history") === 'swsh12tg-TG20 2026-08-10 120.00, swsh12tg-TG20 2026-12-01 146.00')
check('las versiones, sin repetir', uno("select string_agg(card_id || tcggo_id, ',' order by card_id) from tcg_card_versions") === 'swsh12tg-TG042,swsh12tg-TG053'.replace('042', '041'), uno("select string_agg(card_id || tcggo_id, ',' order by card_id) from tcg_card_versions"))
console.log('── Las apps ya instaladas ──')
const z = f(`insert into user_collection (user_id, card_id, idioma, variante) values ('${LEO}', 'swsh12.5tg-TG07', 'es', 'normal'); insert into user_wants (user_id, card_id) values ('${LEO}', 'swsh12.5tg-TG08');`)
check('lo que apunta el escáner viejo entra con el código nuevo', !z.status && uno(`select (select card_id || variante from user_collection where card_id like '%TG07') || (select card_id from user_wants where card_id like '%TG08')`) === 'swsh12tg-TG07holoswsh12tg-TG08', z.stderr)
check('nadie de fuera puede fundir', uno("select has_function_privilege('authenticated', 'catalogo_fundir_codigos(text,text,text)', 'execute')") === 'f')
console.log('── Los códigos viejos, en la web y en la app ──')
const R = await import(`${RAIZ}/js/carta-ruta.js`)
check('un enlace viejo abre la de hoy', R.candidatosDeRuta('/carta/rayquaza-vmax-swsh12.5tg-TG20')[0] === 'swsh12tg-TG20' && R.codigoDeHoy('swsh12.5gg-GG01') === 'swsh12.5gg-GG01')
const E = await import(`${RAIZ}/app-movil/src/base/escaner-decidir.js`)
const fila = (id) => [id, 'WEST', id.split('-')[0], 'TG20', 'Rayquaza VMAX', 'Rayquaza VMAX', '', '30', 'SIT', 'Silver Tempest Trainer Gallery'].join('\t')
const m = E.mirador({ idioma: 'es' })
m.visto({ serie: 1, hay: true, vistas: 3, parecidas: [{ fila: fila('swsh12.5tg-TG20'), parecido: 0.93 }, { fila: fila('swsh12tg-TG20'), parecido: 0.93 }, { fila: fila('swsh7-111'), parecido: 0.6 }] })
const j = m.juzgar()
check('el escáner la da por segura, con el código de hoy', j.segura && j.carta.id === 'swsh12tg-TG20' && j.otras.length === 0, JSON.stringify([j.segura, j.carta?.id, j.otras.map((x) => x.id)]))
console.log(fails ? `\n❌ ${fails} fallos` : '\n✅ Tanda 1752: todo bien')
process.exit(fails ? 1 : 0)
