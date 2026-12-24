// Los colores y las letras de PokeDoc: los mismos valores que css/style.css.
import { createContext, useContext, useMemo } from 'react'
import { useColorScheme } from 'react-native'

const claro = { oscuro: false, fondo: '#f6f8fa', caja: '#ffffff', cajaAlta: '#eef3f6', texto: '#0d1b2a', medio: '#52717f', tenue: '#94adb8', raya: '#e1eaee', azul: '#1e5175', bien: '#0b8a60', mal: '#dc2626', ambar: '#c8720a', barra: '#ffffff', velo: 'rgba(13,27,42,.45)' }
const oscuro = { oscuro: true, fondo: '#0b1219', caja: '#1a2733', cajaAlta: '#223342', texto: '#e8eef2', medio: '#9fb3bd', tenue: '#64808c', raya: '#22303c', azul: '#7cbae4', bien: '#34d399', mal: '#f87171', ambar: '#f0a940', barra: '#15212c', velo: 'rgba(0,0,0,.6)' }
// El color de cada sección, en claro y en oscuro, y la tinta que va encima.
const SECCION = {
  Inicio: [['#1e5175', '#fff'], ['#7cbae4', '#08131c']],
  Aprender: [['#0b8a60', '#fff'], ['#34b67f', '#04150d']],
  Colección: [['#9a6206', '#fff'], ['#e4b44a', '#1a1204']],
  Comunidad: [['#be185d', '#fff'], ['#f16da4', '#24060f']],
  Jugar: [['#6d3fe0', '#fff'], ['#9d7bf5', '#120a26']],
  // Una tienda, entera en su verde azulado (el de su nombre en la web).
  Tienda: [['#0b7a70', '#fff'], ['#3cc8c0', '#04201e']],
}
export const LETRA = { normal: 'Inter_400Regular', media: 'Inter_500Medium', fuerte: 'Inter_600SemiBold', negrita: 'Inter_700Bold', titulo: 'Outfit_700Bold', tituloMedio: 'Outfit_600SemiBold' }
export const M = 16 // el margen de toda la app

const Contexto = createContext(null)
export function Tema({ modo = 'sistema', children }) {
  const sistema = useColorScheme()
  const o = modo === 'sistema' ? sistema !== 'light' : modo === 'oscuro'
  return <Contexto.Provider value={o ? oscuro : claro}>{children}</Contexto.Provider>
}
export const usarTema = () => useContext(Contexto) || oscuro
const ContextoSeccion = createContext('Inicio')
export const Seccion = ContextoSeccion.Provider
export function usarAcento(nombre) {
  const t = usarTema()
  const s = useContext(ContextoSeccion)
  const [color, tinta] = (SECCION[nombre || s] || SECCION.Inicio)[t.oscuro ? 1 : 0]
  return useMemo(() => ({ color, tinta }), [color, tinta])
}
