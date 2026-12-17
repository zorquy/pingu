// Tanda 1601 — La ficha completa de una carta salía con el dorso y los ataques
// sin nombre (PINGU, Drampa del McDonald's 2024: «en la ficha completa no se ve…
// creo que está mal»), mientras el pop-up de Mi colección la enseñaba bien.
//
// Lo que se comprueba:
//   · lo puro: faltanNombres / completarNombres (por posición, solo si las dos
//     listas miden lo mismo, sin tocar lo que ya tiene nombre) y que
//     detalleEnEspanol coge del inglés los nombres que el español no trae;
//   · el servidor pide image_tcggo y serie_id, como el cliente;
//   · el dorso de pokemontcg.io (404 con una imagen de 640 × 892) cuenta como
//     fallo: la <img> salta a la siguiente de la cadena, y el lienzo tampoco lo usa;
//   · /carta con una carta guardada sin nombres en los ataques los pinta con los
//     del inglés.
import { chromium } from '/opt/node22/lib/node_modules/playwright/index.mjs'
import { readFileSync } from 'node:fs'
import { deflateSync } from 'node:zlib'

let fails = 0
const check = (l, ok, extra = '') => {
  if (!ok) fails++
  console.log(`${ok ? '  ok ' : '  FALLA '} ${l}${extra ? ' — ' + String(extra).slice(0, 300) : ''}`)
}
const BASE = process.env.PD_BASE || 'http://localhost:8892'
const WEB = process.env.PD_WEB || process.env.PD_RAIZ || '/home/user/pingu'

