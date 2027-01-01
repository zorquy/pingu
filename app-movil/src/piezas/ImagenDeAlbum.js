// Imágenes y títulos en las páginas de un álbum (1763), como en la web: ponerlas, moverlas, estirarlas, encuadrarlas y
// compartir la página. La cuenta de dónde van es la de la web (js/mi-coleccion/encaje.js).
import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import { Alert, TextInput, View, useWindowDimensions } from 'react-native'
import { Image } from 'expo-image'
import { LinearGradient } from 'expo-linear-gradient'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { Gesture, GestureDetector } from 'react-native-gesture-handler'
import Animated, { useAnimatedStyle, useSharedValue } from 'react-native-reanimated'
import { scheduleOnRN } from 'react-native-worklets'
import { LETRA, M, usarAcento, usarTema } from '../base/tema'
import { usarYo } from '../base/sesion'
import { avisar } from '../base/avisar'
import { muelle } from '../base/muelle'
import { Texto } from './Texto'
import { Toque, vibrar } from './Toque'
import { Icono } from './Icono'
import { Carta, PROPORCION } from './Carta'
import { Hoja } from './Hoja'
import { Boton, Ficha } from './base'
import { compartirVista } from './compartir'
import { borrarImagen, elegirImagen, medir, misImagenes, subirImagen, urlDe } from '../datos/imagenes-de-album'
import { LARGO_TITULO, MAX_FOTOS, comoSeVe, encuadreMovido, formaDe, hojaDe, ocupadosDe, propuestas } from '../../../js/mi-coleccion/encaje.js'

const entre = (v, a, b) => Math.min(b, Math.max(a, v))
const largo = (n, lado, hueco) => lado * n + hueco * (n - 1)

// La imagen sobre sus bolsillos, seguida por encima de las costuras, como cuando se recortan las piezas de una sola foto.
export function Bloque({ b, w, hueco = 8, uri = urlDe(b.r), alCargar, estilo }) {
  const h = w / PROPORCION, [falla, setFalla] = useState(false), raya = { position: 'absolute', backgroundColor: 'rgba(0,0,0,.26)' }
  return <View pointerEvents="none" style={[{ width: largo(b.c, w, hueco), height: largo(b.f, h, hueco), borderRadius: Math.min(7, w / 8), overflow: 'hidden', backgroundColor: '#26323c' }, estilo]}>
    {falla ? <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center' }}><Icono nombre="image" tamano={26} color="rgba(255,255,255,.5)" /></View> : <>
      {b.e && <Image source={{ uri }} blurRadius={16} contentFit="cover" style={{ position: 'absolute', inset: -20, opacity: 0.8 }} />}
      <Image source={{ uri }} onError={() => setFalla(true)} onLoad={(e) => alCargar?.(e.source)} cachePolicy="disk" contentFit={b.e ? 'contain' : 'cover'} contentPosition={b.e ? 'center' : { left: `${b.px}%`, top: `${b.py}%` }} style={{ flex: 1, transform: [{ scale: b.e ? 1 : b.z }], transformOrigin: `${b.px}% ${b.py}%` }} /></>}
    {Array.from({ length: b.c - 1 }, (_, k) => <View key={`c${k}`} style={[raya, { left: (k + 1) * (w + hueco) - hueco / 2, width: 1, top: 0, bottom: 0 }]} />)}{Array.from({ length: b.f - 1 }, (_, k) => <View key={`f${k}`} style={[raya, { top: (k + 1) * (h + hueco) - hueco / 2, height: 1, left: 0, right: 0 }]} />)}
  </View>
}
// En su sitio de la página. La toca su dueño para elegirla.
export const EnSuSitio = ({ b, w, hueco = 8, alTocar }) => <View pointerEvents={alTocar ? 'auto' : 'none'} style={{ position: 'absolute', zIndex: 1, left: b.x * (w + hueco), top: b.y * (w / PROPORCION + hueco) }}>{alTocar ? <Toque hunde={0.98} accessibilityLabel="Tu imagen: tócala para moverla o cambiarla" onPress={alTocar}><Bloque b={b} w={w} hueco={hueco} /></Toque> : <Bloque b={b} w={w} hueco={hueco} />}</View>

