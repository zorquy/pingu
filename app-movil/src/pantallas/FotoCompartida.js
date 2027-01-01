// TE MANDAN UNA CARTA (tanda 1685): la foto que compartes con PokeDoc desde WhatsApp, Wallapop o la galería. Dice cuál es, lo
// que vale en cada idioma y, si pones lo que te piden, si está bien de precio.
import { useEffect, useLayoutEffect, useState } from 'react'
import { ScrollView, TextInput, View, useWindowDimensions } from 'react-native'
import { Image } from 'expo-image'
import { KeyboardAvoidingView } from 'react-native-keyboard-controller'
import Animated, { FadeIn } from 'react-native-reanimated'
import { aparecer } from '../base/muelle'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { HAY_HOJAS, HAY_LECTOR } from '../../modules/lector'
import { LETRA, M, Seccion, usarTema } from '../base/tema'
import { juicioDe, leerPrecio } from '../base/juicio'
import { Bandera } from '../piezas/Bandera'
import { idiomaPara, usarIdiomas } from '../datos/idiomas'
import { Carta, PROPORCION } from '../piezas/Carta'
import { cartaDeUri, usarPistas } from '../piezas/Camara'
import { PreciosPorIdioma, enCardmarket } from '../piezas/DeLaCarta'
import { Icono } from '../piezas/Icono'
import { Texto } from '../piezas/Texto'
import { Toque, vibrar } from '../piezas/Toque'
import { Boton, Vacio } from '../piezas/base'
import { usarAnadirVolando, usarDeseos, usarQuiero, valorDeCopia } from '../datos/coleccion'
import { usarYo } from '../base/sesion'
import { usarHayRed } from '../base/conexion'
import { versionDe } from './Escaner'
import { PreguntarVersiones } from '../piezas/CualVersion'
import { usarVersiones } from '../datos/versiones'
import { ESTADO_POR_DEFECTO, euros, idiomaDe } from '../../../js/cardmarket.js'
import { nombreDeCarta, nombreDeSet } from '../../../js/catalogo-series.js'
import { preciosGuardados } from '../../../js/mi-coleccion/datos.js'

