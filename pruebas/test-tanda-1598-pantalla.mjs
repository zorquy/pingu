// Tanda 1598 — compartir: lo primero, «Enviar» (WhatsApp, Telegram…). La hoja abre
// en la pestaña Enviar con la imagen APAISADA; «Enviar…» abre la hoja del sistema con
// la imagen y el texto, o solo con el texto («Solo el enlace»); sin hoja del sistema
// (el ordenador), WhatsApp Web con el texto. Una guía o una noticia abre en «Solo el
// enlace». Instagram y X, como estaban.
import { chromium, BASE } from './fixtures-app.mjs'
let fails = 0
const check = (l, ok, extra = '') => { if (!ok) fails++; console.log(`${ok ? '  ok ' : '  FALLA '} ${l}${extra ? ' — ' + String(extra).slice(0, 300) : ''}`) }
const SAL = process.env.SALIDA || '/tmp'
const b = await chromium.launch()

const abrir = async ({ movil = true, compartir = true, ficheros = true } = {}) => {
  const ctx = await b.newContext(movil ? { viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true } : { viewport: { width: 1280, height: 900 } })
  const page = await ctx.newPage()
  const errores = []
  page.on('pageerror', (e) => errores.push(String(e).slice(0, 200)))
  await page.addInitScript(({ compartir, ficheros }) => {
    window.__FAKE_SESSION__ = 'user-1'
    window.__ENVIADO__ = []
    window.__ABIERTO__ = []
    window.open = (u) => { window.__ABIERTO__.push(String(u)); return null }
    if (compartir) {
      navigator.share = async (d) => { window.__ENVIADO__.push({ texto: d.text || '', ficheros: (d.files || []).map((f) => f.name + '|' + f.type) }) }
      navigator.canShare = (d) => ficheros && Boolean(d?.files)
    } else {
      try { delete Navigator.prototype.share; delete Navigator.prototype.canShare } catch {}
      navigator.share = undefined
      navigator.canShare = undefined
    }
  }, { compartir, ficheros })
  await page.goto(`${BASE}/retos`, { waitUntil: 'domcontentloaded' })
  await page.waitForTimeout(1200)
  return { ctx, page, errores }
}
const logro = (page) => page.evaluate(async () => (await import('/js/logro-compartir.js')).compartirLogro({ id: 'coleccionista', title: 'Coleccionista', description: 'Añade 100 cartas a tu colección' }))
const estado = (page) => page.evaluate(() => {
  const d = document.querySelector('dialog.ch-hoja[open]')
  const vis = (s) => { const n = d?.querySelector(s); return Boolean(n && !n.hidden && n.offsetParent !== null) }
  return {
    pestana: [...(d?.querySelectorAll('[data-ch-red]') || [])].map((x) => x.textContent.trim() + (x.getAttribute('aria-pressed') === 'true' ? '*' : '')).join('|'),
    modo: d?.querySelector('[data-ch-modo][aria-pressed="true"]')?.dataset.chModo,
    modoVis: vis('#chModo'),
    img: d?.querySelector('#chPrevia img') ? [d.querySelector('#chPrevia img').naturalWidth, d.querySelector('#chPrevia img').naturalHeight] : null,
    texto: d?.querySelector('#chPrevia pre')?.textContent || '',
    enviar: vis('[data-ch-enviar]') ? d.querySelector('[data-ch-enviar]').textContent.trim() : '',
    compartir: vis('[data-ch-compartir]'),
    copiar: vis('[data-ch-copiar]'), descargar: vis('[data-ch-descargar]'),
    nota: d?.querySelector('#chNota')?.textContent || '',
  }
})

