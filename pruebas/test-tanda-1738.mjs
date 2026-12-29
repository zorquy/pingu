// 1738: lo que más se busca y las energías (web y apps), el glosario con cartas y lo que llevas de cada logro.
// La base, contra PostgreSQL (5433); la web, con el doble y la función nueva contestada aquí.
import fs from 'node:fs'; import { spawnSync } from 'node:child_process'
import { chromium, devices } from '/opt/node22/lib/node_modules/playwright/index.mjs'
const RAIZ = process.env.PD_RAIZ || '/home/user/pingu', BASE = process.env.PD_BASE || 'http://localhost:8892', FOTOS = process.env.FOTOS
let mal = 0; const ok = (q, s, x = '') => { console.log(`${s ? '  ✅' : '  ❌'} ${q}${s ? '' : ' · ' + String(x).slice(0, 300)}`); if (!s) mal++ }
const lee = (f) => fs.readFileSync(`${RAIZ}/${f}`, 'utf8')

// El buscador: «tipo fuego» y nada más.
const P = await import(RAIZ + '/js/busqueda-pistas.js')
ok('«tipo fuego» son todas las de fuego', ['tipo fuego', 'Tipo Psíquico', 'tipo rayo japonés'].every(P.soloDeTipo))
ok('«fuego», «planta» o «charizard tipo fuego» siguen como estaban', !['fuego', 'planta', 'charizard tipo fuego', 'tipo', 'tipo null'].some(P.soloDeTipo) && P.leerPistas('charizard tipo fuego').resto === 'charizard')
const { ENERGIAS_PARA_TOCAR: EN } = await import(RAIZ + '/js/mas-buscadas.js').catch(async () => { const t = lee('js/mas-buscadas.js').replace(/^import .*$/m, 'const supabase = null'); return import('data:text/javascript,' + encodeURIComponent(t)) })
ok('los seis cuadros escriben algo que el buscador entiende', EN.length === 6 && EN.every((e) => P.soloDeTipo(e.buscar)))
const J = (await import('data:text/javascript,' + encodeURIComponent(lee('js/mas-buscadas.js').replace(/^import .*$/m, 'const supabase = null')))).juntarBuscadas([{ card_id: 'a', personas: '5' }, { card_id: 'no', personas: 4 }, { card_id: 'b', personas: 3 }], [{ id: 'b', market: 'JP' }, { id: 'a', market: 'JP' }, { id: 'a', market: 'WEST' }])
ok('en su orden, una vez cada una y la occidental delante', J.length === 2 && J[0].market === 'WEST' && J[0].personas === 5 && J[1].id === 'b', JSON.stringify(J))