export default function FotoCompartida({ route, navigation }) {
  const { foto } = route.params, t = usarTema(), s = useSafeAreaInsets(), yo = usarYo(), pistas = usarPistas(), { width } = useWindowDimensions()
  const [x, setX] = useState(null), [cual, setCual] = useState(null), [idioma, setIdioma] = useState(null), [pide, setPide] = useState('')
  const anadir = usarAnadirVolando(), quiero = usarQuiero(), { data: deseos } = usarDeseos()
  const listo = pistas.codigos.length > 0
  // Recién instalada y sin red no hay con qué comparar: se quedaba en «Mirando la foto…» para siempre (1688).
  const hayRed = usarHayRed(), [tarda, setTarda] = useState(false), sinRed = !listo && (!hayRed || tarda), qc = useQueryClient()
  useEffect(() => { if (listo) return; const k = setTimeout(() => setTarda(true), 9000); return () => clearTimeout(k) }, [listo])
  useLayoutEffect(() => navigation.setOptions({ title: x || sinRed ? '' : 'Mirando la foto…' }), [x, sinRed])
  useEffect(() => { if (!listo || !HAY_LECTOR) return; let v = true; setX(null); cartaDeUri(foto, pistas, '').then((j) => { if (!v) return; vibrar(j.carta ? 'bien' : 'mal'); setX(j); setCual(j.segura ? j.carta : null); if (j.idiomaSeguro) setIdioma(j.idioma) }, () => v && setX({ carta: null })); return () => { v = false } }, [foto, listo])
  const c = cual, mercado = c?.market || 'WEST', suyos = usarIdiomas(c).L, L = c ? suyos : [], i = L.includes(idioma) ? idioma : c ? idiomaPara(c) : 'es'
  const versiones = usarVersiones(c, Boolean(yo)), [pregunta, setPregunta] = useState(null)
  const meter = (variante) => { setPregunta(null); anadir({ carta: c, card_id: c.id, idioma: i, estado: ESTADO_POR_DEFECTO, variante, cantidad: 1, precio_compra: leerPrecio(pide) || undefined }); navigation.goBack() }
  const p = useQuery({ queryKey: ['precio-de-foto', c?.id], enabled: Boolean(c), queryFn: () => preciosGuardados([c.id]) })
  const vale = (id) => (p.data && c ? valorDeCopia({ card_id: c.id, market: c.market, idioma: id, variante: versionDe(c), cantidad: 1 }, p.data) : null)
  const j = juicioDe(leerPrecio(pide), vale(i)), deseo = (deseos || []).find((d) => d.card_id === c?.id)
  if (!HAY_LECTOR) return <Vacio icono="camera" titulo="Aquí no hay escáner" boton="Buscar la carta" onPress={() => navigation.replace('Buscar')} />
  if (!x && sinRed) return <Vacio icono="sinRed" titulo="Sin conexión" texto="En cuanto vuelva, miro la foto." boton="Probar otra vez" onPress={() => { setTarda(false); void qc.refetchQueries({ predicate: (q) => q.state.status !== 'success' }); setTimeout(() => setTarda(true), 9000) }} />
  if (!x) return <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center' }}><Animated.View entering={FadeIn} style={{ width: width * 0.66, height: (width * 0.66) / PROPORCION, borderRadius: 18, overflow: 'hidden' }}><Image source={foto} style={{ flex: 1 }} contentFit="cover" /></Animated.View></View>
  if (!x.carta) return <View style={{ flex: 1, justifyContent: 'center', gap: 14, padding: M }}><Vacio icono="search" titulo="No reconozco una carta" texto="Prueba con una foto más de cerca y sin reflejos." boton="Buscarla" onPress={() => navigation.replace('Buscar')} />{HAY_HOJAS && <Boton suave icono="layoutGrid" texto="Es una hoja de álbum" onPress={() => navigation.replace('HojaDeAlbum', { foto })} />}</View>
  if (!c) return <ScrollView contentContainerStyle={{ padding: M, paddingBottom: 40, gap: 18 }}><Texto tipo="grande">¿Cuál de estas es?</Texto><Image source={x.foto || foto} style={{ width: 130, height: 130 / PROPORCION, borderRadius: 9, alignSelf: 'center' }} contentFit="cover" />
    <View style={{ flexDirection: 'row', gap: 10 }}>{[x.carta, ...x.otras].slice(0, 3).map((y) => <Toque key={`${y.market}${y.id}`} vibra="bien" onPress={() => setCual(y)} accessibilityLabel={`${nombreDeCarta(y)}, ${nombreDeSet(y.tcg_sets || {})}`} estilo={{ flex: 1, alignItems: 'center', gap: 5, padding: 9, borderRadius: 18, backgroundColor: t.caja }}><Carta carta={y} ancho={(width - 2 * M - 20) / 3 - 18} /><Texto tipo="nota" numberOfLines={1}>{nombreDeSet(y.tcg_sets || {})}</Texto><Texto tipo="nota" color="medio">{y.local_id}</Texto></Toque>)}</View>
    <Boton suave icono="search" texto="Ninguna: buscarla" onPress={() => navigation.replace('Buscar')} /></ScrollView>
  const a = Math.min(width * 0.36, 160)
  return <Seccion value="Colección"><KeyboardAvoidingView behavior="padding" style={{ flex: 1 }}><ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={{ paddingBottom: 20, gap: 16 }}>
    <Toque hunde={0.98} onPress={() => navigation.navigate('Carta', { id: c.id, market: mercado, carta: c })} accessibilityLabel={`Ver ${nombreDeCarta(c)}`} estilo={{ flexDirection: 'row', alignItems: 'center', gap: 18, paddingHorizontal: M, paddingTop: 4 }}><Animated.View entering={aparecer()} style={{ borderRadius: a * 0.045, boxShadow: '0 14px 30px rgba(0,0,0,.45)' }}><Carta carta={c} ancho={a} calidad="high" /></Animated.View>
      <View style={{ flex: 1, gap: 4 }}><Texto tipo="grande" numberOfLines={2}>{nombreDeCarta(c)}</Texto><Texto color="medio" numberOfLines={2}>{nombreDeSet(c.tcg_sets || {})} · {c.local_id}</Texto><View style={{ flexDirection: 'row', alignItems: 'center', gap: 9, marginTop: 10 }}><Bandera idioma={i} ancho={26} /><Texto tipo="grande" numberOfLines={1} estilo={{ flexShrink: 1 }}>{vale(i) ? euros(vale(i)) : p.isPending ? ' ' : 'Sin precio'}</Texto></View></View></Toque>
    <View style={{ marginHorizontal: M, padding: 16, borderRadius: 26, gap: 14, backgroundColor: j ? `${j.color}2e` : t.caja }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}><Texto tipo="fuerte" estilo={{ flex: 1 }}>¿Cuánto te piden?</Texto><TextInput value={pide} onChangeText={setPide} keyboardType="decimal-pad" placeholder="0" placeholderTextColor={t.tenue} accessibilityLabel="Lo que te piden, en euros" style={{ width: 110, height: 52, borderRadius: 16, paddingHorizontal: 14, textAlign: 'right', fontSize: 22, fontFamily: LETRA.titulo, color: t.texto, backgroundColor: t.cajaAlta }} /><Texto tipo="titulo">€</Texto></View>
      {L.length > 1 && <View style={{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 4 }}><Texto tipo="chico" color="medio" estilo={{ marginRight: 2 }}>En</Texto>{L.map((id) => <Toque key={id} vibra="toque" accessibilityLabel={idiomaDe(id)?.nombre} accessibilityState={{ selected: id === i }} onPress={() => setIdioma(id)} estilo={{ width: 38, height: 40, borderRadius: 20, alignItems: 'center', justifyContent: 'center', backgroundColor: id === i ? t.cajaAlta : 'transparent', borderWidth: 2, borderColor: id === i ? t.texto : 'transparent' }}><Bandera idioma={id} ancho={22} /></Toque>)}</View>}
      {j && <Animated.View key={j.id} entering={aparecer()} style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}><View style={{ width: 46, height: 46, borderRadius: 23, alignItems: 'center', justifyContent: 'center', backgroundColor: j.color }}><Icono nombre={j.icono} tamano={24} color="#fff" /></View><View style={{ flex: 1 }}><Texto tipo="titulo">{j.texto}</Texto><Texto tipo="chico" color="medio">{j.pct ? `Un ${Math.abs(j.pct)} % ${j.pct < 0 ? 'menos' : 'más'} de lo que vale` : 'Justo lo que vale'}</Texto></View></Animated.View>}
    </View>
    <PreciosPorIdioma L={L.map((id) => [id, vale(id), enCardmarket(c, p.data, id)])} puesta={i} />
  </ScrollView>
    <View style={{ flexDirection: 'row', gap: 10, paddingHorizontal: M, paddingTop: 10, paddingBottom: s.bottom + 12 }}><Boton suave icono={deseo ? 'heartLleno' : 'heart'} texto={deseo ? 'La quieres' : 'La quiero'} estilo={{ flex: 1 }} onPress={() => (yo ? quiero.mutate({ carta: c, deseo }) : navigation.navigate('Entrar'))} />
      <Boton icono="plus" texto="La tengo" desactivado={versiones.mirando} estilo={{ flex: 1 }} onPress={() => { if (!yo) return navigation.navigate('Entrar'); const V = versiones.de(i); if (V.length > 1) setPregunta([{ id: c.id, carta: c, versiones: V }]); else meter(V[0]?.id || 'normal') }} />
      <PreguntarVersiones fichas={pregunta} alCerrar={() => setPregunta(null)} alAcabar={(d) => meter(d[c.id])} /></View>
  </KeyboardAvoidingView></Seccion>
}