// ── Lo puro ──
const d = await import(`${WEB}/js/carta-detalle.js`)
{
  const es = { attacks: [{ cost: ['Colorless'], damage: '20' }, { cost: ['Colorless', 'Colorless', 'Colorless'], damage: '100+', name: '' }], abilities: null }
  const en = { attacks: [{ name: 'Rally Back', cost: ['Colorless'], damage: '20', effect: 'A' }, { name: 'Berserk', cost: ['C'], damage: '100+', effect: 'B' }] }
  check('faltanNombres ve los ataques sin nombre', d.faltanNombres(es) && !d.faltanNombres(en) && !d.faltanNombres({}) && !d.faltanNombres(null))
  const r = d.completarNombres(es, en)
  check('completarNombres pone los del otro idioma, por posición', r.attacks.map((a) => a.name).join('|') === 'Rally Back|Berserk' && r.attacks[0].damage === '20', JSON.stringify(r.attacks))
  check('y el texto si el suyo no lo traía', r.attacks[1].effect === 'B')
  const conUno = { attacks: [{ name: 'Mío', cost: [] }, { cost: [] }] }
  check('lo que ya tiene nombre no se toca', d.completarNombres(conUno, en).attacks[0].name === 'Mío')
  check('si las listas no miden lo mismo, se queda como estaba', d.completarNombres(es, { attacks: [en.attacks[0]] }).attacks === es.attacks)
  check('si el otro tampoco los tiene, los mismos ataques (no se repinta)', d.completarNombres(es, es).attacks === es.attacks)
  const pedidas = []
  const tcgdex = {
    es: { name: 'Drampa', category: 'Pokemon', attacks: [{ cost: ['Incoloro'], damage: 20 }] },
    en: { name: 'Drampa', category: 'Pokemon', attacks: [{ name: 'Rally Back', cost: ['Colorless'], damage: 20 }] },
  }
  const e = await d.detalleEnEspanol('2024sv-15', async (url) => { pedidas.push(url); return tcgdex[url.split('/')[4]] || null })
  check('detalleEnEspanol: el español, con los nombres del inglés', e.idioma === 'es' && e.fila.attacks?.[0]?.name === 'Rally Back', JSON.stringify(e.fila.attacks))
  check('y solo pide el inglés porque faltaban', pedidas.length === 2 && /\/en\/cards\//.test(pedidas[1]))
  const p2 = []
  await d.detalleEnEspanol('x-1', async (url) => { p2.push(url); return tcgdex.en })
  check('con nombres en el primero no pide nada más', p2.length === 1)
  const e3 = await d.detalleEnEspanol('x-2', async (url) => { if (/\/en\//.test(url)) throw new Error('caída'); return tcgdex.es })
  check('si el inglés falla, se queda el español como venía', e3?.idioma === 'es' && !e3.fila.attacks[0].name)
}

// ── El servidor pide lo que usa la cadena de la foto ──
{
  const ms = readFileSync(`${WEB}/netlify/edge-functions/meta-social.js`, 'utf8')
  const col = ms.match(/const COLUMNAS_CARTA =([\s\S]*?)\n\n/)?.[1] || ''
  check('la ficha del servidor pide image_tcggo y el serie_id del set', /image_tcggo/.test(col) && /tcg_sets\([^)]*serie_id/.test(col), col.slice(0, 200))
}

// ── El dorso de pokemontcg.io ──
const esc = await import(`${WEB}/js/escaneo-carta.js`)
{
  const cad = esc.cadenaDeEscaneo({ id: '2024sv-15', set_id: '2024sv', local_id: '15', market: 'WEST' }, null, 'high')
  const at = esc.atributosDeEscaneo(cad)
  check('con pokemontcg.io en la cadena, la <img> lleva el aviso del dorso', /onload="/.test(at) && /pokemontcg/.test(at))
  const sin = esc.atributosDeEscaneo(['https://assets.tcgdex.net/en/a/b/1/high.webp'])
  check('sin pokemontcg.io, no', !/onload=/.test(sin))
}

function png(w, h, rgb) {
  const crc = (() => { const t = []; for (let n = 0; n < 256; n++) { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; t[n] = c >>> 0 } return (b) => { let c = 0xffffffff; for (const x of b) c = t[(c ^ x) & 255] ^ (c >>> 8); return (c ^ 0xffffffff) >>> 0 } })()
  const trozo = (tipo, datos) => { const l = Buffer.alloc(4); l.writeUInt32BE(datos.length); const td = Buffer.concat([Buffer.from(tipo), datos]); const c = Buffer.alloc(4); c.writeUInt32BE(crc(td)); return Buffer.concat([l, td, c]) }
  const ihdr = Buffer.alloc(13); ihdr.writeUInt32BE(w, 0); ihdr.writeUInt32BE(h, 4); ihdr[8] = 8; ihdr[9] = 2
  const fila = Buffer.concat([Buffer.from([0]), Buffer.alloc(w * 3, 0).map((_, i) => rgb[i % 3])])
  const crudo = Buffer.concat(Array.from({ length: h }, () => fila))
  return Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), trozo('IHDR', ihdr), trozo('IDAT', deflateSync(crudo)), trozo('IEND', Buffer.alloc(0))])
}
const DORSO = png(640, 892, [30, 60, 160])
const BUENA = png(600, 825, [200, 40, 40])

const browser = await chromium.launch()
async function contexto() {
  const ctx = await browser.newContext({ viewport: { width: 1280, height: 1000 }, locale: 'es-ES', serviceWorkers: 'block' })
  await ctx.route(/images\.pokemontcg\.io/, (r) => r.fulfill({ status: 404, contentType: 'image/png', body: DORSO }))
  await ctx.route(/limitlesstcg|assets\.tcgdex\.net|scrydex|jsdelivr|githubusercontent/, (r) => r.fulfill({ status: 404, body: '' }))
  await ctx.route(/images\.tcggo\.com/, (r) => r.fulfill({ status: 200, contentType: 'image/png', body: BUENA }))
  return ctx
}

// La <img> salta el dorso, y el lienzo tampoco se lo queda.
{
  const ctx = await contexto()
  const page = await ctx.newPage()
  await page.goto(`${BASE}/index.html`, { waitUntil: 'domcontentloaded' })
  const r = await page.evaluate(async () => {
    const esc = await import('/js/escaneo-carta.js')
    const caja = document.createElement('div')
    caja.innerHTML = `<img ${esc.atributosDeEscaneo(['https://images.pokemontcg.io/mcd24/15_hires.png', 'https://images.tcggo.com/drampa.png'])}>`
    document.body.append(caja)
    const img = caja.querySelector('img')
    await new Promise((fin) => { const t = setInterval(() => { if (/tcggo/.test(img.src) && img.complete) { clearInterval(t); fin() } }, 50); setTimeout(() => { clearInterval(t); fin() }, 4000) })
    const solo = document.createElement('div')
    solo.innerHTML = `<img ${esc.atributosDeEscaneo(['https://images.pokemontcg.io/zzz/1.png'], 'this.remove()')}>`
    document.body.append(solo)
    await new Promise((fin) => setTimeout(fin, 1200))
    const { fotoParaElLienzo } = await import('/js/imagen-compartir.js')
    const lienzo = await fotoParaElLienzo(['https://images.pokemontcg.io/zzz/2.png'])
    const lienzo2 = await fotoParaElLienzo(['https://images.pokemontcg.io/zzz/3.png', 'https://images.tcggo.com/x.png'])
    const { probarCadena } = await import('/js/reto-fotos.js')
    return {
      src: img.src, ancho: img.naturalWidth, solo: Boolean(solo.querySelector('img')),
      lienzo: lienzo ? lienzo.naturalWidth : null, lienzo2: lienzo2 ? lienzo2.naturalWidth : null,
      probar: await probarCadena(['https://images.pokemontcg.io/zzz/4.png']),
      probar2: await probarCadena(['https://images.pokemontcg.io/zzz/5.png', 'https://images.tcggo.com/y.png']),
    }
  })
  check('la <img> pasa del dorso a la siguiente de la cadena', /tcggo/.test(r.src) && r.ancho === 600, JSON.stringify(r))
  check('si el dorso es lo único, la cadena se agota (no se queda el dorso)', !r.solo)
  check('el lienzo no dibuja el dorso: sigue con la siguiente o se queda sin foto', r.lienzo2 === 600 && (r.lienzo === null || r.lienzo !== 640), JSON.stringify(r))
  check('probarCadena cuenta el dorso como fallo', r.probar === 'falla' && r.probar2 === 'ok', `${r.probar} ${r.probar2}`)
  await ctx.close()
}

// /carta con los ataques guardados sin nombre
{
  const ctx = await contexto()
  const SETS = [{ id: '2024sv', name: "McDonald's Collection 2024", serie_id: 'misc', market: 'WEST', release_date: '2024-08-01', card_count_official: 15, card_count_total: 15 }]
  const CARTAS = [{
    id: '2024sv-15', market: 'WEST', set_id: '2024sv', local_id: '15', name: 'Drampa', name_es: 'Drampa', name_search: 'drampa', image_path: null,
    image_tcggo: 'https://images.tcggo.com/drampa.png', category: 'Pokemon', types: ['Colorless'], hp: 130, stage: 'Basic', detalle_at: '2026-01-01T00:00:00Z',
    attacks: [{ cost: ['Colorless'], damage: '20', name: '' }, { cost: ['Colorless', 'Colorless', 'Colorless'], damage: '100+' }],
  }]
  await ctx.addInitScript(({ SETS, CARTAS }) => { window.__FAKE_SETS__ = SETS; window.__FAKE_CARTAS__ = CARTAS }, { SETS, CARTAS })
  const pedidas = []
  await ctx.route(/api\.tcgdex\.net/, (r) => {
    pedidas.push(r.request().url())
    const en = /\/en\/cards\/2024sv-15/.test(r.request().url())
    r.fulfill({ status: en ? 200 : 404, contentType: 'application/json', body: en ? JSON.stringify({ name: 'Drampa', category: 'Pokemon', attacks: [{ name: 'Rally Back', cost: ['Colorless'], damage: 20 }, { name: 'Berserk', cost: ['Colorless', 'Colorless', 'Colorless'], damage: '100+' }] }) : '{}' })
  })
  await ctx.route(/\/\.netlify\/functions\//, (r) => r.fulfill({ status: 200, contentType: 'application/json', body: '{}' }))
  const page = await ctx.newPage()
  const errores = []
  page.on('pageerror', (e) => errores.push(String(e).slice(0, 180)))
  await page.goto(`${BASE}/carta.html?id=2024sv-15`, { waitUntil: 'domcontentloaded' })
  await page.waitForFunction(() => /Rally Back/.test(document.querySelector('.carta-ataques')?.textContent || ''), null, { timeout: 8000 }).catch(() => {})
  const r = await page.evaluate(() => ({
    nombres: [...document.querySelectorAll('.carta-mov-nombre')].map((p) => p.textContent.trim()),
    foto: document.querySelector('.carta-scan img')?.src || '',
  }))
  check('/carta pinta los ataques con su nombre (del inglés)', r.nombres.length === 2 && /Rally Back/.test(r.nombres[0]) && /Berserk/.test(r.nombres[1]), JSON.stringify(r.nombres))
  check('y la foto es la de TCGGO, no el dorso', /tcggo/.test(r.foto), r.foto)
  check('pidió el inglés de esa carta', pedidas.some((u) => /\/en\/cards\/2024sv-15/.test(u)), pedidas.join(' '))
  check('sin errores de JavaScript', !errores.length, errores.join(' | '))
  await ctx.close()
}

await browser.close()
console.log(fails ? `\n${fails} FALLAN` : '\nTODO BIEN')
process.exit(fails ? 1 : 0)
