// Lo que eliges para este móvil (de momento, claro u oscuro).
import { createContext, useContext, useMemo, useState } from 'react'
import Almacen from 'expo-sqlite/kv-store'
const Contexto = createContext({ modo: 'sistema', ponerModo() {}, tema: 'clasico', ponerTema() {} })
export const usarPreferencias = () => useContext(Contexto)
const leer = () => { try { return Almacen.getItemSync('pd-modo') || 'sistema' } catch { return 'sistema' } }
export function Preferencias({ children }) {
  const [modo, setModo] = useState(leer)
  const [tema, setTema] = useState(() => leerPreferencia('tema') || 'clasico')
  const v = useMemo(() => ({ tema, ponerTema: (m) => { setTema(m); guardarPreferencia('tema', m) }, modo, ponerModo: (m) => { setModo(m); Almacen.setItem('pd-modo', m).catch(() => {}) } }), [modo, tema])
  return <Contexto.Provider value={v}>{children(modo, tema)}</Contexto.Provider>
}
export const leerPreferencia = (k) => { try { return Almacen.getItemSync(`pd-${k}`) } catch { return null } }
export const guardarPreferencia = (k, v) => { Almacen.setItem(`pd-${k}`, String(v)).catch(() => {}) }
