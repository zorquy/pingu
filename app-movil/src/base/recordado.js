// Lo que se elige en una lista, para la próxima (1756). El ORDEN se guarda en el móvil. Los FILTROS duran lo que la
// app abierta: esconden cartas, y encontrarlos puestos una semana después parecería que faltan.
import { useCallback, useMemo, useSyncExternalStore } from 'react'
import { opcionesDeFiltros } from '../../../js/coleccion-filtros.js'
import { guardarPreferencia, leerPreferencia } from './preferencias'
const memoria = new Map(), oyen = new Set()
const oir = (f) => { oyen.add(f); return () => oyen.delete(f) }
const poner = (k, v) => { memoria.set(k, v); for (const f of oyen) f() }
export function usarRecordado(clave, inicial, vale) {
  const leer = () => { if (!memoria.has(clave)) { const g = leerPreferencia(clave); memoria.set(clave, g != null && (!vale || vale.includes(g)) ? g : inicial) } return memoria.get(clave) }
  const v = useSyncExternalStore(oir, leer, leer)
  const cambiar = useCallback((n) => { poner(clave, n); guardarPreferencia(clave, n) }, [clave])
  return [v, cambiar]
}
const NADA = {}
const CAMPOS = ['rareza', 'tipo', 'impresion', 'ilustrador', 'precio', 'expansion']
// De un sitio al siguiente solo valen los que aquí existen: una rareza que este set no tiene lo dejaría vacío.
export function losQueHay(f, cartas, precios) {
  if (!CAMPOS.some((k) => f[k])) return { ...f, ...Object.fromEntries(CAMPOS.map((k) => [k, null])) }
  const o = opcionesDeFiltros(cartas, precios), s = new Set(cartas.map((c) => c.set_id))
  const hay = { rareza: (v) => o.rarezas.includes(v), tipo: (v) => o.tipos.includes(v), impresion: (v) => o.impresiones.some((x) => x.id === v), ilustrador: (v) => o.ilustradores.includes(v), precio: () => o.precios.length > 0, expansion: (v) => s.has(v) }
  return { ...f, ...Object.fromEntries(CAMPOS.map((k) => [k, f[k] && hay[k](f[k]) ? f[k] : null])) }
}
// Lo que se toca cambia; lo que aquí no existe se guarda para el siguiente sitio. «Quitar todos» llega sin campos: se olvida todo.
export function trasTocar(todo, f, n) {
  if (!CAMPOS.some((k) => k in n)) return { ver: n.ver }
  const r = { ...todo, ver: n.ver }
  for (const k of CAMPOS) if ((n[k] || null) !== (f[k] || null)) r[k] = n[k] || null
  return r
}
export function usarFiltros(donde, ordenInicial, cartas, precios) {
  const kF = `filtros-${donde}`, [orden, ponerOrden] = usarRecordado(`orden-${donde}`, ordenInicial)
  const leer = () => memoria.get(kF) || NADA
  const todo = useSyncExternalStore(oir, leer, leer)
  const f = useMemo(() => ({ ...losQueHay(todo, cartas, precios), orden }), [todo, cartas, precios, orden])
  const cambiar = (x) => { const n = typeof x === 'function' ? x(f) : x; if (n.orden && n.orden !== orden) ponerOrden(n.orden); poner(kF, trasTocar(leer(), f, n)) }
  return [f, cambiar]
}
