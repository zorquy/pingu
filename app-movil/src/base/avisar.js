// Un aviso corto abajo, desde cualquier sitio. Lo pinta <Avisador/>.
const oyentes = new Set()
export const alAvisar = (fn) => { oyentes.add(fn); return () => oyentes.delete(fn) }
export const avisar = (texto, tipo = 'success', accion = null) => { for (const f of oyentes) f({ texto, tipo, accion, en: Date.now() }) }
