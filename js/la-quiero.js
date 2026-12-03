import { ICONOS_COLECCION } from './mi-coleccion/iconos.js'
import { anadirDeseo, borrarDeseo } from './mi-coleccion/cambios.js'
import { showToast } from './toast.js'
import { preguntarDeseo } from './idioma-deseo.js'
import { combosDe } from './deseo-idiomas.js'
import { nombreDeVariante } from './mi-coleccion/variantes.js'
import { nombreDeCarta } from './catalogo-series.js'

export const corazon = (size = 16) => ICONOS_COLECCION.corazon(size)

export function pintarLoseta(boton, cardId, deseos) {
  if (!boton) return
  boton.dataset.quiero = cardId || ''
  boton.classList.toggle('hidden', !cardId || !Array.isArray(deseos))
  const puesta = Array.isArray(deseos) && deseos.some((d) => d.card_id === cardId)
  // Late al PONERSE (784, MV9), no al pintarse la primera vez ni al quitarse.
  const antes = boton.getAttribute('aria-pressed') === 'true'
  if (puesta && !antes && boton.dataset.quieroVisto === cardId) {
    import('./efectos.js').then(({ latir }) => latir(boton)).catch(() => {})
    // Y la mascota se asoma con ojos de corazón (1389): sale y se va.
    import('./mascota.js').then(({ mascotaMomento }) => mascotaMomento(boton, 'enamorado')).catch(() => {})
  }
  boton.dataset.quieroVisto = cardId || ''
  boton.setAttribute('aria-pressed', String(puesta))
  const rotulo = boton.querySelector('span')
  if (rotulo) rotulo.textContent = puesta ? 'La quieres' : 'La quiero'
}

export async function alternar({ userId, cardId, deseos, carta = null, alCambiar = () => {} }) {
  const suyos = deseos.filter((d) => d.card_id === cardId)
  if (suyos.length) {
    const sin = deseos.filter((d) => d.card_id !== cardId)
    alCambiar(sin)
    for (const d of suyos) await borrarDeseo(d.id)
    showToast('Quitada de «La quiero».', 'success')
    return sin
  }
  // El idioma y, si la carta tiene varias, la versión (1047).
  const r = await preguntarDeseo({ nombre: carta ? nombreDeCarta(carta) : '', market: carta?.market || 'WEST', setId: carta?.set_id || null, carta })
  if (r === undefined) return deseos
  // Un deseo por idioma y versión marcados (1128, 1129).
  const combos = r.combos || combosDe(r, carta?.market || 'WEST')
  alCambiar([...combos.map((x, i) => ({ id: `provisional-${Date.now()}-${i}`, user_id: userId, card_id: cardId, idioma: x.idioma, variante: x.variante, provisional: true })), ...deseos])
  const hechas = []
  for (const x of combos) hechas.push(await anadirDeseo({ user_id: userId, card_id: cardId, idioma: x.idioma, ...(x.variante ? { variante: x.variante } : {}) }))
  const versiones = [...new Set(combos.map((x) => x.variante).filter(Boolean))].map(nombreDeVariante)
  showToast(`En «La quiero»${versiones.length ? ` (${versiones.join(' y ')})` : ''}. Si alguien la da, te saldrá en Cruces.`, 'success')
  return [...hechas, ...deseos]
}
