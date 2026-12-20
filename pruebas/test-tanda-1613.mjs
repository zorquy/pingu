// Tanda 1613 — una carta siempre en su pop-up (también desde la lupa) y la
// búsqueda parecida (buscar_cartas_parecidas: erratas, palabras de más, «delta»).
import { spawnSync } from 'node:child_process'
import { chromium, contexto, BASE } from './fixtures-app.mjs'
const REPO = process.env.PD_RAIZ || '/home/user/pingu'
let fails = 0
const check = (l, ok, extra = '') => { if (!ok) fails++; console.log(`${ok ? '  ok ' : '  FALLA '} ${l}${extra ? ' — ' + String(extra).slice(0, 300) : ''}`) }

console.log('── la migración, contra PostgreSQL ──')
const PG = ['-h', '/var/tmp', '-p', '5433', '-U', 'postgres', '-v', 'ON_ERROR_STOP=1', '-q']
const psql = (args) => spawnSync('psql', [...PG, ...args], { encoding: 'utf8', timeout: 60000 })
const BD = 'prueba_1613'
if (psql(['-c', 'select 1']).status === 0) {
  psql(['-c', `drop database if exists ${BD}`]); psql(['-c', `create database ${BD}`])
  const r = psql(['-d', BD, '-c', `create extension unaccent;
    create or replace function public.immutable_unaccent(text) returns text language sql immutable strict parallel safe as $_$ select public.unaccent('public.unaccent', $1) $_$;
    do $$ begin create role anon; exception when duplicate_object then null; end $$;
    do $$ begin create role authenticated; exception when duplicate_object then null; end $$;
    create table tcg_cards (id text primary key, set_id text, name text, name_es text, name_en text, market text default 'WEST',
      name_search text generated always as (public.immutable_unaccent(lower(coalesce(name,'') || ' ' || coalesce(name_es,'') || ' ' || coalesce(name_en,'')))) stored);
    grant usage on schema public to anon, authenticated; grant select on tcg_cards to anon, authenticated;
    insert into tcg_cards (id, set_id, name, market) values ('ex11-97','ex11','Rayquaza δ','WEST'),('ex16-1','ex16','Rayquaza','WEST'),('sv7-1','sv7','Rayquaza ex','WEST'),
      ('ex11-5','ex11','Pikachu δ','WEST'),('base1-58','base1','Pikachu','WEST'),('sv3-1','sv3','Charizard ex','WEST'),('jp-9','jp','Rayquaza','JP')`])
  check('el andamio carga', r.status === 0, r.stderr)
  let todas = true
  for (let v = 0; v < 2; v++) { const x = psql(['-d', BD, '-f', `${REPO}/supabase-migration-1613-busqueda-parecida.sql`]); if (x.status !== 0) { todas = false; console.log(x.stderr) } }
  check('la 1613 entra, y otra vez encima', todas)
  const q = (t, m = 'WEST') => { const x = psql(['-At', '-d', BD, '-c', `set role anon; select string_agg(id, ' ') from buscar_cartas_parecidas('${t}', '${m}')`]); return (x.stdout || '').trim().split('\n').pop() + (x.stderr || '') }
  check('«rayquaza dominio delta»: Rayquaza δ la primera, y sin la de Japón', /^ex11-97 /.test(q('rayquaza dominio delta')) && !q('rayquaza dominio delta').includes('jp-9'), q('rayquaza dominio delta'))
  check('«rayqaza» (errata): los Rayquaza', ['ex11-97', 'ex16-1', 'sv7-1'].every((id) => q('rayqaza').includes(id)) && !q('rayqaza').includes('base1'), q('rayqaza'))
  check('«charizar»: Charizard ex', q('charizar') === 'sv3-1', q('charizar'))
  check('«Pikachu Delta»: Pikachu δ la primera', /^ex11-5 /.test(q('Pikachu Delta')), q('Pikachu Delta'))
  check('algo que no se parece a nada: vacío', q('zzzzqq') === '', q('zzzzqq'))
  check('en Japón, las suyas', q('rayquaza', 'JP') === 'jp-9', q('rayquaza', 'JP'))
  psql(['-c', `drop database if exists ${BD}`])
} else check('hay un PostgreSQL en /var/tmp:5433', false)

const b = await chromium.launch()
console.log('── la lupa: la carta en su pop-up, sin irse ──')
let idCarta = null
{
  const ctx = await contexto(b, true, 'user-1')
  const page = await ctx.newPage(); const err = []
  page.on('pageerror', (e) => err.push(String(e).slice(0, 160)))
  await page.goto(`${BASE}/buscar?q=pi`, { waitUntil: 'domcontentloaded' })
  await page.waitForSelector('.bs-rejilla .bs-baldosa', { timeout: 8000 }).catch(() => {})
  const href = await page.getAttribute('.bs-rejilla .bs-baldosa', 'href').catch(() => null)
  idCarta = href ? new URL(href, BASE).searchParams.get('carta') : null
  await page.click('.bs-rejilla .bs-baldosa')
  await page.waitForSelector('#fichaRapida[open]', { timeout: 8000 }).catch(() => {})
  check('tocar una carta abre el pop-up', await page.$('#fichaRapida[open]') !== null)
  check('  …y no cambia de página', new URL(page.url()).pathname === '/buscar', page.url())
  check('  …con «Ver ficha completa» para quien la quiera', /^\/carta\//.test(new URL(await page.getAttribute('#fichaRapidaCompleta', 'href'), BASE).pathname))
  check('sin errores', !err.length, err.join(' | '))
  await ctx.close()
}

console.log('── la búsqueda parecida ──')
{
  const ctx = await contexto(b, true, 'user-1')
  await ctx.addInitScript((id) => { window.__RPC_RESPUESTAS__ = { ...(window.__RPC_RESPUESTAS__ || {}), buscar_cartas_parecidas: id ? [{ id, puntos: 1.5 }] : [] } }, idCarta)
  const page = await ctx.newPage(); const err = []
  page.on('pageerror', (e) => err.push(String(e).slice(0, 160)))
  await page.goto(`${BASE}/buscar?q=${encodeURIComponent('pikachu dominio zzz')}`, { waitUntil: 'domcontentloaded' })
  await page.waitForSelector('.bs-rejilla .bs-baldosa', { timeout: 8000 }).catch(() => {})
  const texto = await page.textContent('main').catch(() => '')
  check('sin nada exacto, avisa y enseña las más parecidas', /Nada exacto con «pikachu dominio zzz»: estas son las más parecidas/.test(texto), texto.slice(0, 200))
  check('  …con la carta que la base dice', idCarta && (await page.$$eval('.bs-rejilla .bs-baldosa', (as) => as.map((a) => a.getAttribute('href')))).some((h) => h.includes(`carta=${encodeURIComponent(idCarta)}`) || h.includes(`carta=${idCarta}`)), idCarta)
  const rpcs = await page.evaluate(() => (window.__RPCS__ || []).filter((x) => x.nombre === 'buscar_cartas_parecidas').map((x) => x.args.p_texto))
  check('  …preguntando con lo escrito', rpcs.includes('pikachu dominio zzz'), JSON.stringify(rpcs))
  check('sin errores', !err.length, err.join(' | '))
  await ctx.close()
}
await b.close()
console.log(fails ? `\n❌ ${fails} fallos` : '\n✅ TODO BIEN')
process.exit(fails ? 1 : 0)
