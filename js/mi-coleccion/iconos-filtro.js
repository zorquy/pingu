// LOS DIBUJOS DE LOS FILTROS (tanda 1512, «como Dex»: el tipo de carta, el
// orden y cada opción con su icono). Solo los baja Mi colección: la Poké Ball
// no va en js/icons.js, que pesa en la portada.
import { icons } from '../icons.js'
import { marcaDeRarezaHtml } from '../rarezas.js'
import { simboloDeTipoHtml } from './energias.js'
import { chapaDeVersionHtml } from './iconos-version.js'
import { TODAS as VERSIONES } from './variantes.js'
import { escapeHtml } from '../html.js'
import { banderaHtml } from '../precio-vista.js'
import { IDIOMAS } from '../cardmarket.js'

const POKEBALL = '<svg width="18" height="18" viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="10" fill="#e5484d" stroke="currentColor" stroke-width="1.6"/><path d="M2 12h20a10 10 0 0 1-20 0z" fill="#fff" stroke="currentColor" stroke-width="1.6"/><circle cx="12" cy="12" r="3.4" fill="#fff" stroke="currentColor" stroke-width="1.8"/></svg>'
const RAYO = '<svg width="18" height="18" viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="10.5" fill="#f2b51d"/><path d="M13.2 4 7 13.2h4.3L10.4 20l6.3-9.4h-4.3z" fill="#fff"/></svg>'
const EURO = '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><circle cx="12" cy="12" r="10"/><path d="M15.5 8.5a4.2 4.2 0 1 0 0 7"/><path d="M7 11h6M7 13.5h6"/></svg>'
const MAS = '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" aria-hidden="true"><circle cx="12" cy="12" r="9.5"/><path d="M12 8v8M8 12h8"/></svg>'
const PINCEL = '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m14 4 6 6-9 9H5v-6z"/><path d="m12 6 6 6"/></svg>'
const texto = (t) => `<b class="mc-ico-texto">${t}</b>`

// El de una categoría, por su nombre en español (lo que llevan los chips).
export function dibujoDeCategoria(nombre) {
  if (nombre === 'Pokémon' || nombre === 'Pokemon') return POKEBALL
  if (nombre === 'Entrenador' || nombre === 'Trainer') return icons.user(18)
  if (nombre === 'Energía' || nombre === 'Energy') return RAYO
  return ''
}

// El dibujo de UNA opción de filtro, venga de la pantalla que venga (1513):
// la rareza con su sello, la energía con su símbolo redondo, el tipo de carta
// con el suyo y la versión con la chapa de la web (la norma 1047c). La clave
// es la de la hoja común (hoja-filtros.js) o la de la base (`rarity`…).
export function dibujoDeOpcion(clave, valor) {
  if (clave === 'rareza' || clave === 'rarity') return marcaDeRarezaHtml(valor, { familia: true })
  if (clave === 'energia' || clave === 'types') return simboloDeTipoHtml(valor, { tam: 22 })
  if (clave === 'tipo' || clave === 'category') return dibujoDeCategoria(valor)
  if (clave === 'entrenador' || clave === 'trainer_type') return dibujoDeEntrenador(valor)
  if (clave === 'version' || clave === 'variante') {
    const id = VERSIONES.find((v) => v.nuestro === valor || v.nombre === valor)?.nuestro
    return id ? chapaDeVersionHtml(id, { nombre: false, enLinea: true }) : ''
  }
  return ''
}

// EL TIPO DE ENTRENADOR CON SU DIBUJO (1521, PINGU: «el tipo de entrenador no
// tiene icono: estadio, herramienta, objeto, partidario»). Por palabras, en
// español o en inglés, que el catálogo trae de las dos.
const ENTRENADOR = [
  [/partidari|seguidor|supporter/i, () => icons.users(18)],
  [/herramienta|tool/i, () => icons.paperclip(18)],
  [/estadio|stadium/i, () => icons.mapPin(18)],
  [/ace\s*spec|as t[aá]ctico/i, () => icons.gem(18)],
  [/m[aá]quina|technical|tm\b|rocket/i, () => icons.zap(18)],
  [/f[oó]sil|fossil/i, () => icons.leaf(18)],
  [/objeto|item/i, () => icons.package(18)],
]
export function dibujoDeEntrenador(nombre) {
  const fila = ENTRENADOR.find(([re]) => re.test(String(nombre || '')))
  return fila ? fila[1]() : icons.user(18)
}

