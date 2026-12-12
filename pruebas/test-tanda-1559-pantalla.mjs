// Tanda 1559 — El nombre lleva a su perfil y el check de creador en toda la web
// (PINGU: «el check… debería verse en todos los lados… siempre que aparezca un
// nombre de usuario, debería llevarte a tu perfil… en cruces, los cruces que yo
// ya he hecho»). Se mira:
//   · en «En curso», en «Los anteriores» y en el pop-up de un trato, el nombre
//     de la otra persona es un enlace a su perfil (y no abre el trato);
//   · el check pequeño junto al nombre enlazado de un creador, en los tratos,
//     el foro y Gente; nunca en quien no lo es, ni repetido en /creadores.
import { chromium, devices } from '/opt/node22/lib/node_modules/playwright/index.mjs'

const RAIZ = process.env.PD_RAIZ || '/home/user/pingu'
const BASE = process.env.PD_BASE || 'http://localhost:8892'
const CAPS = process.env.PD_CAPS || ''
let fails = 0
const check = (l, ok, extra = '') => {
  if (!ok) fails++
  console.log(`${ok ? '  ok ' : '  FALLA '} ${l}${extra ? ' — ' + String(extra).slice(0, 300) : ''}`)
}


const SETS = [{ id: 'swsh7', name: 'Cielos Evolutivos', serie_id: 'swsh', market: 'WEST', release_date: '2021-08-27', card_count_official: 203 }, { id: 'sv3pt5', name: '151', serie_id: 'sv', market: 'WEST', release_date: '2023-09-22', card_count_official: 165 }, { id: 'sv2', name: 'Evoluciones en Paldea', serie_id: 'sv', market: 'WEST', release_date: '2023-06-09', card_count_official: 193 }, { id: 'sv8', name: 'Chispas Fulgurantes', serie_id: 'sv', market: 'WEST', release_date: '2024-11-08', card_count_official: 191 }]
const carta = (id, set, n, nombre) => ({ id, market: 'WEST', set_id: set, local_id: String(n), name: nombre, name_es: nombre, image_path: `x/${id}`, rarity: 'Rare', category: 'Pokemon', variants: { normal: true }, tcg_sets: { id: set, name: SETS.find((s) => s.id === set).name, serie_id: 'sv', market: 'WEST' } })
const CARTAS = [carta('swsh7-215', 'swsh7', 215, 'Umbreon VMAX'), carta('sv3pt5-151', 'sv3pt5', 151, 'Mew ex'), carta('sv2-269', 'sv2', 269, 'Iono'), carta('sv8-238', 'sv8', 238, 'Pikachu ex'), carta('sv3pt5-199', 'sv3pt5', 199, 'Charizard ex')]
const PERFILES = [{ id: 'admin-1', username: 'pingu' }, { id: 'user-1', username: 'lauyks', display_name: 'Lauyks', is_creator: true }, { id: 'user-2', username: 'david', display_name: 'David' }, { id: 'user-3', username: 'karumi', display_name: 'KaruMi TCG' }, { id: 'user-4', username: 'iker', display_name: 'Íker' }]
const hace = (h) => new Date(Date.now() - h * 3600e3).toISOString()
const oferta = (id, o) => ({ id, version: 1, anterior: null, dinero: 0, dinero_paga: null, dinero_como: null, nota: null, conversacion: `conv-${id}`, aceptada_at: null, recibido_de_at: null, recibido_para_at: null, hecha_at: null, deshacer_hasta: null, movimientos: null, confirmacion: null, envio: 'correo', envio_tipo: null, envio_precio: 0, enviado_de_at: null, enviado_para_at: null, seguimiento_de: null, seguimiento_para: null, pagado_de_at: null, pagado_para_at: null, created_at: hace(30), updated_at: hace(1), ...o })
const item = (n, of, quien, card_id, precio) => ({ id: `i${n}`, oferta: of, quien, card_id, linea: quien === 'admin-1' ? `m${n}` : null, market: 'WEST', idioma: 'es', estado: 'NM', variante: 'normal', cantidad: 1, precio })
const OFERTAS = [
  // Le compro a Lauyks dos cartas: me toca pagar.
  oferta('o1', { de: 'admin-1', para: 'user-1', estado: 'aceptada', aceptada_at: hace(18), dinero: 50, dinero_paga: 'de', dinero_como: 'bizum', envio_tipo: 'normal', envio_precio: 7.06 }),
  // Le vendo a David: me ha pagado, me toca mandarlo.
  oferta('o2', { de: 'user-2', para: 'admin-1', estado: 'aceptada', aceptada_at: hace(50), dinero: 24, dinero_paga: 'de', dinero_como: 'bizum', envio_tipo: 'normal', envio_precio: 7.06, pagado_de_at: hace(2) }),
  // Un cambio en mano con KaruMi.
  oferta('o3', { de: 'admin-1', para: 'user-3', estado: 'aceptada', aceptada_at: hace(40), envio: 'mano', envio_tipo: 'mano' }),
  // Una que me manda Íker, sin contestar.
  oferta('o4', { de: 'user-4', para: 'admin-1', estado: 'enviada', created_at: hace(3) }),
  // Uno ya hecho con Lauyks (sale en «Los anteriores»).
  oferta('o5', { de: 'admin-1', para: 'user-1', estado: 'hecha', aceptada_at: hace(300), hecha_at: hace(200), updated_at: hace(200), envio: 'mano', envio_tipo: 'mano' }),
]
const ITEMS = [item(1, 'o1', 'user-1', 'swsh7-215', 35), item(2, 'o1', 'user-1', 'sv2-269', 15), item(3, 'o2', 'admin-1', 'sv3pt5-151', 24), item(4, 'o3', 'admin-1', 'sv3pt5-199', 40), item(5, 'o3', 'user-3', 'sv8-238', 30), item(6, 'o3', 'user-3', 'sv2-269', 12), item(7, 'o4', 'user-4', 'sv8-238', 30), item(8, 'o4', 'admin-1', 'sv3pt5-151', 32)]
const DIRS = [{ oferta: 'o1', quien: 'admin-1', nombre: 'Pingu', calle: 'C/ Mayor 12, 3.º B', cp: '28013', ciudad: 'Madrid', provincia: 'Madrid', telefono: '' }, { oferta: 'o2', quien: 'user-2', nombre: 'David García', calle: 'Av. Libertad 3', cp: '41002', ciudad: 'Sevilla', provincia: 'Sevilla', telefono: '' }]
const COBROS = [{ oferta: 'o1', quien: 'user-1', como: 'bizum', dato: '600112233' }, { oferta: 'o2', quien: 'admin-1', como: 'bizum', dato: '600998877' }]
const CONVS = OFERTAS.map((o) => ({ id: o.conversacion, created_at: hace(30), updated_at: hace(1), last_message_at: hace(1) }))
const PARTS = OFERTAS.flatMap((o) => [{ conversation_id: o.conversacion, user_id: o.de, last_read_at: hace(1) }, { conversation_id: o.conversacion, user_id: o.para, last_read_at: hace(1) }])
const COLECCION = [{ id: 'm3', user_id: 'admin-1', card_id: 'sv3pt5-151', market: 'WEST', cantidad: 2, cambio: 2, idioma: 'es', estado: 'NM', variante: 'normal', created_at: hace(100) }, { id: 'm4', user_id: 'admin-1', card_id: 'sv3pt5-199', market: 'WEST', cantidad: 1, cambio: 1, idioma: 'es', estado: 'NM', variante: 'normal', created_at: hace(100) }]

