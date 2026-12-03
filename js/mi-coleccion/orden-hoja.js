import { ORDENES_DEX, ordenar, porNumero } from './orden.js'
import { dibujoDeOrden, filaDeOpcionHtml } from './iconos-filtro.js'
import { escapeHtml } from '../html.js'

export const SALIDA = { id: 'salida', nombre: 'Fecha de salida', natural: 'desc', frases: { desc: 'Las más nuevas primero', asc: 'Las más antiguas primero' }, corto: { desc: 'Más nuevas', asc: 'Más antiguas' } }
// En una lista de varias expansiones, «Número» es expansión y número.
export const ORDENES_LISTA = [...ORDENES_DEX.map((o) => (o.id === 'numero' ? { ...o, nombre: 'Expansión y número', frases: { asc: 'De la expansión más vieja a la más nueva', desc: 'De la más nueva a la más vieja' } } : o)), SALIDA]
export const ordenDeLista = (id) => ORDENES_LISTA.find((o) => o.id === id) || ORDENES_LISTA[0]
export const sentidoDeLista = (id, sentido) => (sentido === 'asc' || sentido === 'desc' ? sentido : ordenDeLista(id).natural)

// Lo que dice el botón Ordenar de la fila («↓ Más caras»).
export function rotuloDeOrden(id, sentido) {
  const o = ordenDeLista(id)
  const s = sentidoDeLista(id, sentido)
  return { texto: o.corto[s], sentido: s, frase: `${o.nombre}: ${o.frases[s]}` }
}

export function ordenGrupoHtml({ orden, sentido, attr }) {
  const o = ordenDeLista(orden)
  const s = sentidoDeLista(orden, sentido)
  const sentidos = [o.natural, o.natural === 'asc' ? 'desc' : 'asc']
  return `<h3>Ordenar</h3>
    <div class="mc-seg mc-orden-sentido" role="radiogroup" aria-label="En qué sentido">${sentidos
      .map((x) => `<button type="button" role="radio" data-${attr}-sentido="${x}" aria-checked="${x === s}">${escapeHtml(o.frases[x])}</button>`)
      .join('')}</div>
    <h4 class="mc-orden-por">Por</h4>
    <div class="mc-chips-filtro mc-seg-lista" role="radiogroup" aria-label="Cómo se ordenan">${ORDENES_LISTA
      .map((x) => filaDeOpcionHtml({ dibujo: dibujoDeOrden(x.id), nombre: x.nombre, puesto: x.id === o.id, atributos: `role="radio" data-${attr}-orden="${escapeHtml(x.id)}" aria-checked="${x.id === o.id}"` }))
      .join('')}</div>`
}

const fechaDe = (c) => String(c?.tcg_sets?.release_date || '')
const porSetYNumero = (a, b) => fechaDe(a).localeCompare(fechaDe(b)) || String(a.set_id || '').localeCompare(String(b.set_id || '')) || porNumero(a, b)

export function ordenarLista(cartas, id, sentido, ayudas = {}) {
  const s = sentidoDeLista(id, sentido)
  const lista = [...(cartas || [])]
  if (id === 'numero') return lista.sort((a, b) => (s === 'asc' ? 1 : -1) * porSetYNumero(a, b))
  if (id === 'salida') {
    return lista.sort((a, b) => {
      const fa = fechaDe(a)
      const fb = fechaDe(b)
      if (!fa && !fb) return porSetYNumero(a, b)
      if (!fa) return 1
      if (!fb) return -1
      return (s === 'desc' ? fb.localeCompare(fa) : fa.localeCompare(fb)) || String(a.set_id || '').localeCompare(String(b.set_id || '')) || porNumero(a, b)
    })
  }
  return ordenar(lista, ordenDeLista(id).id, { ...ayudas, sentido: s })
}

export const ordenPorExpansion = (id) => id === 'numero' || id === 'salida'
