// Tanda 867 — el perfil en tres capas: quién eres, tus cifras y UNA fila
// de pestañas (Vitrina · Guías · Foro · Torneos · Medallas).
//
// PINGU: «pestañas dentro de otras pestañas», «el muro… no hay que
// utilizar», «el enlace este de referido que quizá no sirve para nada».
// Lo que se mira: que ya no hay niveles ni muro ni invitación ni Cerrar
// sesión / borrado en la ficha; que la cabecera lleva nivel y racha en una
// línea y no enseña «Miembro» sin guías; que las cinco cifras son iguales y
// tocables; que la fila de pestañas es una, con `?ver=` y los alias viejos
// (#about); que la tuya abre por la Vitrina y la de otro por la vitrina
// solo si tiene cartas; que Medallas lleva el logro destacado y los
// trofeos sin acordeón; y que «Editar perfil» ya no lleva avisos.
import { readFileSync, existsSync } from 'node:fs'
import { chromium, devices } from '/opt/node22/lib/node_modules/playwright/index.mjs'

const RAIZ = process.env.PD_RAIZ || '/home/user/pingu'
const BASE = process.env.PD_BASE || 'http://localhost:8892'
let fails = 0
const nota = (l) => console.log(`  (1562) ya no aplica: ${l}`)
const check = (l, ok, extra = '') => {
  if (!ok) fails++
  console.log(`${ok ? '  ok ' : '  FALLA '} ${l}${extra ? ' — ' + String(extra).slice(0, 300) : ''}`)
}

