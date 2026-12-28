// CAMBIAR AQUÍ MISMO: tienes delante a la otra persona. Uno enseña su código, el otro lo lee y al
// momento salen las cartas en las que os cruzáis. De ahí, a la mesa de cambio, para daros la mano.
import { useLayoutEffect, useRef, useState } from 'react'
import { ScrollView, View, useWindowDimensions } from 'react-native'
import { CameraView, useCameraPermissions } from 'expo-camera'
import { useIsFocused } from '@react-navigation/native'
import { useQuery } from '@tanstack/react-query'
import Animated, { ZoomIn } from 'react-native-reanimated'
import { aparecer } from '../base/muelle'
import { M, Seccion, usarTema } from '../base/tema'
import { usarSesion, usarYo } from '../base/sesion'
import { supabase } from '../base/supabase'
import { lanzar } from '../base/datos'
import { avisar } from '../base/avisar'
import { Texto } from '../piezas/Texto'
import { Senas } from '../piezas/Senas'
import { vibrar } from '../piezas/Toque'
import { Icono } from '../piezas/Icono'
import { PestanasArriba } from '../piezas/PestanasArriba'
import { Vecinas } from '../piezas/abrir'
import { Avatar, Boton, Fallo, Siluetas, Vacio, nombreDe } from '../piezas/base'
import { anchoDe } from '../piezas/bloques'
import { usarParaCambiar } from '../datos/tratos'
import { euros } from '../../../js/cardmarket.js'
import { precioRealDe } from '../datos/precio'
import { CartaConPrecio, SinCuenta } from './Coleccion'
import { QR } from './Tuyo'

