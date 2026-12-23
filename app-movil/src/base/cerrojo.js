// Cerrar tu colección con la huella, la cara o el código del móvil. Lo elige cada uno en Ajustes;
// abierta, se vuelve a cerrar al rato de salir de la app.
import { useCallback, useSyncExternalStore } from 'react'
import { AppState } from 'react-native'
import * as Huella from 'expo-local-authentication'
import { guardarPreferencia, leerPreferencia } from './preferencias'

const RATO = 30_000
let e = { puesto: leerPreferencia('cerrojo') === '1', abierto: false }, fuera = 0
const oyen = new Set()
const poner = (c) => { e = { ...e, ...c }; oyen.forEach((f) => f()) }
AppState.addEventListener('change', (x) => {
  if (x === 'background') fuera = Date.now()
  if (x === 'active' && e.abierto && fuera && Date.now() - fuera > RATO) poner({ abierto: false })
})
export const cerrojo = () => e
export function usarCerrojo() {
  const x = useSyncExternalStore((f) => { oyen.add(f); return () => oyen.delete(f) }, () => e)
  const abrir = useCallback(async () => { const si = await preguntar('Abre tu colección'); if (si) poner({ abierto: true }); return si }, [])
  return { ...x, cerrada: x.puesto && !x.abierto, abrir }
}
const preguntar = async (promptMessage) => { try { return (await Huella.authenticateAsync({ promptMessage, cancelLabel: 'Ahora no' })).success } catch { return false } }
// Devuelve por qué no se ha podido, o null. Quitarlo también pide la huella: si no, no cerraría nada.
export async function cambiarCerrojo(puesto) {
  if (puesto && !((await Huella.hasHardwareAsync().catch(() => false)) && (await Huella.isEnrolledAsync().catch(() => false)))) return 'Pon antes una huella, tu cara o un código en los ajustes del móvil'
  if (!(await preguntar(puesto ? 'Cerrar tu colección' : 'Dejarla abierta'))) return ''
  guardarPreferencia('cerrojo', puesto ? '1' : '0'); poner({ puesto, abierto: true })
  return null
}