// La elegida, por encima de toda la página: con un dedo se mueve, de una esquina se estira, y en «Encuadrar» se mueve lo de
// dentro (con dos dedos, se acerca). Se queda con todos los toques: así la página no se pasa a mitad.
export function Elegida({ b, tapadas, w, columnas, filas, margen = 14, encuadrar, color, alCambiar, alSoltar }) {
  const h = w / PROPORCION, px = w + 8, py = h + 8; const [v, setV] = useState(null), [mal, setMal] = useState(false), lado = useRef({ width: 1, height: 1 }), zona = useRef(null)
  const dx = useSharedValue(0), dy = useSharedValue(0), modo = useSharedValue(0)
  const z = v || b, ancho = largo(z.c, w, 8), alto = largo(z.f, h, 8)
  useLayoutEffect(() => { dx.value = 0; dy.value = 0; setV(null); setMal(false) }, [JSON.stringify(b)])
  const st = useAnimatedStyle(() => ({ transform: [{ translateX: dx.value }, { translateY: dy.value }] }))
  const cabe = (q) => { for (let j = 0; j < q.f; j++) for (let i = 0; i < q.c; i++) if (tapadas.has((q.y + j) * columnas + q.x + i)) return false; return true }
  const mover = (tx, ty) => { const q = { ...b, x: entre(Math.round(b.x + tx / px), 0, columnas - b.c), y: entre(Math.round(b.y + ty / py), 0, filas - b.f) }; if (zona.current && (zona.current.x !== q.x || zona.current.y !== q.y)) vibrar('toque'); zona.current = q; setMal(!cabe(q)) }
  const estirar = (m, tx, ty) => {
    let x1 = b.x, y1 = b.y, x2 = b.x + b.c, y2 = b.y + b.f; const cx = Math.round(tx / px), cy = Math.round(ty / py)
    if (m === 3 || m === 5) x2 = entre(x2 + cx, x1 + 1, columnas); else x1 = entre(x1 + cx, 0, x2 - 1)
    if (m >= 4) y2 = entre(y2 + cy, y1 + 1, filas); else y1 = entre(y1 + cy, 0, y2 - 1)
    const q = { ...b, x: x1, y: y1, c: x2 - x1, f: y2 - y1 }, a = zona.current; if (a && a.x === q.x && a.y === q.y && a.c === q.c && a.f === q.f) return
    vibrar('toque'); zona.current = q; setV(q); setMal(!cabe(q))
  }
  const fin = (m) => {
    const q = zona.current; zona.current = null
    if (q && cabe(q) && (q.x !== b.x || q.y !== b.y || q.c !== b.c || q.f !== b.f)) {
      const poner = () => alCambiar({ x: q.x, y: q.y, c: q.c, f: q.f })
      if (m !== 1) return poner()
      dx.value = muelle((q.x - b.x) * px); dy.value = muelle((q.y - b.y) * py); setTimeout(poner, 180); return
    }
    if (q && !cabe(q)) { vibrar('mal'); avisar('Ahí ya hay otra imagen') }
    dx.value = muelle(0); dy.value = muelle(0); setV(null); setMal(false)
  }
  const base = useRef(null)
  const dentro = (e) => { const a = base.current; if (!a) return; setV({ ...a, ...encuadreMovido(lado.current.width, lado.current.height, ancho, alto, a, e.translationX, e.translationY) }) }
  const acercar = (k) => { const a = base.current; if (a) setV({ ...a, z: entre(a.z * k, 1, 4) }) }
  const guardarDentro = () => { base.current = null; setV((q) => { if (q) setTimeout(() => alCambiar({ px: Math.round(q.px * 10) / 10, py: Math.round(q.py * 10) / 10, z: Math.round(q.z * 100) / 100 }), 0); return q }) }
  const L = margen + b.x * px, T = margen + b.y * py, R = L + largo(b.c, w, 8), D = T + largo(b.f, h, 8)
  const dedo = encuadrar
    ? Gesture.Pan().maxPointers(1).minDistance(2).runOnJS(true).onStart(() => { base.current = z }).onUpdate(dentro).onEnd(guardarDentro)
    : Gesture.Pan().maxPointers(1).minDistance(5)
      .onStart((e) => { const x = e.x - e.translationX, y = e.y - e.translationY, c = 30, iz = Math.abs(x - L) < c, de = Math.abs(x - R) < c, ar = Math.abs(y - T) < c, ab = Math.abs(y - D) < c; modo.value = ar && iz ? 2 : ar && de ? 3 : ab && iz ? 4 : ab && de ? 5 : x > L && x < R && y > T && y < D ? 1 : 0 })
      .onUpdate((e) => { if (modo.value === 1) { dx.value = e.translationX; dy.value = e.translationY; scheduleOnRN(mover, e.translationX, e.translationY) } else if (modo.value) scheduleOnRN(estirar, modo.value, e.translationX, e.translationY) })
      .onEnd(() => { if (modo.value) scheduleOnRN(fin, modo.value) })
  const dos = Gesture.Pinch().enabled(Boolean(encuadrar)).runOnJS(true).onStart(() => { base.current = z }).onUpdate((e) => acercar(e.scale)).onEnd(guardarDentro)
  const toque = Gesture.Tap().runOnJS(true).onEnd((e) => { if (e.x < L || e.x > R || e.y < T || e.y > D) alSoltar() })
  const accion = (n) => { const [i, j] = { derecha: [1, 0], izquierda: [-1, 0], arriba: [0, -1], abajo: [0, 1] }[n] || [0, 0], q = { ...b, x: entre(b.x + i, 0, columnas - b.c), y: entre(b.y + j, 0, filas - b.f) }; if (cabe(q)) alCambiar({ x: q.x, y: q.y }) }
  return <GestureDetector gesture={Gesture.Race(dos, dedo, toque)}><View collapsable={false} style={{ position: 'absolute', inset: 0, zIndex: 999 }}>
    <Animated.View accessible accessibilityLabel={`Tu imagen, ${z.c} por ${z.f} huecos`} accessibilityActions={[['izquierda', 'Mover a la izquierda'], ['derecha', 'Mover a la derecha'], ['arriba', 'Subir'], ['abajo', 'Bajar']].map(([name, label]) => ({ name, label }))} onAccessibilityAction={(e) => accion(e.nativeEvent.actionName)} style={[{ position: 'absolute', left: margen + z.x * px, top: margen + z.y * py, width: ancho, height: alto, boxShadow: '0 10px 26px rgba(0,0,0,.45)' }, st]}>
      <Bloque b={z} w={w} alCargar={(s) => { if (s?.width) lado.current = s }} estilo={{ opacity: mal ? 0.55 : 1 }} />
      <View pointerEvents="none" style={{ position: 'absolute', inset: -3, borderWidth: 3, borderRadius: 10, borderStyle: encuadrar ? 'dashed' : 'solid', borderColor: mal ? '#f0525f' : color }} />
      {!encuadrar && [[0, 0], [1, 0], [0, 1], [1, 1]].map(([i, j]) => <View key={`${i}${j}`} pointerEvents="none" style={{ position: 'absolute', left: i * ancho - 11, top: j * alto - 11, width: 22, height: 22, borderRadius: 11, backgroundColor: '#fff', borderWidth: 4, borderColor: mal ? '#f0525f' : color }} />)}
    </Animated.View>
  </View></GestureDetector>
}
export const Redondo = ({ icono, nombre, onPress }) => { const t = usarTema(); return <Toque accessibilityLabel={nombre} vibra="toque" onPress={onPress} estilo={{ width: 52, height: 52, borderRadius: 26, alignItems: 'center', justifyContent: 'center', backgroundColor: t.caja }}><Icono nombre={icono} tamano={22} /></Toque> }
// Lo que se puede hacer con la elegida, en el sitio de los botones de la página.
export function BarraDeImagen({ b, encuadrar, setEncuadrar, alCambiar, quitar, listo, abajo }) {
  return <View style={{ gap: 12, paddingHorizontal: M, paddingBottom: abajo, paddingTop: 10 }}><Texto tipo="chico" color="medio" centro>{encuadrar ? 'Muévela con un dedo y acércala con dos' : 'Arrástrala a su sitio o estira una esquina'}</Texto>
    {encuadrar ? <View style={{ flexDirection: 'row', gap: 10 }}><Redondo icono="minus" nombre="Alejar" onPress={() => alCambiar({ z: entre(b.z - 0.25, 1, 4) })} /><Redondo icono="plus" nombre="Acercar" onPress={() => alCambiar({ z: entre(b.z + 0.25, 1, 4) })} /><Boton texto="Listo" estilo={{ flex: 1 }} onPress={() => setEncuadrar(false)} /></View>
      : <View style={{ flexDirection: 'row', gap: 8 }}>{!b.e && <Boton suave texto="Encuadrar" estilo={{ flex: 1.55, paddingHorizontal: 10 }} onPress={() => setEncuadrar(true)} />}<Boton suave texto={b.e ? 'Llenar' : 'Entera'} estilo={{ flex: 1.1, paddingHorizontal: 10 }} onPress={() => alCambiar({ e: !b.e })} /><Redondo icono="trash" nombre="Quitar de la página" onPress={quitar} /><Boton texto="Listo" estilo={{ flex: 1, paddingHorizontal: 10 }} onPress={listo} /></View>}</View>
}