export const enlaceEnPersona = (u) => `https://pokedoc.es/usuario/${encodeURIComponent(u)}?cambio=1`
// Vale el código de cambiar, el de tu perfil o su enlace.
export const usuarioDelCodigo = (x) => { try { const u = new URL(x); const p = u.pathname.split('/').filter(Boolean); return /(^|\.)pokedoc\.es$/.test(u.hostname) && p[0] === 'usuario' && p[1] ? decodeURIComponent(p[1]) : null } catch { return null } }
export default function EnPersona({ route, navigation }) {
  const { perfil } = usarSesion(); const yo = usarYo(); const { width } = useWindowDimensions(); const cerca = useIsFocused()
  const [ver, setVer] = useState(route.params?.leer ? 'leer' : 'mio'); const [quien, setQuien] = useState(route.params?.username || null); const [permiso, pedir] = useCameraPermissions(); const malo = useRef(0)
  useLayoutEffect(() => navigation.setOptions({ title: quien ? '' : 'Cambiar aquí mismo' }), [quien])
  if (!yo || !perfil?.username) return <SinCuenta icono="arrowLeftRight" titulo="Cambiar aquí mismo" texto="Entra y verás al momento en qué os cruzáis." />
  if (quien) return <Cruce username={quien} navigation={navigation} otraVez={() => { setQuien(null); setVer('leer') }} />
  const lee = ({ data }) => {
    const u = usuarioDelCodigo(data)
    if (u && u !== perfil.username) { vibrar('bien'); return setQuien(u) }
    if (Date.now() - malo.current > 2600) { malo.current = Date.now(); avisar(u ? 'Ese es tu propio código' : 'Ese código no es de PokeDoc', 'error') }
  }
  const lado = Math.min(width - 2 * M, 380)
  return <Seccion value="Colección"><View style={{ flex: 1 }}><PestanasArriba opciones={[{ id: 'mio', texto: 'Mi código', icono: 'scan' }, { id: 'leer', texto: 'Leer el suyo', icono: 'camera' }]} elegida={ver} alElegir={setVer} />
    {ver === 'mio' ? <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center', gap: 20, padding: M, paddingBottom: 60 }}><Animated.View entering={ZoomIn.duration(200)} style={{ alignItems: 'center', gap: 14, padding: 20, borderRadius: 34, backgroundColor: '#fff' }}><QR texto={enlaceEnPersona(perfil.username)} tamano={Math.min(250, width - 120)} /><View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}><Avatar perfil={perfil} tamano={34} /><Texto tipo="titulo" color="#0d1b2a">{nombreDe(perfil)}</Texto></View></Animated.View><Texto color="medio" centro>Que lo lea quien tienes delante</Texto></View>
      : <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center', gap: 18, paddingBottom: 60 }}><View style={{ width: lado, height: lado, borderRadius: 34, overflow: 'hidden', alignItems: 'center', justifyContent: 'center', backgroundColor: '#05090d' }}>
        {permiso?.granted ? cerca && <CameraView style={{ position: 'absolute', inset: 0 }} facing="back" barcodeScannerSettings={{ barcodeTypes: ['qr'] }} onBarcodeScanned={lee} /> : <View style={{ alignItems: 'center', gap: 14 }}><Icono nombre="camera" tamano={44} color="#fff" /><Boton texto="Abrir la cámara" onPress={pedir} /></View>}
        {permiso?.granted && <View pointerEvents="none" style={{ width: lado * 0.62, height: lado * 0.62, borderRadius: 34, borderWidth: 5, borderColor: 'rgba(255,255,255,.9)' }} />}</View><Texto color="medio" centro>Apunta a su código</Texto></View>}
  </View></Seccion>
}
function Cruce({ username, navigation, otraVez }) {
  const { perfil } = usarSesion(); const { width } = useWindowDimensions(); const t = usarTema(); const w = anchoDe(width - 28, 3)
  const otro = useQuery({ queryKey: ['quien', username], queryFn: async () => lanzar(await supabase.from('user_profiles').select('id, username, display_name, avatar_url').ilike('username', username.replace(/[%_\\]/g, '\\$&')).maybeSingle()) })
  const o = otro.data, q = usarParaCambiar(o?.id)
  if ((otro.isError && !otro.data) || (q.isError && !q.data)) return <Fallo reintentar={() => { otro.refetch(); q.refetch() }} />
  if (otro.isPending || (o && q.isPending)) return <Siluetas n={3} alto={180} />
  if (!o) return <Vacio icono="user" titulo="No encuentro a esa persona" boton="Leer otro código" onPress={otraVez} />
  const P = q.data.P, da = q.data.suyas.filter((x) => x.pega), doy = q.data.mias.filter((x) => x.pega)
  const suma = (L) => L.reduce((s, x) => s + (precioRealDe(P, x.carta, x.idioma) || 0), 0)
  const n = da.length + doy.length
  const bandeja = (titulo, L, color) => L.length > 0 && <Animated.View entering={aparecer()} style={{ marginHorizontal: M, padding: 14, gap: 12, borderRadius: 26, backgroundColor: t.caja }}><View style={{ flexDirection: 'row' }}><Texto tipo="titulo" color={color} estilo={{ flex: 1 }}>{titulo}</Texto><Texto tipo="titulo">{euros(suma(L))}</Texto></View><Vecinas L={L.map((x) => x.carta)}><View style={{ flexDirection: 'row', flexWrap: 'wrap', columnGap: 10, rowGap: 12 }}>{L.slice(0, 12).map((x) => <CartaConPrecio key={x.id} carta={x.carta} ancho={w} precio={precioRealDe(P, x.carta, x.idioma)} debajo={<Senas x={x} />} />)}</View></Vecinas></Animated.View>
  return <Seccion value="Colección"><View style={{ flex: 1 }}><ScrollView contentContainerStyle={{ gap: 14, paddingBottom: 120 }}>
    <View style={{ alignItems: 'center', gap: 12, paddingVertical: 8 }}><View style={{ flexDirection: 'row', alignItems: 'center', gap: 14 }}><Avatar perfil={perfil} tamano={66} /><Icono nombre="arrowLeftRight" tamano={28} color="#e4b44a" /><Avatar perfil={o} tamano={66} /></View><Texto tipo="grande" centro estilo={{ paddingHorizontal: M }}>{n ? `${nombreDe(o)} y tú os cruzáis en ${n}` : `Con ${nombreDe(o)}, ningún cruce`}</Texto></View>
    {bandeja('Te da', da, t.oscuro ? '#34d399' : '#0b8a60')}{bandeja('Le das', doy, t.oscuro ? '#f0a940' : '#9a6206')}
    {!n && <Vacio icono="arrowLeftRight" titulo="Pero podéis cambiar igual" texto="Pon en la mesa lo que queráis de cada uno." />}
  </ScrollView><View style={{ position: 'absolute', left: M, right: M, bottom: 24, flexDirection: 'row', gap: 10 }}><Boton suave icono="camera" onPress={otraVez} estilo={{ width: 60 }} /><Boton icono="arrowLeftRight" texto={n ? 'A la mesa' : 'Montar un cambio'} estilo={{ flex: 1 }} onPress={() => navigation.navigate('Proponer', { otro: o, envio: 'mano', prefill: { suyas: da.map((x) => x.card_id), mias: doy.map((x) => x.card_id) } })} /></View></View></Seccion>
}
