// VARIAS CUENTAS EN EL MISMO MÓVIL: la tuya y la de tu tienda. Cada una guarda su sesión en el
// almacén cifrado, como la que está abierta; cambiar es ponerla, sin volver a escribir nada.
import { Platform } from 'react-native'
import { cliente } from './datos'
import { seguro, supabase } from './supabase'

const CLAVE = 'pd-cuentas'
const almacen = Platform.OS === 'web' ? { getItem: async (k) => globalThis.localStorage.getItem(k), setItem: async (k, v) => globalThis.localStorage.setItem(k, v) } : seguro
const leer = async () => { try { return JSON.parse((await almacen.getItem(CLAVE)) || '[]') } catch { return [] } }
// De una en una: dos avisos de sesión seguidos se pisaban la lista.
let fila = Promise.resolve()
const enFila = (f) => (fila = fila.then(f, f))
const guardar = (L) => almacen.setItem(CLAVE, JSON.stringify(L))

export const cuentas = () => enFila(leer)
export const recordarCuenta = (sesion, perfil) => enFila(async () => {
  const id = sesion.user.id; const L = await leer(); const ya = L.find((x) => x.id === id) || {}
  const c = { ...ya, id, correo: sesion.user.email, acceso: sesion.access_token, refresco: sesion.refresh_token, ...(perfil ? { nombre: perfil.display_name || perfil.username, username: perfil.username, avatar_url: perfil.avatar_url, tipo: perfil.tipo || 'persona' } : {}) }
  if (perfil) globalThis.localStorage?.setItem(`pd-tipo-${id}`, c.tipo)
  await guardar([c, ...L.filter((x) => x.id !== id)].slice(0, 5))
}).catch(() => {})
export const olvidarCuenta = (id) => enFila(async () => guardar((await leer()).filter((x) => x.id !== id))).catch(() => {})
export const tipoDe = (id) => globalThis.localStorage?.getItem(`pd-tipo-${id}`) || null

// Cambiar. Con algo apuntado sin subir no se deja: era de la cuenta de ahora y se perdería.
export async function cambiarA(cuenta) {
  if (cliente.getMutationCache().getAll().some((m) => m.state.isPaused)) throw new Error('Tienes cosas sin subir. Espera a tener señal y prueba otra vez.')
  const { error } = await supabase.auth.setSession({ access_token: cuenta.acceso, refresh_token: cuenta.refresco })
  if (error) { await olvidarCuenta(cuenta.id); throw new Error('Esa sesión ha caducado. Entra otra vez.') }
}
