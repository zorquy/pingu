// Tanda 1501 — Los cancelados en /torneos (PINGU: «los terminados no son
// cancelados… la gente en los terminados mira cómo ha quedado la gente, las
// listas»; eligió la A). Se mira:
//   · lo puro: hasta dónde se jugó un cancelado y cómo se dice;
//   · Terminados: el que no empezó NO sale (salvo a quien lo organizó o
//     estaba apuntado, con «Cancelado · no empezó»); la liga a medias sí, con
//     «Cancelada en la J7 de 10», quién iba primero y en el mes de su última
//     jornada; la cuenta de la pestaña no cuenta el que no empezó;
//   · la ficha de la liga: «Cancelada / en la jornada 7 de 10», el aviso,
//     «Así iba al cancelarse» y sin el corte del Top;
//   · la ficha del que no empezó: «apuntados», «no llegó a empezar» y el vacío
//     que lo dice;
//   · NADA escribe `podium` en un cancelado (lo leen el perfil y la XP).
import { chromium, contexto, BASE } from './fixtures-app.mjs'
import { datosArena, sembrarArena } from './fixture-arena.mjs'
const REPO = process.env.PD_RAIZ || '/home/user/pingu'
let fails = 0
const check = (l, ok, extra = '') => { if (!ok) fails++; console.log(`${ok ? '  ok ' : '  FALLA '} ${l}${extra ? ' — ' + String(extra).slice(0, 300) : ''}`) }

console.log('── Lo puro ──')
{
  const { hastaDondeSeJugo: h, textoDeCancelado: x } = await import(`${REPO}/js/torneos/rondas-jornada.js`)
  const L = { format: 'league', swiss_rounds: 10, rounds_per_matchday: 1 }
  const r7 = [1, 2, 3, 4, 5, 6, 7].map((n) => ({ round_number: n, status: 'finished', phase: 'swiss', closed_at: `2026-11-${String(n).padStart(2, '0')}T20:00:00Z` }))
  const c = h(L, r7)
  check('liga con 7 de 10: jugada, J7 de 10, cerrada el día 7', c.jugada && c.n === 7 && c.total === 10 && c.cuando === '2026-11-07T20:00:00.000Z', JSON.stringify(c))
  check('…«Cancelada en la J7 de 10» y «en la jornada 7 de 10»', x(c) === 'Cancelada en la J7 de 10' && x(c, { corto: false }) === 'en la jornada 7 de 10')
  check('tres rondas por jornada: la ronda 7 es la J3', h({ ...L, rounds_per_matchday: 3 }, r7).n === 3)
  check('sin rondas jugadas: «Cancelada · no empezó» / «no llegó a empezar»', x(h(L, [])) === 'Cancelada · no empezó' && x(h(L, [{ round_number: 1, status: 'active' }]), { corto: false }) === 'no llegó a empezar')
  check('un torneo: «Cancelado en la R2 de 4»; en el corte, «en el top 8»', x(h({ swiss_rounds: 4 }, [{ round_number: 2, status: 'finished' }, { round_number: 3, status: 'active' }])) === 'Cancelado en la R2 de 4' && x(h({ swiss_rounds: 4 }, [{ round_number: 5, status: 'finished', phase: 'top_cut' }]), { top: 8 }) === 'Cancelado en el top 8')
  check('sin saber las rondas: null y «Cancelado» a secas', h(L, null) === null && x(null) === 'Cancelado')
}

console.log('── Nadie sella un podio en un cancelado ──')
{
  const fs = await import('node:fs')
  const t = fs.readFileSync(`${REPO}/js/torneos/torneos.js`, 'utf8')
  check('la lista no escribe en tournaments', !/from\('tournaments'\)\s*\.update/.test(t))
  const ficha = fs.readFileSync(`${REPO}/js/torneos/torneo.js`, 'utf8')
  check('sellarResultado sigue solo para los terminados', /if \(torneo\.status !== 'finished' \|\| !mando\(\)\) return/.test(ficha))
}

// La liga de la fixture, cancelada con 7 de 10 jornadas (hace 52 días la
// primera) y un torneo de user-2 cancelado sin empezar, con tres apuntados.
function datos() {
  const d = datosArena()
  const DIA = 864e5
  const en = (dias, h = 18) => { const x = new Date(Date.now() + dias * DIA); x.setHours(h, 0, 0, 0); return x.toISOString() }
  const liga = d.torneos.find((t) => t.id === 'liga-1')
  const fechas = Array.from({ length: 10 }, (_, i) => en(-52 + i * 7, 19))
  Object.assign(liga, { status: 'cancelled', matchday_dates: fechas, start_at: fechas[0] })
  d.RONDAS = Array.from({ length: 7 }, (_, i) => ({ id: `ronda-${i + 1}`, tournament_id: 'liga-1', round_number: i + 1, phase: 'swiss', status: 'finished', started_at: fechas[i], closed_at: fechas[i] }))
  d.torneos.push({ id: 't-alea', slug: 'mazos-aleatorios', name: 'TORNEO MAZOS ALEATORIOS', status: 'cancelled', format: 'standard', swiss_rounds: 4, top_cut_size: 0, start_at: en(-9, 18), modalidad: 'online', admin_id: 'user-2', max_players: 16, pairing_seed: 's' })
  d.insc.push(...['p2', 'p4', 'user-3'].map((u, i) => ({ id: `al${i}`, tournament_id: 't-alea', user_id: u, status: 'active' })))
  return d
}
const b = await chromium.launch()
const escritos = []
async function abrir(ruta, { movil = false, quien = 'user-1' } = {}) {
  const ctx = await contexto(b, movil, quien)
  await ctx.addInitScript(sembrarArena, datos())
  const page = await ctx.newPage()
  const errores = []
  page.on('pageerror', (e) => errores.push(String(e).slice(0, 200)))
  page.on('request', (r) => { if (r.method() !== 'GET' && /tournaments/.test(r.url()) && /podium/.test(r.postData() || '')) escritos.push(r.url()) })
  await page.goto(`${BASE}${ruta}`, { waitUntil: 'domcontentloaded' })
  await page.waitForTimeout(2500)
  await page.evaluate(() => document.querySelectorAll('dialog[open]').forEach((d) => d.close()))
  return { ctx, page, errores }
}
const filas = (page) => page.evaluate(() => ({
  n: document.querySelector('.tseg-btn.activa .tseg-n')?.textContent,
  meses: [...document.querySelectorAll('.torneos-tramo')].map((s) => ({ mes: s.querySelector('.torneos-tramo-cab')?.firstChild?.textContent.trim(), ids: [...s.querySelectorAll('.tf')].map((f) => f.dataset.torneoId) })),
  liga: (() => { const f = document.querySelector('.tf[data-torneo-id="liga-1"]'); return f && { chapas: [...f.querySelectorAll('.tf-chapa')].map((c) => `${c.className}:${c.textContent.trim()}`), iba: f.querySelector('.tf-iba .tf-campeon-texto')?.textContent.trim(), fecha: f.querySelector('.tf-fecha b')?.textContent } })(),
  alea: document.querySelector('.tf[data-torneo-id="t-alea"] .tf-chapa')?.textContent.trim() ?? null,
}))

