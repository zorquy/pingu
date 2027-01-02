// Un álbum: páginas que se pasan con el dedo, bolsillos que se llenan tocando y cartas que se
// mueven de sitio. La forma de guardarlo es la de la web (js/mi-coleccion/album-*.js).
import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import { Alert, Switch, TextInput, View, useWindowDimensions } from 'react-native'
import { LinearGradient } from 'expo-linear-gradient'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import Animated from 'react-native-reanimated'
import { Hojear } from '../piezas/Hojear'
import { usarLlevar } from '../piezas/llevar'
import { Vecinas, usarAbrir } from '../piezas/abrir'
import { useNavigation } from '@react-navigation/native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { BotonDeCabecera } from '../navegacion'
import { LETRA, M, Seccion, usarAcento, usarTema } from '../base/tema'
import { usarYo } from '../base/sesion'
import { supabase } from '../base/supabase'
import { lanzar } from '../base/datos'
import { avisar } from '../base/avisar'
import { Texto } from '../piezas/Texto'
import { Toque, vibrar } from '../piezas/Toque'
import { Icono } from '../piezas/Icono'
import { Carta, PROPORCION } from '../piezas/Carta'
import { Hoja } from '../piezas/Hoja'
import { Boton, Ficha, Siluetas, Vacio } from '../piezas/base'
import { Image } from 'expo-image'
import { FlashList } from '../piezas/Lista'
import Svg, { Circle, Defs, Path, Pattern, Rect } from 'react-native-svg'
import { Trio } from '../piezas/Trio'
import { Deslizable } from '../piezas/Deslizable'
import { estiloDe } from '../../../js/mi-coleccion/archivador.js'
import { normalizeSearch } from '../../../js/texto.js'
import { anchoDe } from '../piezas/bloques'
import { usarBusqueda } from '../datos/buscar'
import { logosDe, nombreSet, usarCuantas, usarLineas, usarSets } from '../datos/coleccion'
import { cartasDeSets, cartasPorClaves, claveDeCarta, claveDeLineaEnMercado } from '../../../js/mi-coleccion/datos.js'
import { REJILLAS, TAPAS, rejillaDe } from '../../../js/mi-coleccion/album-forma.js'
import { MAX_CARTAS, bolsilloDe, esDeSet } from '../../../js/mi-coleccion/album-sitio.js'
import { nombreCortoDeSet, nombreDeCarta } from '../../../js/catalogo-series.js'
import { CartaConPrecio } from './Coleccion'
import { CampoDeBuscar } from '../piezas/CampoDeBuscar'
import { Sugerir } from '../piezas/Sugerir'
import { HAY_HOJAS } from '../../modules/lector'
import { AnadirImagen, BarraDeImagen, CompartirPagina, Elegida, EnSuSitio, Redondo, TituloDePagina } from '../piezas/ImagenDeAlbum'
import { imprimirImagenes } from '../datos/imagenes-de-album'
import { MasDePersona } from '../piezas/MasDePersona'
import { precioRealDe } from '../datos/precio'
import { TAPADO, usarOculto } from '../datos/oculto'
import { preciosGuardados } from '../../../js/mi-coleccion/datos.js'
import { conHoja, conImagen, hayImagenes, hojaDe, sinRuta, tapado, tapadosPor } from '../../../js/mi-coleccion/encaje.js'
import { casaConLoEscrito } from '../../../js/busqueda-pistas.js'

export const TAPA = { azul: ['#2f6fa3', '#173c5c'], rojo: ['#c5434d', '#6d1d26'], verde: ['#2f9468', '#12482f'], amarillo: ['#dba636', '#7c5510'], morado: ['#7d5bd0', '#3b2574'], rosa: ['#d95c97', '#7a2450'], negro: ['#3b4753', '#151c23'], crema: ['#e6d9bd', '#a8946a'] }
const llave = (b) => claveDeCarta(b.id, b.m)
const comoFila = (b) => ({ card_id: b.id, market: b.m || 'WEST' })
const sinCola = (L) => { const r = [...L]; while (r.length && !r[r.length - 1]?.id) r.pop(); return r }
export const usarAlbumes = () => { const yo = usarYo(); return useQuery({ queryKey: ['albumes', yo], enabled: Boolean(yo), queryFn: async () => { const L = lanzar(await supabase.from('user_albums').select('*').eq('user_id', yo).order('updated_at', { ascending: false })); const F = L.flatMap((x) => [...(x.cartas || []).filter((b) => b?.id).slice(0, 3), ...(x.portada ? [{ id: x.portada }] : [])].map(comoFila)); const C = F.length ? await cartasPorClaves(F) : new Map(); return L.map((x) => ({ ...x, cubierta: x.portada && C.get(llave({ id: x.portada })), tres: (x.cartas || []).filter((b) => b?.id).slice(0, 3).map((b) => C.get(llave(b))).filter(Boolean) })) } }) }

