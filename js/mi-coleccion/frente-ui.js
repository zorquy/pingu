// En la colección de otra persona, tres cuentas arriba (tanda 1687): las suyas que te faltan, las que tenéis los dos y las
// que solo tienes tú. Tocar una de las dos primeras deja solo esas cartas; otra vez, todas.
import { hojaInyectada } from '../hoja.js'
import { icons } from '../icons.js'
import { frenteAFrente } from './frente-a-frente.js'
import { claveDeLineaEnMercado } from './datos.js'

const QUE = [['faltan', 'Te faltan', 'heart'], ['dos', 'Las dos', 'checkCircle'], ['solo', 'Solo tú', 'star']]
// `suyas()`: las líneas que se ven (el catálogo puesto). `mias`: todas las tuyas.
export function montarFrente({ antesDe, suyas, mias, alCambiar }) {
  void hojaInyectada('css/frente.css')
  let ver = '', dentro = null
  const caja = document.createElement('div')
  caja.className = 'frente'; caja.setAttribute('role', 'group'); caja.setAttribute('aria-label', 'Su colección y la tuya')
  antesDe.before(caja)
  const pintar = () => {
    const de = new Set(suyas().map((l) => l.market || 'WEST')), F = frenteAFrente(suyas(), mias.filter((l) => !de.size || de.has(l.market || 'WEST')))
    if (ver && !F[ver].length) ver = ''
    dentro = ver ? new Set(F[ver].map(claveDeLineaEnMercado)) : null
    caja.hidden = !suyas().length
    caja.innerHTML = QUE.map(([k, t, i]) => `<${k === 'solo' ? 'div' : 'button type="button"'} class="frente-una frente-${k}" ${k === 'solo' ? '' : `data-frente="${k}" aria-pressed="${ver === k}" ${F[k].length ? '' : 'disabled'}`}>${icons[i](20)}<b>${F[k].length.toLocaleString('es-ES')}</b><span>${t}</span></${k === 'solo' ? 'div' : 'button'}>`).join('')
  }
  caja.addEventListener('click', (e) => { const b = e.target.closest('[data-frente]'); if (!b) return; ver = ver === b.dataset.frente ? '' : b.dataset.frente; pintar(); alCambiar(); caja.querySelector(`[data-frente="${b.dataset.frente}"]`)?.focus() })
  pintar()
  return { pintar, deja: (l) => !dentro || dentro.has(claveDeLineaEnMercado(l)) }
}