// Añadir: tu imagen y cuántos huecos ocupa.
export function AnadirImagen({ abierta, cerrar, x, pagina, forma, alPoner, alBorrar }) {
  const yo = usarYo(); const t = usarTema(); const a = usarAcento('Colección'); const qc = useQueryClient(); const { width } = useWindowDimensions(); const { columnas, filas, porPagina } = forma
  const [img, setImg] = useState(null), [n, setN] = useState(0), [entera, setEntera] = useState(false), [va, setVa] = useState(false)
  useEffect(() => { if (abierta) { setImg(null); setN(0); setEntera(false) } }, [abierta])
  const mias = useQuery({ queryKey: ['imagenes-album', yo], enabled: Boolean(abierta && yo), staleTime: 0, queryFn: () => misImagenes(yo) }); const M_ = mias.data || []
  const hoja = hojaDe(x.fondos, pagina, columnas, filas), ocupados = ocupadosDe(x.cartas || [], pagina, hoja.img, forma)
  const ops = img ? propuestas(img.ancho / img.alto, columnas, filas, ocupados) : [], z = ops[Math.min(n, ops.length - 1)]
  const con = async (f) => { setVa(true); try { const r = await f(); if (r) { setImg(r); setN(0); setEntera(false) } } catch (e) { vibrar('mal'); avisar(e?.message || 'Esa imagen no se puede leer', 'error') } setVa(false) }
  const colocar = async () => { setVa(true); try { const r = img.r || await subirImagen(yo, img.uri); qc.invalidateQueries({ queryKey: ['imagenes-album'] }); setImg({ ...img, r }); vibrar('bien'); alPoner({ r, x: z.x, y: z.y, c: z.c, f: z.f, px: 50, py: 50, z: 1, ...(entera ? { e: true } : {}) }) } catch (e) { vibrar('mal'); avisar(e?.message || 'No se ha podido subir', 'error') } setVa(false) }
  const borrar = (r) => Alert.alert('¿Borrar esta imagen?', 'Se quita de todos tus álbumes.', [{ text: 'No', style: 'cancel' }, { text: 'Borrar', style: 'destructive', onPress: async () => { try { await borrarImagen(r); qc.setQueryData(['imagenes-album', yo], (L) => L?.filter((q) => q !== r)); alBorrar(r); avisar('Imagen borrada') } catch { vibrar('mal'); avisar('No se ha podido borrar', 'error') } } }])
  const pie = img ? <View style={{ flexDirection: 'row', gap: 10 }}><Boton suave texto="Atrás" estilo={{ flex: 1 }} onPress={() => setImg(null)} /><Boton texto={va ? (img.r ? 'Colocando…' : 'Subiendo…') : 'Colocarla'} desactivado={va || !z} estilo={{ flex: 2 }} onPress={colocar} /></View> : null
  const wm = Math.min(40, 150 / (filas / PROPORCION)), cuadro = (width - 2 * M - 20) / 3
  return <Hoja abierta={abierta} alCerrar={cerrar} titulo={img ? '¿Cuántos huecos ocupa?' : 'Añadir una imagen'} pie={pie}><View style={{ paddingHorizontal: M, gap: 16, paddingBottom: 8 }}>
    {img ? <>
      <View style={{ alignSelf: 'center', width: largo(columnas, wm, 4), height: largo(filas, wm / PROPORCION, 4) }}><View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 4 }}>{Array.from({ length: porPagina }, (_, k) => <View key={k} style={{ width: wm, height: wm / PROPORCION, borderRadius: 4, backgroundColor: ocupados.has(k) ? t.tenue : t.cajaAlta }} />)}</View>{z && <View style={{ position: 'absolute', left: z.x * (wm + 4), top: z.y * (wm / PROPORCION + 4) }}><Bloque b={{ c: z.c, f: z.f, px: 50, py: 50, z: 1, e: entera }} uri={img.uri} w={wm} hueco={4} /></View>}</View>
      {z ? <><View style={{ flexDirection: 'row', gap: 8, justifyContent: 'center' }}><Ficha texto="Llenar los huecos" puesta={!entera} onPress={() => setEntera(false)} /><Ficha texto="Que se vea entera" puesta={entera} onPress={() => setEntera(true)} /></View>
        <Texto tipo="chico" color="medio" centro>Tu imagen es {formaDe(img.ancho / img.alto)}. Luego la puedes mover, estirar y encuadrar.</Texto>
        <View style={{ gap: 9 }}>{ops.map((o, k) => { const si = o === z; return <Toque key={k} vibra="toque" accessibilityRole="radio" accessibilityState={{ selected: si }} onPress={() => setN(k)} estilo={{ flexDirection: 'row', alignItems: 'center', gap: 15, padding: 12, borderRadius: 20, backgroundColor: t.caja, borderWidth: 2, borderColor: si ? a.color : 'transparent' }}><View style={{ gap: 2.5 }}>{Array.from({ length: filas }, (_, j) => <View key={j} style={{ flexDirection: 'row', gap: 2.5 }}>{Array.from({ length: columnas }, (_, i) => <View key={i} style={{ width: 9, height: 12, borderRadius: 2, backgroundColor: i < o.c && j < o.f ? a.color : t.cajaAlta }} />)}</View>)}</View><View style={{ flex: 1 }}><Texto tipo="fuerte">{o.n} {o.n === 1 ? 'hueco' : 'huecos'} · {o.c} × {o.f}</Texto><Texto tipo="chico" color="medio">{entera ? (o.ve >= 0.93 ? 'Entera, casi sin borde' : 'Entera, con borde') : comoSeVe(o.ve)}</Texto></View>{k === 0 && <Texto tipo="nota" color={a.color}>La mejor</Texto>}</Toque> })}</View></>
        : <Texto color="medio" centro>En la página {pagina + 1} no queda ningún hueco. Ve a una con sitio o quita alguna carta.</Texto>}
    </> : <>
      <Toque onPress={() => (M_.length >= MAX_FOTOS ? avisar(`Ya tienes ${MAX_FOTOS}: borra alguna`) : con(elegirImagen))} disabled={va} estilo={{ height: 128, borderRadius: 24, borderWidth: 2, borderStyle: 'dashed', borderColor: t.tenue, alignItems: 'center', justifyContent: 'center', gap: 8, backgroundColor: t.caja }}><Icono nombre="image" tamano={30} color={a.color} /><Texto tipo="fuerte">{va ? 'Un momento…' : 'Elegir de tus fotos'}</Texto></Toque>
      {M_.length > 0 && <><Texto tipo="chico" color="medio">Tus imágenes · {M_.length} de {MAX_FOTOS}</Texto><View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 10 }}>{M_.map((r, k) => <View key={r} style={{ width: cuadro, height: cuadro, borderRadius: 16, overflow: 'hidden', backgroundColor: t.caja }}><Toque accessibilityLabel={`Usar tu imagen ${k + 1}`} onPress={() => con(async () => ({ r, uri: urlDe(r), ...(await medir(urlDe(r))) }))} estilo={{ flex: 1 }}><Image source={{ uri: urlDe(r) }} contentFit="cover" cachePolicy="disk" style={{ flex: 1 }} /></Toque><Toque accessibilityLabel={`Borrar tu imagen ${k + 1}`} onPress={() => borrar(r)} estilo={{ position: 'absolute', right: 0, top: 0, width: 44, height: 44, alignItems: 'center', justifyContent: 'center' }}><View style={{ width: 30, height: 30, borderRadius: 15, alignItems: 'center', justifyContent: 'center', backgroundColor: 'rgba(8,16,24,.72)' }}><Icono nombre="trash" tamano={16} color="#fff" /></View></Toque></View>)}</View></>}
      <Texto tipo="chico" color="medio">Sube solo imágenes que puedas usar. {x.is_public ? 'Este álbum es público: las ve quien lo abra.' : 'Este álbum es privado: solo lo abres tú.'}</Texto>
    </>}
  </View></Hoja>
}

