// Retar a un amigo: el mismo reto para los dos. Quien llega por el enlace ve quién le reta y, al
// acabar, el cara a cara. Las cuentas y los textos son los de la web (js/reta-puro.js).
import { useEffect, useState } from 'react'
import { Share, View } from 'react-native'
import Animated, { FadeInDown, ZoomIn } from 'react-native-reanimated'
import { usarSesion } from '../base/sesion'
import { supabase } from '../base/supabase'
import { TITULO_DEL_DUELO, duelo, enlaceDeReta, fraseDeLlegada, textoDeReta } from '../../../js/reta-puro.js'
import { Icono } from './Icono'
import { Texto } from './Texto'
import { vibrar } from './Toque'

// Lo que se compara de cada juego: `p` (null si no salió) y cómo se escribe.
export function marcadorDe(juego, E) {
  if (juego === 'parejas') return { p: E.movimientos, cuenta: `${E.movimientos} mov.` }
  if (juego === 'caro' || juego === 'expansion') { const T = E.respuestas || E.tira || [], n = T.filter(Boolean).length; return { p: n, cuenta: `${n}/5` } }
  const n = juego === 'silueta' ? E.elegidos?.length : E.intentos?.length, de = juego === 'carta' ? 6 : 3
  return { p: E.acertada ? n : null, cuenta: `${E.acertada ? n : 'X'}/${de}` }
}
export function usarRetar() {
  const { perfil } = usarSesion()
  return (r, dia, E) => { vibrar('golpe'); const m = E ? marcadorDe(r.juego, E) : { p: null, cuenta: '' }; const url = enlaceDeReta({ ruta: r.ruta, usuario: perfil?.username, ...m, dia }); Share.share({ message: `${textoDeReta({ titulo: r.titulo, cuenta: m.cuenta || null })}\n${url}`, title: `Te reto a «${r.titulo}»` }).catch(() => {}) }
}
function usarNombre(reta) {
  const [n, setN] = useState(null)
  useEffect(() => { if (reta?.usuario) supabase.from('user_profiles').select('display_name, username').ilike('username', reta.usuario).maybeSingle().then(({ data }) => setN(data?.display_name || data?.username || null), () => {}) }, [reta?.usuario])
  return n || reta?.usuario
}
export function Llega({ reta, dia, titulo }) {
  const nombre = usarNombre(reta)
  return <Animated.View entering={FadeInDown.springify()} style={{ flexDirection: 'row', alignItems: 'center', gap: 10, marginHorizontal: 16, marginBottom: 6, paddingHorizontal: 14, paddingVertical: 10, borderRadius: 18, backgroundColor: 'rgba(255,255,255,.18)' }}><Icono nombre="users" tamano={21} color="#fff" /><Texto tipo="chico" color="#fff" estilo={{ flex: 1, fontFamily: 'Inter_600SemiBold' }}>{fraseDeLlegada(reta, { hoy: dia, nombre, titulo })}</Texto></Animated.View>
}
export function CaraACara({ reta, juego, dia, E }) {
  const nombre = usarNombre(reta)
  if (!reta?.cuenta || reta.dia !== dia) return null
  const m = marcadorDe(juego, E), r = duelo(juego, m.p, reta.p)
  const lado = (c, n, gana) => <View style={{ flex: 1, alignItems: 'center', gap: 2, opacity: gana || r === 'empate' ? 1 : 0.6 }}><Texto tipo="grande" color="#fff">{c}</Texto><Texto tipo="chico" color="#ffffffd9" numberOfLines={1}>{n}</Texto></View>
  return <Animated.View entering={ZoomIn.delay(250).springify().damping(13)} style={{ alignSelf: 'stretch', padding: 16, gap: 10, borderRadius: 24, backgroundColor: 'rgba(6,12,20,.5)' }}><Texto tipo="titulo" color={r === 'pierdes' ? '#fff' : '#fde047'} centro>{TITULO_DEL_DUELO[r]}{r === 'pierdes' ? ` ${nombre || 'quien te retó'}` : ''}</Texto><View style={{ flexDirection: 'row', alignItems: 'center' }}>{lado(m.cuenta, 'Tú', r === 'ganas')}<Texto tipo="titulo" color="#ffffff99">VS</Texto>{lado(reta.cuenta, nombre || 'Quien te retó', r === 'pierdes')}</View></Animated.View>
}
