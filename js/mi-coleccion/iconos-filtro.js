// LOS DIBUJOS DE LOS FILTROS (tanda 1512, «como Dex»: el tipo de carta, el
// orden y cada opción con su icono). Solo los baja Mi colección: la Poké Ball
// no va en js/icons.js, que pesa en la portada.
import { icons } from '../icons.js'
import { marcaDeRarezaHtml } from '../rarezas.js'
import { simboloDeTipoHtml } from './energias.js'

const POKEBALL = '<svg width="18" height="18" viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="10" fill="#e5484d" stroke="currentColor" stroke-width="1.6"/><path d="M2 12h20a10 10 0 0 1-20 0z" fill="#fff" stroke="currentColor" stroke-width="1.6"/><circle cx="12" cy="12" r="3.4" fill="#fff" stroke="currentColor" stroke-width="1.8"/></svg>'
const RAYO = '<svg width="18" height="18" viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="10.5" fill="#f2b51d"/><path d="M13.2 4 7 13.2h4.3L10.4 20l6.3-9.4h-4.3z" fill="#fff"/></svg>'
const EURO = '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><circle cx="12" cy="12" r="10"/><path d="M15.5 8.5a4.2 4.2 0 1 0 0 7"/><path d="M7 11h6M7 13.5h6"/></svg>'
const MAS = '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" aria-hidden="true"><circle cx="12" cy="12" r="9.5"/><path d="M12 8v8M8 12h8"/></svg>'
const PINCEL = '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m14 4 6 6-9 9H5v-6z"/><path d="m12 6 6 6"/></svg>'
const texto = (t) => `<b class="mc-ico-texto">${t}</b>`

// El de una categoría, por su nombre en español (lo que llevan los chips).
export function dibujoDeCategoria(nombre) {
  if (nombre === 'Pokémon') return POKEBALL
  if (nombre === 'Entrenador') return icons.user(18)
  if (nombre === 'Energía') return RAYO
  return ''
}

// El de cada orden de la hoja de Ordenar (ORDENES_DEX de orden.js).
export function dibujoDeOrden(id) {
  return {
    numero: texto('123'),
    precio: EURO,
    rareza: marcaDeRarezaHtml('Special illustration rare'),
    nombre: texto('Aa'),
    copias: icons.checkCircle(18),
    falta: MAS,
    tipo: simboloDeTipoHtml('Fire', { tam: 18 }),
    dex: icons.hash(18),
    ilustrador: PINCEL,
  }[id] || ''
}
