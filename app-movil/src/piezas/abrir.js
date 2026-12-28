// Tocar una carta en cualquier lista: se abre creciendo desde donde está, y sabe cuáles tiene al
// lado para pasar de una a otra. Dos toques seguidos: a Quiero. Mantener pulsada: su menú. Donde se eligen varias
// (1722), el menú sale al SOLTAR, porque si el dedo se mueve empieza a elegir (piezas/Elegir.js).
import { createContext, useContext, useEffect, useRef } from 'react'
import { ContextoDeElegir, claveDeCasilla } from './eleccion'
import { vibrar } from './Toque'

const Contexto = createContext(null)
// Se envuelve una lista con <Vecinas L={cartas}>: las que están en ella se pasan con el dedo.
export function Vecinas({ L, children }) {
  const r = useRef(L); r.current = L
  return <Contexto.Provider value={r}>{children}</Contexto.Provider>
}
const llave = (c) => `${c?.id}|${c?.market || 'WEST'}`
const SEGUNDO = 340
let abierta = { k: null, en: 0, L: null }
const oyentes = new Set()
export const alSegundoToque = (f) => { oyentes.add(f); return () => oyentes.delete(f) }
export const segundoToque = () => oyentes.forEach((f) => f())
export const ES_RECIENTE = SEGUNDO

// Las vecinas de la carta que se acaba de abrir y su sitio entre ellas.
export function vecinasDe(carta) {
  const L = abierta.k === llave(carta) && Date.now() - abierta.en < 3000 ? abierta.L : null
  const V = L ? [...new Map(L.filter((c) => c?.id).map((c) => [llave(c), c])).values()] : []
  const i = V.findIndex((c) => llave(c) === llave(carta))
  // La tocada, tal cual: separadas por versiones (1710) hay varias de la misma y de aquí sale cuál se añade.
  return i < 0 ? { L: [carta], i: 0 } : { L: V.map((c, j) => (j === i ? carta : c)), i }
}

let ponerMenu = null
export const alPedirMenu = (f) => { ponerMenu = f; return () => { ponerMenu = null } }
export function usarAbrir(nav, carta, clave) {
  const ref = useRef(null); const vecinas = useContext(Contexto)
  const medir = (fn) => (ref.current?.measureInWindow ? ref.current.measureInWindow((x, y, w) => fn(w ? { x, y, w } : null)) : fn(null))
  const E = useContext(ContextoDeElegir), k = clave || claveDeCasilla(carta), casilla = useRef({}).current
  const menu = (elegir) => medir((desde) => ponerMenu?.({ carta, desde, elegir }))
  // La lista reaprovecha las casillas: la misma pasa a ser otra carta, y su clave va con ella.
  Object.assign(casilla, { ref, k, menu: () => menu(() => E.entrar(k)) })
  useEffect(() => E?.apuntar(casilla), [E])
  return {
    ref,
    tocar: () => {
      if (E?.recien()) return
      if (E?.activa()) { vibrar(); return E.alternar(k) }
      const q = llave(carta), ya = Date.now()
      // El primer toque la abre sin esperar a ver si hay un segundo; si lo hay, va a Quiero.
      if (abierta.k === q && ya - abierta.en < SEGUNDO) return segundoToque()
      abierta = { k: q, en: ya, L: vecinas?.current }
      medir((desde) => nav.navigate('Carta', { id: carta.id, market: carta.market || 'WEST', carta, desde }))
    },
    mantener: () => (E ? E.agarrar(k) : menu()),
  }
}