// El glosario.
const { GLOSARIO } = await import(RAIZ + '/js/glosario-datos.js'), C = await import(RAIZ + '/js/glosario-cartas.js'), T = await import(RAIZ + '/js/glosario-temas.js')
const ids = new Set(GLOSARIO.map((g) => g.id)), claves = [...lee('js/glosario-cartas.js').matchAll(/(\w+): '(?:es|en)\//g)].map((m) => m[1])
ok('cada carta es de un término que existe', claves.length >= 20 && claves.every((k) => ids.has(k)), claves.filter((k) => !ids.has(k)))
ok('las de «de un vistazo» tienen carta', C.DE_UN_VISTAZO.length === 6 && C.DE_UN_VISTAZO.every((k) => ids.has(k) && C.cartaDeTermino(k)))
ok('los temas y la palabra del día siguen ahí', T.TEMAS.length === 4 && T.temaDe('sir').id === 'coleccionar' && T.palabraDelDia(new Date(2026, 11, 29))?.termino && T.palabraDelDia(new Date(), []) === null)

// Los logros.
const L = await import(RAIZ + '/js/logro-objetivo.js'), g = lee('js/gamification.js')
ok('los de un tema y un quiz son de cursos', ['completed_category_count', 'completed_category_all', 'correct_quiz_answers'].every((type) => L.familiaDeLogro({ condition: { type } }) === 'cursos') && L.familiaDeLogro({ condition: { type: 'forum_posts_count' } }) !== 'cursos')
const SE = new RegExp(g.match(/const SE_CUENTAN = \/(.*)\/$/m)[1])
ok('no se enseña un número que no es el de su frase', !['completed_category_all', 'completed_category_count', 'correct_quiz_answers', 'manual'].some((t) => SE.test(t)) && ['total_xp', 'collection_cards_count', 'trades_done_count', 'retos_racha'].every((t) => SE.test(t)))

// La base.
const PG = ['-h', '/var/tmp', '-p', '5433', '-U', 'postgres', '-v', 'ON_ERROR_STOP=1', '-qtA'], psql = (bd, sql) => spawnSync('psql', [...PG, '-d', bd], { input: sql, encoding: 'utf8' })
if (psql('postgres', 'select 1').status === 0) {
  psql('postgres', 'drop database if exists t1738;'); psql('postgres', 'create database t1738;')
  const u = (n) => `00000000-0000-0000-0000-00000000000${n}`
  const antes = psql('t1738', `do $x$ begin if not exists (select 1 from pg_roles where rolname='anon') then create role anon; end if; if not exists (select 1 from pg_roles where rolname='authenticated') then create role authenticated; end if; end $x$;
    create table user_wants (user_id uuid not null, card_id text not null, idioma text, variante text, created_at timestamptz not null default now()); alter table user_wants enable row level security;
    insert into user_wants (user_id, card_id, idioma) values ('${u(1)}','a','es'),('${u(1)}','a','en'),('${u(1)}','a','ja'),('${u(1)}','b',null),('${u(2)}','b',null),('${u(3)}','b',null),('${u(1)}','c',null),('${u(2)}','c',null);`)
  ok('la base de antes', antes.status === 0, antes.stderr)
  const sql = lee('supabase-migration-1738-mas-buscadas.sql').replace(/^--.*$/gm, ''), S = sql.split(/;\s*\n(?=\s*(?:create|revoke|grant|select 'ok'|$))/).map((x) => x.trim()).filter(Boolean)
  let ult, err = ''; for (let k = 0; k < 2; k++) for (const x of S) { ult = psql('t1738', x + ';'); if (ult.status) err += ult.stderr }
  ok('el SQL entra dos veces, sentencia a sentencia, y dice ok', S.length === 4 && !err && ult.stdout.trim() === 'ok|2', err || ult.stdout + S.length)
  const v = psql('t1738', `set role anon; select string_agg(card_id || personas, ',') from cartas_mas_buscadas(5)`).stdout.trim()
  ok('cuenta personas, no filas, y sin cuenta también se ve', v === 'b3,c2', v)
  ok('y no se puede pedir la tabla entera', psql('t1738', `insert into user_wants select ('00000000-0000-0000-0000-0000000001' || lpad(n::text, 2, '0'))::uuid, 'x' || m from generate_series(1, 2) n, generate_series(1, 60) m; select count(*) from cartas_mas_buscadas(9999)`).stdout.trim() === '40')
} else console.log('  · sin PostgreSQL (5433): la base no se mira')

// La web, en móvil y PC.
const b = await chromium.launch(), png = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==', 'base64')
await Promise.all([['móvil', devices['iPhone 13']], ['PC', { viewport: { width: 1360, height: 900 } }]].map(async ([n, d]) => {
  const c = await b.newContext({ ...d, serviceWorkers: 'block' }), p = await c.newPage(), e = []; p.on('pageerror', (x) => e.push(x.message))
  await c.route(/tcgdex|jsdelivr|githubusercontent|tcggo\.com/, (r) => r.fulfill({ body: png, contentType: 'image/png' }))
  await p.goto(BASE + '/buscar'); await p.waitForSelector('.bs-energia')
  ok(`${n}: seis energías, y tocar una lleva a sus cartas`, await p.locator('.bs-energia').count() === 6 && /q=tipo/.test(decodeURIComponent(await p.locator('.bs-energia').first().getAttribute('href'))))
  await p.waitForTimeout(1200)
  ok(`${n}: sin la función en la base, ese trozo no sale`, await p.locator('#bsBuscadas').isHidden())
  ok(`${n}: nada se sale de ancho`, await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth))
  await p.goto(BASE + '/glosario'); await p.waitForSelector('.glosario-ico.con-carta img')
  ok(`${n}: los términos con carta la enseñan, y los demás su icono`, await p.locator('.glosario-ico.con-carta').count() === claves.length && await p.locator('.glosario-ico:not(.con-carta) svg').count() === GLOSARIO.length - claves.length)
  await p.locator('details#banca > summary, details:has(.con-carta) > summary').first().click(); ok(`${n}: al abrirlo, la carta en grande`, await p.locator('details[open] .glosario-carta').isVisible())
  if (FOTOS) await p.screenshot({ path: `${FOTOS}/1738-${n}.png` })
  ok(`${n}: sin errores`, !e.length, e.join(' | ')); await c.close()
}))
{ // Una foto que no llega vuelve a su icono.
  const c = await b.newContext({ serviceWorkers: 'block' }), p = await c.newPage(); await c.route(/tcgdex/, (r) => r.abort()); await p.goto(BASE + '/glosario'); await p.waitForSelector('.glosario-ico'); await p.waitForTimeout(1200)
  ok('sin foto, vuelve el icono', await p.locator('.glosario-ico.con-carta svg').count() === 0 && await p.locator('.glosario-termino .glosario-ico svg').first().isVisible()); await c.close()
}
await b.close(); console.log(mal ? `\n${mal} mal` : '\ntodo bien'); process.exit(mal ? 1 : 0)
