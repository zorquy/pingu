// Tanda 1762 — Imágenes propias en un álbum: subir, colocar, mover, estirar, encuadrar, título, otro que mira y PDF.
import fs from 'node:fs'
import { chromium, devices } from '/opt/node22/lib/node_modules/playwright/index.mjs'
const SAL = process.env.SAL || '', FOTO = process.env.FOTO || ''
let fails = 0
const check = (l, ok, extra = '') => { if (!ok) fails++; console.log(`${ok ? '  ok ' : '  FALLA '} ${l}${!ok ? ' — ' + JSON.stringify(extra)?.slice(0, 300) : ''}`) }
const U = '00000000-0000-4000-8000-000000000001', OTRO = '00000000-0000-4000-8000-000000000002', R = `${U}/aaaaaaaa-1.webp`
// Una imagen cuadrada hecha aquí, para no depender de nada de fuera.
const b = await chromium.launch()
const pinta = await b.newPage()
const cuadrada = FOTO ? fs.readFileSync(FOTO) : Buffer.from((await pinta.evaluate(() => { const c = document.createElement('canvas'); c.width = c.height = 800; const x = c.getContext('2d'); for (let i = 0; i < 8; i++) for (let j = 0; j < 8; j++) { x.fillStyle = `hsl(${i * 30 + j * 12} 70% ${40 + j * 4}%)`; x.fillRect(i * 100, j * 100, 100, 100) } return c.toDataURL('image/png') })).split(',')[1], 'base64')
await pinta.close()
const CARTAS = process.env.CARTAS ? JSON.parse(fs.readFileSync(process.env.CARTAS)) : Array.from({ length: 8 }, (_, i) => ({ id: `s1-${i + 1}`, set_id: 's1', local_id: String(i + 1), name: `Carta ${i + 1}`, name_es: `Carta ${i + 1}`, market: 'WEST', image_base: null, rarity: 'Common', variants: { normal: true } }))
const P = (o, n) => Array.from({ length: n }, (_, k) => (o[k] ? { id: o[k].id } : {}))
const album = (m = {}) => ({ id: '10000000-0000-4000-8000-000000000001', user_id: U, nombre: 'Mi viaje', descripcion: null, tipo: 'binder', rejilla: '3x3', paginas: 10, tapa: 'verde', portada: null, estilo: { acabado: 'lona', hojas: 'blancas', cierre: 'ninguno' }, is_public: false, cartas: [...P({ 6: CARTAS[0], 7: CARTAS[1], 8: CARTAS[2] }, 9), ...P({ 0: CARTAS[3] }, 9)], fondos: {}, updated_at: '2026-12-20T10:00:00Z', ...m })
async function abrir(movil, al, { yo = U, cubo = [], oscuro = true, tras = '' } = {}) {
  const c = await b.newContext({ ...(movil ? devices['iPhone 13'] : { viewport: { width: 1440, height: 960 }, deviceScaleFactor: SAL ? 2 : 1 }), locale: 'es-ES', colorScheme: oscuro ? 'dark' : 'light', serviceWorkers: 'block', acceptDownloads: true })
  await c.addInitScript(({ CARTAS, al, yo, cubo, oscuro, U, OTRO }) => {
    window.__FAKE_SESSION__ = yo; window.__FAKE_PERFILES__ = [[U, 'ana'], [OTRO, 'luis']].map(([id, n]) => ({ id, username: n, display_name: n, onboarded: true, onboarding_completed: true, created_at: '2026-01-01T00:00:00Z' })); window.__FAKE_CARTAS__ = CARTAS; window.__FAKE_SETS__ = [...new Set(CARTAS.map((x) => x.set_id))].map((id) => ({ id, name: id, market: 'WEST', release_date: '2025-01-17', card_count_official: 100, card_count_total: 120 }))
    window.__FAKE_COLECCION__ = CARTAS.map((x, i) => ({ id: `l${i}`, user_id: U, card_id: x.id, market: 'WEST', cantidad: 1, idioma: 'es', estado: 'NM', variante: 'normal', created_at: '2026-11-01T10:00:00Z' }))
    window.__FAKE_PRECIOS__ = CARTAS.map((x) => ({ card_id: x.id, cm_low: 10, cm_trend: 12, cm_avg30: 12, cm_updated: new Date().toISOString() }))
    window.__FAKE_ALBUMES__ = [al]; window.__FAKE_CUBO__ = { 'album-fotos': cubo }
    try { localStorage.setItem('mc-vista', 'es'); localStorage.setItem('pokedoc-theme', oscuro ? 'dark' : 'light'); localStorage.setItem('pokedoc-instalar-no', String(Date.now())) } catch {}
  }, { CARTAS, al, yo, cubo, oscuro, U, OTRO })
  await c.route(/\/\.netlify\/functions\//, (r) => r.fulfill({ status: 200, contentType: 'application/json', body: '{}' }))
  await c.route(/ejemplo\.supabase\.co\/storage/, (r) => r.fulfill({ status: 200, contentType: 'image/png', headers: { 'access-control-allow-origin': '*' }, body: cuadrada }))
  const p = await c.newPage(); const errores = []; p.on('pageerror', (e) => errores.push(String(e)))
  await p.goto(`http://localhost:8892/mi-coleccion.html?${yo === U ? 'ver=carpetas&' : ''}album=${al.id}${tras}`, { waitUntil: 'domcontentloaded' }); await p.waitForSelector('#mcAlbArchivador .mc-hoja', { timeout: 20000 }); await p.waitForTimeout(700)
  return { c, p, errores }
}
const foto = async (p, n, mas = {}) => { if (SAL) await p.screenshot({ path: `${SAL}/${n}.png`, ...mas }) }
// `s`, lo que hay guardado en la base (el doble).
const base = (p) => p.evaluate(async () => { const { supabase } = await import('/js/supabase.js'); return (await supabase.from('user_albums').select('*')).data[0].fondos })

async function pcYmovil(movil) {
  const q = movil ? 'móvil' : 'PC'
  const { c, p, errores } = await abrir(movil, album())
  const sube = async () => { await p.click('#mcAlbImagen'); await p.setInputFiles('.mc-foto-dlg input[type=file]', { name: 'x.png', mimeType: 'image/png', buffer: cuadrada }); await p.waitForSelector('.mc-foto-formas') }
  await p.click('#mcAlbImagen'); await p.waitForSelector('.mc-foto-zona'); await foto(p, `${q}-1-anadir`)
  check(`${q}: dice que solo lo abre su dueño`, (await p.textContent('.mc-foto-dlg')).includes('privado'))
  await p.keyboard.press('Escape')
  await sube(); await p.waitForTimeout(500); await foto(p, `${q}-2-huecos`)
  check(`${q}: la cuadrada propone 6 huecos, la mejor`, /6 huecos · 3 × 2/.test(await p.textContent('.mc-foto-forma[aria-checked=true]')), await p.textContent('.mc-foto-formas'))
  check(`${q}: la ventana no se sale`, await p.evaluate(() => { const d = document.querySelector('.mc-foto-dlg'); return d.scrollWidth <= d.clientWidth + 1 }))
  await p.click('[data-colocar]'); await p.waitForSelector('.mc-foto.puesta'); await p.waitForTimeout(900); await foto(p, `${q}-3-puesta`)
  const g = await p.evaluate(() => { const f = document.querySelector('.mc-foto').getBoundingClientRect(), B = [...document.querySelector('.mc-hoja').querySelectorAll('.mc-bolsillo')].map((x) => x.getBoundingClientRect()); return { dx: f.left - B[0].left, dy: f.top - B[0].top, dr: f.right - B[2].right, db: f.bottom - B[5].bottom, n: B.length } })
  check(`${q}: tapa justo de la casilla 1 a la 6`, [g.dx, g.dy, g.dr, g.db].every((x) => Math.abs(x) < 1.5) && g.n === 9, g)
  let f = await base(p)
  check(`${q}: se guarda la ruta, no la dirección`, f[0]?.img?.[0]?.r.startsWith(`${U}/`) && f[0].img[0].c === 3 && f[0].img[0].f === 2, f)
  // Estirar de la esquina: de 3×2 a 2×2.
  const esq = await p.locator('.mc-foto [data-esq=se]').boundingBox(), paso = await p.evaluate(() => { const B = document.querySelectorAll('.mc-hoja .mc-bolsillo'); return B[1].getBoundingClientRect().left - B[0].getBoundingClientRect().left })
  const arrastra = async (x, y, dx, dy) => { await p.mouse.move(x, y); await p.mouse.down(); await p.mouse.move(x + dx / 2, y + dy / 2, { steps: 4 }); await p.mouse.move(x + dx, y + dy, { steps: 4 }); await p.mouse.up(); await p.waitForTimeout(700) }
  await arrastra(esq.x + esq.width / 2, esq.y + esq.height / 2, -paso, 0)
  f = await base(p); check(`${q}: estirando la esquina pasa a 2 × 2`, f[0].img[0].c === 2 && f[0].img[0].f === 2, f[0])
  const caja = await p.locator('.mc-foto.puesta').boundingBox()
  await arrastra(caja.x + caja.width / 2, caja.y + caja.height / 2, paso, 0)
  f = await base(p); check(`${q}: arrastrándola cambia de columna`, f[0].img[0].x === 1 && f[0].img[0].y === 0, f[0])
  check(`${q}: y no se pasa de página`, (await p.textContent('#mcAlbPaginas')).startsWith('Página 1'))
  await p.click('[data-foto-hacer=encuadrar]'); await p.fill('.mc-foto-barra input', '2'); await p.dispatchEvent('.mc-foto-barra input', 'change')
  const c2 = await p.locator('.mc-foto.puesta').boundingBox(); await arrastra(c2.x + c2.width / 2, c2.y + c2.height / 2, 60, 30); await foto(p, `${q}-4-encuadrar`)
  f = await base(p); check(`${q}: encuadrar guarda el acercado y hacia dónde`, f[0].img[0].z === 2 && f[0].img[0].px < 50 && f[0].img[0].py < 50, f[0])
  await p.click('[data-foto-hacer=listo]'); await p.click('[data-foto-hacer=entera]'); await p.waitForTimeout(700); await foto(p, `${q}-5-entera`)
  check(`${q}: «Entera» la enseña entera`, (await base(p))[0].img[0].e === true && await p.locator('.mc-foto-entera').count() === 1)
  await p.click('[data-foto-hacer=entera]'); await p.click('[data-foto-hacer=listo]'); check(`${q}: «Listo» la suelta`, await p.locator('.mc-foto.puesta, .mc-foto-barra').count() === 0)
  // Título
  await p.click('#mcAlbMenu summary'); await p.click('#mcAlbTituloHoja'); await p.fill('.mc-foto-titulos input', 'Pueblo de inicio'); await p.keyboard.press('Enter'); await p.waitForTimeout(800)
  check(`${q}: el título sale en la hoja y cabe`, (await p.textContent('.mc-hoja-titulo')) === 'Pueblo de inicio'); await foto(p, `${q}-6-titulo`)
  const g2 = await p.evaluate(() => { const f = document.querySelector('.mc-foto').getBoundingClientRect(), B = [...document.querySelector('.mc-hoja').querySelectorAll('.mc-bolsillo')].map((x) => x.getBoundingClientRect()); return [f.left - B[1].left, f.top - B[1].top, f.right - B[5].right, f.bottom - B[5].bottom] })
  check(`${q}: con título, la imagen sigue en sus bolsillos`, g2.every((x) => Math.abs(x) < 1.5), g2)
  if (!movil) check('PC: las dos hojas, igual de altas', await p.evaluate(() => { const [a, b] = [...document.querySelectorAll('.mc-hoja')].map((h) => h.querySelector('.mc-bolsillo').getBoundingClientRect().top); return Math.abs(a - b) < 1 }))
  check(`${q}: dice lo que tienes en lo que ves`, /Lo que tienes aquí/.test(await p.textContent('#mcAlbValor')), await p.textContent('#mcAlbValor'))
  // Con el teclado
  await p.focus('.mc-foto'); await p.keyboard.press('Enter'); await p.waitForSelector('.mc-foto.puesta'); await p.keyboard.press('ArrowLeft'); await p.waitForTimeout(700)
  f = await base(p); check(`${q}: con las flechas se mueve y no pasa página`, f[0].img[0].x === 0 && (await p.textContent('#mcAlbPaginas')).startsWith('Página 1'), f[0])
  await p.keyboard.press('Delete'); await p.waitForTimeout(700); check(`${q}: Supr la quita y el título se queda`, !(await base(p))[0].img && (await base(p))[0].titulo === 'Pueblo de inicio')
  await p.click('.toast button'); await p.waitForTimeout(700); check(`${q}: y «Deshacer» la trae`, (await base(p))[0].img?.length === 1)
  // Lo subido se puede volver a usar y borrar
  await p.click('#mcAlbImagen'); await p.waitForSelector('.mc-foto-mia'); await foto(p, `${q}-7-tuyas`)
  check(`${q}: «Tus imágenes» enseña la subida`, /1 de 20/.test(await p.textContent('.mc-foto-dlg')))
  await p.click('[data-borrar="0"]'); await p.click('[data-borrar="0"]'); await p.waitForTimeout(800)
  check(`${q}: borrarla la quita de la página y del cubo`, !(await base(p))[0].img?.length && await p.evaluate(() => window.__BORRADAS__.length) === 1)
  check(`${q}: sin errores`, !errores.length, errores)
  await c.close()
}
async function resto() {
  const F = { 0: { titulo: 'Pueblo', img: [{ r: R, x: 0, y: 0, c: 3, f: 2, px: 50, py: 50, z: 1 }] } }
  // Añadir una carta se salta los bolsillos que tapa la imagen
  const a = await abrir(true, album({ fondos: F, cartas: P({ 6: CARTAS[0] }, 9) }))
  const sitio = await a.p.evaluate(async () => { const E = await import('/js/mi-coleccion/encaje.js'); const f = { columnas: 3, filas: 3, porPagina: 9 }; const al = window.__FAKE_ALBUMES__[0]; return al.cartas.findIndex((c, i) => !c.id && !E.tapado(al.fondos, i, f)) })
  check('el primer hueco libre es el 8, no el 1', sitio === 7, sitio)
  // El PDF
  await a.p.click('#mcAlbMenu summary'); await a.p.click('#mcAlbImprimirImagenes'); await a.p.waitForSelector('dialog [data-si]')
  check('el PDF dice seis piezas', /6 piezas de 63 × 88 mm/.test(await a.p.textContent('dialog[open]')), await a.p.textContent('dialog[open]'))
  const [baja] = await Promise.all([a.p.waitForEvent('download', { timeout: 20000 }), a.p.click('dialog [data-si]')])
  const pdf = fs.readFileSync(await baja.path()); if (SAL) fs.writeFileSync(`${SAL}/piezas.pdf`, pdf)
  check('y baja un PDF de dos hojas', pdf.subarray(0, 5).toString() === '%PDF-' && /\/Count 2/.test(pdf.toString('latin1')), pdf.length)
  // Compartir la página
  await a.p.click('#mcAlbMenu summary'); await a.p.click('#mcAlbPagina'); await a.p.waitForSelector('dialog[open] img, dialog[open] canvas', { timeout: 20000 }); await a.p.waitForTimeout(2500); await foto(a.p, 'compartir')
  check('la imagen de compartir no lleva precio', !/€/.test(await a.p.textContent('dialog[open]')))
  check('sin errores al imprimir y compartir', !a.errores.length, a.errores)
  await a.c.close()
  // Otra persona que mira el álbum público
  const o = await abrir(false, album({ fondos: F, is_public: true }), { yo: OTRO })
  check('otra persona ve la imagen y el título, y no los puede tocar', await o.p.locator('.mc-foto').count() === 1 && /Pueblo/.test(await o.p.textContent('.mc-hoja-titulo')) && await o.p.locator('.mc-foto[role=button], .mc-hoja-titulo button').count() === 0)
  check('no ve lo que vale, y puede reportar el álbum', !(await o.p.textContent('#mcAlbValor')) && await o.p.isVisible('#mcAlbReportar')); await foto(o.p, 'otra-persona')
  await o.p.click('#mcAlbReportar'); await o.p.click('[data-pm=reportar]'); await o.p.click('dialog[open] [type=submit]'); await o.p.waitForTimeout(600)
  const rep = await o.p.evaluate(async () => { const { supabase } = await import('/js/supabase.js'); return (await supabase.from('content_reports').select('*')).data })
  check('el reporte llega como álbum', rep?.some((x) => x.content_type === 'album'), rep)
  check('sin errores al mirar', !o.errores.length, o.errores); await o.c.close()
  // Sin la migración, nada de esto
  const viejo = album(); delete viejo.fondos
  const v = await abrir(true, viejo)
  check('sin la SQL no sale el botón y el álbum va como siempre', !(await v.p.isVisible('#mcAlbImagen')) && await v.p.locator('.mc-bolsillo').count() === 9 && !v.errores.length, v.errores); await v.c.close()
  const s = await abrir(false, album({ tipo: 'set', set_id: CARTAS[0].set_id }))
  check('en un álbum de una expansión tampoco', !(await s.p.isVisible('#mcAlbImagen'))); await s.c.close()
  const cl = await abrir(false, album({ fondos: F }), { oscuro: false }); await foto(cl.p, 'PC-claro'); await cl.c.close()
}
await Promise.all([pcYmovil(false), pcYmovil(true), resto()].map((x) => x.catch((e) => check('sin romperse', false, String(e).slice(0, 400)))))
await b.close()
console.log(fails ? `\n❌ ${fails} FALLOS` : '\n✅ TODO BIEN'); process.exit(fails ? 1 : 0)