// Las claves que van en FILAS (dibujo, nombre, cuenta y casilla, como la hoja
// de Rareza de Dex); las demás, en pastillas con su dibujo delante.
export const EN_FILAS = new Set(['rareza', 'rarity', 'tipo', 'category', 'version', 'variante', 'entrenador', 'trainer_type'])

// Una opción en fila. `atributos` lleva lo que la pantalla escucha
// (`data-grupo`, `data-valor`, `aria-pressed`…) ya escapado.
export function filaDeOpcionHtml({ dibujo = '', nombre, cuenta = null, puesto = false, atributos = '' }) {
  return `<button type="button" class="chip-filtro mc-opcion-fila${puesto ? ' activa' : ''}" ${atributos}><span class="mc-seg-ico" aria-hidden="true">${dibujo}</span><span class="mc-seg-txt">${escapeHtml(nombre)}</span>${cuenta != null ? `<em class="mc-seg-cuenta">${cuenta}</em>` : ''}<span class="mc-seg-casilla" aria-hidden="true"></span></button>`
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
    salida: icons.calendar(18),
  }[id] || ''
}

// MOSTRAR E IDIOMA, CON SU DIBUJO (1521, PINGU: «mostrar se ve horrible… los
// idiomas no tienen bandera»). Cada pantalla pinta sus botones a su manera
// (una expansión, Buscar, la Pokédex, el Mercado); esto los viste a todos al
// abrir la hoja (fila-filtros.js): Mostrar en filas con su dibujo y su
// redondel, como Dex, y cada idioma con su bandera. Se puede llamar las
// veces que haga falta: lo ya vestido no se toca.
const MOSTRAR = [
  [/^tod/i, () => icons.layoutGrid(18)],
  [/falt/i, () => MAS],
  [/tengo/i, () => icons.checkCircle(18)],
  [/cambio|doy/i, () => icons.arrowLeftRight(18)],
  [/busco|quiero/i, () => icons.heart(18)],
  [/personas|gente/i, () => icons.users(18)],
  [/tiendas/i, () => icons.store(18)],
]
const IDIOMA_POR_NOMBRE = new Map(IDIOMAS.map((i) => [i.nombre.toLowerCase(), i.id]))
export function vestirHoja(raiz) {
  for (const g of raiz?.querySelectorAll('[data-hoja="mostrar"]') || []) {
    g.classList.add('mc-mostrar-filas')
    for (const b of g.querySelectorAll('button')) {
      if (b.querySelector(':scope > .mc-seg-ico')) continue
      const fila = MOSTRAR.find(([re]) => re.test(b.textContent.trim()))
      b.insertAdjacentHTML('afterbegin', `<span class="mc-seg-ico" aria-hidden="true">${fila ? fila[1]() : ''}</span>`)
      b.insertAdjacentHTML('beforeend', '<span class="mc-seg-casilla" aria-hidden="true"></span>')
    }
  }
  for (const g of raiz?.querySelectorAll('[data-hoja="idioma"]') || []) {
    for (const b of g.querySelectorAll('button')) {
      if (b.querySelector('.pv-bandera, .mc-seg-ico')) continue
      const t = b.textContent.trim().toLowerCase()
      const id = b.dataset.valor ?? b.dataset.idioma ?? IDIOMA_POR_NOMBRE.get(t) ?? ''
      const conocido = IDIOMAS.some((i) => i.id === id)
      b.insertAdjacentHTML('afterbegin', conocido ? banderaHtml(id) : `<span class="mc-seg-ico" aria-hidden="true">${icons.globe(16)}</span>`)
      b.classList.add('mc-idioma-chip')
    }
  }
}
