// Mantener pulsada una carta: se levanta de la lista y sale lo que se suele hacer con ella, sin
// abrirla. Uno para toda la app (App.js); lo pide piezas/abrir.js.
import { useEffect, useState } from 'react'
import { ScrollView, Share, View, useWindowDimensions } from 'react-native'
import { LinearGradient } from 'expo-linear-gradient'
import Animated, { FadeIn } from 'react-native-reanimated'
import { useQueryClient } from '@tanstack/react-query'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { M, usarTema } from '../base/tema'
import { usarYo } from '../base/sesion'
import { avisar } from '../base/avisar'
import { WEB } from '../base/arranque'
import { Texto } from '../piezas/Texto'
import { ALTO, Levantada, Opciones, usarLevantada } from '../piezas/Levantada'
import { Toque } from '../piezas/Toque'
import { Icono } from '../piezas/Icono'
import { Carta, PROPORCION } from '../piezas/Carta'
import { alPedirMenu } from '../piezas/abrir'
import { usarAnadirVolando, usarCambiarLinea, usarDeseos, usarLineas, usarQuiero } from '../datos/coleccion'
import { ESTADO_POR_DEFECTO } from '../../../js/cardmarket.js'
import { nombreDeCarta } from '../../../js/catalogo-series.js'
import { rutaDeCarta } from '../../../js/carta-ruta.js'
import { versionPosible } from '../../../js/mi-coleccion/variantes.js'
import { DibujoDeVersion } from '../piezas/CualVersion'
import { usarVersiones } from '../datos/versiones'
import { meterEnAlbum } from '../datos/meterEnAlbum'
import { TAPA, usarAlbumes } from './Album'
import { idiomaGuardado } from './Carta'