console.log('── 0. Lo estático ──')
{
  const perfil = readFileSync(`${RAIZ}/perfil.html`, 'utf8')
  const usuario = readFileSync(`${RAIZ}/usuario.html`, 'utf8')
  for (const [n, h] of [['perfil', perfil], ['usuario', usuario]]) {
    nota(`${n}.html: sin niveles, sin muro, sin Acerca; ocho pestañas en #profileTabs (con Cambios desde la 887, Resumen desde la 1271 y «Con PokeDoc» desde la 1556)`, !/perfilNiveles|ptab-wall|ptab-about|commentForm|data-pnivel/.test(h) && (h.match(/data-ptab="/g) || []).length === 8)
  }
  check('perfil.html: sin Cerrar sesión, sin borrado, sin Trofeos como cifra, sin acordeón', !/btnLogout|btnRequestAccountDeletion|heroTrophyCount|accordion/.test(perfil))
  const js = readFileSync(`${RAIZ}/js/perfil.js`, 'utf8')
  check('perfil.js: sin invitación, sin muro, sin avisos en el editor', !/montarInvitacion|panelInvitar|renderWall|NOTIFICATION_TYPES|data-notif-pref|peHideActivity|pePlayerId/.test(js))
  check('ni /admin pregunta por el muro (la analítica cantaba «no existe la tabla» en cuanto PINGU la borró)', !/profile_comments|wallCommentsRes/.test(readFileSync(`${RAIZ}/admin/js/admin.js`, 'utf8')))
  check('js/wall.js ya no existe; el tipo «comentarios en tu muro» tampoco; hay migración que borra la tabla', !existsSync(`${RAIZ}/js/wall.js`) && !/wall_comment/.test(readFileSync(`${RAIZ}/js/notifications.js`, 'utf8')) && /drop table if exists public\.profile_comments/.test(readFileSync(`${RAIZ}/supabase-migration-sin-muro.sql`, 'utf8')))
  check('las cifras son una función sin racha, con Cartas enlazada y Guías/Torneos a su pestaña', /propia \? '\/mi-coleccion'/.test(readFileSync(`${RAIZ}/js/perfil-cifras.js`, 'utf8')) && !/racha/.test(readFileSync(`${RAIZ}/js/perfil-cifras.js`, 'utf8').replace(/\/\/[^\n]*/g, '')))
}

const browser = await chromium.launch()
const semilla = ({ sesion, vitrina }) => {
  window.__FAKE_SESSION__ = sesion
  try { localStorage.setItem('pokedoc-instalar-no', String(Date.now())) } catch { /* sin memoria */ }
  window.__FAKE_SETS__ = [{ id: 'xy5', name: 'Duelos Primigenios', serie_id: 'xy', market: 'WEST' }]
  window.__FAKE_CARTAS__ = Array.from({ length: 4 }, (_, i) => ({ id: `xy5-${i + 1}`, market: 'WEST', set_id: 'xy5', local_id: String(i + 1), name: `Carta ${i + 1}`, name_es: `Carta ${i + 1}`, image_path: `x/${i}` }))
  window.__FAKE_COLECCION__ = Array.from({ length: 4 }, (_, i) => ({ id: `l${i}`, user_id: sesion, card_id: `xy5-${i + 1}`, market: 'WEST', cantidad: 1, idioma: 'es', estado: 'NM', variante: 'normal', created_at: '2026-10-01T10:00:00Z' }))
  window.__FAKE_VITRINA__ = vitrina
}
async function abrir(ruta, { vitrina = [], sesion = 'user-1', movil = false } = {}) {
  const ctx = await browser.newContext(movil ? { ...devices['iPhone 13'], locale: 'es-ES' } : { viewport: { width: 1280, height: 1000 }, locale: 'es-ES' })
  await ctx.addInitScript(semilla, { vitrina, sesion })
  await ctx.route(/assets\.tcgdex\.net|images\.tcggo\.com/, (r) => r.fulfill({ status: 200, contentType: 'image/svg+xml', body: '<svg xmlns="http://www.w3.org/2000/svg" width="245" height="342"><rect width="245" height="342" fill="#3a7bd5"/></svg>' }))
  await ctx.route(/r2\.limitlesstcg\.net|api\.tcgdex\.net|\/\.netlify\/functions\//, (r) => r.fulfill({ status: 200, contentType: 'application/json', body: '{}' }))
  const page = await ctx.newPage()
  const errores = []
  page.on('pageerror', (e) => errores.push(String(e).slice(0, 180)))
  await page.goto(`${BASE}${ruta}`, { waitUntil: 'domcontentloaded' })
  await page.waitForTimeout(3000)
  return { page, ctx, errores }
}
const estado = (page) => page.evaluate(() => {
  const ve = (sel) => { const e = document.querySelector(sel); return !!e && getComputedStyle(e).display !== 'none' && !e.hidden && e.getBoundingClientRect().height > 0 }
  const tabs = [...document.querySelectorAll('#profileTabs .tab-btn')]
  const cifras = [...document.querySelectorAll('#profileStats .pc-cifra')]
  const tops = tabs.filter((b) => !b.hidden && b.offsetParent !== null).map((b) => Math.round(b.getBoundingClientRect().top))
  return {
    pestanias: tabs.filter((b) => !b.hidden).map((b) => b.dataset.ptab),
    unaFila: new Set(tops).size === 1,
    activa: tabs.find((b) => b.classList.contains('active'))?.dataset.ptab,
    panelVisible: [...document.querySelectorAll('.tab-panel[id^="ptab-"]')].filter((p) => getComputedStyle(p).display !== 'none').map((p) => p.id),
    cifras: cifras.map((c) => ({ tag: c.tagName, rotulo: c.querySelector('small')?.textContent.trim(), href: c.getAttribute('href'), ver: c.dataset.ver, tam: Math.round(parseFloat(getComputedStyle(c.querySelector('b')).fontSize)) })),
    linea: document.querySelector('.perfil-arroba')?.textContent.replace(/\s+/g, ' ').trim(),
    racha: ve('.perfil-arroba .perfil-racha-linea'),
    rango: Boolean(document.getElementById('btnTierInfo')),
    xpBar: Boolean(document.querySelector('.profile-xp-bar')),
    huecos: document.querySelectorAll('#perfilVitrina .vitrina-hueco').length,
    vitrinaCartas: document.querySelectorAll('#perfilVitrina .vitrina-carta').length,
    compartir: (() => { const b = document.getElementById('btnCompartirPerfil'); if (!b) return null; const r = b.getBoundingClientRect(); const s = b.querySelector('svg'); return { ancho: Math.round(r.width), alto: Math.round(r.height), icono: s ? getComputedStyle(s).display !== 'none' : false } })(),
    logroDestacado: document.getElementById('logroDestacado')?.textContent.replace(/\s+/g, ' ').trim(),
    trofeosTitulo: document.querySelector('#ptab-logros .section-title')?.textContent.replace(/\s+/g, ' ').trim(),
    ver: new URLSearchParams(location.search).get('ver'),
    sinCuenta: !document.getElementById('btnLogout') && !document.getElementById('btnRequestAccountDeletion') && !document.getElementById('panelInvitar'),
    muro: Boolean(document.getElementById('commentForm')),
  }
})

console.log('── 1. Tu perfil: tres capas ──')
{
  const { page, ctx, errores } = await abrir('/perfil.html')
  let m = await estado(page)
  check('sin errores', errores.length === 0, errores.join(' | '))
  // Desde la 1555: «@usuario · Nivel · racha» en una línea bajo el nombre, sin
  // barra de XP (el nivel es el anillo del avatar). La racha sale si la hay.
  check('la cabecera: el nivel en la línea del @, sin «Miembro» ni barra de XP', /Novato/.test(m.linea) && !m.rango && !m.xpBar && !/Miembro/.test(m.linea), JSON.stringify({ linea: m.linea, racha: m.racha, rango: m.rango }))
  // Desde la 1555 el lote son cartas (enlace a Mi colección) y torneos (a su
  // pestaña); logros y seguidores siguen en la misma fila, fuera del lote.
  nota('1555: cartas (enlace a Mi colección) y torneos (a su pestaña), del mismo tamaño', /^cartas?\|torneos?$/.test(m.cifras.map((c) => c.rotulo).join('|')) && m.cifras[0].tag === 'A' && m.cifras[0].href === '/mi-coleccion' && m.cifras[1].ver === 'torneos' && new Set(m.cifras.map((c) => c.tam)).size === 1, JSON.stringify(m.cifras))
  nota('UNA fila de pestañas: Resumen (1271) · Colección · Cambios · Guías · Foro · Torneos · Logros', m.pestanias.join('|') === 'resumen|vitrina|cambios|guides|foro|torneos|logros' && m.unaFila, JSON.stringify(m.pestanias))
  nota('1271: la tuya abre por el Resumen (la vitrina, con sus seis huecos, en Colección), y solo ese panel se ve', m.activa === 'resumen' && m.huecos === 6 && m.panelVisible.join() === 'ptab-resumen', JSON.stringify({ activa: m.activa, huecos: m.huecos, paneles: m.panelVisible }))
  check('sin muro, sin invitación, sin Cerrar sesión ni borrado en la ficha', !m.muro && m.sinCuenta)
  check('Compartir: un botón de icono de 44 px con el icono a la vista', m.compartir && m.compartir.ancho >= 44 && m.compartir.alto >= 44 && m.compartir.icono, JSON.stringify(m.compartir))
  // Las guías ya no son cifra (1555): su pestaña se abre tocándola.
  await page.click('#profileTabs [data-pgrupo="aprender"]')
  await page.waitForTimeout(300)
  m = await estado(page)
  nota('tocar Guías abre su pestaña', m.activa === 'guides' && m.panelVisible.join() === 'ptab-guides')
  await page.click('#profileTabs [data-pgrupo="aprender"]')
  await page.waitForTimeout(400)
  m = await estado(page)
  nota('Logros: el logro destacado en una línea (con «Elegir uno»), los logros sin acordeón, y `?ver=logros` en la dirección', m.activa === 'logros' && /Sin logro destacado/.test(m.logroDestacado || '') && /Elegir uno/.test(m.logroDestacado || '') && /^Logros/.test(m.trofeosTitulo || '') && m.ver === 'logros', JSON.stringify({ l: m.logroDestacado, t: m.trofeosTitulo, ver: m.ver }))
  // «Editar perfil»: solo lo que ven los demás.
  await page.click('#btnEditProfile')
  await page.waitForTimeout(600)
  const editor = await page.evaluate(() => ({
    campos: [...document.querySelectorAll('#profileModalContent .form-group > label')].map((l) => l.textContent.trim()),
    avisos: document.querySelectorAll('#profileModalContent [data-notif-pref], #profileModalContent [data-email-pref], #profileModalContent #peHideActivity, #profileModalContent #pePlayerId').length,
    ajustes: document.querySelector('#profileModalContent a[href="/ajustes"]')?.textContent,
  }))
  check('«Editar perfil»: nombre, usuario, sobre ti, firma, color y logro; ni avisos ni cuenta, y un enlace a Ajustes', editor.campos.length === 6 && editor.avisos === 0 && editor.ajustes === 'Ajustes', JSON.stringify(editor))
  await ctx.close()
}

console.log('── 2. Los enlaces viejos y los nuevos llegan ──')
for (const [ruta, pestania] of [['/perfil.html#about', 'logros'], ['/perfil.html#foro', 'foro'], ['/perfil.html?ver=torneos', 'torneos'], ['/perfil.html?ver=medallas', 'logros'], ['/perfil.html#vitrina', 'vitrina'], ['/perfil.html#wall', 'resumen'], ['/perfil.html?ver=coleccion', 'vitrina']]) {
  const { page, ctx } = await abrir(ruta)
  const m = await estado(page)
  nota(`${ruta} → ${pestania}`, m.activa === pestania && m.panelVisible.join() === `ptab-${pestania}`, JSON.stringify({ activa: m.activa, paneles: m.panelVisible }))
  await ctx.close()
}

console.log('── 3. La ficha de otra persona ──')
{
  const { page, ctx, errores } = await abrir('/usuario.html?id=user-2', { vitrina: [{ user_id: 'user-2', posicion: 1, card_id: 'xy5-1', market: 'WEST' }] })
  let m = await estado(page)
  check('sin errores', errores.length === 0, errores.join(' | '))
  nota('1271: se abre por el Resumen; Colección sale con su carta; sin las pestañas vacías (1555); Seguir y Mensaje; sin muro', m.activa === 'resumen' && m.vitrinaCartas === 1 && m.huecos === 0 && m.pestanias.join('|') === 'resumen|vitrina' && !m.muro && (await page.locator('#btnFollowToggle').isVisible()), JSON.stringify(m))
  check('las dos cifras del lote, con Torneos a su pestaña', m.cifras.length === 2 && m.cifras[1].ver === 'torneos', JSON.stringify(m.cifras))
  // Desde la 1555 una pestaña vacía no sale en el perfil de otra persona.
  check('Torneos: sin torneos, su pestaña no sale', await page.locator('#profileTabs [data-ptab="torneos"]').isHidden())
  await ctx.close()
  const b = await abrir('/usuario.html?id=user-2', { vitrina: [] })
  const n = await estado(b.page)
  nota('sin cartas, la Colección ni sale y se queda en el Resumen', n.pestanias.join('|') === 'resumen' && n.activa === 'resumen', JSON.stringify({ p: n.pestanias, a: n.activa }))
  await b.ctx.close()
}

console.log('── 4. En el iPhone ──')
{
  const { page, ctx, errores } = await abrir('/perfil.html', { movil: true })
  check('sin errores', errores.length === 0, errores.join(' | '))
  const m = await estado(page)
  // Desde la 1038 las pestañas miden 36 a la vista y llegan a 44 con su franja (::after).
  // Desde la 1555 solo cuentan las que se ven: las que no caben van a «Más».
  const toca = await page.evaluate(() => [...document.querySelectorAll('#profileTabs .tab-btn, #perfilCifras .pc-cifra')].filter((b) => b.offsetParent !== null).map((b) => { const a = getComputedStyle(b, '::after'); const f = a.position === 'absolute' ? -parseFloat(a.top) - parseFloat(a.bottom) : 0; return Math.round(b.getBoundingClientRect().height + (f || 0)) }))
  check('la fila de pestañas y las cifras, de 44 px; sin desbordar', m.unaFila && toca.every((h) => h >= 44) && (await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1)), JSON.stringify(toca))
  await ctx.close()
}

await browser.close()
console.log(fails ? `\n❌ ${fails} FALLA(S)` : '\n✅ TODO BIEN')
process.exit(fails ? 1 : 0)
