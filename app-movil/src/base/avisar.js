// Un aviso corto abajo, desde cualquier sitio. Lo pinta <Avisador/>.
import { dicho } from './red'
const oyentes = new Set()
export const alAvisar = (fn) => { oyentes.add(fn); return () => oyentes.delete(fn) }
// Un fallo se dice con palabras: ni en inglés ni con el código de la base (base/red.js).
export const avisar = (texto, tipo = 'success', accion = null) => { for (const f of oyentes) f({ texto: tipo === 'error' ? dicho(texto) : texto, tipo, accion, en: Date.now() }) }