console.log('── Terminados, quien no tiene nada que ver con el que no empezó ──')
{
  const { ctx, page, errores } = await abrir('/torneos#terminados')
  const r = await filas(page)
  check('el que no empezó no sale', r.alea === null, JSON.stringify(r))
  check('la cuenta de Terminados: 4 (3 terminados y la liga)', r.n === '4', r.n)
  check('la liga: «Cancelada en la J7 de 10» en naranja (medias)', r.liga?.chapas.some((c) => /medias/.test(c) && /Cancelada en la J7 de 10/.test(c)), JSON.stringify(r.liga))
  check('…quién iba primero: enege', /^enegeIba primero$/.test(r.liga?.iba || ''), r.liga?.iba)
  const nov = r.meses.find((m) => m.ids.includes('liga-1'))
  check('…en el mes de su última jornada, no en el de la primera (hace 52 días)', nov && new Date(Date.now() - 10 * 864e5).toLocaleString('es-ES', { month: 'long' }).toLowerCase() === nov.mes.toLowerCase(), JSON.stringify(r.meses))
  check('sin errores', !errores.length, errores.join(' | '))
  await ctx.close()
}

console.log('── Terminados, quien lo organizó ──')
{
  const { ctx, page, errores } = await abrir('/torneos#terminados', { quien: 'user-2' })
  const r = await filas(page)
  check('lo ve, con «Cancelado · no empezó», y cuenta 5', r.alea === 'Cancelado · no empezó' && r.n === '5', JSON.stringify(r))
  check('sin errores', !errores.length, errores.join(' | '))
  await ctx.close()
}

console.log('── La ficha de la liga ──')
for (const movil of [false, true]) {
  const { ctx, page, errores } = await abrir('/torneo?slug=liga-fdn', { movil })
  const r = await page.evaluate(() => ({
    estado: [...document.querySelectorAll('.tficha-dato')].at(-1)?.textContent.replace(/\s+/g, ' ').trim(),
    aviso: document.querySelector('.torneo-aviso-cancelado')?.textContent.replace(/\s+/g, ' ').trim(),
    h3: document.querySelector('#torneoClasificacionCaja h3')?.textContent,
    corte: document.querySelectorAll('.torneo-fila-corte, .torneo-marca-top, .torneo-nota-corte').length,
    ancho: document.documentElement.scrollWidth - innerWidth,
  }))
  const d = movil ? 'móvil' : 'PC'
  check(`${d}: «Cancelada · en la jornada 7 de 10»`, /Cancelada ?en la jornada 7 de 10/.test(r.estado || ''), r.estado)
  check(`${d}: el aviso y «Así iba al cancelarse»`, /^Esta liga se canceló después de la jornada 7 de 10/.test(r.aviso || '') && r.h3 === 'Así iba al cancelarse', `${r.aviso} | ${r.h3}`)
  check(`${d}: sin corte ni marcas de Top`, r.corte === 0, r.corte)
  check(`${d}: no ensancha la página`, r.ancho <= 0, r.ancho)
  check(`${d}: sin errores`, !errores.length, errores.join(' | '))
  await ctx.close()
}

console.log('── La ficha del que no empezó ──')
{
  const { ctx, page, errores } = await abrir('/torneo?slug=mazos-aleatorios')
  const r = await page.evaluate(() => ({
    datos: [...document.querySelectorAll('.tficha-dato')].map((d) => d.textContent.replace(/\s+/g, ' ').trim()),
    vacio: [...document.querySelectorAll('[data-panel="clasificacion"] .torneo-panel-vacio')].map((v) => v.textContent.trim()),
  }))
  check('«3 apuntados» y «Cancelado · no llegó a empezar»', /^Jugadores ?3 ?apuntados$/.test(r.datos[2] || '') && /Cancelado ?no llegó a empezar/.test(r.datos[3] || ''), r.datos.join(' | '))
  check('el vacío lo dice', /se canceló antes de empezar/.test(r.vacio[0] || ''), r.vacio.join())
  check('sin errores', !errores.length, errores.join(' | '))
  await ctx.close()
}
check('nadie ha mandado un `podium` a tournaments', !escritos.length, escritos.join())
await b.close()
console.log(fails ? `\n❌ ${fails} FALLA(S)` : '\n✅ todo bien')
process.exit(fails ? 1 : 0)
