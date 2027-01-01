// Lo de tu cuenta que las tiendas piden dentro de la app (1674): el botón de Apple, borrar la
// cuenta y la gente que has bloqueado.
import { vaciarImagenes } from '../../../js/mi-coleccion/encaje.js'
import { useEffect, useState } from 'react'
import { TextInput, View } from 'react-native'
import * as Apple from 'expo-apple-authentication'
import * as WebBrowser from 'expo-web-browser'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { LETRA, M, usarTema } from '../base/tema'
import { APPLE, salir, tieneApple, unirApple, usarSesion, usarYo } from '../base/sesion'
import { supabase } from '../base/supabase'
import { avisar } from '../base/avisar'
import { WEB } from '../base/arranque'
import { bloquear, usarBloqueados } from '../datos/bloqueos'
import { genteBloqueada } from '../../../js/bloqueos.js'
import { Avatar, Boton, Fila, nombreDe } from './base'
import { Hoja } from './Hoja'
import { Icono } from './Icono'
import { Texto } from './Texto'
import { vibrar } from './Toque'

// El de Apple, sin tocar: sus normas no dejan cambiarle ni el texto ni el logo.
export const BotonApple = ({ oscuro, onPress }) => <Apple.AppleAuthenticationButton buttonType={Apple.AppleAuthenticationButtonType.CONTINUE} buttonStyle={oscuro ? Apple.AppleAuthenticationButtonStyle.WHITE : Apple.AppleAuthenticationButtonStyle.BLACK} cornerRadius={25} style={{ height: 50 }} onPress={onPress} />

// Entrar con Apple a la cuenta de siempre: desde Ajustes, o justo después de quitar la vacía (piezas/Estrenar.js).
export function usarUnirApple() {
  const yo = usarYo(), qc = useQueryClient(), [va, setVa] = useState(false)
  const unir = async () => {
    setVa(true)
    try { const si = await unirApple(); if (si) { qc.setQueryData(['con-apple', yo], true); vibrar('bien'); avisar('Hecho. Ya puedes entrar con Apple') } return si } catch (e) { vibrar('mal'); avisar(e.message, 'error'); return false } finally { setVa(false) }
  }
  return [unir, va]
}
export function UnirApple() {
  const yo = usarYo(), [unir, va] = usarUnirApple()
  const q = useQuery({ queryKey: ['con-apple', yo], enabled: APPLE && Boolean(yo), queryFn: tieneApple })
  if (!APPLE || !yo || q.data === undefined) return null
  return <Fila titulo="Entrar con Apple" debajo={q.data ? 'Unido a esta cuenta' : va ? 'Un momento…' : 'Únelo a esta cuenta'} onPress={q.data || va ? undefined : unir} izquierda={<Icono nombre="lock" color="medio" />} derecha={<Icono nombre={q.data ? 'check' : 'plus'} tamano={18} color={q.data ? '#34b67f' : 'tenue'} />} />
}

export function BorrarCuenta({ abierta, cerrar, alBorrar }) {
  const t = usarTema(); const { perfil } = usarSesion(); const [escrito, setEscrito] = useState(''); const [va, setVa] = useState(false)
  const usuario = perfil?.username || 'borrar', tienda = perfil?.tipo === 'tienda'
  useEffect(() => { if (abierta) setEscrito('') }, [abierta])
  const aLaWeb = () => { cerrar(); WebBrowser.openBrowserAsync(`${WEB}/ajustes?ver=borrar`).catch(() => {}) }
  const borrar = async () => {
    setVa(true)
    const { error } = await supabase.rpc('cuenta_borrar_ya', { p_motivo: 'Desde la app' }).then((r) => r, (error) => ({ error }))
    setVa(false)
    // Sin la migración 1612, el camino de siempre es el de la web.
    if (error && /cuenta_borrar_ya|PGRST202|42883/.test(`${error.message} ${error.code}`)) return aLaWeb()
    if (error) { vibrar('mal'); return avisar('No se ha podido borrar. Prueba otra vez', 'error') }
    await vaciarImagenes(supabase, perfil.id)
    cerrar(); await salir().catch(() => {}); avisar('Tu cuenta se ha borrado'); alBorrar?.()
  }
  const pie = tienda ? <Boton texto="Pedirlo en la web" icono="externalLink" onPress={aLaWeb} />
    : <Boton texto={va ? 'Borrando…' : 'Borrar mi cuenta ya'} color="#d92d3a" tinta="#fff" desactivado={va || escrito.trim().toLowerCase() !== usuario.toLowerCase()} onPress={borrar} />
  const L = [['trash', '#f0525f', 'Se borra', 'Tu perfil, tu colección, tus deseos, álbumes, mazos y partidas, tus mensajes y tus direcciones.'], ['messageSquare', '#7cbae4', 'Queda, sin tu nombre', 'Lo que has escrito en el foro y los tratos cerrados.'], ['clock', '#e4b44a', 'No hay vuelta atrás', tienda ? 'Es una cuenta de tienda: el equipo la revisa antes de borrarla.' : 'Se borra en el momento.']]
  return <Hoja abierta={abierta} alCerrar={cerrar} titulo="Borrar mi cuenta" pie={pie}><View style={{ paddingHorizontal: M, gap: 16 }}>
    {L.map(([i, c, a, b]) => <View key={a} style={{ flexDirection: 'row', alignItems: 'center', gap: 14 }}><View style={{ width: 46, height: 46, borderRadius: 16, alignItems: 'center', justifyContent: 'center', backgroundColor: `${c}2b` }}><Icono nombre={i} tamano={22} color={c} /></View><View style={{ flex: 1, gap: 2 }}><Texto tipo="fuerte">{a}</Texto><Texto tipo="chico" color="medio">{b}</Texto></View></View>)}
    {!tienda && <View style={{ gap: 8 }}><Texto tipo="chico" color="medio">Para confirmarlo, escribe {perfil?.username ? 'tu nombre de usuario' : 'esta palabra'}: <Texto tipo="chico">{usuario}</Texto></Texto><TextInput accessibilityLabel={perfil?.username ? 'Tu nombre de usuario' : 'Escribe borrar'} value={escrito} onChangeText={setEscrito} autoCapitalize="none" autoCorrect={false} spellCheck={false} style={{ height: 54, borderRadius: 18, paddingHorizontal: 18, fontSize: 17, fontFamily: LETRA.media, color: t.texto, backgroundColor: t.caja }} /></View>}
  </View></Hoja>
}
export function GenteBloqueada({ abierta, cerrar }) {
  const yo = usarYo(); const B = usarBloqueados()
  const q = useQuery({ queryKey: ['gente-bloqueada', yo, (B || []).join()], enabled: abierta && Boolean(B?.length), placeholderData: (x) => x, queryFn: () => genteBloqueada(yo) })
  useEffect(() => { if (abierta && B && !B.length) cerrar() }, [B?.length])
  return <Hoja abierta={abierta} alCerrar={cerrar} titulo="Gente bloqueada"><View>{(q.data || []).filter((p) => B?.includes(p.id)).map((p) => <Fila key={p.id} titulo={nombreDe(p)} izquierda={<Avatar perfil={p} />} derecha={<Boton suave texto="Desbloquear" onPress={() => bloquear(yo, p.id, false).catch(() => avisar('No se ha podido', 'error'))} />} />)}</View></Hoja>
}
