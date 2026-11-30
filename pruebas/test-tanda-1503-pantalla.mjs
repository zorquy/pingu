// Tanda 1503 — El aviso que baja desde arriba (PINGU: lo recomendado de «Más
// app, segunda tanda», con «mensajes, tratos y tu ronda»).
import { readFileSync } from 'node:fs'
import { chromium, contexto, BASE } from './fixtures-app.mjs'
const RAIZ = process.env.PD_RAIZ || '/home/user/pingu'
const CAPS = process.env.PD_CAPS || ''
let fails = 0
const check = (l, ok, extra = '') => { if (!ok) fails++; console.log(`${ok ? '  ok ' : '  FALLA '} ${l}${extra ? ' — ' + String(extra).slice(0, 300) : ''}`) }

console.log('── Lo puro ──')
{
  globalThis.document = undefined
  const src = readFileSync(`${RAIZ}/js/aviso-baja.js`, 'utf8')
  const tipos = src.match(/export const bajaElTipo = [^\n]+/)[0].replace('export const ', 'return ').replace(/^return bajaElTipo = /, 'return ')
  const bajaElTipo = new Function(tipos)()
  check('bajan: mensajes, tratos y tu ronda o partida', ['private_message', 'cambio_aceptado', 'cambio_toque', 'torneo_ronda', 'torneo_partida'].every(bajaElTipo))
  check('no bajan: seguidores, foro, recompensas, el resumen', !['new_follower', 'forum_reply', 'reward', 'weekly_digest', 'torneo_apertura'].some(bajaElTipo))
  const elQueBaja = new Function('bajaElTipo', src.match(/export function elQueBaja[\s\S]*?\n}\n/)[0].replace('export ', '') + 'return elQueBaja')(bajaElTipo)
  const a = [{ id: 1, type: 'private_message', created_at: '2026-11-30T10:00:00Z' }]
  const ahora = [...a, { id: 2, type: 'new_follower', created_at: '2026-11-30T10:02:00Z' }, { id: 3, type: 'cambio_aceptado', created_at: '2026-11-30T10:01:00Z' }, { id: 4, type: 'private_message', created_at: '2026-11-30T10:03:00Z', read_at: 'x' }]
  check('de lo recién llegado, el más nuevo de los que bajan y sin leer', elQueBaja([1], ahora)?.id === 3, JSON.stringify(elQueBaja([1], ahora)))
  check('nada nuevo que baje: nada', elQueBaja([1, 3], ahora) === null)
}

console.log('── El enganche ──')
{
  const n = readFileSync(`${RAIZ}/js/notifications.js`, 'utf8')
  check('la campana, al llegar algo nuevo en vivo, baja el aviso por import()', /alCambiar: async \(\) => \{[\s\S]*?import\('\.\/aviso-baja\.js'\)/.test(n))
  check('…y solo si hay algo que no tenía (no baja el módulo en cada cambio)', /some\(\(n\) => !antes\.includes\(n\.id\)\)\) import\('\.\/aviso-baja\.js'\)/.test(n))
}

{
  const nav = readFileSync(`${RAIZ}/js/nav-messages.js`, 'utf8')
  const men = readFileSync(`${RAIZ}/js/mensajes.js`, 'utf8')
  check('los mensajes: quien escribe da un toque al buzón de la otra persona al mandar', /difundir\(\{ tema: `buzon-\$\{otherProfile\.id\}`/.test(men) && /await sendMessage\([^\n]+\n\s+buzon\?\.enviar\(\{\}\)/.test(men))
  check('…y el sobre escucha su buzón y lo que enseña sale de la base, no del toque', /tema: `buzon-\$\{yo\}`/.test(nav) && /alRecibir: \(\) => \{/.test(nav) && /vistas = await loadConversations\(\)/.test(nav))
  check('…sin bajar si ya tienes esa conversación abierta', /const abierta = [^\n]+get\('c'\) === String\(nueva\?\.conversationId\)/.test(nav) && /if \(!nueva \|\| abierta\) return/.test(nav))
}

console.log('── En la pantalla ──')
const b = await chromium.launch()
for (const movil of [true, false]) {
  const ctx = await contexto(b, movil, 'user-1')
  const page = await ctx.newPage()
  const errores = []
  page.on('pageerror', (e) => errores.push(String(e).slice(0, 200)))
  await page.goto(`${BASE}/mi-coleccion`, { waitUntil: 'domcontentloaded' })
  await page.waitForTimeout(2500)
  await page.evaluate(async () => {
    const m = await import('/js/aviso-baja.js')
    await m.bajarAviso({ id: 'n1', type: 'private_message', title: 'Lauyks te ha escrito', body: '¿Te va bien 50 € por las dos? Te las mando mañana', link: '/mensajes?c=conv-1' })
  })
  await page.waitForTimeout(500)
  const d = movil ? 'móvil' : 'PC'
  const r = await page.evaluate(() => { const c = document.querySelector('.aviso-baja'); const q = c?.getBoundingClientRect(); return c && { top: Math.round(q.top), left: Math.round(q.left), right: Math.round(innerWidth - q.right), w: Math.round(q.width), href: c.querySelector('a').getAttribute('href'), texto: c.textContent.replace(/\s+/g, ' ').trim(), rol: c.getAttribute('role'), pos: getComputedStyle(c).position } })
  check(`${d}: baja con quién y qué, y lleva a la conversación`, r && /Lauyks te ha escrito/.test(r.texto) && r.href === '/mensajes?c=conv-1' && r.rol === 'status' && r.pos === 'fixed', JSON.stringify(r))
  check(movil ? 'móvil: arriba, a lo ancho' : 'PC: en la esquina de arriba a la derecha, de 380', movil ? r?.top <= 16 && r?.left <= 12 && r?.right <= 12 : r?.w === 380 && r?.right <= 32 && r?.top >= 60, JSON.stringify(r))
  if (CAPS) await page.screenshot({ path: `${CAPS}/1503-${movil ? 'movil' : 'pc'}.png` })
  await page.evaluate(async () => { const m = await import('/js/aviso-baja.js'); await m.bajarAviso({ id: 'n2', type: 'cambio_aceptado', title: 'Iker ha aceptado tu propuesta', link: '/mi-coleccion?ver=cambios' }) })
  await page.waitForTimeout(400)
  check(`${d}: si llega otro, sustituye al anterior (uno a la vez)`, await page.evaluate(() => document.querySelectorAll('.aviso-baja:not(.se-va)').length === 1 && /Iker/.test(document.querySelector('.aviso-baja:not(.se-va)').textContent)))
  await page.click('.aviso-baja:not(.se-va) .aviso-baja-x')
  await page.waitForTimeout(500)
  check(`${d}: la X lo quita`, await page.evaluate(() => !document.querySelector('.aviso-baja')))
  // Con el ratón encima no se va (a propósito): se aparta antes.
  await page.mouse.move(5, 500)
  await page.evaluate(async () => { const m = await import('/js/aviso-baja.js'); await m.bajarAviso({ id: 'n3', type: 'torneo_ronda', title: 'Empieza tu ronda', link: '/torneo?slug=vivo' }) })
  await page.waitForTimeout(7000)
  check(`${d}: solo, se va a los seis segundos`, await page.evaluate(() => !document.querySelector('.aviso-baja')))
  check(`${d}: sin errores`, !errores.length, errores.join(' | '))
  await ctx.close()
}
await b.close()
console.log(fails ? `\n❌ ${fails} FALLA(S)` : '\n✅ todo bien')
process.exit(fails ? 1 : 0)
