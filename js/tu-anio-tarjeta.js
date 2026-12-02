// LA TARJETA DE «TU 2026» EN INICIO, ARRIBA DEL TODO (tanda 1517, PINGU: «yo
// lo pondría arriba del todo, que se vea»), y su pop-up UNA vez por persona y
// por ola (el 15, «ya está aquí»; el 31, «ya está completo»), nunca encima de
// otra ventana. El sitio lo reserva `data-tu-anio` (generar-temporada.mjs) y
// esto entra por `import()` desde home.js solo esos días. No pide datos: la
// tarjeta lleva tres cartas fijas de adorno y tus cifras están en /tu-2026.
import { getSession } from './app.js'
import { icons } from './icons.js'
import { hojaInyectada } from './hoja.js'
import { fase, seVe, ANIO } from './tu-anio-fecha.js'
import { regaloToca, claveDeRegalo } from './fiestas-puro.js'

const CDN = 'https://assets.tcgdex.net/en'
const ADORNO = [`${CDN}/sv/sv03.5/205/low.webp`, `${CDN}/sv/sv03.5/199/low.webp`, `${CDN}/sv/sv08/238/low.webp`]
const abanico = () => `<span class="tat-cartas" aria-hidden="true">${ADORNO.map((src) => `<img src="${src}" alt="" width="76" height="106" loading="lazy" decoding="async" onerror="this.remove()">`).join('')}</span>`

export function tarjetaHtml({ conCuenta, f }) {
  const completo = f === 'completo'
  if (!conCuenta) {
    return `<a class="tat" href="/tu-2026"><span class="tat-texto"><small>Tu ${ANIO} en cartas</small><b>¿Cómo sería tu ${ANIO} en PokeDoc?</b><span>Apunta tus cartas y mira tu año en historias: tu Pokémon, tu energía y tu forma de coleccionar.</span><span class="tat-boton">Mirar cómo es</span></span>${abanico()}</a>`
  }
  return `<a class="tat" href="/tu-2026?ver=1"><span class="tat-texto"><small>${completo ? 'Ya está completo' : 'Ya está aquí'}</small><b>Tu ${ANIO} en PokeDoc</b><span>Tus cartas del año, tu Pokémon, tu energía y tu forma de coleccionar, en historias para compartir.</span><span class="tat-boton">${icons.sparkles(16)} Ver mi ${ANIO}</span></span>${abanico()}</a>`
}

const LLAVE = (f) => `pd-tu-anio-pop-${f}`

function abrirPop(f, { doc = document } = {}) {
  doc.body.insertAdjacentHTML('beforeend', `<dialog class="tat-pop" aria-labelledby="tatPopTitulo">
      ${abanico()}
      <small>${f === 'completo' ? 'Ya está completo' : 'Ya está aquí'}</small>
      <h2 id="tatPopTitulo">Tu ${ANIO} en PokeDoc</h2>
      <p>Lo que has coleccionado este año, en historias: tu carta más cara, tu Pokémon, tu energía y tu forma de coleccionar.</p>
      <a class="tat-boton" href="/tu-2026?ver=1">${icons.sparkles(16)} Ver mi ${ANIO}</a>
      <button type="button" class="tat-luego" data-tat-cerrar>Ahora no</button>
    </dialog>`)
  const pop = doc.body.lastElementChild
  pop.addEventListener('click', (e) => { if (e.target.closest('[data-tat-cerrar]') || e.target === pop) pop.close() })
  pop.addEventListener('close', () => pop.remove())
  pop.showModal()
  return pop
}

// ¿Hay otra ventana de fiesta que va antes? El día de una fiesta con la suya
// (Inocentes, Nochevieja —que ya lleva a tu año—, Reyes) y mientras Delibird
// tenga un regalo sin abrir, el pop-up de tu año espera a la visita siguiente:
// los dos a la vez se pisaban y el regalo no salía.
export function fiestaPrimero({ doc = document, win = window } = {}) {
  const { fiesta, temporada } = doc.documentElement.dataset
  if (fiesta) return true
  if (temporada !== 'navidad' || !regaloToca()) return false
  try { return win.localStorage.getItem(claveDeRegalo()) !== '1' && win.localStorage.getItem('pd-sin-navidad') !== '1' } catch { return true }
}

export async function montarTarjeta({ doc = document, win = window } = {}) {
  const sitio = doc.getElementById('tuAnio')
  // `?temporada=tu-anio` la enseña antes de tiempo (PINGU y las pruebas), como
  // las fiestas.
  const f = /[?&]temporada=tu-anio\b/.test(win.location.search) ? 'abierto' : fase()
  if (!sitio || !seVe(f)) return
  const [s] = await Promise.all([getSession().catch(() => null), hojaInyectada('css/tu-anio-tarjeta.css')])
  sitio.innerHTML = tarjetaHtml({ conCuenta: !!s, f })
  sitio.classList.add('tat-lista')
  // El pop-up, una vez por ola y con cuenta, cuando la página ya está quieta
  // y sin otra ventana encima (la de Novedades, un aviso del equipo…).
  if (!s) return
  let visto = true
  try { visto = win.localStorage.getItem(LLAVE(f)) === '1' } catch { /* sin almacén, no se insiste */ }
  if (visto || fiestaPrimero({ doc, win })) return
  const cuando = win.requestIdleCallback || ((fn) => win.setTimeout(fn, 1200))
  cuando(() => {
    if (doc.querySelector('dialog:modal')) return
    try { win.localStorage.setItem(LLAVE(f), '1') } catch { /* igual */ }
    abrirPop(f, { doc })
  })
}
