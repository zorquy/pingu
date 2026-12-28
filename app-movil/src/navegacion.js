// Cómo se mueve la app: cinco secciones abajo; dentro de cada una, sus partes se pasan con el
// dedo y la burbuja va con él; y lo que se abre entra como en cualquier app del móvil.
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react'
import { Platform, View, useWindowDimensions } from 'react-native'
import { useNavigation } from '@react-navigation/native'
import PagerView from './piezas/Paginas'
import Animated, { useAnimatedStyle, useSharedValue, withTiming } from 'react-native-reanimated'
import { muelle } from './base/muelle'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { M, Seccion, usarAcento, usarTema } from './base/tema'
import { usarSesion } from './base/sesion'
import { usarNoLeidos } from './datos/avisos'
import { Icono } from './piezas/Icono'
import { Texto } from './piezas/Texto'
import { Toque, vibrar } from './piezas/Toque'
import { Avatar } from './piezas/base'
import { Guarda } from './piezas/Guarda'
import { PanelTu } from './pantallas/PanelTu'

export const ALTO_BARRA = 64
export const ICONO_SECCION = { Inicio: 'home', Aprender: 'bookOpen', Colección: 'cards', Comunidad: 'messageSquare', Jugar: 'trophy' }

export function Barra({ state, navigation, descriptors, insets }) {
  const t = usarTema()
  return (
    <View style={{ flexDirection: 'row', height: ALTO_BARRA + insets.bottom, paddingBottom: insets.bottom, backgroundColor: t.barra, borderTopWidth: 1, borderColor: t.raya }}>
      {state.routes.map((r, i) => <BotonDeBarra key={r.key} nombre={r.name} puesto={state.index === i} n={descriptors[r.key].options.tabBarBadge}
        onPress={() => { const e = navigation.emit({ type: 'tabPress', target: r.key, canPreventDefault: true }); if (state.index !== i && !e.defaultPrevented) navigation.navigate(r.name) }} />)}
    </View>
  )
}
function BotonDeBarra({ nombre, puesto, onPress, n }) {
  const a = usarAcento(nombre)
  const p = useSharedValue(puesto ? 1 : 0)
  useEffect(() => { p.value = muelle(puesto ? 1 : 0) }, [puesto])
  const pild = useAnimatedStyle(() => ({ opacity: p.value * 0.22, transform: [{ scaleX: 0.4 + p.value * 0.6 }] }))
  return (
    <Toque onPress={onPress} vibra="toque" hunde={0.92} accessibilityRole="tab" accessibilityLabel={nombre} accessibilityState={{ selected: puesto }} estilo={{ flex: 1, alignItems: 'center', justifyContent: 'center', gap: 3 }}>
      <View style={{ width: 58, height: 32, alignItems: 'center', justifyContent: 'center' }}>
        <Animated.View style={[{ position: 'absolute', inset: 0, borderRadius: 16, backgroundColor: a.color }, pild]} />
        <Icono nombre={ICONO_SECCION[nombre]} tamano={23} color={puesto ? a.color : 'medio'} />
        {n > 0 && <View style={{ position: 'absolute', top: -2, right: 6, minWidth: 18, height: 18, paddingHorizontal: 5, borderRadius: 9, backgroundColor: '#e5484d', alignItems: 'center', justifyContent: 'center' }}><Texto tipo="nota" color="#fff" estilo={{ fontSize: 11, lineHeight: 14 }}>{n > 9 ? '9+' : n}</Texto></View>}
      </View>
      <Texto tipo="nota" color={puesto ? a.color : 'medio'} maxFontSizeMultiplier={1.1} estilo={{ fontFamily: 'Inter_600SemiBold' }}>{nombre}</Texto>
    </Toque>
  )
}

// Lo que cada parte necesita de su sección: apartar la burbuja al bajar y volver arriba.
const ContextoParte = createContext(null)
export function usarFijar(si) { const c = useContext(ContextoParte); useEffect(() => { if (!si || !c) return; c.fijar(true); return () => c.fijar(false) }, [c, si]) }
export function usarParte(id) {
  const c = useContext(ContextoParte)
  const lista = useRef(null)
  const y = useRef(0)
  useEffect(() => c?.alVolverArriba(id, () => { if (y.current < 8) return false; const l = lista.current; (l?.scrollToOffset ? l.scrollToOffset({ offset: 0, animated: true }) : l?.scrollTo?.({ y: 0, animated: true })); return true }), [c, id])
  const onScroll = useCallback((e) => {
    const v = e.nativeEvent, n = v.contentOffset.y, d = n - y.current
    // Al llegar abajo del todo vuelve la burbuja: su sitio está ahí, y sin ella era un hueco (1735c).
    if (Math.abs(d) > 6) { c?.apartar(d > 0 && n > 90 && n + v.layoutMeasurement.height < v.contentSize.height - 40); y.current = n }
  }, [c])
  return { ref: lista, onScroll, scrollEventThrottle: 32, contentInsetAdjustmentBehavior: 'never', showsVerticalScrollIndicator: false, abajo: 96 }
}