export function TituloDePagina({ abierta, cerrar, pagina, titulo, guardar }) {
  const t = usarTema(); const [v, setV] = useState(titulo)
  useEffect(() => { if (abierta) setV(titulo) }, [abierta])
  const fin = () => { cerrar(); if (v.trim() !== titulo) guardar(v.trim().slice(0, LARGO_TITULO)) }
  return <Hoja abierta={abierta} alCerrar={cerrar} titulo={`Título de la página ${pagina + 1}`} pie={<Boton texto="Guardar" onPress={fin} />}><View style={{ paddingHorizontal: M, paddingBottom: 8 }}><TextInput autoFocus value={v} onChangeText={setV} maxLength={LARGO_TITULO} onSubmitEditing={fin} returnKeyType="done" accessibilityLabel="Título de la página" placeholder="Vacío, se quita" placeholderTextColor={t.medio} style={{ height: 56, borderRadius: 18, paddingHorizontal: 18, fontSize: 19, fontFamily: LETRA.tituloMedio, color: t.texto, backgroundColor: t.caja }} /></View></Hoja>
}

// La página para compartir: cartas, imágenes y título. Sin precio: PINGU lo quiso así.
export function CompartirPagina({ abierta, cerrar, titulo, cartas, imagenes, forma, colores, hojas }) {
  const ref = useRef(null); const [alta, setAlta] = useState(true), [va, setVa] = useState(false); const { columnas, filas } = forma
  const W = 540, H = alta ? 960 : 675, k = (alta ? 400 : 330) / H, g = 9
  const w = Math.floor(Math.min((W - 90 - 36 - g * (columnas - 1)) / columnas, ((H - (alta ? 300 : 190) - g * (filas - 1)) / filas) * PROPORCION))
  const C = useMemo(() => cartas, [abierta])
  const ya = async () => { setVa(true); try { await compartirVista(ref, 'pagina-pokedoc') } catch { avisar('No se ha podido compartir', 'error') } setVa(false) }
  return <Hoja abierta={abierta} alCerrar={cerrar} titulo="Compartir la página" pie={<Boton texto={va ? 'Un momento…' : 'Compartir'} icono="share" desactivado={va} onPress={ya} />}><View style={{ gap: 16, paddingBottom: 8 }}>
    <View style={{ alignSelf: 'center', width: W * k, height: H * k, borderRadius: 20, overflow: 'hidden' }}><View style={{ width: W, height: H, transform: [{ scale: k }], transformOrigin: '0% 0%' }}><View ref={ref} collapsable={false} style={{ width: W, height: H, backgroundColor: colores[1] }}>
      <LinearGradient colors={colores} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={{ flex: 1, alignItems: 'center', justifyContent: 'center', gap: alta ? 34 : 20 }}>
        <Texto tipo="titulo" centro color="#fff" numberOfLines={2} allowFontScaling={false} estilo={{ fontSize: 40, lineHeight: 48, maxWidth: W - 80, textShadowColor: 'rgba(0,0,0,.45)', textShadowRadius: 8 }}>{titulo}</Texto>
        <View style={{ padding: 18, borderRadius: 26, backgroundColor: hojas, boxShadow: '0 18px 44px rgba(0,0,0,.45)' }}><View style={{ width: largo(columnas, w, g), height: largo(filas, w / PROPORCION, g) }}>
          {C.map((c, i) => <View key={i} style={{ position: 'absolute', zIndex: c ? 2 : 0, left: (i % columnas) * (w + g), top: Math.floor(i / columnas) * (w / PROPORCION + g), width: w, height: w / PROPORCION, borderRadius: 9, backgroundColor: c ? 'transparent' : 'rgba(8,16,24,.2)' }}>{c && <Carta carta={c} ancho={w} calidad="high" />}</View>)}
          {imagenes.map((b, i) => <EnSuSitio key={`i${i}`} b={b} w={w} hueco={g} />)}
        </View></View>
        <Texto tipo="fuerte" color="rgba(255,255,255,.85)" allowFontScaling={false} estilo={{ fontSize: 22, lineHeight: 28 }}>pokedoc.es</Texto>
      </LinearGradient></View></View></View>
    <View style={{ flexDirection: 'row', gap: 8, justifyContent: 'center' }}><Ficha texto="Historia" puesta={alta} onPress={() => setAlta(true)} /><Ficha texto="Publicación" puesta={!alta} onPress={() => setAlta(false)} /></View>
  </View></Hoja>
}
