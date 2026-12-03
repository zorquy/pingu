// Tanda 1531 — La ficha de otra persona en UNA consulta (B de la propuesta
// «PokeDoc como una app»): `ficha_de_persona` trae el perfil, la reputación y
// lo que da y busca, contados como la web. Contra PostgreSQL con el esquema de
// hoy entero (supabase-esquema-actual.sql), y en el navegador: la tarjeta de
// Cambios sale con la ficha, sin pedir la reputación aparte, y la página no
// salta la primera vez.
import { readFileSync } from 'node:fs'
import { spawnSync } from 'node:child_process'
import { chromium, devices } from '/opt/node22/lib/node_modules/playwright/index.mjs'
import { sembrar, BASE } from './fixtures-app.mjs'
const RAIZ = process.env.PD_RAIZ || '/home/user/pingu'
let fails = 0
const check = (l, ok, extra = '') => {
  if (!ok) fails++
  console.log(`${ok ? '  ok ' : '  FALLA '} ${l}${extra ? ' — ' + String(extra).slice(0, 300) : ''}`)
}

console.log('── 1. La función, contra PostgreSQL ──')
{
  const PG = ['-h', '/var/tmp', '-p', '5433', '-U', 'postgres', '-X', '-q']
  const BD = 'prueba1531'
  const q = (sql, db = BD) => spawnSync('psql', [...PG, '-d', db, '-At', '-c', sql], { encoding: 'utf8' })
  const f = (sql) => spawnSync('psql', [...PG, '-d', BD, '-v', 'ON_ERROR_STOP=1'], { encoding: 'utf8', input: sql })
  const hay = q('select 1', 'postgres')
  check('hay un PostgreSQL en /var/tmp:5433 (si no: pg_ctl -D /var/tmp/pg364 -o "-p 5433 -k /var/tmp" start)', hay.status === 0, hay.stderr)
  if (hay.status === 0) {
    q(`drop database if exists ${BD}`, 'postgres'); q(`create database ${BD}`, 'postgres')
    // Lo justo de Supabase delante, y sus permisos por defecto sobre las tablas.
    f(`create extension if not exists unaccent; create extension if not exists pg_trgm; create extension if not exists pgcrypto;
do $$ begin create role anon; exception when duplicate_object then null; end $$;
do $$ begin create role authenticated; exception when duplicate_object then null; end $$;
do $$ begin create role service_role; exception when duplicate_object then null; end $$;
create schema if not exists auth;
create table if not exists auth.users (id uuid primary key, email text, raw_user_meta_data jsonb, created_at timestamptz default now(), email_confirmed_at timestamptz, last_sign_in_at timestamptz);
create or replace function auth.uid() returns uuid language sql stable as $f$ select nullif(current_setting('prueba.uid', true), '')::uuid $f$;
create or replace function auth.role() returns text language sql stable as $f$ select 'authenticated' $f$;
create or replace function auth.jwt() returns jsonb language sql stable as $f$ select '{}'::jsonb $f$;`)
    spawnSync('psql', [...PG, '-d', BD, '-f', `${RAIZ}/supabase-esquema-actual.sql`], { encoding: 'utf8' })
    f('grant usage on schema public to anon, authenticated; grant select on all tables in schema public to anon, authenticated;')
    const texto = readFileSync(`${RAIZ}/supabase-migration-1531-ficha-de-persona.sql`, 'utf8')
    const sentencias = texto.replace(/^--[^\n]*$/gm, '').split(/\$\$;|;\s*$/m)
    // como el SQL Editor (631): sentencia a sentencia, cada una en su conexión, y dos veces
    const cuerpo = texto.replace(/^--[^\n]*$/gm, '').replace(/notify pgrst[^;]*;/, '')
    const partes = [cuerpo.slice(0, cuerpo.indexOf('$$;') + 3), ...cuerpo.slice(cuerpo.indexOf('$$;') + 3).split(';').map((s) => s.trim()).filter(Boolean).map((s) => s + ';')]
    let mal = ''
    for (let vez = 0; vez < 2; vez++) for (const s of partes) { const r = f(s); if (r.status) mal ||= r.stderr }
    check('la migración entra sentencia a sentencia, y dos veces', !mal && sentencias.length > 1, mal)
    check('  …sin palabras que confundan al SQL Editor (into, comillas en comentarios)', !/\binto\b/i.test(texto) && !/^--.*['"]/m.test(texto))
    const r = f(`insert into auth.users (id, email) values ('00000000-0000-0000-0000-0000000000a1','a@x'), ('00000000-0000-0000-0000-0000000000b2','b@x'), ('00000000-0000-0000-0000-0000000000c3','c@x');
insert into user_profiles (id, username, display_name) values ('00000000-0000-0000-0000-0000000000a1','Ash_K','Ash') on conflict (id) do update set username = excluded.username;
insert into user_profiles (id, username) values ('00000000-0000-0000-0000-0000000000b2','AshxK') on conflict (id) do update set username = excluded.username;
insert into user_profiles (id, username, is_banned) values ('00000000-0000-0000-0000-0000000000c3','Vetado', true) on conflict (id) do update set username = excluded.username, is_banned = true;
insert into tcg_sets (id, name) values ('sv08','Surging Sparks') on conflict do nothing;
insert into tcg_cards (id, set_id, local_id, name) values ('sv08-1','sv08','1','Exeggcute'),('sv08-2','sv08','2','Exeggutor'),('sv08-3','sv08','3','Durant') on conflict do nothing;
insert into user_wants (user_id, card_id, idioma) values ('00000000-0000-0000-0000-0000000000a1','sv08-1','es'),('00000000-0000-0000-0000-0000000000a1','sv08-1','en'),('00000000-0000-0000-0000-0000000000a1','sv08-2',null);
insert into user_collection (user_id, card_id, cantidad, cambio) values ('00000000-0000-0000-0000-0000000000a1','sv08-3',2,1), ('00000000-0000-0000-0000-0000000000a1','sv08-3',1,1), ('00000000-0000-0000-0000-0000000000c3','sv08-1',3,2);
insert into user_collection (user_id, card_id, market, cantidad, cambio) values ('00000000-0000-0000-0000-0000000000a1','sv08-3','JP',1,1);`)
    check('el andamio: el esquema de hoy y unas filas', r.status === 0, r.stderr)
    const una = (u, rol = 'anon') => q(`set role ${rol}; select coalesce(ficha_de_persona('${u}')::text, 'NULL')`).stdout.trim()
    const ash = JSON.parse(una('ash_k') || 'null')
    check('la persona, por su nombre sin mayúsculas', ash?.perfil?.username === 'Ash_K' && JSON.parse(una('ASH_K')).perfil.id === ash.perfil.id, una('ASH_K').slice(0, 120))
    check('  …con el perfil entero (lo que la página pinta)', ash && 'display_name' in ash.perfil && 'avatar_url' in ash.perfil)
    check('lo que da, como la web: cartas distintas por carta Y catálogo (la misma en JP cuenta aparte)', ash?.da === 2, JSON.stringify(ash?.da))
    check('lo que busca: cartas distintas (dos idiomas de una carta son una)', ash?.busca === 2, JSON.stringify(ash?.busca))
    check('  …y su reputación, la de reputacion_de', ash?.rep && 'hechos' in ash.rep && Number(ash.rep.hechos) === 0, JSON.stringify(ash?.rep))
    check('el guion bajo NO es comodín (no trae a «AshxK»)', JSON.parse(una('ashxk')).perfil.username === 'AshxK' && ash.perfil.username === 'Ash_K')
    check('sin persona: null (la página dice «no encontrado»)', una('nadie') === 'NULL' && una('ash%') === 'NULL')
    check('de alguien vetado no da nada (la regla de intercambios_de_persona)', JSON.parse(una('vetado')).da === 0)
    check('con cuenta, lo mismo', JSON.parse(una('ash_k', 'authenticated')).da === 2)
    q(`drop database if exists ${BD}`, 'postgres')
  }
}

console.log('\n── 2. En el navegador ──')
const b = await chromium.launch()
async function abrir(extra = {}) {
  const ctx = await b.newContext({ ...devices['iPhone 13'], locale: 'es-ES', serviceWorkers: 'block' })
  await ctx.addInitScript(sembrar, 'user-1')
  await ctx.addInitScript((x) => {
    const s = new Proxy({}, { get: () => 500 }); window.__FAKE_RETRASO__ = s; window.__RPC_RETRASO__ = s
    Object.assign(window, x)
    try { localStorage.setItem('pokedoc-instalar-no', String(Date.now())); localStorage.setItem('sb-prueba-auth-token', JSON.stringify({ user: { id: 'user-1' } })) } catch {}
    window.__cls = 0
    new PerformanceObserver((l) => { for (const e of l.getEntries()) if (!e.hadRecentInput) window.__cls += e.value }).observe({ type: 'layout-shift', buffered: true })
  }, extra)
  await ctx.route(/assets\.tcgdex\.net|images\.tcggo\.com|r2\.limitlesstcg|raw\.githubusercontent|api\.tcgdex\.net/, (r) => setTimeout(() => r.fulfill({ status: 200, contentType: 'image/svg+xml', body: '<svg xmlns="http://www.w3.org/2000/svg" width="600" height="825"/>' }).catch(() => {}), 500))
  await ctx.route(/\/\.netlify\/functions\//, (r) => setTimeout(() => r.fulfill({ status: 404, contentType: 'application/json', body: '{}' }).catch(() => {}), 500))
  const p = await ctx.newPage()
  const errores = []
  p.on('pageerror', (e) => errores.push(e.message))
  await p.goto(`${BASE}/usuario?u=Ash`, { waitUntil: 'domcontentloaded' })
  await p.waitForTimeout(6000)
  return { ctx, p, errores }
}
{
  const { ctx, p, errores } = await abrir()
  const r = await p.evaluate(() => ({ cls: window.__cls, nombre: document.querySelector('#heroInfo h1')?.textContent, tarjeta: document.getElementById('perfilTrueque').textContent.replace(/\s+/g, ' ').trim().slice(0, 80) }))
  const pedidas = await p.evaluate(async () => (await import('/js/supabase.js')).__RPCS__?.map((x) => x.nombre) || null).catch(() => null)
  check('la persona sale con su tarjeta de Cambios', r.nombre === 'Ash' && /Cambios/.test(r.tarjeta), JSON.stringify(r))
  check(`la primera vez no salta (CLS ${r.cls.toFixed(3)} < 0,1; con la 1526 eran 0,103)`, r.cls < 0.1)
  if (pedidas) check('  …con la ficha de una vez', pedidas.includes('ficha_de_persona'), pedidas.join(', '))
  check('sin errores', !errores.length, errores.join(' | '))
  await ctx.close()
}
{
  const { ctx, p, errores } = await abrir({ __SIN_1531__: true })
  const r = await p.evaluate(() => ({ nombre: document.querySelector('#heroInfo h1')?.textContent, tarjeta: document.getElementById('perfilTrueque').textContent.trim().length > 0 }))
  check('sin la migración, como antes: la persona y su tarjeta', r.nombre === 'Ash' && r.tarjeta, JSON.stringify(r))
  check('  …sin errores', !errores.length, errores.join(' | '))
  await ctx.close()
}
await b.close()
console.log(fails ? `\n${fails} FALLAN` : '\nTodo bien')
process.exit(fails ? 1 : 0)
