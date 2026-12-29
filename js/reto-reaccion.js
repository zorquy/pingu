// Lo que dice un reto al contestar (1743), igual en la web y en la app: una frase corta
// (`titulo` y `texto`) y si es buena, a medias o mala (`tono`). Aquí no se pinta nada.
import { PISTAS } from './carta-del-dia.js'

const y = (L) => (L.length > 1 ? `${L.slice(0, -1).join(', ')} y ${L.at(-1)}` : L[0] || '')
const QUE = { era: 'la era', tipo: 'el tipo', rareza: 'la rareza' }
const intentos = (n) => (n === 1 ? 'Te queda 1 intento' : `Te quedan ${n} intentos`)

// ¿Qué carta es?: `det` es lo que contesta el árbitro de una carta que has dicho.
export function reaccionDeCarta(det, nombre) {
  if (!det) return { tono: '', titulo: 'Di una carta', texto: 'Verás qué tiene en común con esta.' }
  const si = ['era', 'tipo', 'rareza'].filter((k) => det[k]?.estado === 'si')
  const con = `Has acertado ${y(si.map((k) => QUE[k]))}.`
  if (det.nombre?.motivo === 'impresion') return { tono: 'casi', titulo: '¡Es ese Pokémon!', texto: 'Pero en otra carta suya.' }
  if (det.nombre?.estado === 'casi') return { tono: 'casi', titulo: '¡Muy cerca!', texto: `Es de la familia de ${nombre}.` }
  if (si.length > 1) return { tono: 'casi', titulo: '¡Te acercas!', texto: con }
  if (si.length) return { tono: 'casi', titulo: 'Algo hay', texto: con }
  return { tono: 'mal', titulo: 'Nada de nada', texto: `No se parece a ${nombre}.` }
}

// Lo que ya se sabe de la carta: lo que has acertado (`de`, en qué intento), lo que cuenta una pista
// (`valor`) y lo cerrado (`al`, con qué fallo se abre; `flecha`, por dónde ir según tu último intento).
export function loQueSeSabe(hechos = [], pistas = {}) {
  let al = hechos.length
  return PISTAS.map((k) => {
    const de = hechos.findIndex((x) => x.det?.[k]?.estado === 'si')
    if (de >= 0) return { k, estado: 'bien', de }
    if (k in pistas) return { k, estado: 'pista', valor: pistas[k] }
    const flecha = [...hechos].reverse().find((x) => x.det?.[k]?.flecha)?.det[k].flecha || null
    return { k, estado: 'cerrada', al: ++al, flecha }
  })
}

const seguidas = (L) => { let n = 0; for (const x of L) n = x ? n + 1 : 0; return n }

// `xp`: lo que acabas de ganar, si juegas con cuenta.
const suma = (xp) => (xp ? ` +${xp} XP` : '')

export function reaccionDeCaro({ respuestas = [], eco = null, xp = 0 }) {
  const n = seguidas(respuestas)
  if (eco?.bien) return { tono: 'bien', titulo: `¡Sí!${suma(xp)}`, texto: n ? `${n + 1} seguidas` : 'Sigue así' }
  if (eco) return { tono: 'mal', titulo: 'Esta no', texto: n > 1 ? 'Se corta la racha' : 'A por la siguiente' }
  return { tono: '', titulo: '¿Más cara o más barata?', texto: n >= 2 ? `${n} seguidas: esta vale el doble` : 'La de la derecha' }
}

export function reaccionDeSilueta({ fallos = 0, nombre = '' }) {
  if (!fallos) return { tono: '', titulo: '¿Quién es?', texto: 'Está borrosa: acertar ahora vale más.' }
  return { tono: 'mal', titulo: `${nombre} no es`, texto: fallos === 1 ? 'Ahora se ve mejor. Te quedan 2 intentos.' : 'Ya se ve entera. Último intento.' }
}

export function reaccionDeOrdena({ bien = [], quedan = 3 }) {
  if (!bien.length) return { tono: '', titulo: 'De la más barata a la más cara', texto: intentos(quedan) }
  const n = bien.at(-1).filter(Boolean).length
  return n ? { tono: 'casi', titulo: `${n} de ${bien.at(-1).length} en su sitio`, texto: `Las verdes ya se quedan. ${intentos(quedan)}.` } : { tono: 'mal', titulo: 'Ninguna en su sitio', texto: `${intentos(quedan)}.` }
}

export function reaccionDeExpansion({ n = 0, total = 5, eco = null, buena = '', xp = 0 }) {
  if (eco?.bien) return { tono: 'bien', titulo: `¡Eso es!${suma(xp)}`, texto: buena }
  if (eco) return { tono: 'mal', titulo: `Era ${buena}`, texto: 'A por la siguiente' }
  return { tono: '', titulo: '¿De dónde es?', texto: `Carta ${n + 1} de ${total}` }
}

// `pareja`: si las dos últimas lo eran (null, si aún no has dado la vuelta a la segunda).
export function reaccionDeParejas({ hechas = 0, movimientos = 0, pareja = null }) {
  const cuantos = `${movimientos} ${movimientos === 1 ? 'movimiento' : 'movimientos'}`
  if (pareja) return { tono: 'bien', titulo: `¡Pareja! ${hechas} de 6`, texto: cuantos }
  if (pareja === false) return { tono: 'mal', titulo: 'No son iguales', texto: 'Quédate con dónde están.' }
  if (hechas) return { tono: '', titulo: `${hechas} de 6 parejas`, texto: cuantos }
  return { tono: '', titulo: 'Encuentra las 6 parejas', texto: movimientos ? cuantos : 'Da la vuelta a dos cartas.' }
}
