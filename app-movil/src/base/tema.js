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

// LOS TEMAS (1717): cada uno tiñe el fondo, las cajas y el color que manda. El texto y los avisos no cambian: se
// leen igual en todos.
const T = (fondo, caja, cajaAlta, raya, barra, color, tinta) => ({ fondo, caja, cajaAlta, raya, barra, acento: [color, tinta] })
// En claro, el gris de los textos pequeños va un punto más oscuro: sobre una caja teñida no llegaba a leerse bien.
const C = (...x) => ({ ...T(...x), medio: '#48636f' })
export const TEMAS = {
  clasico: { nombre: 'PokeDoc', dex: 875 }, // Eiscue: la mascota
  fuego: { nombre: 'Fuego', letra: 'R', dex: 6, oscuro: T('#170b08', '#2a1611', '#38201a', '#38211a', '#20110d', '#ff8a4c', '#260c02'), claro: C('#fdf5f1', '#ffffff', '#fbe7de', '#f3ddd3', '#ffffff', '#c2410c', '#fff') },
  agua: { nombre: 'Agua', letra: 'W', dex: 9, oscuro: T('#06131d', '#0f2434', '#173348', '#173044', '#0b1c2a', '#54b8f5', '#02131f'), claro: C('#f1f8fd', '#ffffff', '#dfeffa', '#d3e6f3', '#ffffff', '#0b6cad', '#fff') },
  planta: { nombre: 'Planta', letra: 'G', dex: 3, oscuro: T('#08140d', '#13261a', '#1c3626', '#1b3324', '#0e1d14', '#5fcf86', '#04170b'), claro: C('#f3faf4', '#ffffff', '#e0f2e4', '#d3e8d8', '#ffffff', '#14793f', '#fff') },
  rayo: { nombre: 'Rayo', letra: 'L', dex: 25, oscuro: T('#15120a', '#272112', '#362e18', '#352d19', '#1d190e', '#f8cf3e', '#1d1600'), claro: C('#fdfaef', '#ffffff', '#f9efcd', '#efe4bf', '#ffffff', '#8a6500', '#fff') },
  psiquico: { nombre: 'Psíquico', letra: 'P', dex: 151, oscuro: T('#130b1b', '#241632', '#322045', '#312043', '#1a1025', '#cf94ff', '#1a0630'), claro: C('#faf5fd', '#ffffff', '#efe2f9', '#e6d6f2', '#ffffff', '#8437bd', '#fff') },
  siniestro: { nombre: 'Siniestro', letra: 'D', dex: 197, oscuro: T('#000000', '#131313', '#202020', '#1f1f1f', '#0a0a0a', '#e8c25a', '#191200'), claro: C('#f4f4f3', '#ffffff', '#e6e6e4', '#dadad7', '#ffffff', '#2b2b2b', '#fff') },
  dragon: { nombre: 'Dragón', letra: 'N', dex: 384, oscuro: T('#07130f', '#122823', '#1b3932', '#1a3630', '#0c1d18', '#e2b93f', '#1a1300'), claro: C('#f3f9f6', '#ffffff', '#dff0e9', '#d1e5dc', '#ffffff', '#806000', '#fff') },
  navidad: { nombre: 'Navidad', dex: 225, oscuro: T('#160a0d', '#2b1418', '#3b1d22', '#3a1e23', '#1f0f12', '#f2d9a0', '#2a1a02'), claro: C('#fdf6f5', '#ffffff', '#f8e3e1', '#efd6d3', '#ffffff', '#b3202c', '#fff') },
}
const Contexto = createContext(null)
// Navidad sale en la lista del 22 de diciembre al 6 de enero. Quien la tenga puesta vuelve sola al de siempre después.
export const enNavidad = (d = new Date()) => (d.getMonth() === 11 ? d.getDate() >= 22 : d.getMonth() === 0 && d.getDate() <= 6)
export const temasDeHoy = (d) => Object.entries(TEMAS).filter(([k]) => k !== 'navidad' || enNavidad(d))
export function Tema({ modo = 'sistema', tema = 'clasico', children }) {
  const sistema = useColorScheme()
  const o = modo === 'sistema' ? sistema !== 'light' : modo === 'oscuro'
  const base = o ? oscuro : claro, x = (tema !== 'navidad' || enNavidad()) && TEMAS[tema]?.[o ? 'oscuro' : 'claro']
  const v = useMemo(() => (x ? { ...base, ...x, tema } : base), [base, x])
  return <Contexto.Provider value={v}>{children}</Contexto.Provider>
}
export const usarTema = () => useContext(Contexto) || oscuro
const ContextoSeccion = createContext('Inicio')
export const Seccion = ContextoSeccion.Provider
export function usarAcento(nombre) {
  const t = usarTema()
  const s = useContext(ContextoSeccion)
  const [color, tinta] = t.acento || (SECCION[nombre || s] || SECCION.Inicio)[t.oscuro ? 1 : 0]
  return useMemo(() => ({ color, tinta }), [color, tinta])
}
