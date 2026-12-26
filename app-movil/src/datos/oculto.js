// TAPAR LO QUE VALE TU COLECCIÓN (1707): una sola respuesta para toda la app. Antes cada pantalla guardaba la suya al abrirse, y como
// las secciones siguen vivas, tapado en Colección seguía destapado en Inicio. Lo que enseñe un total tuyo en euros pasa por aquí.
import { useSyncExternalStore } from 'react'
import { guardarPreferencia, leerPreferencia } from '../base/preferencias'

const CLAVE = 'valor-oculto', oyentes = new Set()
let oculto = null
export const estaOculto = () => (oculto ??= leerPreferencia(CLAVE) === '1')
const alternar = () => { oculto = !estaOculto(); guardarPreferencia(CLAVE, oculto ? '1' : '0'); for (const f of oyentes) f() }
export const usarOculto = () => [useSyncExternalStore((f) => { oyentes.add(f); return () => oyentes.delete(f) }, estaOculto, estaOculto), alternar]
export const TAPADO = '••••• €'