// Uno de otra persona no está en la lista de «tus álbumes», y uno que aún no se ha abierto no está suelto: cambian los dos sitios.
const usarCartasDeAlbum = (x, si = true) => { const B = x?.cartas || []; return useQuery({ queryKey: ['album-cartas', x?.id, B.map((b) => b?.id || '-').join()], placeholderData: (z) => z, enabled: Boolean(si) && B.some((b) => b?.id), queryFn: () => cartasPorClaves(B.filter((b) => b?.id).map(comoFila)) }) }
// Editar y borrar un álbum, desde dentro o desde la lista (1739): los cambios van en fila, o el segundo pisa al primero.
export function usarCambiarAlbum(id) {
  const qc = useQueryClient(); const fila = useRef(Promise.resolve())
  const poner = (cambios) => { qc.setQueryData(['album', id], (z) => z && { ...z, ...cambios }); qc.setQueriesData({ queryKey: ['albumes'] }, (L) => L?.map((z) => (z.id === id ? { ...z, ...cambios } : z))) }
  const guardar = (cambios, dicho) => { poner(cambios); fila.current = fila.current.then(async () => { const { error } = await supabase.from('user_albums').update({ ...cambios, updated_at: new Date().toISOString() }).eq('id', id); if (error) { qc.invalidateQueries({ queryKey: ['album', id] }); vibrar('mal'); avisar('No se ha podido guardar', 'error') } else if (dicho) avisar(dicho); qc.invalidateQueries({ queryKey: ['albumes'] }) }) }
  const borrar = (x, luego) => Alert.alert(`¿Borrar «${x.nombre}»?`, 'Tus cartas se quedan en tu colección.', [{ text: 'No', style: 'cancel' }, { text: 'Borrar', style: 'destructive', onPress: async () => { const { error } = await supabase.from('user_albums').delete().eq('id', id); if (error) return avisar('No se ha podido borrar', 'error'); qc.setQueriesData({ queryKey: ['albumes'] }, (L) => L?.filter((z) => z.id !== id)); vibrar('bien'); avisar('Álbum borrado'); luego?.(); qc.invalidateQueries({ queryKey: ['albumes'] }) } }])
  return { guardar, borrar }
}