const browser = await chromium.launch()
async function abrir({ movil = false, ancho = 1440 } = {}) {
  const ctx = await browser.newContext({ ...(movil ? { ...devices['iPhone 13'] } : { viewport: { width: ancho, height: 900 } }), locale: 'es-ES', serviceWorkers: 'block', colorScheme: process.env.PD_OSCURO ? 'dark' : 'light' })
  await ctx.addInitScript((d) => {
    window.__FAKE_SESSION__ = 'admin-1'
    window.__FAKE_SETS__ = d.SETS
    window.__FAKE_CARTAS__ = d.CARTAS
    window.__FAKE_COLECCION__ = d.COLECCION
    window.__FAKE_DESEOS__ = []
    window.__FAKE_PERFILES__ = d.PERFILES
    window.__FAKE_FILAS__ = d.FILAS
  }, { SETS, CARTAS, COLECCION, PERFILES, FILAS: { trade_offers: OFERTAS, trade_offer_items: ITEMS, trade_offer_direcciones: DIRS, trade_offer_cobros: COBROS, conversations: CONVS, conversation_participants: PARTS, private_messages: [] } })
  // Las cartas, de colores, para ver el abanico.
  const colores = ['#c084fc', '#34d399', '#f0c048', '#63a8d6', '#f87171']
  let n = 0
  await ctx.route(/assets\.tcgdex\.net|images\.tcggo\.com|limitlesstcg|jsdelivr|githubusercontent|scrydex|pokemontcg/, (r) => r.fulfill({ status: 200, contentType: 'image/svg+xml', body: `<svg xmlns="http://www.w3.org/2000/svg" width="245" height="342"><rect width="245" height="342" rx="12" fill="${colores[n++ % colores.length]}"/></svg>` }))
  await ctx.route(/api\.tcgdex\.net|\/\.netlify\/functions\//, (r) => r.fulfill({ status: 200, contentType: 'application/json', body: '{}' }))
  const page = await ctx.newPage()
  const errores = []
  page.on('pageerror', (e) => {
    // Importar un módulo sin el `?v=` de la página carga otro app.js: su
    // ViewTransition del tema solo falla en la prueba.
    if (!/ViewTransition|startViewTransition/.test(String(e))) errores.push(String(e).slice(0, 180))
  })
  return { ctx, page, errores }
}
const texto = (loc) => loc.innerText().then((x) => x.replace(/\s+/g, ' ')).catch(() => '')
// Los rótulos van en versalitas (`text-transform`): su texto, sin ellas.
const letras = (loc) => loc.textContent().then((x) => x.replace(/\s+/g, ' ').trim()).catch(() => '')
async function enCurso(page) {
  await page.goto(`${BASE}/mi-coleccion.html?ver=cambios`, { waitUntil: 'domcontentloaded' })
  await page.waitForTimeout(2200)
  await page.click('[data-cruces-filtro="curso"]')
  await page.waitForTimeout(1200)
}

console.log('── En curso, Los anteriores y el pop-up ──')
for (const movil of [false, true]) {
  const { ctx, page, errores } = await abrir({ movil })
  await enCurso(page)
  const r = await page.evaluate(() => {
    const filas = [...document.querySelectorAll('.cp-trato-quien b')]
    const hist = [...document.querySelectorAll('.cp-hist-quien b')]
    const a = (b) => b.querySelector('a.cp-nombre')?.getAttribute('href') || ''
    return {
      filas: filas.map(a), hist: hist.map(a),
      checkLauyks: filas.concat(hist).filter((b) => /lauyks/.test(a(b))).every((b) => b.querySelector('.creador-check-mini')),
      checkOtros: filas.concat(hist).filter((b) => !/lauyks/.test(a(b))).some((b) => b.querySelector('.creador-check-mini')),
    }
  })
  check(`${movil ? 'móvil' : 'PC'}: en «En curso» cada nombre lleva a su perfil`, r.filas.length >= 3 && r.filas.every((h) => /^\/usuario\//.test(h)), r.filas.join(' '))
  check('  …y en «Los anteriores» (los tratos que ya has hecho)', r.hist.length >= 1 && r.hist.every((h) => /^\/usuario\//.test(h)), r.hist.join(' '))
  check('  …Lauyks, que es creador, con su check; los demás, sin él', r.checkLauyks && !r.checkOtros, JSON.stringify(r))
  if (!movil) {
    // Abrir el trato y tocar el nombre del título: va a su perfil.
    await page.click('.cp-trato .cp-trato-tipo')
    await page.waitForTimeout(500)
    const t = await page.evaluate(() => document.querySelector('dialog.cp-trato-dialogo[open] .cp-dlg-texto b a.cp-nombre')?.getAttribute('href'))
    check('en el pop-up del trato, el nombre del título también enlaza', /^\/usuario\//.test(t || ''), t)
    await page.keyboard.press('Escape')
    await page.waitForTimeout(300)
    const href = await page.getAttribute('.cp-trato-quien a.cp-nombre', 'href')
    await Promise.all([page.waitForURL((u) => u.pathname.startsWith('/usuario/') || u.pathname.startsWith('/usuario'), { timeout: 5000 }).catch(() => null), page.click('.cp-trato-quien a.cp-nombre')])
    check('tocar el nombre en la fila te lleva a su perfil (no abre el trato)', new URL(page.url()).pathname === href || new URL(page.url()).pathname.startsWith('/usuario'), page.url())
  }
  check('sin errores', !errores.length, errores.join(' | '))
  await ctx.close()
}

console.log('── El check en el resto de la web ──')
{
  const { contexto } = await import('./fixtures-app.mjs')
  const extra = () => { for (const p of window.__FAKE_PERFILES__ || []) if (p.username === 'Misty') p.is_creator = true }
  for (const ruta of ['/foro', '/usuarios', '/creadores', '/usuario/Misty']) {
    const ctx = await contexto(browser, false, 'user-1', extra)
    const page = await ctx.newPage()
    const errores = []
    page.on('pageerror', (e) => errores.push(String(e).slice(0, 160)))
    await page.goto(`${BASE}${ruta}`, { waitUntil: 'domcontentloaded' })
    await page.waitForTimeout(3800)
    const r = await page.evaluate(() => {
      const enl = [...document.querySelectorAll('a[href*="/usuario/"]')].filter((a) => a.offsetParent)
      const de = (re) => enl.filter((a) => re.test(decodeURIComponent(a.getAttribute('href'))) && a.textContent.trim().length > 1)
      const deMisty = de(/\/usuario\/Misty(\b|$|[?#])/)
      // Solo los que dicen su nombre (1562b): «1 post ›» o «Ver perfil» no llevan check.
      const misty = deMisty.filter((a) => /misty/i.test(a.textContent))
      const sinNombre = deMisty.filter((a) => !/misty/i.test(a.textContent) && a.querySelector('.creador-check-mini')).length
      const otros = enl.filter((a) => !/\/usuario\/Misty(\b|$|[?#])/.test(decodeURIComponent(a.getAttribute('href'))))
      return {
        misty: misty.length,
        conCheck: misty.filter((a) => a.querySelector('.creador-check-mini, .creador-check')).length,
        dobles: misty.filter((a) => a.querySelectorAll('.creador-check-mini, .creador-check').length > 1).length,
        otros: otros.filter((a) => a.querySelector('.creador-check-mini')).length,
        soloFoto: enl.filter((a) => a.textContent.trim().length < 2 && a.querySelector('.creador-check-mini')).length,
        sinNombre,
      }
    })
    if (ruta === '/usuario/Misty') check(`${ruta}: sin checks pequeños de más (el suyo ya va en la cabecera)`, r.dobles === 0 && r.otros === 0, JSON.stringify(r))
    else check(`${ruta}: el nombre de Misty (creadora) con su check, una vez`, r.misty === 0 || (r.conCheck === r.misty && r.dobles === 0), JSON.stringify(r))
    check('  …nadie más lo lleva, ni una foto sola, ni un enlace sin su nombre («1 post ›»)', r.otros === 0 && r.soloFoto === 0 && r.sinNombre === 0, JSON.stringify(r))
    check('  …sin errores', !errores.length, errores.join(' | '))
    await ctx.close()
  }
}
await browser.close()
console.log(fails ? `❌ ${fails} FALLAN` : '✅ TODO BIEN')
process.exit(fails ? 1 : 0)