export function MenuDeCarta({ nav }) {
  const [x, setX] = useState(null)
  useEffect(() => alPedirMenu(setX), [])
  return x && <Menu key={`${x.carta.id}|${x.carta.__variante || ''}`} {...x} nav={nav} cerrar={() => setX(null)} />
}
function Menu({ carta, desde, elegir, nav, cerrar }) {
  const t = usarTema(); const s = useSafeAreaInsets(); const { width, height } = useWindowDimensions(); const yo = usarYo()
  const market = carta.market || 'WEST'
  const { data: deseos } = usarDeseos(); const { data: lineas } = usarLineas(); const quiero = usarQuiero(); const anadir = usarAnadirVolando(); const cambiar = usarCambiarLinea()
  const [albumes, setAlbumes] = useState(false); const [cual, setCual] = useState(false); const versiones = usarVersiones(carta, Boolean(yo) && !carta.__variante), V = versiones.de(idiomaGuardado(market))
  const deseo = (deseos || []).find((d) => d.card_id === carta.id)
  const mia = (lineas || []).find((l) => l.card_id === carta.id && (l.market || 'WEST') === market && (!carta.__variante || versionPosible(l.variante, carta) === carta.__variante))
  const L = usarLevantada(cerrar), { fuera } = L
  const con = (fn) => () => { if (!yo) return fuera(() => nav.navigate('Entrar')); fn(); fuera() }
  const abre = () => fuera(() => nav.navigate('Carta', { id: carta.id, market, carta, desde }))
  const meter = (variante) => fuera(() => anadir({ carta, card_id: carta.id, idioma: idiomaGuardado(market), estado: ESTADO_POR_DEFECTO, variante, cantidad: 1 }, o))
  // Si tiene varias, se pregunta aquí mismo (1714); la que ya se ha tocado separada, esa.
  const pedir = () => (carta.__variante ? meter(carta.__variante) : versiones.mirando || V.length > 1 ? setCual(true) : meter(V[0]?.id || 'normal'))
  const O = [
    ['plus', mia ? 'Añadir otra' : 'A mi colección', () => (yo ? pedir() : fuera(() => nav.navigate('Entrar')))],
    [deseo ? 'heartLleno' : 'heart', deseo ? 'Ya no la quiero' : 'La quiero', con(() => quiero.mutate({ carta, deseo })), deseo && '#f472b6'],
    mia && ['gift', mia.cambio > 0 ? 'Ya no la doy' : 'La doy para cambiar', con(() => { cambiar.mutate({ id: mia.id, cambio: mia.cambio > 0 ? 0 : 1 }); avisar(mia.cambio > 0 ? 'Ya no la das' : 'En lo que das') })],
    ['book', 'A un álbum', () => (yo ? setAlbumes(true) : fuera(() => nav.navigate('Entrar')))],
    elegir && yo && ['checkSquare', 'Seleccionar varias', () => fuera(elegir)],
    ['share', 'Compartir', () => fuera(() => Share.share({ message: `${nombreDeCarta(carta)} en PokeDoc: ${WEB}${rutaDeCarta(carta)}` }).catch(() => {}))],
  ].filter(Boolean)
  const o = desde || { x: width / 2 - 60, y: height / 3, w: 120 }, mh = O.length * ALTO + 12
  return <Levantada L={L} desde={desde} proporcion={PROPORCION} mh={mh} nombre={`Abrir ${nombreDeCarta(carta)}`} alTocar={abre} foto={(W) => <Carta carta={carta} ancho={W} calidad="high" prioridad="high" />}>
      {albumes ? <ElegirAlbum carta={carta} alto={mh - 12} listo={() => fuera()} volver={() => setAlbumes(false)} />
        : cual ? <ElegirVersion V={V} mirando={versiones.mirando} alto={mh - 12} volver={() => setCual(false)} elegir={meter} />
        : <Opciones O={O} />}
  </Levantada>
}
// La lista espera a saberlas todas: si salieran dos y luego tres, se tocaría la que no era.
function ElegirVersion({ V, mirando, alto, volver, elegir }) {
  return <Animated.View entering={FadeIn.duration(140)} style={{ height: alto }}><ScrollView>
    <Toque onPress={volver} estilo={{ height: ALTO, flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: 16 }}><Icono nombre="arrowLeft" tamano={20} color="medio" /><Texto tipo="fuerte" color="medio">¿Cuál tienes?</Texto></Toque>
    {mirando ? <Texto color="medio" centro estilo={{ padding: 20 }}>Un momento…</Texto> : V.map((v) => <Toque key={v.id} hunde={0.98} vibra="golpe" accessibilityLabel={v.nombre} onPress={() => elegir(v.id)} estilo={{ minHeight: ALTO, flexDirection: 'row', alignItems: 'center', gap: 13, paddingHorizontal: 16 }}><DibujoDeVersion id={v.id} /><Texto tipo="fuerte" numberOfLines={2} estilo={{ flex: 1 }}>{v.nombre}</Texto></Toque>)}
  </ScrollView></Animated.View>
}
// Va al primer hueco libre del álbum que se elija.
function ElegirAlbum({ carta, alto, listo, volver }) {
  const t = usarTema(); const qc = useQueryClient(); const { data } = usarAlbumes(); const L = data || []
  const meter = (x) => { listo(); meterEnAlbum(x, carta, qc) }
  return <Animated.View entering={FadeIn.duration(140)} style={{ height: alto }}><ScrollView>
    <Toque onPress={volver} estilo={{ height: ALTO, flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: 16 }}><Icono nombre="arrowLeft" tamano={20} color="medio" /><Texto tipo="fuerte" color="medio">¿A cuál?</Texto></Toque>
    {L.map((x) => <Toque key={x.id} hunde={0.98} vibra="golpe" onPress={() => meter(x)} estilo={{ minHeight: ALTO, flexDirection: 'row', alignItems: 'center', gap: 13, paddingHorizontal: 16 }}><View style={{ width: 28, height: 36, borderRadius: 6, overflow: 'hidden' }}><LinearGradient colors={TAPA[x.tapa] || TAPA.azul} style={{ flex: 1 }} /></View><Texto tipo="fuerte" numberOfLines={1} estilo={{ flex: 1 }}>{x.nombre}</Texto></Toque>)}
    {data && !L.length && <Texto color="medio" centro estilo={{ padding: 20 }}>Aún no tienes ninguno. Créalo en Cartas, Álbumes.</Texto>}
  </ScrollView></Animated.View>
}