export default function Album({ route, navigation }) {
  const { id } = route.params
  const yo = usarYo(); const t = usarTema(); const a = usarAcento('Colección'); const s = useSafeAreaInsets(); const { width, height } = useWindowDimensions(); const qc = useQueryClient()
  const q = useQuery({ queryKey: ['album', id], initialData: route.params.album, initialDataUpdatedAt: 0, queryFn: async () => lanzar(await supabase.from('user_albums').select('*').eq('id', id).maybeSingle()) })
  const x = q.data, mio = x?.user_id === yo
  const B = useMemo(() => x?.cartas || [], [x])
  const cartas = usarCartasDeAlbum(x)
  const { data: lineas } = usarLineas()
  const tengo = useMemo(() => new Set((lineas || []).map(claveDeLineaEnMercado)), [lineas])
  const { columnas, filas, porPagina } = rejillaDe(x?.rejilla)
  const paginas = Math.max(1, Number(x?.paginas) || 0, Math.ceil(B.length / porPagina) + (mio && !x?.paginas ? 1 : 0))
  const [i, setI] = useState(0)
  const [hueco, setHueco] = useState(null); const [cogida, setCogida] = useState(null); const [ajustes, setAjustes] = useState(false); const [todas, setTodas] = useState(false)
  const { guardar } = usarCambiarAlbum(id)
  // Imágenes y títulos de las páginas (1763): solo en los de bolsillos con páginas, y con la migración 1762 puesta.
  const conFondos = Boolean(x && 'fondos' in x && !esDeSet(x) && Number(x.paginas) > 0), decora = conFondos && mio, forma = { columnas, filas, porPagina }, F = conFondos ? x.fondos || {} : {}, hojaDeP = (p) => hojaDe(F, p, columnas, filas), esta = hojaDeP(i)
  const [sel, setSel] = useState(null), [encuadrar, setEncuadrar] = useState(false), [anade, setAnade] = useState(false), [titula, setTitula] = useState(false), [comparte, setComparte] = useState(false), [reporta, setReporta] = useState(false)
  const elegida = sel != null ? esta.img[sel] : null, soltar = () => { setSel(null); setEncuadrar(false) }
  useEffect(soltar, [i, todas])
  // Lo de otras formas de la página se guarda ya ajustado a la de ahora.
  const conEsta = () => ({ ...F, ...(F[i] ? { [i]: { ...F[i], img: esta.img } } : {}) })
  const cambiarImagen = (cambios) => guardar({ fondos: conImagen(conEsta(), i, sel, cambios) })
  const quitarImagen = () => { const antes = F; soltar(); vibrar('golpe'); guardar({ fondos: conImagen(conEsta(), i, sel, null) }); avisar('Imagen quitada', 'success', { texto: 'Deshacer', hacer: () => guardar({ fondos: antes }) }) }
  const deLaPagina = mio ? B.slice(i * porPagina, (i + 1) * porPagina).filter((b) => b?.id && tengo.has(llave(b))) : [], ids = [...new Set(deLaPagina.map((b) => b.id))].sort()
  const precios = useQuery({ queryKey: ['precios-pagina', ids.join()], enabled: ids.length > 0, placeholderData: (z) => z, queryFn: () => preciosGuardados(ids) }), [oculto] = usarOculto()
  const vale = deLaPagina.reduce((n, b) => n + (precioRealDe(precios.data, cartas.data?.get(llave(b))) || 0), 0)
  useLayoutEffect(() => navigation.setOptions({ title: x?.nombre || '', headerRight: () => x && (mio ? <View style={{ flexDirection: 'row' }}><BotonDeCabecera icono="share" nombre="Compartir la página" onPress={() => setComparte(true)} /><BotonDeCabecera icono="settings" nombre="Ajustes del álbum" onPress={() => setAjustes(true)} /></View> : yo ? <BotonDeCabecera icono="flag" nombre="Reportar el álbum" onPress={() => setReporta(true)} /> : null) }), [x, mio, yo])
  const poner = (n, c) => { vibrar('bien'); const L = [...B]; while (L.length < n) L.push({}); L[n] = bolsilloDe(c); guardar({ cartas: L.slice(0, MAX_CARTAS) }) }
  const quitar = (n) => { vibrar('golpe'); guardar({ cartas: sinCola(B.map((b, k) => (k === n ? {} : b))) }) }
  const mover = (de, a2) => { vibrar('bien'); const L = [...B]; while (L.length <= a2) L.push({}); [L[de], L[a2]] = [L[a2], L[de]]; guardar({ cartas: sinCola(L) }); setCogida(null) }
  const conRotulo = decora || Object.values(F).some((z) => z?.titulo), alto = height - s.top - s.bottom - 58 - (mio ? 124 : 92) - 26 - (conRotulo ? 40 : 0), w = Math.floor(Math.min((width - 2 * M - 28 - 8 * (columnas - 1)) / columnas, ((alto - 28 - 8 * (filas - 1)) / filas) * PROPORCION))
  const llenos = B.filter((b) => b?.id), tuyas = llenos.filter((b) => tengo.has(llave(b))).length
  const tocar = (n) => { const b = B[n]; if (cogida != null) return cogida === n ? setCogida(null) : mover(cogida, n); if (!b?.id) return mio && setHueco(n); }
  const h = w / PROPORCION, PW = w * columnas + 8 * (columnas - 1) + 28, PH = Math.ceil(h * filas + 8 * (filas - 1) + 28)
  const { lleva, gesto: llevar, estilo: llevada } = usarLlevar({ activo: mio && !elegida, i, setI, paginas, porPagina, columnas, filas, w, h, ancho: PW, hay: (n) => B[n]?.id, alCoger: () => setCogida(null), alMover: mover, alSoltarIgual: setCogida })
  if (!x) return q.isPending ? <Siluetas n={3} alto={180} /> : <Vacio icono="book" titulo="Este álbum ya no está" />
  const todasLas = B.map((b) => b?.id && cartas.data?.get(llave(b))).filter(Boolean)
  const deB = (b) => cartas.data?.get(llave(b))
  return <Seccion value="Colección"><View style={{ flex: 1 }}>
    {todas ? <View style={{ flex: 1 }}><Cuadricula B={B} de={deB} tengo={tengo} porPagina={porPagina} abrirPagina={(k) => { setTodas(false); setI(k) }} /></View> : <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center' }}>{conRotulo && <Toque disabled={!decora} accessibilityLabel={esta.titulo ? `Título: ${esta.titulo}` : 'Poner un título a la página'} onPress={() => setTitula(true)} estilo={{ width: PW, height: 40, flexDirection: 'row', alignItems: 'center', gap: 8 }}>{esta.titulo ? <Texto tipo="titulo" numberOfLines={1} estilo={{ flexShrink: 1, fontSize: 20, lineHeight: 26 }}>{esta.titulo}</Texto> : decora ? <><Icono nombre="edit" tamano={16} color="medio" /><Texto tipo="chico" color="medio">Ponle un título</Texto></> : null}</Toque>}<Vecinas L={todasLas}><View style={{ width: PW, height: PH }}>
      <Hojear n={paginas} i={i} alCambiar={(k) => { setI(k); vibrar() }} ancho={PW} alto={PH} junto={llevar} estilo={{ flex: 1 }} hoja={(p) => <View style={{ width: PW, height: PH, padding: 11, borderRadius: 20, overflow: 'hidden', backgroundColor: HOJA[estiloDe(x.estilo).hojas] || HOJA.grises, borderWidth: 3, borderColor: (TAPA[x.tapa] || TAPA.azul)[0] }}><View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>{hojaDeP(p).img.map((z, k) => (p === i && sel === k && elegida ? null : <EnSuSitio key={`i${z.r}${k}`} b={z} w={w} alTocar={decora && cogida == null ? () => { vibrar('toque'); setSel(k) } : null} />))}{Array.from({ length: porPagina }, (_, k) => { const n = p * porPagina + k, b = B[n], c = b?.id && cartas.data?.get(llave(b)); return <Bolsillo key={k} b={b} c={c} w={w} apagada={!b?.id || !tengo.has(llave(b))} cogida={cogida === n} vacia={lleva === n} mover={cogida != null || lleva != null} mio={mio} color={a.color} alTocar={!b?.id || cogida != null ? () => tocar(n) : null} /> })}</View></View>} />
      {elegida && <Elegida b={elegida} tapadas={tapadosPor(esta.img, columnas, sel)} w={w} columnas={columnas} filas={filas} encuadrar={encuadrar && !elegida.e} color={a.color} alCambiar={cambiarImagen} alSoltar={soltar} />}
      {lleva != null && <Animated.View pointerEvents="none" style={[{ position: 'absolute', left: 0, top: 0, width: w, zIndex: 9999, boxShadow: '0 16px 30px rgba(0,0,0,.5)', borderRadius: 7 }, llevada]}><Carta carta={cartas.data?.get(llave(B[lleva] || {})) || { name: '' }} ancho={w} /></Animated.View>}
    </View></Vecinas></View>}
    {elegida ? <BarraDeImagen b={elegida} encuadrar={encuadrar} setEncuadrar={setEncuadrar} alCambiar={cambiarImagen} quitar={quitarImagen} listo={soltar} abajo={s.bottom + 14} /> : cogida != null ? <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10, paddingHorizontal: M, paddingBottom: s.bottom + 14, paddingTop: 10 }}><Texto tipo="fuerte" estilo={{ flex: 1 }}>Toca dónde va</Texto><Boton suave texto="Quitarla" icono="trash" onPress={() => { quitar(cogida); setCogida(null) }} /><Boton texto="Listo" onPress={() => setCogida(null)} /></View>
      : <View style={{ gap: 10, paddingHorizontal: M, paddingBottom: s.bottom + 14, paddingTop: 10 }}><View style={{ flexDirection: 'row', alignItems: 'baseline', gap: 10 }}><Texto tipo="fuerte">Página {i + 1} de {paginas}</Texto><Texto tipo="chico" color="medio" numberOfLines={1} estilo={{ flex: 1 }}>Tienes {tuyas} de {llenos.length}</Texto>{vale > 0 && <Texto tipo="fuerte" accessibilityLabel="Lo que tienes en esta página">{oculto ? TAPADO : `${vale.toLocaleString('es-ES', { minimumFractionDigits: 2, maximumFractionDigits: 2 })} €`}</Texto>}</View>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}><Redondo icono={todas ? 'book' : 'layoutGrid'} nombre={todas ? 'Volver al libro' : 'Ver todas las cartas'} onPress={() => setTodas(!todas)} />{mio && HAY_HOJAS && !esDeSet(x) && <Redondo icono="camera" nombre="Llenar esta página con una foto" onPress={() => navigation.navigate('HojaDeAlbum', { album: { id: x.id, nombre: x.nombre, rejilla: x.rejilla || '3x3' }, pagina: i })} />}{decora && !todas && <Redondo icono="image" nombre="Añadir una imagen" onPress={() => setAnade(true)} />}{mio && <Boton texto="Añadir" icono="plus" onPress={() => { const de = i * porPagina, tapa = (k) => tapado(F, k, forma); let n = -1; for (let k = de; k < de + porPagina; k++) if (!B[k]?.id && !tapa(k)) { n = k; break } if (n < 0) { n = B.length; while (tapa(n)) n++ } setHueco(n) }} estilo={{ flex: 1 }} />}</View></View>}
    <ElegirCarta abierta={hueco != null} cerrar={() => setHueco(null)} sugerir={mio && hueco != null && !esDeSet(x) ? { pagina: Array.from({ length: porPagina }, (_, k) => deB(B[Math.floor(hueco / porPagina) * porPagina + k] || {}) || null), hueco: hueco % porPagina, columnas, dentro: new Set(llenos.map((b) => b.id)) } : null} elegir={(c) => { poner(hueco, c); let n = hueco + 1; while (B[n]?.id || tapado(F, n, forma)) n++; setHueco(n) }} />
    {decora && <><AnadirImagen abierta={anade} cerrar={() => setAnade(false)} x={x} pagina={i} forma={forma} alBorrar={(r) => guardar({ fondos: sinRuta(x.fondos, r) })} alPoner={(b) => { const k = esta.img.length; guardar({ fondos: conImagen(conEsta(), i, null, b) }); setAnade(false); setSel(k) }} /><TituloDePagina abierta={titula} cerrar={() => setTitula(false)} pagina={i} titulo={esta.titulo} guardar={(titulo) => guardar({ fondos: conHoja(F, i, { titulo }) })} /></>}
    {mio && <CompartirPagina abierta={comparte} cerrar={() => setComparte(false)} titulo={esta.titulo || x.nombre} cartas={Array.from({ length: porPagina }, (_, k) => deB(B[i * porPagina + k] || {}) || null)} imagenes={esta.img} forma={forma} colores={TAPA[x.tapa] || TAPA.azul} hojas={HOJA[estiloDe(x.estilo).hojas] || HOJA.grises} />}
    <MasDePersona abierta={reporta} cerrar={() => setReporta(false)} persona={{ id: x.user_id }} compartir={false} soloReportar reporte={['album', x.id]} />
    <AjustesDeAlbum abierta={ajustes} cerrar={() => setAjustes(false)} x={x} alBorrar={() => navigation.goBack()} />
  </View></Seccion>
}
// Un bolsillo: su carta crece al tocarla y pasa a las demás del álbum; vacío, se llena.
function Bolsillo({ b, c, w, apagada, cogida, vacia, mover, mio, color, alTocar }) {
  const nav = useNavigation(); const abrir = usarAbrir(nav, c || {})
  return <Toque ref={abrir.ref} hunde={0.96} onPress={alTocar || (c ? abrir.tocar : undefined)} onLongPress={!mio && c ? abrir.mantener : undefined} accessibilityLabel={c ? nombreDeCarta(c) : 'Bolsillo vacío'} estilo={{ width: w, height: w / PROPORCION, borderRadius: 7, backgroundColor: 'rgba(8,16,24,.32)', alignItems: 'center', justifyContent: 'center', borderWidth: cogida ? 3 : 0, borderColor: color, zIndex: b?.id ? 2 : 0 }}>{b?.id && !vacia ? <Carta carta={c || { name: '' }} ancho={cogida ? w - 6 : w} apagada={apagada} /> : mio ? <Icono nombre={mover ? 'arrowDown' : 'plus'} tamano={24} color="rgba(255,255,255,.5)" /> : null}</Toque>
}
const HOJA = { grises: '#5b6b78', negras: '#141a20', blancas: '#e9eef2' }
export function Tapa({ x, ancho, portada, tres = [] }) {
  const e = estiloDe(x.estilo), alto = Math.round(ancho * 1.26), conVentana = x.estilo?.ventana !== 'no', c = portada || tres[0], [c1, c2] = TAPA[x.tapa] || TAPA.azul, clara = x.tapa === 'crema'
  return <View style={{ width: ancho, height: alto, borderRadius: ancho * 0.055, borderTopRightRadius: ancho * 0.1, borderBottomRightRadius: ancho * 0.1, overflow: 'hidden', boxShadow: '0 12px 26px rgba(0,0,0,.4)' }}>
    <LinearGradient colors={e.acabado === 'mate' ? [c1, c1] : [c1, c2]} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={{ position: 'absolute', inset: 0 }} />
    {e.acabado === 'holo' && <LinearGradient colors={['#ff6ec766', '#7cf5ff66', '#fff17666', '#b388ff66', '#7cffb266']} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={{ position: 'absolute', inset: 0 }} />}
    {(e.acabado === 'lona' || e.acabado === 'piel') && <Svg width={ancho} height={alto} style={{ position: 'absolute' }}><Defs><Pattern id="p" width={e.acabado === 'lona' ? 4 : 9} height={e.acabado === 'lona' ? 4 : 9} patternUnits="userSpaceOnUse">{e.acabado === 'lona' ? <Path d="M0 0L4 4M4 0L0 4" stroke="#000" strokeOpacity={0.13} strokeWidth={0.8} /> : <><Circle cx={2.5} cy={2.5} r={1.7} fill="#000" fillOpacity={0.1} /><Circle cx={7} cy={6.6} r={1.9} fill="#000" fillOpacity={0.08} /></>}</Pattern></Defs><Rect width={ancho} height={alto} fill="url(#p)" /></Svg>}
    <View style={{ position: 'absolute', left: 0, top: 0, bottom: 0, width: ancho * 0.1, backgroundColor: 'rgba(0,0,0,.24)' }} />
    <View style={{ position: 'absolute', right: 0, top: ancho * 0.05, bottom: ancho * 0.05, width: 3, backgroundColor: HOJA[e.hojas] }} />
    {conVentana ? <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center', paddingLeft: ancho * 0.1 }}><View style={{ padding: ancho * 0.03, borderRadius: ancho * 0.05, backgroundColor: 'rgba(0,0,0,.3)' }}><Carta carta={c || { name: x.nombre }} ancho={Math.round(ancho * 0.56)} calidad="high" /></View></View>
      : <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center', paddingLeft: ancho * 0.14, paddingRight: ancho * 0.08 }}><Texto tipo="titulo" centro color={clara ? '#4a3a16' : '#fff'} numberOfLines={3} estilo={{ fontSize: ancho * 0.13, lineHeight: ancho * 0.16 }}>{x.nombre}</Texto></View>}
    {e.cierre === 'cremallera' && <View style={{ position: 'absolute', right: ancho * 0.035, top: ancho * 0.035, bottom: ancho * 0.035, left: ancho * 0.12, borderWidth: 1.6, borderStyle: 'dashed', borderColor: clara ? 'rgba(74,58,22,.45)' : 'rgba(255,255,255,.4)', borderRadius: ancho * 0.07, borderLeftWidth: 0 }} />}
    {e.cierre === 'goma' && <View style={{ position: 'absolute', right: ancho * 0.14, top: 0, bottom: 0, width: ancho * 0.035, backgroundColor: 'rgba(0,0,0,.45)' }} />}
  </View>
}
export const Tapas = ({ puesta, elegir }) => { const t = usarTema(); return <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 10 }}>{TAPAS.map((c) => <Toque key={c.id} vibra="toque" accessibilityLabel={c.nombre} accessibilityState={{ selected: puesta === c.id }} onPress={() => elegir(c.id)} estilo={{ width: 58, height: 74, borderRadius: 12, overflow: 'hidden', borderWidth: puesta === c.id ? 3 : 0, borderColor: t.texto }}><LinearGradient colors={TAPA[c.id]} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={{ flex: 1 }} /></Toque>)}</View> }
export const Formas = ({ puesta, elegir, seccion = 'Colección' }) => { const t = usarTema(); const a = usarAcento(seccion); return <View style={{ flexDirection: 'row', gap: 10 }}>{REJILLAS.map((r) => { const si = puesta === r.id; return <Toque key={r.id} vibra="toque" onPress={() => elegir(r.id)} accessibilityState={{ selected: si }} estilo={{ flex: 1, height: 92, borderRadius: 20, alignItems: 'center', justifyContent: 'center', gap: 8, borderWidth: 2, borderColor: si ? a.color : 'transparent', backgroundColor: t.caja }}><View style={{ gap: 3 }}>{Array.from({ length: r.filas }, (_, y) => <View key={y} style={{ flexDirection: 'row', gap: 3 }}>{Array.from({ length: r.columnas }, (_, k) => <View key={k} style={{ width: 8, height: 10, borderRadius: 2, backgroundColor: si ? a.color : t.tenue }} />)}</View>)}</View><Texto tipo="nota">{r.columnas} × {r.filas}</Texto></Toque> })}</View> }
// La hoja de editar: la misma con la rueda de dentro que con «Editar» desde la lista.
export function AjustesDeAlbum({ abierta, cerrar, x, alBorrar }) {
  const { guardar, borrar } = usarCambiarAlbum(x.id); const cartas = usarCartasDeAlbum(x, abierta)
  const cartaDe = (b) => cartas.data?.get(llave(b)) || [...(cartas.data?.values() || [])].find((c) => c.id === b.id)
  const t = usarTema(); const a = usarAcento('Colección'); const [nombre, setNombre] = useState(x.nombre); const [ver, setVer] = useState('tapa'); const { width } = useWindowDimensions()
  useEffect(() => { if (abierta) { setNombre(x.nombre); setVer('tapa') } }, [abierta])
  const fin = () => { const n = nombre.trim().slice(0, 80); if (n && n !== x.nombre) guardar({ nombre: n }); cerrar() }
  const e = { ...estiloDe(x.estilo), ventana: x.estilo?.ventana === 'no' ? 'no' : 'si' }, pon = (k, v) => guardar({ estilo: { ...(x.estilo || {}), ...e, [k]: v } })
  const [eligiendo, setEligiendo] = useState(false)
  // En piezas de 63 × 88 mm, para recortar y meter en los bolsillos.
  const [imprime, setImprime] = useState(false), imprimir = async () => { setImprime(true); try { await imprimirImagenes(x, rejillaDe(x.rejilla)) } catch (err) { vibrar('mal'); avisar(err?.message || 'No se ha podido preparar', 'error') } setImprime(false) }
  const suyas = [...new Map((x.cartas || []).filter((b) => b?.id).map((b) => [b.id, cartaDe(b)])).entries()].filter(([, c]) => c)
  const Fila3 = ({ titulo, k, O }) => <View style={{ gap: 9 }}><Texto tipo="fuerte">{titulo}</Texto><View style={{ flexDirection: 'row', gap: 8 }}>{O.map(([v, n]) => { const si = e[k] === v; return <Toque key={v} vibra="toque" accessibilityState={{ selected: si }} onPress={() => pon(k, v)} estilo={{ flex: 1, height: 46, borderRadius: 16, alignItems: 'center', justifyContent: 'center', backgroundColor: si ? `${a.color}2e` : t.caja, borderWidth: 2, borderColor: si ? a.color : 'transparent' }}><Texto tipo="chico" numberOfLines={1} estilo={{ fontFamily: 'Inter_600SemiBold' }}>{n}</Texto></Toque> })}</View></View>
  return <><Hoja abierta={abierta} alCerrar={fin} pie={<Boton texto="Listo" onPress={fin} />}><View style={{ paddingHorizontal: M, gap: 18 }}>
    <View style={{ alignItems: 'center' }}><Tapa x={{ ...x, nombre }} ancho={Math.min(158, width * 0.4)} portada={x.portada && cartaDe({ id: x.portada })} tres={suyas.slice(0, 1).map(([, c]) => c)} /></View>
    <Trio opciones={[['tapa', 'La tapa'], ['dentro', 'Por dentro'], ['mas', 'Más']]} elegida={ver} alElegir={setVer} />
    {ver === 'tapa' && <><Tapas puesta={x.tapa || 'azul'} elegir={(tapa) => guardar({ tapa })} /><Fila3 titulo="Material" k="acabado" O={[['lona', 'Lona'], ['piel', 'Piel'], ['mate', 'Mate'], ['holo', 'Holo']]} /><Fila3 titulo="Portada" k="ventana" O={[['si', 'Con una carta'], ['no', 'Solo el nombre']]} />
      {e.ventana === 'si' && suyas.length > 0 && <Boton suave texto="Elegir la carta" icono="image" onPress={() => setEligiendo(true)} />}
      <Fila3 titulo="Cierre" k="cierre" O={[['cremallera', 'Cremallera'], ['goma', 'Goma'], ['ninguno', 'Ninguno']]} /></>}
    {ver === 'dentro' && <>{!esDeSet(x) && <Formas puesta={x.rejilla} elegir={(rejilla) => guardar({ rejilla })} />}<Fila3 titulo="Color de las hojas" k="hojas" O={[['grises', 'Grises'], ['negras', 'Negras'], ['blancas', 'Blancas']]} /></>}
    {ver === 'mas' && <><TextInput value={nombre} onChangeText={setNombre} maxLength={80} accessibilityLabel="Nombre" style={{ height: 54, borderRadius: 18, paddingHorizontal: 16, fontSize: 18, fontFamily: LETRA.tituloMedio, color: t.texto, backgroundColor: t.caja }} /><View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}><Icono nombre="globe" tamano={23} color="medio" /><Texto tipo="fuerte" estilo={{ flex: 1 }}>Que lo vea cualquiera</Texto><Switch value={Boolean(x.is_public)} onValueChange={(v) => guardar({ is_public: v })} trackColor={{ true: '#0b8a60', false: t.cajaAlta }} thumbColor="#fff" /></View>{hayImagenes(x.fondos) && <Boton suave texto={imprime ? 'Preparando el PDF…' : 'Imprimir las imágenes'} icono="image" desactivado={imprime} onPress={imprimir} />}<Boton suave texto="Borrar el álbum" icono="trash" onPress={() => borrar(x, () => { cerrar(); alBorrar?.() })} /></>}
  </View></Hoja><ElegirPortada abierta={abierta && eligiendo} cerrar={() => setEligiendo(false)} L={suyas} puesta={x.portada || suyas[0]?.[0]} elegir={(portada) => { guardar({ portada }); setEligiendo(false) }} /></>
}
// La carta de portada, entre TODAS las del álbum (1744): la tira de antes se quedaba en las cuarenta primeras.
function ElegirPortada({ abierta, cerrar, L, puesta, elegir }) {
  const a = usarAcento('Colección'); const { width } = useWindowDimensions(); const w = anchoDe(width, 4, 8); const [b, setB] = useState('')
  useEffect(() => { if (abierta) setB('') }, [abierta])
  const q = normalizeSearch(b), V = q ? L.filter(([, c]) => casaConLoEscrito(c, q)) : L
  return <Hoja lista abierta={abierta} alCerrar={cerrar} titulo="Carta de portada"><View style={{ paddingBottom: 14 }}><CampoDeBuscar valor={b} alCambiar={setB} pista={`Busca entre ${L.length} ${L.length === 1 ? 'carta' : 'cartas'}`} /></View>
    <FlashList data={V} extraData={puesta} numColumns={4} keyExtractor={([cid]) => cid} keyboardShouldPersistTaps="handled" keyboardDismissMode="on-drag" contentContainerStyle={{ paddingLeft: M, paddingRight: M - 8, paddingBottom: 20 }} ListEmptyComponent={<Vacio icono="search" titulo="Ninguna así" />}
      renderItem={({ item: [cid, c] }) => { const si = cid === puesta; return <Toque vibra="toque" accessibilityLabel={nombreDeCarta(c)} accessibilityState={{ selected: si }} onPress={() => elegir(cid)} estilo={{ width: w, marginBottom: 10 }}><Carta carta={c} ancho={w} />{si && <View style={{ position: 'absolute', right: 5, top: 5, width: 26, height: 26, borderRadius: 13, alignItems: 'center', justifyContent: 'center', backgroundColor: a.color }}><Icono nombre="check" tamano={16} color="#fff" /></View>}</Toque> }} /></Hoja>
}
// Todas las cartas del álbum de un vistazo, con buscador: solo se crean las que se ven.
function Cuadricula({ B, de, tengo, porPagina, abrirPagina }) {
  const t = usarTema(); const { width } = useWindowDimensions(); const w = anchoDe(width, 4, 8); const [b, setB] = useState(''); const [ver, setVer] = useState('todas'); const mias = usarCuantas()
  const q = normalizeSearch(b), T = useMemo(() => B.map((x, k) => ({ k, b: x, c: x?.id && de(x) })).filter((x) => x.c), [B, de]), n = T.filter((x) => tengo.has(llave(x.b))).length
  const L = T.filter((x) => (ver === 'todas' || (ver === 'tengo') === tengo.has(llave(x.b))) && casaConLoEscrito(x.c, q))
  return <Vecinas L={L.map((x) => x.c)}><FlashList data={L} numColumns={4} keyExtractor={(x) => String(x.k)} contentContainerStyle={{ paddingLeft: M, paddingRight: M - 8, paddingBottom: 20 }} keyboardDismissMode="on-drag" ListHeaderComponent={<View style={{ marginLeft: -M, marginRight: -(M - 8), gap: 12, paddingBottom: 14 }}><CampoDeBuscar valor={b} alCambiar={setB} pista="Busca en el álbum" /><Trio estilo={{ marginHorizontal: M }} opciones={[['todas', 'Todas', T.length], ['tengo', 'Tengo', n], ['faltan', 'Faltan', T.length - n]]} elegida={ver} alElegir={setVer} /></View>} ListEmptyComponent={<Vacio icono="search" titulo="Ninguna así" />}
    renderItem={({ item: x }) => <View style={{ paddingRight: 8, paddingBottom: 10 }}><CartaConPrecio carta={x.c} ancho={w} apagada={!tengo.has(llave(x.b))} n={0} /><Toque accessibilityLabel={`Ir a la página ${Math.floor(x.k / porPagina) + 1}`} onPress={() => abrirPagina(Math.floor(x.k / porPagina))} estilo={{ alignSelf: 'center', paddingTop: 4 }}><Texto tipo="nota" color="medio">Pág. {Math.floor(x.k / porPagina) + 1}</Texto></Toque></View>} /></Vecinas>
}
// Buscar la carta de un bolsillo: entre las tuyas o en todo el catálogo.
export function ElegirCarta({ abierta, cerrar, elegir, titulo = '¿Qué carta va aquí?', sugerir, desde = 'mias' }) {
  const { width } = useWindowDimensions(); const w = anchoDe(width, 3); const [b, setB] = useState(''); const [de, setDe] = useState(desde)
  const { data: lineas } = usarLineas()
  const mias = useQuery({ queryKey: ['mias-elegir', lineas?.length], enabled: Boolean(abierta && lineas?.length), queryFn: async () => { const C = await cartasPorClaves(lineas); return [...new Map(lineas.map((l) => [claveDeLineaEnMercado(l), C.get(claveDeLineaEnMercado(l))])).values()].filter(Boolean) } })
  const q = usarBusqueda(de === 'mias' ? '' : b, de === 'jp' ? 'JP' : 'WEST', 45)
  const f = b.trim().toLowerCase()
  const L = de === 'mias' ? (mias.data || []).filter((c) => casaConLoEscrito(c, f)) : f.length > 1 ? q.data || [] : []
  return <Hoja abierta={abierta} alCerrar={cerrar} titulo={titulo} pie={<Boton texto="Listo" onPress={cerrar} />}><Deslizable contentContainerStyle={{ gap: 8, paddingHorizontal: M, paddingBottom: 12 }}>{[['mias', 'Las tuyas'], ...(sugerir ? [['juego', 'A juego', 'palette']] : []), ['todas', 'Todas'], ['jp', 'Japonesas']].map(([k, x, i]) => <Ficha key={k} texto={x} icono={i} puesta={de === k} onPress={() => setDe(k)} />)}</Deslizable>{de === 'juego' && sugerir ? <Sugerir {...sugerir} elegir={elegir} /> : <><CampoDeBuscar valor={b} alCambiar={setB} pista="Nombre, número o expansión" /><View style={{ flexDirection: 'row', flexWrap: 'wrap', columnGap: 10, rowGap: 12, padding: M, minHeight: 280 }}>{L.slice(0, 75).map((c) => <Toque key={claveDeCarta(c.id, c.market)} accessibilityLabel={nombreDeCarta(c)} onPress={() => elegir(c)}><Carta carta={c} ancho={w} /></Toque>)}{!L.length && <View style={{ flex: 1 }}><Vacio icono="search" titulo={de === 'mias' && !f ? 'Aún no tienes cartas' : f.length > 1 ? 'Ninguna así' : 'Escribe su nombre'} /></View>}</View></>}</Hoja>
}
// Un álbum nuevo: en blanco, de un set entero o de lo que buscas.
export function AlbumNuevo({ abierta, cerrar, abrir }) {
  const yo = usarYo(); const t = usarTema(); const qc = useQueryClient(); const { width } = useWindowDimensions(); const w = anchoDe(width, 2, 10)
  const [tipo, setTipo] = useState(null); const [nombre, setNombre] = useState(''); const [tapa, setTapa] = useState('azul'); const [rejilla, setRejilla] = useState('3x3'); const [b, setB] = useState(''); const [va, setVa] = useState(false)
  const { sets } = usarSets('WEST')
  useEffect(() => { if (abierta) { setTipo(null); setNombre(''); setB('') } }, [abierta])
  const crear = async (fila) => { setVa(true); try { const r = lanzar(await supabase.from('user_albums').insert(fila).select('*').single()); qc.invalidateQueries({ queryKey: ['albumes'] }); vibrar('bien'); cerrar(); abrir(r) } catch (e) { vibrar('mal'); avisar(e.message || 'No se ha podido crear', 'error') } setVa(false) }
  const deSet = async (s) => { setVa(true); const L = (await cartasDeSets([s.id], s.market)).sort((x, y) => String(x.local_id).localeCompare(String(y.local_id), 'es', { numeric: true })); await crear({ nombre: nombreSet(s).slice(0, 80), cartas: L.map((c) => bolsilloDe(c)).slice(0, MAX_CARTAS), tipo: 'set', set_id: s.id, set_market: s.market, set_modo: 'entero' }) }
  const deQuiero = async () => { const W = [...new Set((lanzar(await supabase.from('user_wants').select('card_id').eq('user_id', yo).order('created_at').limit(MAX_CARTAS))).map((x) => x.card_id))]; if (!W.length) return avisar('Aún no buscas ninguna', 'error'); crear({ nombre: 'Las que quiero', cartas: W.map((id) => ({ id })), tipo: 'binder', rejilla: '3x3', paginas: Math.ceil(W.length / 9), tapa: 'rosa' }) }
  const f = b.trim().toLowerCase()
  return <Hoja abierta={abierta} alCerrar={cerrar} titulo={tipo === 'set' ? '¿De qué expansión?' : 'Un álbum nuevo'} pie={tipo === 'blanco' && <Boton texto={va ? 'Creando…' : 'Crear'} desactivado={!nombre.trim() || va} onPress={() => crear({ nombre: nombre.trim().slice(0, 80), cartas: [], tipo: 'binder', rejilla, paginas: 20, tapa })} />}><View style={{ paddingHorizontal: M, gap: 16 }}>
    {!tipo && [['blanco', 'plus', 'En blanco', 'Tú pones cada carta', '#7d5bd0'], ['set', 'layers', 'De una expansión', 'Con todos sus huecos', '#1d6fb8'], ['quiero', 'heart', 'Lo que buscas', 'Tu lista de Quiero, en páginas', '#c5434d']].map(([k, i, x, y, c]) => <Toque key={k} onPress={() => (k === 'quiero' ? deQuiero() : setTipo(k))} estilo={{ flexDirection: 'row', alignItems: 'center', gap: 15, padding: 16, borderRadius: 24, backgroundColor: t.caja }}><View style={{ width: 54, height: 54, borderRadius: 18, alignItems: 'center', justifyContent: 'center', backgroundColor: c }}><Icono nombre={i} tamano={26} color="#fff" /></View><View style={{ flex: 1 }}><Texto tipo="titulo">{x}</Texto><Texto tipo="chico" color="medio">{y}</Texto></View></Toque>)}
    {tipo === 'blanco' && <><TextInput value={nombre} onChangeText={setNombre} autoFocus maxLength={80} placeholder="Su nombre" placeholderTextColor={t.medio} style={{ height: 56, borderRadius: 18, paddingHorizontal: 16, fontSize: 18, fontFamily: LETRA.tituloMedio, color: t.texto, backgroundColor: t.caja }} /><Tapas puesta={tapa} elegir={setTapa} /><Formas puesta={rejilla} elegir={setRejilla} /></>}
    {tipo === 'set' && <><View style={{ marginHorizontal: -M }}><CampoDeBuscar valor={b} alCambiar={setB} pista="Busca la expansión" /></View><View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 10, minHeight: 260 }}>{sets.filter((s) => !f || `${nombreSet(s)} ${s.name_en} ${s.tcg_online_code}`.toLowerCase().includes(f)).sort((x, y) => String(y.release_date).localeCompare(String(x.release_date))).slice(0, 24).map((s) => <Toque key={s.id} disabled={va} onPress={() => deSet(s)} estilo={{ width: w, height: 96, borderRadius: 20, padding: 10, alignItems: 'center', justifyContent: 'space-between', backgroundColor: t.caja }}><Image source={logosDe(s)[0]} style={{ width: '88%', height: 48 }} contentFit="contain" /><Texto tipo="nota" numberOfLines={1}>{nombreCortoDeSet(s)}</Texto></Toque>)}</View></>}
  </View></Hoja>
}
