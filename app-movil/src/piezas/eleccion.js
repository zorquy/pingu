// ELEGIR VARIAS CARTAS (1722): quién está elegida. Cada casilla se apunta aquí y solo se vuelve a pintar la que cambia:
// con 300 cartas, un estado de la pantalla las repintaría todas en cada toque.
import { createContext, useContext, useState, useSyncExternalStore } from 'react'

export const ContextoDeElegir = createContext(null)
export const claveDeCasilla = (c) => `${c?.id}|${c?.market || 'WEST'}|${c?.__variante || ''}`

export function crearEleccion() {
  let activa = false, S = new Set(), orden = [], agarrada = null, ocupada = false, pintada = 0
  const vistas = new Map(), oyentes = new Set(), casillas = new Set()
  const avisa = () => oyentes.forEach((f) => f())
  const E = {
    oir: (f) => { oyentes.add(f); return () => oyentes.delete(f) },
    apuntar: (c) => { casillas.add(c); return () => casillas.delete(c) }, casillas,
    // Lo que hay ahora en la lista, en su orden. Lo elegido que un filtro esconde sigue elegido.
    poner: (L) => { orden = L.map((x) => x.k); for (const x of L) vistas.set(x.k, x); avisa() },
    activa: () => activa, ocupada: () => ocupada, agarrada: () => agarrada, cuantas: () => S.size,
    marca: (k) => (agarrada === k && !activa ? 'agarrada' : activa ? S.has(k) : null),
    todasPuestas: () => orden.length > 0 && orden.every((k) => S.has(k)),
    elegidas: () => [...S].map((k) => vistas.get(k)).filter(Boolean),
    entrar: (k) => { activa = true; S = new Set(k ? [k] : []); agarrada = null; avisa() },
    salir: () => { if (!activa && !agarrada) return; activa = false; ocupada = false; S = new Set(); agarrada = null; avisa() },
    alternar: (k) => { S = new Set(S); if (!S.delete(k)) S.add(k); avisa() },
    todas: () => { const quita = E.todasPuestas(); S = new Set(S); for (const k of orden) quita ? S.delete(k) : S.add(k); avisa() },
    ocupar: (si) => { ocupada = si; avisa() },
    agarrar: (k) => { agarrada = k; avisa() },
    // Con el dedo: de la primera a la que está debajo, en el orden de la lista. Al volver atrás se sueltan.
    // Levantar el dedo al acabar de arrastrar no es tocar esa carta.
    acabaDePintar: () => { pintada = Date.now() }, recien: () => Date.now() - pintada < 150,
    foto: () => S,
    pintar: (antes, de, a, quita) => { const i = orden.indexOf(de), j = orden.indexOf(a); if (i < 0 || j < 0) return false; const n = new Set(antes); for (const k of orden.slice(Math.min(i, j), Math.max(i, j) + 1)) quita ? n.delete(k) : n.add(k); if (n.size === S.size && [...n].every((k) => S.has(k))) return false; S = n; activa = true; agarrada = null; avisa(); return true },
  }
  return E
}
export const usarEleccion = () => useState(crearEleccion)[0]
const nada = () => () => {}
export const usarDeEleccion = (E, leer) => useSyncExternalStore(E ? E.oir : nada, () => (E ? leer(E) : null))
export const usarMarca = (k) => usarDeEleccion(useContext(ContextoDeElegir), (E) => E.marca(k))
