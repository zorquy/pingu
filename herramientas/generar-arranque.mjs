// LA PANTALLA DE ARRANQUE DEL IPHONE (tanda 1502, PINGU eligió lo recomendado
// de «PokeDoc, más app en el móvil»). Abierta desde la pantalla de inicio, en
// el iPhone salía un segundo en blanco: Safari no la saca del manifiesto, como
// Android, sino de una imagen por TAMAÑO de pantalla (`apple-touch-startup-
// image` con su `media`). Este script pinta una por iPhone (el icono y el
// nombre sobre el azul de la web, en Outfit) y escribe sus <link> en cada
// página, entre `<!-- arranque -->` y `<!-- /arranque -->`, detrás del
// `apple-mobile-web-app-title`. Se vuelve a correr si cambia el icono o sale un
// iPhone de otro tamaño:
//   node herramientas/generar-arranque.mjs
// (Necesita el Playwright y el ImageMagick de la máquina; no es de la web.)
import { readFileSync, writeFileSync, readdirSync, mkdirSync } from 'node:fs'
import { join, dirname } from 'node:path'
import { execFileSync } from 'node:child_process'
import { fileURLToPath } from 'node:url'

const RAIZ = join(dirname(fileURLToPath(import.meta.url)), '..')
// [ancho, alto, densidad] en puntos CSS, en vertical. Del 8 al 16 Pro Max.
export const IPHONES = [
  [440, 956, 3], [430, 932, 3], [428, 926, 3], [414, 896, 3], [414, 896, 2], [414, 736, 3],
  [402, 874, 3], [393, 852, 3], [390, 844, 3], [375, 812, 3], [375, 667, 2],
]
export const nombreDe = ([w, h, d]) => `/assets/arranque/iphone-${w * d}x${h * d}.png`
export const enlacesHtml = () => IPHONES
  .map((t) => `<link rel="apple-touch-startup-image" media="(device-width: ${t[0]}px) and (device-height: ${t[1]}px) and (-webkit-device-pixel-ratio: ${t[2]}) and (orientation: portrait)" href="${nombreDe(t)}">`)
  .join('\n  ')

const INICIO = '<!-- arranque -->'
const FIN = '<!-- /arranque -->'
const ANCLA = /(<meta name="apple-mobile-web-app-title"[^>]*>)/

// Las páginas con `apple-mobile-web-app-capable` (las que se abren como app).
export function conArranque(html) {
  const bloque = `${INICIO}\n  ${enlacesHtml()}\n  ${FIN}`
  if (html.includes(INICIO)) return html.replace(new RegExp(`${INICIO}[\\s\\S]*?${FIN}`), bloque)
  if (!ANCLA.test(html)) return html
  return html.replace(ANCLA, `$1\n  ${bloque}`)
}

async function pintar() {
  const { chromium } = await import('/opt/node22/lib/node_modules/playwright/index.mjs')
  mkdirSync(join(RAIZ, 'assets/arranque'), { recursive: true })
  const fuente = readFileSync(join(RAIZ, 'assets/fonts/outfit-variable-latin.woff2')).toString('base64')
  const icono = readFileSync(join(RAIZ, 'assets/app-icon-512.png')).toString('base64')
  // Los colores de la web en oscuro (--navy-solid y --bg de style.css): el
  // arranque es la marca, el mismo en los dos temas.
  const html = `<!doctype html><meta charset="utf-8"><style>
    @font-face { font-family: Outfit; src: url(data:font/woff2;base64,${fuente}); font-weight: 100 900 }
    html, body { margin: 0; height: 100% }
    body { background: radial-gradient(120% 70% at 50% 42%, #1e5175 0%, #0b1219 70%); display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 20px }
    img { width: 112px; height: 112px; border-radius: 26px; box-shadow: 0 18px 40px rgb(0 0 0 / 45%) }
    b { font: 700 34px Outfit, sans-serif; letter-spacing: -0.01em; color: #e8eef2 }
    b span { color: #7cbae4 }
  </style><img src="data:image/png;base64,${icono}" alt=""><b>Poke<span>Doc</span></b>`
  const b = await chromium.launch()
  for (const t of IPHONES) {
    const p = await b.newPage({ viewport: { width: t[0], height: t[1] }, deviceScaleFactor: t[2] })
    await p.setContent(html)
    await p.evaluate(() => document.fonts.ready)
    const f = join(RAIZ, nombreDe(t).slice(1))
    await p.screenshot({ path: f })
    // A 128 colores con tramado: el degradado a color verdadero pesaba 2,6 MB
    // por imagen y así ~300 KB, sin escalones que se vean.
    execFileSync('convert', [f, '-colors', '128', `PNG8:${f}`])
    await p.close()
  }
  await b.close()
}

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) {
  await pintar()
  let n = 0
  for (const f of readdirSync(RAIZ).filter((f) => f.endsWith('.html'))) {
    const antes = readFileSync(join(RAIZ, f), 'utf8')
    if (!/apple-mobile-web-app-capable/.test(antes)) continue
    const despues = conArranque(antes)
    if (despues !== antes) { writeFileSync(join(RAIZ, f), despues); n++ }
  }
  console.log(`${IPHONES.length} imágenes y ${n} páginas con su arranque`)
}
