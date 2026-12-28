// LA CÁMARA QUE RECONOCE CARTAS, para tu colección y para el mostrador de una tienda. Enseña lo que
// ve, dibuja la carta que ha encontrado y avisa: `alCarta` cuando sabe cuál es, `alDuda` cuando le
// quedan dos o tres, `alIdioma` cuando lo lee (a veces, un momento después de saber la carta).
// Cuál es lo decide base/escaner-decidir.js; el móvil solo mira (modules/lector).
import { useEffect, useMemo, useRef, useState } from 'react'
import { View, useWindowDimensions } from 'react-native'
import { useCameraPermissions } from 'expo-camera'
import { useKeepAwake } from 'expo-keep-awake'
import { launchImageLibraryAsync } from 'expo-image-picker'
import { Image } from 'expo-image'
import { useIsFocused } from '@react-navigation/native'
import Animated, { useAnimatedStyle, useSharedValue, withDelay, withRepeat, withSequence, withTiming } from 'react-native-reanimated'
import { Lector, conNumero, leerFoto, leerHueco } from '../../modules/lector'
import { avisar } from '../base/avisar'
import { mirador, noEsCarta } from '../base/escaner-decidir'
import { huecoVacio } from '../base/hoja-de-album'
import { usarSets } from '../datos/coleccion'
import { Boton } from './base'
import { Icono } from './Icono'
import { Texto } from './Texto'
import { vibrar } from './Toque'
import { supabase } from '../../../js/supabase.js'
import { cadenaDeEscaneo } from '../../../js/escaneo-carta.js'
import { nombreDeCarta } from '../../../js/catalogo-series.js'
import { COLUMNAS_CARTA } from '../../../js/mi-coleccion/datos.js'
import { buscarLeida } from '../../../js/mi-coleccion/escaner-buscar.js'
import { elegir } from '../../../js/mi-coleccion/escaner-leer.js'

// La fila que trae el móvil basta para saber cuál es; su foto y lo demás, de la base. Se piden en
// cuanto asoma, y sin cobertura se queda con lo que hay.
const FICHAS = new Map()
// Lo que el móvil sabe de ella, sin foto: la base aún no ha contestado.
export const sinFicha = (c) => Boolean(c) && !('image_path' in c)
// Con mala señal la base puede no contestar nunca, y la carta reconocida no salía hasta entonces (1729): se espera un
// poco y, si no, sale con lo que hay; quien la pinta la rellena después (`sinFicha`).
const ESPERA = 2500
const traer = (cartas) => Promise.race([fichasDe(cartas), new Promise((r) => setTimeout(() => r(cartas.map((c) => FICHAS.get(c.id) || c)), ESPERA))])
export async function fichasDe(cartas) {
  const faltan = cartas.filter((c) => !FICHAS.has(c.id)).map((c) => c.id)
  if (faltan.length) {
    const { data } = await supabase.from('tcg_cards').select(COLUMNAS_CARTA).in('id', faltan)
    for (const c of data || []) FICHAS.set(c.id, c)
  }
  return cartas.map((c) => FICHAS.get(c.id) || c)
}
// La foto de cada carta que ha pasado (guardada por el móvil, solo en el móvil): hace falta si
// quien escanea dice que no era esa.
const FOTOS = new Map()
export const fotoDeEscaneo = (serie) => FOTOS.get(serie)
const SIN_VER = 7000, DUDA = 2600, BUSCAR = 1400

export function usarPistas() {
  const occ = usarSets('WEST').sets, jp = usarSets('JP').sets
  return useMemo(() => { const T = [...occ, ...jp]; return { codigos: T.map((x) => x.tcg_online_code), promos: T.filter((x) => /promo/i.test(`${x.name_en || ''} ${x.name || ''}`)).map((x) => x.tcg_online_code) } }, [occ, jp])
}

