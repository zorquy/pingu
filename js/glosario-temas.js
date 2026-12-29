// Los temas del Glosario y la palabra del día, sin pantalla: los usan la web y las apps (1738).
import { GLOSARIO } from './glosario-datos.js'

// LOS TEMAS (tanda 1568, PINGU eligió los recomendados: «Jugar · Cartas ·
// Torneos · Coleccionar»). 64 términos seguidos medían 10.700 px en el móvil;
// por temas y cada uno PLEGADO (su nombre y la primera línea; al tocarlo, lo
// demás) caben en unas tres pantallas. Un término nuevo va en su tema aquí;
// el que no está, cae en «Jugar».
export const TEMAS = [
  { id: 'jugar', nombre: 'Jugar', icono: 'zap', ids: ['activo', 'banca', 'premio', 'ko', 'retirar', 'mulligan', 'basico', 'evolucion', 'brick', 'checkmate', 'donk', 'whiff', 'misplay', 'gust', 'outs', 'wincon', 'stall', 'chip', 'ohko', 'tempo', 'setup', 'sack', 'deckout', 'lock', 'snipe', 'salir'] },
  { id: 'cartas', nombre: 'Cartas', icono: 'layers', ids: ['entrenador', 'partidario', 'objeto', 'estadio', 'herramienta', 'ex', 'tech', 'consistencia', 'motor'] },
  { id: 'torneos', nombre: 'Torneos', icono: 'trophy', ids: ['formato', 'marca', 'rotacion', 'meta', 'decklist', 'suizo', 'topcut', 'tcglive', 'matchup', 'mirror', 'bo3'] },
  { id: 'coleccionar', nombre: 'Coleccionar', icono: 'gem', ids: ['sir', 'ir', 'reverse', 'holo', 'fullart', 'nm', 'gradeo', 'setmaestro', 'secreta', 'binder', 'chase', 'pullrate', 'godpack', 'hit', 'bulk', 'fundas', 'sellado'] },
]
export const temaDe = (id) => TEMAS.find((t) => t.ids.includes(id)) || TEMAS[0]

export function palabraDelDia(fecha = new Date(), lista = GLOSARIO) {
  const orden = [...lista].sort((a, b) => a.id.localeCompare(b.id))
  if (!orden.length) return null
  const dia = Math.floor(Date.UTC(fecha.getFullYear(), fecha.getMonth(), fecha.getDate()) / 864e5)
  return orden[dia % orden.length]
}
