// Tanda 1569 — Avisos con caras y cartas (PINGU: «que salga quién (su foto) o
// qué (la carta)… y un botón con lo que puedes hacer ahí mismo»).
import { chromium, contexto } from '../herramientas/propuesta-compacta/comun.mjs'

const RAIZ = process.env.PD_RAIZ || '/home/user/pingu'
const BASE = process.env.PD_BASE || 'http://localhost:8892'
const SALIDA = process.env.SALIDA || '/tmp'
let fails = 0
const check = (l, ok, extra = '') => { if (!ok) fails++; console.log(`${ok ? '  ok ' : '  FALLA '} ${l}${extra ? ' — ' + String(extra).slice(0, 300) : ''}`) }

console.log('── Lo que se saca de un aviso ──')
const { pistasDeAviso, accionDeAviso } = await import(`${RAIZ}/js/avisos-caras.js`).catch(() => ({}))
if (pistasDeAviso) {
  check('el usuario del enlace', pistasDeAviso({ tipo: 'new_follower', titulo: 'Misty ha empezado a seguirte', link: '/usuario/Misty' }).usuario === 'Misty')
  check('el del principio del título, si el tipo empieza por el nombre', pistasDeAviso({ tipo: 'forum_reply', titulo: 'Brock ha respondido en «x»', link: '/foro/tema-1' }).usuario === 'Brock')
  check('  …pero no en uno agrupado ni en otro tipo', !pistasDeAviso({ tipo: 'forum_reply', titulo: '3 mensajes nuevos', n: 3 }).usuario && !pistasDeAviso({ tipo: 'logro', titulo: 'Tienes un logro nuevo' }).usuario)
  check('la carta, de ?carta=', pistasDeAviso({ tipo: 'tienda_la_tiene', titulo: 'X tiene Y', link: '/usuario/tienda?carta=sv1-1' }).carta === 'sv1-1')
  check('la píldora solo donde hay algo que hacer', accionDeAviso('trade_match') === 'Proponer' && accionDeAviso('torneo_partida') === 'Ir a mi mesa' && accionDeAviso('forum_reply') === null)
} else console.log('  (avisos-caras.js no se carga en Node: se mira en la página)')

const FOTO = `${BASE}/assets/app-icon-192.png`
const ahora = new Date().toISOString()
const FILAS = {
  user_notifications: [
    { id: 'n1', recipient_id: 'user-1', type: 'new_follower', title: 'Pikachu ha empezado a seguirte', body: null, link: '/usuario/Pikachu', read_at: null, created_at: ahora },
    { id: 'n2', recipient_id: 'user-1', type: 'tienda_la_tiene', title: 'Tienda Kanto tiene Lugia V', body: null, link: '/usuario/tienda-kanto?carta=lugia-1', read_at: null, created_at: ahora },
    { id: 'n3', recipient_id: 'user-1', type: 'trade_match', title: 'Dani da una carta que buscas', body: null, link: '/mi-coleccion?ver=cambios#cruce-1', read_at: null, created_at: ahora },
    { id: 'n4', recipient_id: 'user-1', type: 'logro', title: 'Tienes un logro nuevo: Competidor', body: null, link: '/perfil?ver=logros', read_at: null, created_at: ahora },
  ],
  user_profiles: [{ id: 'pika-1', username: 'Pikachu', display_name: 'Pikachu', avatar_url: FOTO }],
  tcg_cards: [{ id: 'lugia-1', market: 'WEST', set_id: 'sv1', local_id: '1', name: 'Lugia V', image_path: FOTO }],
}
const b = await chromium.launch()
for (const movil of [true, false]) {
  console.log(`── /avisos · ${movil ? 'móvil' : 'PC'} ──`)
  const ctx = await contexto(b, movil, 'user-1', `try { localStorage.setItem('pokedoc-instalar-no', String(Date.now())) } catch {}; window.__FAKE_FILAS__ = ${JSON.stringify(FILAS)};`)
  const page = await ctx.newPage()
  const errores = []
  page.on('pageerror', (e) => errores.push(String(e).slice(0, 180)))
  await page.goto(`${BASE}/avisos`, { waitUntil: 'domcontentloaded' })
  await page.waitForTimeout(3000)
  const r = await page.evaluate(() => Object.fromEntries([...document.querySelectorAll('#avLista .nav-bell-item[data-notif-ids^="n"]')].map((f) => [f.dataset.tipo, {
    foto: f.querySelector('.av-ico img')?.className || null,
    icono: !!f.querySelector('.av-ico svg'),
    accion: f.querySelector('.av-accion')?.textContent || null,
  }])))
  check('quien te sigue sale con su cara', r.new_follower?.foto === 'av-cara' && r.new_follower.icono, JSON.stringify(r.new_follower))
  check('la tienda que tiene tu carta, con la carta', r.tienda_la_tiene?.foto === 'av-carta', JSON.stringify(r.tienda_la_tiene))
  check('un logro se queda con su icono, sin foto ni píldora', r.logro && !r.logro.foto && r.logro.icono && !r.logro.accion, JSON.stringify(r.logro))
  check('el cruce lleva «Proponer»; quien te sigue, «Ver perfil»', r.trade_match?.accion === 'Proponer' && r.new_follower?.accion === 'Ver perfil', JSON.stringify(r))
  check('sin ensanchar la página', await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth))
  if (movil) await page.screenshot({ path: `${SALIDA}/1569-avisos.png` })
  check('sin errores', errores.length === 0, errores.join(' | '))
  await ctx.close()
}
await b.close()
console.log(fails ? `\n${fails} FALLOS` : '\nTodo en orden')
process.exit(fails ? 1 : 0)