// `callada` (1730, «De una en una»): sigue mirando pero no da ninguna. Así, al seguir, sabe si la carta es otra (o la misma
// repetida) o si sigue siendo la que ya dio, y el idioma que se lee tarde aún llega.
// `marco`: [x, y, ancho, alto] en puntos. `decir({t, bien, mal, duda})`: el mensaje de arriba.
export function Camara({ marco: [mx, my, mw, mh], idioma, leyendo = true, callada = false, luz, alLuz, decir, alCarta, alDuda, alIdioma, alto }) {
  const { width, height: pantalla } = useWindowDimensions(); const height = alto || pantalla; const enfocada = useIsFocused()
  const [permiso, pedir] = useCameraPermissions(); const pistas = usarPistas()
  const M = useRef(null); const c = useRef({ dada: null, id: 0, buscada: null, duda: '', visto: Date.now(), dicho: '' })
  const calla = useRef(callada); calla.current = callada
  const verde = useSharedValue(0), ve = useSharedValue(0); const Q = useSharedValue(null)
  useEffect(() => { M.current = mirador({ ...pistas, idioma }); c.current.duda = '' }, [pistas, idioma])
  const di = (x) => { if (c.current.dicho !== x.t) { c.current.dicho = x.t; decir(x) } }

  const dar = async (j, porTexto) => {
    const e = c.current, serie = M.current.serie; e.dada = serie
    vibrar('bien'); verde.value = withSequence(withTiming(1, { duration: 90 }), withDelay(420, withTiming(0, { duration: 260 })))
    if (e.duda) { e.duda = ''; alDuda(null) }
    const [carta, ...otras] = porTexto ? [j.carta, ...j.otras] : await traer([j.carta, ...j.otras]).catch(() => [j.carta, ...j.otras])
    const id = `e${Date.now()}`; e.id = id; e.idioma = j.idioma
    e.dicho = nombreDeCarta(carta); decir({ t: e.dicho, bien: true })
    alCarta({ id, serie, carta, otras, idioma: idioma || j.idioma, idiomaSeguro: Boolean(idioma || j.idiomaSeguro), leido: { numero: j.numero, codigo: j.codigo, nombre: j.nombre, fuerza: j.fuerza } })
  }
  const revisar = () => {
    const m = M.current, e = c.current
    if (e.dada === m.serie) {
      if (e.id && !idioma) { const j = m.juzgar(); if (j.idiomaSeguro && j.idioma !== e.idioma) { e.idioma = j.idioma; alIdioma?.(e.id, j.idioma) } }
      return
    }
    if (calla.current || m.vistas < 2) return
    const j = m.juzgar(); if (!j.carta) return
    if (e.pedidas !== j.carta.id) { e.pedidas = j.carta.id; traer([j.carta, ...j.otras]).then((F) => { const u = cadenaDeEscaneo(F[0], null, 'low')[0]; if (typeof u === 'string') Image.prefetch(u) }).catch(() => {}) }
    // Se ha leído un número que no es de ninguna de las que se le parecen: puede ser una carta sin
    // foto en el catálogo. Se busca por lo que pone antes de dar la parecida por buena.
    const rara = j.numero && j.numeroFirme && !j.casa
    if ((rara || (!j.segura && j.numero)) && m.edad > BUSCAR && e.buscada !== m.serie) {
      const serie = e.buscada = m.serie; const [numero, total] = j.numero.split('/')
      buscarLeida({ numero, total: Number(total) || null, codigo: j.codigo, nombre: j.nombre, idioma: idioma || j.idioma }, { columnas: COLUMNAS_CARTA, mercado: j.carta.market }).then((L) => {
        if (M.current.serie !== serie || c.current.dada === serie) return
        const r = elegir(L, { numero, total: Number(total) || null, codigo: j.codigo, nombre: j.nombre, idioma: j.idioma })
        if (r.carta && r.segura) dar({ ...j, ...r }, true)
      }).catch(() => {})
    }
    if (j.segura && (m.vistas >= 3 || j.casa) && (!rara || m.edad > DUDA)) return dar(j)
    if (m.edad > DUDA) {
      if (noEsCarta(j)) { if (e.duda) { e.duda = ''; alDuda(null) } return di({ t: 'No parece una carta de Pokémon', mal: true }) }
      const T = [j.carta, ...j.otras].slice(0, 3), k = T.map((x) => x.id).join()
      if (k !== e.duda) { e.duda = k; vibrar('toque'); e.dicho = '¿Cuál de estas es?'; decir({ t: e.dicho, duda: true }); traer(T).catch(() => T).then((F) => { if (c.current.duda === k) alDuda(F, (x) => dar({ ...j, carta: x, otras: F.filter((y) => y !== x), idioma: j.idioma }, true)) }) }
    }
  }
  const alVer = ({ nativeEvent: x }) => {
    const m = M.current, e = c.current; if (!m) return
    if (m.visto(x)) { if (e.duda) { e.duda = ''; alDuda(null) } }
    ve.value = withTiming(x.hay ? 1 : 0, { duration: 140 }); Q.value = x.hay && !calla.current ? x.esquinas : null
    if (x.hay || calla.current) { e.visto = Date.now(); if (x.hay) revisar() } else if (Date.now() - e.visto > SIN_VER) di({ t: 'No veo ninguna carta. Con luz va mejor' })
  }
  const alLeer = ({ nativeEvent: x }) => { if (x.foto) FOTOS.set(x.serie, x.foto); const m = M.current; if (!m?.leido(x)) return; const n = m.numero; if (n && c.current.pedido !== n.clave) { c.current.pedido = n.clave; conNumero(n.formas, n.total).then((L) => { if (M.current === m && L.length) { m.sumar(n.serie, L); revisar() } }) } revisar() }
  const borde = useAnimatedStyle(() => ({ borderColor: verde.value > 0.05 ? '#34d399' : ve.value > 0.5 ? '#e4b44a' : 'rgba(255,255,255,.85)', transform: [{ scale: 1 + verde.value * 0.03 }] }))
  return <View style={{ position: 'absolute', left: 0, right: 0, top: 0, height }}>
    {permiso?.granted && enfocada && <><Despierta /><Lector style={{ position: 'absolute', inset: 0 }} marco={[mx / width, my / height, mw / width, mh / height]} idioma={idioma || ''} leyendo={leyendo} luz={Boolean(luz)} onVisto={alVer} onLeido={alLeer} onEstado={({ nativeEvent: x }) => { if (x.fallo) return di({ t: 'El escáner no puede abrirse en este móvil', mal: true }); alLuz?.(Boolean(x.luz)); if (!x.lista) di({ t: 'No se ha podido abrir la cámara', mal: true }) }} /></>}
    {/* Lo de fuera del marco, a oscuras: cuatro bandas, que es lo más barato de pintar. */}
    {[{ left: 0, right: 0, top: 0, height: my }, { left: 0, right: 0, top: my + mh, bottom: 0 }, { left: 0, width: mx, top: my, height: mh }, { right: 0, width: mx, top: my, height: mh }].map((b, i) => <View key={i} pointerEvents="none" style={[{ position: 'absolute', backgroundColor: 'rgba(3,7,11,.55)' }, b]} />)}
    <Animated.View pointerEvents="none" style={[{ position: 'absolute', left: mx - 3, top: my - 3, width: mw + 6, height: mh + 6, borderRadius: 18, borderWidth: 3 }, borde]}>{permiso?.granted && <Raya alto={mh} />}</Animated.View>
    {permiso?.granted && [0, 1, 2, 3].map((i) => <Punta key={i} i={i} Q={Q} ancho={width} alto={height} />)}
    {permiso && !permiso.granted && <View style={{ position: 'absolute', left: mx, top: my, width: mw, height: mh, alignItems: 'center', justifyContent: 'center', gap: 16, padding: 20 }}><Icono nombre="camera" tamano={46} color="#fff" /><Texto color="#fff" centro>La cámara solo mira la carta. No se guarda ni sale del móvil.</Texto><Boton texto="Abrir la cámara" color="#e4b44a" tinta="#1a1204" onPress={async () => { const r = await pedir(); if (!r.granted && !r.canAskAgain) avisar('Dale permiso a la cámara en los ajustes del móvil', 'error') }} /></View>}
  </View>
}

