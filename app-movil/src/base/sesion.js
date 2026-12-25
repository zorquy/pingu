// Quién eres. Entrar con el correo o con Google (en la ventana segura del sistema).
import { createContext, useContext, useEffect, useMemo, useRef, useState } from 'react'
import { Platform } from 'react-native'
import * as Apple from 'expo-apple-authentication'
import * as Crypto from 'expo-crypto'
import * as WebBrowser from 'expo-web-browser'
import { supabase } from './supabase'
import { cliente } from './datos'
import { reponer } from './pendientes'
import { guardarPreferencia, leerPreferencia } from './preferencias'
import { olvidarCuenta, recordarCuenta, tipoDe } from './cuentas'
import { celebrarNivel } from '../puentes/celebrar'
import { nivelDeXp } from '../../../js/niveles.js'

// Tu ficha de la última vez: sin red, o mientras llega, sigues siendo tú (y no «Entra y ponlo a tu gusto»).
const perfilGuardado = (id) => { try { return id ? JSON.parse(leerPreferencia(`perfil-${id}`) || 'null') : null } catch { return null } }
const Contexto = createContext({ lista: false, sesion: null })
export const usarSesion = () => useContext(Contexto)
export const usarYo = () => useContext(Contexto).sesion?.user?.id || null

export function Sesion({ children }) {
  const [e, setE] = useState({ lista: false, sesion: null, perfil: null, tipo: null })
  const de = useRef(null)
  useEffect(() => {
    let vive = true
    const poner = async (sesion) => {
      if (!vive) return
      // Otra cuenta: lo guardado de la anterior no es de esta.
      if (sesion && de.current && de.current !== sesion.user.id) cliente.clear()
      if (sesion) de.current = sesion.user.id
      // Si es una tienda se sabe del disco: sin eso, al abrir salía un momento la app de una persona.
      setE((a) => ({ lista: true, sesion, perfil: a.sesion?.user?.id === sesion?.user?.id ? a.perfil : perfilGuardado(sesion?.user?.id), sinPerfil: false, tipo: sesion ? tipoDe(sesion.user.id) : null }))
      if (!sesion) return
      recordarCuenta(sesion)
      reponer(sesion.user.id) // lo que esta cuenta dejó por enviar
      const { data } = await supabase.from('user_profiles').select('*').eq('id', sesion.user.id).maybeSingle()
      if (vive && data) { setE((a) => ({ ...a, perfil: data, tipo: data.tipo || 'persona', sinPerfil: false })); recordarCuenta(sesion, data); guardarPreferencia(`perfil-${sesion.user.id}`, JSON.stringify(data)) } else if (vive) setE((a) => ({ ...a, sinPerfil: !a.perfil }))
    }
    supabase.auth.getSession().then(({ data }) => poner(data.session)).catch(() => poner(null))
    const { data } = supabase.auth.onAuthStateChange((que, sesion) => { if (que === 'SIGNED_OUT') cliente.clear(); if (que !== 'INITIAL_SESSION') setTimeout(() => poner(sesion), 0) })
    return () => { vive = false; data.subscription.unsubscribe() }
  }, [])
  const valor = useMemo(() => ({ ...e, releer: async () => { const { data } = await supabase.from('user_profiles').select('*').eq('id', e.sesion?.user?.id).maybeSingle(); if (data) setE((a) => ({ ...a, perfil: data, sinPerfil: false })) } }), [e])
  // La XP también sube en el servidor (los retos): si al releer el perfil es otro nivel, se celebra.
  const nivel = useRef(null)
  useEffect(() => { const p = e.perfil; if (!p) { nivel.current = null; return } const N = nivelDeXp(p.total_xp); if (nivel.current?.id === p.id && N.min > nivel.current.min) celebrarNivel(N.level); nivel.current = { id: p.id, min: N.min } }, [e.perfil])
  return <Contexto.Provider value={valor}>{children}</Contexto.Provider>
}
const VUELTA = 'es.pokedoc.app://auth'
export async function entrarConGoogle() {
  const { data, error } = await supabase.auth.signInWithOAuth({ provider: 'google', options: { redirectTo: VUELTA, skipBrowserRedirect: true, queryParams: { prompt: 'select_account' } } })
  if (error) throw error
  const r = await WebBrowser.openAuthSessionAsync(data.url, VUELTA)
  if (r.type !== 'success') return false
  const u = new URL(r.url)
  const fallo = u.searchParams.get('error_description')
  if (fallo) throw new Error(fallo)
  const { error: e2 } = await supabase.auth.exchangeCodeForSession(u.searchParams.get('code') || '')
  if (e2) throw e2
  return true
}
// Con Apple (1674), solo en el iPhone y con su ventana de siempre. La app de Apple da el nombre
// una vez, la primera: se guarda entonces. `nonce`: que la respuesta sea la de esta petición.
export const APPLE = Platform.OS === 'ios'
export async function entrarConApple() {
  const nonce = Crypto.randomUUID()
  let r
  try {
    r = await Apple.signInAsync({ requestedScopes: [Apple.AppleAuthenticationScope.FULL_NAME, Apple.AppleAuthenticationScope.EMAIL], nonce: await Crypto.digestStringAsync(Crypto.CryptoDigestAlgorithm.SHA256, nonce) })
  } catch (e) { if (e.code === 'ERR_REQUEST_CANCELED') return false; throw new Error('No se ha podido entrar con Apple') }
  const { error } = await supabase.auth.signInWithIdToken({ provider: 'apple', token: r.identityToken, nonce })
  if (error) throw error
  const nombre = [r.fullName?.givenName, r.fullName?.familyName].filter(Boolean).join(' ')
  if (nombre) await supabase.auth.updateUser({ data: { full_name: nombre } }).catch(() => {})
  return true
}
export const entrarConCorreo = async (email, password) => { const { error } = await supabase.auth.signInWithPassword({ email: email.trim(), password }); if (error) throw error }
// Solo de este móvil: en los demás sigue abierta.
export const salir = async () => { const { data } = await supabase.auth.getSession(); await olvidarCuenta(data.session?.user?.id); return supabase.auth.signOut({ scope: 'local' }) }