const ANCHO_PARTE = 76
export function SeccionDePartes({ nombre, partes, inicial: primera = 0, irA, Arriba = Cabecera, sube = 12, arribas }) {
  // Si llega con destino la primera vez que se abre, nace ya en esa parte: el pasador aún no está para moverlo (1690).
  const [inicial] = useState(() => { const n = partes.findIndex((p) => p.id === irA?.id); return n < 0 ? primera : n })
  const t = usarTema()
  const s = useSafeAreaInsets()
  const a = usarAcento(nombre)
  const nav = useNavigation()
  const { width } = useWindowDimensions()
  const pager = useRef(null)
  const [i, setI] = useState(inicial)
  const [vistas, setVistas] = useState(() => new Set([inicial]))
  const pos = useSharedValue(inicial)
  const fuera = useSharedValue(0)
  const arriba = useRef(new Map())
  const poner = useCallback((n, vibra) => { pager.current?.setPage(n); setVistas((v) => new Set([...v, n])); fuera.value = withTiming(0); if (vibra) vibrar() }, [])
  useEffect(() => { if (irA != null) { const n = partes.findIndex((p) => p.id === irA.id); if (n >= 0) poner(n) } }, [irA])
  // Tocar la sección en la que ya estás: arriba, y si ya estabas arriba, a la primera parte.
  useEffect(() => nav.addListener('tabPress', () => { if (!nav.isFocused()) return; if (!arriba.current.get(partes[i].id)?.() && i > 0) poner(0) }), [nav, i])
  // Mientras se eligen cartas, la burbuja deja su sitio a los botones y las partes no se pasan con el dedo (1722).
  const [quieto, setQuieto] = useState(false); const fija = useRef(false)
  const contexto = useMemo(() => ({ fijar: (si) => { fija.current = si; setQuieto(si); fuera.value = withTiming(si ? 1 : 0, { duration: 220 }) }, apartar: (si) => { if (fija.current) return; fuera.value = withTiming(si ? 1 : 0, { duration: 220 }) }, alVolverArriba: (id, fn) => { arriba.current.set(id, fn); return () => arriba.current.delete(id) } }), [])
  const cada = Math.min(ANCHO_PARTE, (width - 2 * M - 12) / partes.length)
  const burbuja = useAnimatedStyle(() => ({ opacity: 1 - fuera.value, transform: [{ translateY: fuera.value * 90 }] }))
  const pildora = useAnimatedStyle(() => ({ transform: [{ translateX: pos.value * cada }] }))
  return (
    <Seccion value={nombre}>
      <ContextoParte.Provider value={contexto}>
        <View style={{ flex: 1, backgroundColor: t.fondo, paddingTop: s.top }}>
          <Arriba titulo={partes[i].titulo || partes[i].texto} botones={partes[i].botones} />
          {arribas && partes.length > 1 && <View style={{ flexDirection: 'row', gap: 8, paddingHorizontal: M, paddingBottom: 10 }}>{partes.map((p, n) => <Toque key={p.id} accessibilityRole="tab" accessibilityLabel={p.texto} accessibilityState={{ selected: i === n }} hunde={0.95} onPress={() => poner(n, true)} estilo={{ flex: 1, height: 44, borderRadius: 22, flexDirection: 'row', gap: 7, alignItems: 'center', justifyContent: 'center', backgroundColor: i === n ? a.color : t.caja }}><SuSena usarN={p.usarN} icono={p.icono} color={i === n ? a.tinta : 'medio'} /><Texto tipo="chico" numberOfLines={1} color={i === n ? a.tinta : 'texto'} maxFontSizeMultiplier={1.15} estilo={{ fontFamily: 'Inter_600SemiBold' }}>{p.texto}</Texto></Toque>)}</View>}
          <PagerView ref={pager} style={{ flex: 1 }} initialPage={inicial} offscreenPageLimit={1} scrollEnabled={!quieto}
            onPageScroll={(e) => { pos.value = e.nativeEvent.position + e.nativeEvent.offset; const n = e.nativeEvent.position + (e.nativeEvent.offset > 0.02 ? 1 : 0); if (!vistas.has(n) && partes[n]) setVistas((v) => new Set([...v, n])) }}
            onPageSelected={(e) => { const n = e.nativeEvent.position; pos.value = Platform.OS === 'web' ? muelle(n) : pos.value; if (n !== i) { setI(n); vibrar(); fuera.value = withTiming(0) } setVistas((v) => (v.has(n) ? v : new Set([...v, n]))) }}>
            {partes.map((p, n) => <View key={p.id} style={{ flex: 1 }} collapsable={false}>{vistas.has(n) && <Guarda nombre={p.id}><p.Pantalla /></Guarda>}</View>)}
          </PagerView>
          {!arribas && partes.length > 1 && <Animated.View style={[{ position: 'absolute', bottom: sube, alignSelf: 'center', padding: 6, borderRadius: 32, flexDirection: 'row', backgroundColor: t.oscuro ? '#1c2a37' : '#ffffff', borderWidth: 1, borderColor: t.raya, boxShadow: '0 8px 24px rgba(0,0,0,.28)' }, burbuja]}>
            <Animated.View style={[{ position: 'absolute', top: 6, left: 6, bottom: 6, width: cada, borderRadius: 26, backgroundColor: a.color }, pildora]} />
            {partes.map((p, n) => <Toque key={p.id} accessibilityRole="tab" accessibilityLabel={p.texto} accessibilityState={{ selected: i === n }} hunde={0.93} onPress={() => poner(n, true)} estilo={{ width: cada, height: 52, alignItems: 'center', justifyContent: 'center', gap: 3 }}>
              <Icono nombre={p.icono} tamano={21} color={i === n ? a.tinta : 'medio'} />
              {p.usarN && <Punto usarN={p.usarN} />}
              <Texto tipo="nota" color={i === n ? a.tinta : 'medio'} maxFontSizeMultiplier={1.1} numberOfLines={1} estilo={{ fontFamily: 'Inter_600SemiBold' }}>{p.texto}</Texto>
            </Toque>)}
          </Animated.View>}
        </View>
      </ContextoParte.Provider>
    </Seccion>
  )
}
// Cuántas cosas esperan en esa parte, encima de su icono.
function Punto({ usarN }) { const n = usarN(); return n > 0 ? <View style={{ position: 'absolute', top: 2, right: 12, minWidth: 17, height: 17, paddingHorizontal: 4, borderRadius: 9, backgroundColor: '#e5484d', alignItems: 'center', justifyContent: 'center' }}><Texto tipo="nota" color="#fff" estilo={{ fontSize: 11, lineHeight: 14 }}>{n > 9 ? '9+' : n}</Texto></View> : null }
const nada = () => 0
function SuSena({ usarN = nada, icono, color }) { const n = usarN(); return n > 0 ? <View style={{ minWidth: 18, height: 18, paddingHorizontal: 5, borderRadius: 9, backgroundColor: '#e5484d', alignItems: 'center', justifyContent: 'center' }}><Texto tipo="nota" color="#fff" estilo={{ fontSize: 11, lineHeight: 14 }}>{n > 9 ? '9+' : n}</Texto></View> : <Icono nombre={icono} tamano={18} color={color} /> }
export const BotonDeCabecera = ({ icono, nombre, onPress, punto, n }) => (
  <Toque accessibilityLabel={nombre} onPress={onPress} hunde={0.88} estilo={{ width: 42, height: 48, alignItems: 'center', justifyContent: 'center' }}>
    <Icono nombre={icono} tamano={23} />
    {punto && <View style={{ position: 'absolute', top: 9, right: 7, width: 10, height: 10, borderRadius: 5, backgroundColor: '#e5484d' }} />}
    {n > 0 && <View style={{ position: 'absolute', top: 5, right: 2, minWidth: 18, height: 18, paddingHorizontal: 5, borderRadius: 9, backgroundColor: '#e5484d', alignItems: 'center', justifyContent: 'center' }}><Texto tipo="nota" color="#fff" estilo={{ fontSize: 11, lineHeight: 14 }}>{n > 9 ? '9+' : n}</Texto></View>}
  </Toque>
)
function Cabecera({ titulo, botones: Botones }) {
  const nav = useNavigation(); const { width: ancho } = useWindowDimensions()
  const { perfil, sesion } = usarSesion(); const { mensajes, avisos } = usarNoLeidos(); const [tu, setTu] = useState(false)
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', height: 58, paddingLeft: M, paddingRight: 12 }}>
      <Texto tipo="grande" numberOfLines={1} accessibilityRole="header" estilo={{ flex: 1, fontSize: ancho < 350 ? 21 : 26 }}>{typeof titulo === 'function' ? titulo({ perfil, sesion }) : titulo}</Texto>
      {Botones && <Botones />}
      <BotonDeCabecera icono="search" nombre="Buscar" onPress={() => nav.navigate('Buscar')} />
      {sesion && <BotonDeCabecera icono="mail" nombre="Mensajes" n={mensajes} onPress={() => nav.navigate('Mensajes')} />}
      {sesion && <BotonDeCabecera icono="bell" nombre="Avisos" n={avisos} onPress={() => nav.navigate('Avisos')} />}
      <Toque accessibilityLabel="Tú" hunde={0.9} onPress={() => { if (!sesion) return nav.navigate('Entrar'); vibrar(); setTu(true) }} estilo={{ marginLeft: 6, padding: 2 }}>
        {sesion ? <Avatar perfil={perfil || { id: sesion.user.id, display_name: sesion.user.email }} tamano={40} /> : <View style={{ width: 40, height: 40, alignItems: 'center', justifyContent: 'center' }}><Icono nombre="user" tamano={25} /></View>}
      </Toque>
      <PanelTu abierto={tu} cerrar={() => setTu(false)} />
    </View>
  )
}
