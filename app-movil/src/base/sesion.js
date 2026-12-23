// Quién eres. Entrar con el correo o con Google (en la ventana segura del sistema).
import { createContext, useContext, useEffect, useMemo, useRef, useState } from 'react'
import * as WebBrowser from 'expo-web-browser'
import { supabase } from './supabase'
import { cliente } from './datos'
import { celebrarNivel } from '../puentes/celebrar'
import { nivelDeXp } from '../../../js/niveles.js'

const Contexto = createContext({ lista: false, sesion: null })
export const usarSesion = () => useContext(Contexto)
export const usarYo = () => useContext(Contexto).sesion?.user?.id || null

export function Sesion({ children }) {
  const [e, setE] = useState({ lista: false, sesion: null, perfil: null })
  useEffect(() => {
    let vive = true
    const poner = async (sesion) => {
      if (!vive) return
      setE((a) => ({ lista: true, sesion, perfil: a.sesion?.user?.id === sesion?.user?.id ? a.perfil : null }))
      if (!sesion) return
      const { data } = await supabase.from('user_profiles').select('*').eq('id', sesion.user.id).maybeSingle()
      if (vive && data) setE((a) => ({ ...a, perfil: data }))
    }
    supabase.auth.getSession().then(({ data }) => poner(data.session)).catch(() => poner(null))
    const { data } = supabase.auth.onAuthStateChange((que, sesion) => { if (que === 'SIGNED_OUT') cliente.clear(); if (que !== 'INITIAL_SESSION') setTimeout(() => poner(sesion), 0) })
    return () => { vive = false; data.subscription.unsubscribe() }
  }, [])
  const valor = useMemo(() => ({ ...e, releer: async () => { const { data } = await supabase.from('user_profiles').select('*').eq('id', e.sesion?.user?.id).maybeSingle(); if (data) setE((a) => ({ ...a, perfil: data })) } }), [e])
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
export const entrarConCorreo = async (email, password) => { const { error } = await supabase.auth.signInWithPassword({ email: email.trim(), password }); if (error) throw error }
export const salir = () => supabase.auth.signOut()