// Las cuatro puntas de la carta que ha visto: se nota que la ha encontrado aunque esté torcida.
function Punta({ i, Q, ancho, alto }) {
  const st = useAnimatedStyle(() => { const q = Q.value; return q ? { opacity: withTiming(1, { duration: 120 }), transform: [{ translateX: withTiming(q[i * 2] * ancho - 7, { duration: 100 }) }, { translateY: withTiming(q[i * 2 + 1] * alto - 7, { duration: 100 }) }] } : { opacity: withTiming(0, { duration: 160 }) } })
  return <Animated.View pointerEvents="none" style={[{ position: 'absolute', left: 0, top: 0, width: 14, height: 14, borderRadius: 7, borderWidth: 3, borderColor: '#fff', backgroundColor: 'rgba(228,180,74,.95)', opacity: 0 }, st]} />
}
function Despierta() { useKeepAwake(); return null }
// La raya que baja por el marco: se ve que está mirando.
function Raya({ alto }) {
  const y = useSharedValue(0)
  useEffect(() => { y.value = withRepeat(withTiming(1, { duration: 1900 }), -1, true) }, [])
  const st = useAnimatedStyle(() => ({ transform: [{ translateY: 14 + y.value * (alto - 34) }] }))
  return <Animated.View style={[{ position: 'absolute', left: 14, right: 14, height: 3, borderRadius: 2, backgroundColor: 'rgba(228,180,74,.75)' }, st]} />
}

