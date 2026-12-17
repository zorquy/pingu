// Tanda 1603 — Las señas de una copia con ICONOS también fuera del Mercado (PINGU:
// «ves las banderas… y pone Near Mint, Holo. Pues ponme el icono de Holo y el icono de
// Near Mint»): la tira «Da / Busca» del perfil, la carta que se enseña en Mensajes y
// la que eliges para enseñar. Las palabras siguen para el lector de pantalla.
import { chromium, contexto } from '../herramientas/propuesta-compacta/comun.mjs'
const BASE = process.env.PD_BASE || 'http://localhost:8892'
let fails = 0
const check = (l, ok, extra = '') => { if (!ok) fails++; console.log(`${ok ? '  ok ' : '  FALLA '} ${l}${extra ? ' — ' + String(extra).slice(0, 300) : ''}`) }
const b = await chromium.launch()
const visible = (el) => (el ? [...el.childNodes].map((n) => (n.nodeType === 3 ? n.textContent : n.classList?.contains('sr-only') ? '' : n.innerText || '')).join('') : '')

for (const movil of [true, false]) {
  const d = movil ? 'móvil' : 'PC'
  console.log(`── La tira del perfil (${d}) ──`)
  {
    const ctx = await contexto(b, movil, 'user-1', `window.__FAKE_COLECCION__ = [
        { id: 'o1', user_id: 'user-2', card_id: 'sv08-1', market: 'WEST', cantidad: 1, cambio: 1, idioma: 'es', estado: 'NM', variante: 'holo' },
      ];
      window.__FAKE_DESEOS__ = [{ id: 'w2', user_id: 'user-2', card_id: 'sv08-4', market: 'WEST', idioma: null, prioridad: 1, created_at: '2026-12-01T10:00:00Z' }];`)
    const page = await ctx.newPage()
    const errores = []
    page.on('pageerror', (e) => errores.push(String(e).slice(0, 180)))
    await page.goto(`${BASE}/usuario.html?id=user-2&ver=cambios`, { waitUntil: 'domcontentloaded' })
    await page.waitForSelector('#perfilCambios .pc-carta', { timeout: 10000 }).catch(() => {})
    await page.waitForTimeout(1200)
    const r = await page.evaluate((visibleSrc) => {
      const visible = eval(visibleSrc)
      return [...document.querySelectorAll('#perfilCambios .pc-carta')].map((c) => {
        const s = c.querySelector('.pc-carta-senas')
        const iconos = s?.querySelector('.senas-iconos')
        return {
          href: c.querySelector('a')?.getAttribute('href') || '',
          estado: (() => { const e = iconos?.querySelector('.chapa-estado'); if (!e) return ''; const c = e.cloneNode(true); c.querySelectorAll('.sr-only').forEach((x) => x.remove()); return c.textContent.trim() })(),
          version: iconos?.querySelector('.mc-chapa-variante')?.dataset.var || '',
          versionVisible: iconos?.querySelector('.mc-chapa-variante svg, .mc-chapa-variante img') ? getComputedStyle(iconos.querySelector('.mc-chapa-variante')).display !== 'none' : false,
          ve: iconos ? (() => { const c = iconos.cloneNode(true); c.querySelectorAll('.sr-only').forEach((x) => x.remove()); return c.textContent.replace(/\s+/g, ' ').trim() })() : '',
          lee: s?.querySelector(':scope > .sr-only')?.textContent || '',
          alto: s ? Math.round(s.getBoundingClientRect().height) : 0,
        }
      })
    }, visible.toString())
    const da = r.find((x) => x.estado)
    check(`${d}: lo que da: «Da 1», la chapa NM y el icono de holo`, da && /^Da 1/.test(da.ve) && da.estado === 'NM' && da.version === 'holo' && da.versionVisible, JSON.stringify(r))
    check(`${d}:   …sin «Near Mint» ni «Holo» escritos, que siguen para el lector de pantalla`, da && !/Near Mint|Holo/.test(da.ve) && /Near Mint/.test(da.lee) && /Holo/.test(da.lee), JSON.stringify(da))
    check(`${d}:   …en una línea`, da && da.alto > 0 && da.alto <= 26, da?.alto)
    check(`${d}: lo que busca en cualquier idioma lo sigue diciendo`, r.some((x) => /Cualquier idioma/.test(x.ve)), JSON.stringify(r))
    check(`${d}: sin errores`, !errores.length, errores.join(' | '))
    await ctx.close()
  }
  console.log(`── Mensajes (${d}) ──`)
  {
    const ctx = await contexto(b, movil, 'user-1')
    const page = await ctx.newPage()
    const errores = []
    page.on('pageerror', (e) => errores.push(String(e).slice(0, 180)))
    await page.goto(`${BASE}/mensajes.html`, { waitUntil: 'domcontentloaded' })
    await page.waitForTimeout(1500)
    const r = await page.evaluate(async () => {
      const m = await import('/js/mensajes-carta.js')
      const caja = document.createElement('div')
      caja.innerHTML = m.cartaHtml({ card_id: 'sv08-1', idioma: 'ja', estado: 'EX', variante: 'reverse', precio: 3 }) + m.cartaHtml({ card_id: 'sv08-2', idioma: 'en', estado: 'NM', gradeo: 'PSA 9' }) + m.cartaHtml({ product_id: 7 })
      document.body.append(caja)
      await new Promise((f) => setTimeout(f, 600))
      const filas = [...caja.querySelectorAll('.msg-carta')]
      const senas = (f) => f.querySelector('.senas')
      const sinSr = (el) => { if (!el) return null; const c = el.cloneNode(true); c.querySelectorAll('.sr-only').forEach((x) => x.remove()); return c.textContent.replace(/\s+/g, ' ').trim() }
      return filas.map((f) => ({
        bandera: senas(f)?.querySelector('.pv-bandera')?.dataset.idioma || '',
        pintada: senas(f)?.querySelector('.pv-bandera') ? getComputedStyle(senas(f).querySelector('.pv-bandera')).backgroundImage !== 'none' : null,
        estado: sinSr(senas(f)?.querySelector('.chapa-estado')) || '',
        gradeo: sinSr(senas(f)?.querySelector('.chapa-gradeo')) || '',
        version: senas(f)?.querySelector('.mc-chapa-variante')?.dataset.var || '',
        ve: sinSr(senas(f)?.querySelector('.senas-iconos')),
        texto: f.querySelector('.msg-carta-texto')?.innerText || '',
      }))
    })
    check(`${d}: la carta enseñada: bandera japonesa dibujada, chapa EX e icono de reverse`, r[0]?.bandera === 'ja' && r[0]?.pintada && r[0]?.estado === 'EX' && r[0]?.version === 'reverse' && !/JA|Reverse/.test(r[0]?.ve || ''), JSON.stringify(r[0]))
    check(`${d}: la gradeada, con su chapa en vez del estado`, r[1]?.gradeo && /PSA/.test(r[1].gradeo) && !r[1].estado, JSON.stringify(r[1]))
    check(`${d}: un sellado sigue diciendo «Sellado»`, r[2]?.ve === null && /Sellado/.test(r[2]?.texto), JSON.stringify(r[2]))
    check(`${d}: sin errores`, !errores.length, errores.join(' | '))
    await ctx.close()
  }
}
await b.close()
console.log(fails ? `\n${fails} FALLAN` : '\nTODO BIEN')
process.exit(fails ? 1 : 0)