console.log('── 1. Un logro, en el móvil ──')
{
  const { ctx, page, errores } = await abrir()
  await logro(page)
  await page.waitForTimeout(2000)
  let r = await estado(page)
  check('abre en «Enviar», la primera de tres pestañas', r.pestana === 'Enviar*|Instagram|', r.pestana)
  check('  …con «Con la imagen» marcado y la imagen apaisada (1200 × 630)', r.modo === 'imagen' && r.modoVis && r.img?.[0] === 1200 && r.img?.[1] === 630, JSON.stringify(r))
  check('  …y «Enviar…» a lo ancho, con Copiar y Descargar; sin «Compartir…»', r.enviar === 'Enviar…' && r.copiar && r.descargar && !r.compartir, JSON.stringify(r))
  await page.screenshot({ path: `${SAL}/1598-enviar.png` })
  await page.click('[data-ch-enviar]')
  await page.waitForTimeout(1200)
  let env = await page.evaluate(() => window.__ENVIADO__)
  check('«Enviar…» manda la imagen apaisada y el texto con el enlace a la hoja del sistema', env.length === 1 && env[0].ficheros[0] === 'logro-coleccionista.png|image/png' && /Coleccionista/.test(env[0].texto) && /pokedoc\.es/.test(env[0].texto), JSON.stringify(env))
  await page.click('[data-ch-modo="enlace"]')
  await page.waitForTimeout(600)
  r = await estado(page)
  check('«Solo el enlace»: enseña el texto, sin Descargar', /Coleccionista/.test(r.texto) && !r.descargar && /tarjeta/.test(r.nota), JSON.stringify(r))
  await page.click('[data-ch-enviar]')
  await page.waitForTimeout(800)
  env = await page.evaluate(() => window.__ENVIADO__)
  check('  …y manda solo el texto', env.length === 2 && env[1].ficheros.length === 0 && /pokedoc\.es/.test(env[1].texto), JSON.stringify(env[1]))
  await page.click('[data-ch-red="instagram"]')
  await page.waitForTimeout(1500)
  r = await estado(page)
  check('Instagram, como estaba: Historia vertical y «Compartir…», sin lo de Enviar', r.img?.[1] === 1920 && r.compartir && !r.enviar && !r.modoVis && !r.copiar, JSON.stringify(r))
  await page.click('[data-ch-red="x"]')
  await page.waitForTimeout(1500)
  r = await estado(page)
  check('X, como estaba: la apaisada y «Compartir…»', r.img?.[0] === 1200 && r.compartir && !r.enviar, JSON.stringify(r))
  const sobra = await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)
  check('sin desbordar', sobra <= 0, sobra)
  check('sin errores', !errores.length, errores.join(' | '))
  await ctx.close()
}

console.log('── 2. Una noticia: abre en «Solo el enlace» ──')
{
  const { ctx, page, errores } = await abrir()
  await page.evaluate(async () => (await import('/js/noticia-compartir.js')).compartirNoticia({ slug: 'nueva-expansion', title: 'Llega una expansión nueva', description: 'Todo lo que sabemos', published_at: new Date().toISOString(), kind: 'news' }))
  await page.waitForTimeout(2000)
  const r = await estado(page)
  check('la noticia abre en Enviar · Solo el enlace, con su texto y enlace', r.pestana.startsWith('Enviar*') && r.modo === 'enlace' && /pokedoc\.es\/noticias\/nueva-expansion/.test(r.texto), JSON.stringify(r))
  check('sin errores', !errores.length, errores.join(' | '))
  await ctx.close()
}

console.log('── 3. El ordenador, sin hoja del sistema ──')
{
  const { ctx, page, errores } = await abrir({ movil: false, compartir: false })
  await logro(page)
  await page.waitForTimeout(2000)
  const r = await estado(page)
  check('el botón dice «Enviar por WhatsApp»', r.enviar === 'Enviar por WhatsApp', r.enviar)
  await page.screenshot({ path: `${SAL}/1598-pc.png` })
  await page.click('[data-ch-enviar]')
  await page.waitForTimeout(800)
  const ab = await page.evaluate(() => window.__ABIERTO__)
  check('  …y abre WhatsApp Web con el texto y el enlace', ab.length === 1 && /^https:\/\/wa\.me\/\?text=/.test(ab[0]) && decodeURIComponent(ab[0]).includes('Coleccionista') && decodeURIComponent(ab[0]).includes('pokedoc.es'), ab.join())
  check('sin errores', !errores.length, errores.join(' | '))
  await ctx.close()
}
await b.close()
console.log(fails ? `\n${fails} FALLAN` : '\nTODO BIEN')
process.exit(fails ? 1 : 0)