// Una foto de la galería, con la misma cuenta. Devuelve { carta, otras, segura, idioma… } o null si se cancela.
export async function cartaDeFoto(pistas, idioma) {
  const r = await launchImageLibraryAsync({ mediaTypes: ['images'], quality: 1 }); const u = r.assets?.[0]?.uri; if (!u) return null
  return cartaDeUri(u, pistas, idioma)
}
export const cartaDeUri = async (u, pistas, idioma) => deLoVisto(await leerFoto(u, idioma || ''), u, pistas, idioma)
// La de un hueco de una hoja de álbum. `vacio`: ahí no hay carta.
export async function cartaDeHueco(u, caja, pistas, idioma) { const x = await leerHueco(u, caja, idioma || ''); return huecoVacio(x) ? { vacio: true } : { ...await deLoVisto(x, u, pistas, idioma, (j) => !j.carta || (j.fuerza < 0.6 && !j.casa)), esquinas: x.esquinas } }
// En una hoja se es menos exigente: lo dudoso sale en ámbar en su hueco y se confirma tocándolo.
async function deLoVisto(x, u, pistas, idioma, nada = noEsCarta) {
  const m = mirador({ ...pistas, idioma })
  m.visto({ serie: 0, hay: true, vistas: 1, parecidas: x.parecidas }); m.leido({ serie: 0, lineas: x.lineas, toda: false }); const n = m.numero; if (n) m.sumar(0, await conNumero(n.formas, n.total))
  const j = m.juzgar(); if (nada(j)) return { carta: null, foto: x.foto || u }
  const [carta, ...otras] = await traer([j.carta, ...j.otras]).catch(() => [j.carta, ...j.otras])
  return { ...j, foto: x.foto || u, id: `e${Date.now()}`, carta, otras, idioma: idioma || j.idioma, idiomaSeguro: Boolean(idioma || j.idiomaSeguro) }
}
