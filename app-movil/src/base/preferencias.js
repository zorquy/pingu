// Lo que eliges para este móvil (de momento, claro u oscuro).
import { createContext, useContext, useMemo, useState } from 'react'
import Almacen from 'expo-sqlite/kv-store'
const Contexto = createContext({ modo: 'sistema', ponerModo() {} })
export const usarPreferencias = () => useContext(Contexto)
const leer = () => { try { return Almacen.getItemSync('pd-modo') || 'sistema' } catch { return 'sistema' } }
export function Preferencias({ children }) {
  const [modo, setModo] = useState(leer)
  const v = useMemo(() => ({ modo, ponerModo: (m) => { setModo(m); Almacen.setItem('pd-modo', m).catch(() => {}) } }), [modo])
  return <Contexto.Provider value={v}>{children(modo)}</Contexto.Provider>
}
export const leerPreferencia = (k) => { try { return Almacen.getItemSync(`pd-${k}`) } catch { return null } }
export const guardarPreferencia = (k, v) => { Almacen.setItem(`pd-${k}`, String(v)).catch(() => {}) }
