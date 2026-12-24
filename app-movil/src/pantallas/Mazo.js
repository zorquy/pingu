// Un mazo tuyo: se ve como un abanico de cartas, se cambia tocando y se guarda solo.
import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import { Alert, ScrollView, Share, Switch, TextInput, View, useWindowDimensions } from 'react-native'
import Animated, { FadeInUp, LinearTransition } from 'react-native-reanimated'
import { LinearGradient } from 'expo-linear-gradient'
import * as Portapapeles from 'expo-clipboard'
import Svg, { Circle } from 'react-native-svg'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { BotonDeCabecera } from '../navegacion'
import { LETRA, M, Seccion, usarAcento, usarTema } from '../base/tema'
import { usarYo } from '../base/sesion'
import { avisar } from '../base/avisar'
import { Texto } from '../piezas/Texto'
import { Toque, vibrar } from '../piezas/Toque'
import { Icono } from '../piezas/Icono'
import { Carta } from '../piezas/Carta'
import { Hoja } from '../piezas/Hoja'
import { Boton, Fallo, Ficha, Siluetas, Vacio } from '../piezas/base'
import { FilaDeFiltros } from '../piezas/Desplegable'
import { anchoDe } from '../piezas/bloques'
import { CampoDeBuscar } from '../piezas/CampoDeBuscar'
import { borrarMazo, buscarCartas, cargarMazo, cargarSets, cartasPorIds, guardarMazo, marcasLegales, nombresConReimpresionLegal, resolverLineas } from '../../../js/constructor/datos.js'
import { categoriaDe, claveDeNombre, esBasico, esEnergiaBasica, leerLista, nombreVisible, seccionesDelMazo, textoTcgLive, validarMazo } from '../../../js/constructor/nucleo.js'
import { estadoDelMazo, reparto } from '../../../js/mazos-nucleo.js'
import { costeDeResueltas } from '../../../js/coste-mazo.js'
import { anadirDeseos } from '../../../js/mi-coleccion/cambios.js'

const FORMATOS = [['standard', 'Estándar'], ['expanded', 'Expandido'], ['libre', 'Libre']]
const CLASE = [['P', 'Pokémon', '#7cbae4'], ['T', 'Entrenadores', '#9d7bf5'], ['E', 'Energías', '#e4b44a']]
const Anillo = ({ n, color, tamano = 78 }) => { const t = usarTema(), r = tamano / 2 - 5, V = 2 * Math.PI * r; return <View style={{ width: tamano, height: tamano, alignItems: 'center', justifyContent: 'center' }}><Svg width={tamano} height={tamano} style={{ position: 'absolute', transform: [{ rotate: '-90deg' }] }}><Circle cx={tamano / 2} cy={tamano / 2} r={r} stroke={t.cajaAlta} strokeWidth={7} fill="none" />{n > 0 && <Circle cx={tamano / 2} cy={tamano / 2} r={r} stroke={color} strokeWidth={7} fill="none" strokeLinecap="round" strokeDasharray={`${V * Math.min(1, n / 60)} ${V}`} />}</Svg><Texto tipo="titulo">{n}</Texto></View> }

export default function Mazo({ route, navigation }) {
  const { id: idDado, texto } = route.params || {}
  const yo = usarYo(); const t = usarTema(); const a = usarAcento('Jugar'); const s = useSafeAreaInsets(); const { width } = useWindowDimensions(); const w = anchoDe(width, 4, 9); const qc = useQueryClient()
  const [m, setM] = useState(idDado ? null : { name: '', format: 'standard', cover_card: null, is_public: false }); const [E, setE] = useState(idDado ? null : []); const [fallo, setFallo] = useState(false)
  const [toca, setToca] = useState(null); const [busca, setBusca] = useState(false); const [mano, setMano] = useState(false); const [ajustes, setAjustes] = useState(false); const [pega, setPega] = useState(false); const [malas, setMalas] = useState(false)
  const id = useRef(idDado || null), sucio = useRef(false), va = useRef(null)
  const L = useQuery({ queryKey: ['legales'], staleTime: 864e5, queryFn: marcasLegales }).data
  const abrir = async () => { setFallo(false); try { const x = await cargarMazo(idDado); if (!x) throw new Error(); const C = await cartasPorIds((x.cards || []).map((c) => c.id)); setM(x); setE((x.cards || []).map((c) => ({ n: Number(c.n) || 1, carta: C.get(c.id) })).filter((e) => e.carta)) } catch { setFallo(true) } }
  useEffect(() => { if (idDado) abrir() }, [])
  // Se guarda solo, cuando dejas de tocar. El primer guardado lo crea.
  const ultimo = useRef(null); ultimo.current = { m, E }
  const guardar = async () => {
    clearTimeout(va.current); const { m, E } = ultimo.current; if (!sucio.current || !E || (!E.length && !id.current)) return; sucio.current = false
    try { const r = await guardarMazo({ id: id.current, name: m.name, format: m.format, cards: E.map((e) => ({ id: e.carta.id, n: e.n })), cover_card: m.cover_card || E.find((e) => categoriaDe(e.carta) === 'P')?.carta.id || E[0]?.carta.id, is_public: m.is_public }); id.current = r.id; qc.invalidateQueries({ queryKey: ['mazos'] }) } catch (e) { sucio.current = true; avisar(e.message || 'No se ha guardado', 'error') }
  }
  const toco = () => { sucio.current = true; clearTimeout(va.current); va.current = setTimeout(guardar, 900) }
  useEffect(() => navigation.addListener('beforeRemove', () => { guardar() }), [])
  const cambia = (x) => { setM((y) => ({ ...y, ...x })); toco() }
  const poner = (carta, d) => { vibrar(d > 0 ? 'toque' : 'toque'); setE((L) => { const i = L.findIndex((e) => e.carta.id === carta.id); if (i < 0) return d > 0 ? [...L, { carta, n: d }] : L; const n = L[i].n + d; return n < 1 ? L.filter((_, k) => k !== i) : L.map((e, k) => (k === i ? { ...e, n } : e)) }); toco() }
  const reimpresa = useQuery({ queryKey: ['reimpresas', (E || []).map((e) => e.carta.id).join()], enabled: Boolean(E?.length && L), queryFn: async () => [...await nombresConReimpresionLegal(E.map((e) => e.carta))] }).data
  const v = useMemo(() => validarMazo(E || [], { formato: m?.format, legales: L || undefined, reimpresionLegal: new Set(reimpresa || []) }), [E, m?.format, L, reimpresa])
  const S = useMemo(() => seccionesDelMazo(E || [], { estable: true }), [E]); const r = reparto(E || []), e = estadoDelMazo(v.total, v.problemas, m?.format), color = e.clase === 'ok' ? t.bien : e.clase === 'mal' ? t.mal : t.ambar
  const importar = async (txt) => { const { lineas } = leerLista(txt); if (!lineas.length) return avisar('No veo ninguna carta en esa lista', 'error'); const R = await resolverLineas(lineas); const X = R.resueltas; if (!X.length) return avisar('No he encontrado esas cartas', 'error'); setE(X.map((x) => ({ n: x.linea.n, carta: x.carta }))); toco(); setPega(false); vibrar('bien'); const no = R.sinResolver.length; avisar(no ? `No encuentro ${no}: ${R.sinResolver.slice(0, 2).map((x) => x.nombre).join(', ')}` : 'Lista puesta', no ? 'error' : 'bien') }
  useEffect(() => { if (texto) importar(texto).catch(() => avisar('No se ha podido leer', 'error')) }, [])
  const copiar = async () => { const { codigoDeId } = await cargarSets(); const x = textoTcgLive(E, (i) => codigoDeId.get(i)); await Portapapeles.setStringAsync(x); vibrar('bien'); avisar('Lista copiada para TCG Live', 'bien'); return x }
  useLayoutEffect(() => navigation.setOptions({ title: '', headerRight: () => <View style={{ flexDirection: 'row' }}><BotonDeCabecera icono="copy" nombre="Copiar la lista" onPress={copiar} /><BotonDeCabecera icono="settings" nombre="Ajustes del mazo" onPress={() => setAjustes(true)} /></View> }), [E])
  if (fallo) return <Seccion value="Jugar"><Fallo reintentar={abrir} /></Seccion>
  if (!E || !m) return <Siluetas n={5} alto={110} />
  const duplicar = async () => { setAjustes(false); try { const r = await guardarMazo({ name: `${m.name || 'Mazo'} (copia)`.slice(0, 80), format: m.format, cards: E.map((x) => ({ id: x.carta.id, n: x.n })), cover_card: m.cover_card || E[0]?.carta.id, is_public: false }); qc.invalidateQueries({ queryKey: ['mazos'] }); vibrar('bien'); avisar('Tienes una copia', 'bien'); navigation.replace('Mazo', { id: r.id }) } catch (x) { avisar(x.message || 'No se ha podido copiar', 'error') } }
  const portada = E.find((x) => x.carta.id === m.cover_card)?.carta || E.find((x) => categoriaDe(x.carta) === 'P')?.carta
  const tocada = toca && E.find((x) => x.carta.id === toca)
  return <Seccion value="Jugar"><View style={{ flex: 1 }}><ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={{ paddingBottom: 130 }}>
    <View style={{ marginHorizontal: M, borderRadius: 28, overflow: 'hidden', backgroundColor: t.caja }}>{portada && <><Carta carta={portada} calidad="high" ancho={width} radio={0} estilo={{ position: 'absolute', left: -16, top: -width * 0.22, opacity: 0.6 }} /><LinearGradient colors={['rgba(8,16,24,.35)', t.caja]} style={{ position: 'absolute', inset: 0 }} /></>}
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 14, padding: 18, paddingTop: 46 }}><View style={{ flex: 1, gap: 4 }}><TextInput value={m.name} onChangeText={(name) => cambia({ name })} placeholder="Ponle nombre" placeholderTextColor={t.medio} maxLength={80} style={{ fontSize: 25, fontFamily: LETRA.titulo, color: t.texto, padding: 0 }} /><Toque disabled={!v.problemas.length} onPress={() => setMalas(true)} estilo={{ flexDirection: 'row', alignItems: 'center', gap: 6, height: 30 }}><Icono nombre={e.clase === 'ok' ? 'checkCircle' : 'info'} tamano={18} color={color} /><Texto tipo="chico" color={color}>{v.total ? e.texto : 'Vacío, de momento'}</Texto></Toque></View><Anillo n={v.total} color={color} /></View>
      <View style={{ paddingHorizontal: 18, paddingBottom: 18, gap: 10 }}><View style={{ flexDirection: 'row', height: 12, borderRadius: 6, overflow: 'hidden', gap: 2, backgroundColor: t.cajaAlta }}>{CLASE.map(([k, , c]) => r[k] > 0 && <Animated.View key={k} layout={LinearTransition} style={{ flex: r[k], backgroundColor: c }} />)}{v.total < 60 && <View style={{ flex: 60 - v.total }} />}</View><View style={{ flexDirection: 'row', gap: 16 }}>{CLASE.map(([k, x, c]) => <View key={k} style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}><View style={{ width: 9, height: 9, borderRadius: 5, backgroundColor: c }} /><Texto tipo="nota" color="medio">{r[k]} {x}</Texto></View>)}</View></View></View>
    {!E.length && <Vacio icono="layers" titulo="Un mazo en blanco" texto="Busca la primera carta o pega una lista." boton="Pegar una lista" onPress={() => setPega(true)} />}
    {yo && E.length > 0 && <LoQueFalta E={E} yo={yo} />}
    {[...CLASE, ['X', 'Otras', '#8394a0']].map(([k, x]) => S[k]?.length > 0 && <View key={k} style={{ paddingTop: 20, gap: 12 }}><View style={{ flexDirection: 'row', paddingHorizontal: M }}><Texto tipo="titulo" estilo={{ flex: 1 }}>{x}</Texto><Texto tipo="titulo" color="medio">{S[k].reduce((n, y) => n + y.n, 0)}</Texto></View>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 9, rowGap: 13, paddingHorizontal: M }}>{S[k].map((y) => { const mal = v.porCarta.has(y.carta.id); return <Animated.View key={y.carta.id} layout={LinearTransition.springify().damping(20)}><Toque onPress={() => setToca(y.carta.id)} accessibilityLabel={`${nombreVisible(y.carta)}, ${y.n}`}><Carta carta={y.carta} ancho={w} /><View style={{ position: 'absolute', right: 4, bottom: 4, minWidth: 28, height: 28, paddingHorizontal: 7, borderRadius: 14, alignItems: 'center', justifyContent: 'center', borderWidth: 2, borderColor: '#fff', backgroundColor: mal ? '#d64550' : '#10202c' }}><Texto tipo="nota" color="#fff" estilo={{ fontFamily: 'Inter_700Bold' }}>{y.n}</Texto></View></Toque></Animated.View> })}</View></View>)}
  </ScrollView>
    <View style={{ position: 'absolute', left: 0, right: 0, bottom: 0, flexDirection: 'row', gap: 10, paddingHorizontal: M, paddingTop: 10, paddingBottom: s.bottom + 12, backgroundColor: t.fondo }}><Boton suave texto="Probar mano" icono="cards" desactivado={v.total < 7} onPress={() => setMano(true)} estilo={{ flex: 1, paddingHorizontal: 10 }} /><Boton texto="Añadir" icono="plus" onPress={() => setBusca(true)} estilo={{ flex: 1 }} /></View>
    <Buscador abierta={busca} cerrar={() => setBusca(false)} E={E} poner={poner} formato={m.format} total={v.total} />
    <Mano abierta={mano} cerrar={() => setMano(false)} E={E} />
    <Hoja abierta={Boolean(tocada)} alCerrar={() => setToca(null)} titulo={tocada ? nombreVisible(tocada.carta) : ' '} pie={<Boton texto="Listo" onPress={() => setToca(null)} />}>{tocada && <View style={{ alignItems: 'center', gap: 18, padding: M }}>{m.cover_card !== tocada.carta.id && <Boton suave texto="Ponerla de portada" icono="image" onPress={() => { vibrar('bien'); cambia({ cover_card: tocada.carta.id }) }} />}<Toque onPress={() => { setToca(null); navigation.navigate('Carta', { id: tocada.carta.id, market: 'WEST', carta: tocada.carta }) }}><Carta carta={tocada.carta} calidad="high" ancho={Math.min(210, width * 0.52)} /></Toque>{v.porCarta.get(tocada.carta.id)?.map((x) => <Texto key={x} tipo="chico" color="mal">{x}</Texto>)}<Contador n={tocada.n} mas={() => poner(tocada.carta, 1)} menos={() => { if (tocada.n < 2) setToca(null); poner(tocada.carta, -1) }} /><Boton suave texto={m.cover_card === tocada.carta.id ? 'Es la portada' : 'Ponerla de portada'} icono="image" desactivado={m.cover_card === tocada.carta.id} onPress={() => { cambia({ cover_card: tocada.carta.id }); vibrar('bien') }} /></View>}</Hoja>
    <Hoja abierta={malas} alCerrar={() => setMalas(false)} titulo="Qué revisar"><View style={{ paddingHorizontal: M, gap: 10 }}>{v.problemas.map((p) => <View key={p.tipo} style={{ flexDirection: 'row', gap: 12, padding: 15, borderRadius: 20, backgroundColor: t.caja }}><Icono nombre="info" tamano={21} color="ambar" /><Texto estilo={{ flex: 1 }}>{p.texto}</Texto></View>)}</View></Hoja>
    <PegarLista abierta={pega} cerrar={() => setPega(false)} importar={importar} />
    <Hoja abierta={ajustes} alCerrar={() => setAjustes(false)} titulo="Este mazo" pie={<Boton texto="Listo" onPress={() => setAjustes(false)} />}><View style={{ paddingHorizontal: M, gap: 16 }}><View style={{ flexDirection: 'row', gap: 8 }}>{FORMATOS.map(([k, x]) => <Ficha key={k} texto={x} puesta={m.format === k} onPress={() => cambia({ format: k })} />)}</View><View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}><Icono nombre="globe" tamano={23} color="medio" /><Texto tipo="fuerte" estilo={{ flex: 1 }}>Que lo vea cualquiera</Texto><Switch value={Boolean(m.is_public)} onValueChange={(x) => cambia({ is_public: x })} trackColor={{ true: '#0b8a60', false: t.cajaAlta }} thumbColor="#fff" /></View>
      <Boton suave texto="Hacer una copia" icono="layers" desactivado={!E.length} onPress={duplicar} /><Boton suave texto="Pegar otra lista" icono="copy" onPress={() => { setAjustes(false); setPega(true) }} /><Boton suave texto="Compartir la lista" icono="share" onPress={async () => Share.share({ message: `${m.name || 'Mi mazo'}\n\n${await copiar()}` })} />
      <Boton suave texto="Borrar el mazo" icono="trash" onPress={() => Alert.alert('¿Borrar el mazo?', 'No se puede recuperar.', [{ text: 'No', style: 'cancel' }, { text: 'Borrar', style: 'destructive', onPress: async () => { sucio.current = false; clearTimeout(va.current); try { if (id.current) await borrarMazo(id.current); qc.invalidateQueries({ queryKey: ['mazos'] }); setAjustes(false); navigation.goBack() } catch (x) { avisar(x.message, 'error') } } }])} /></View></Hoja>
  </View></Seccion>
}
// Lo que te falta para tenerlo en la mano, y a Quiero de un toque.
function LoQueFalta({ E, yo }) {
  const t = usarTema(); const qc = useQueryClient(); const [abre, setAbre] = useState(false); const [va, setVa] = useState(false)
  const r = useQuery({ queryKey: ['falta-mazo', yo, E.map((e) => `${e.carta.id}${e.n}`).join()], staleTime: 6e4, placeholderData: (x) => x, queryFn: () => costeDeResueltas(E.map((e) => ({ linea: { n: e.n }, carta: e.carta })), yo) }).data
  if (!r?.total) return null
  const F = (r.filas || []).filter((x) => x.falta > 0 && x.carta)
  const quererlas = async () => { setVa(true); try { await anadirDeseos(yo, F.map((x) => ({ card_id: x.barata?.id || x.carta.id }))); vibrar('bien'); setAbre(false); avisar('En Quiero: te diremos quién las da', 'bien'); qc.invalidateQueries({ queryKey: ['deseos', yo] }) } catch (e) { avisar(e.message || 'No se ha podido', 'error') } setVa(false) }
  return <><Toque disabled={!r.faltan} hunde={0.985} vibra="toque" onPress={() => setAbre(true)} estilo={{ marginHorizontal: M, marginTop: 12, minHeight: 58, paddingHorizontal: 18, borderRadius: 22, flexDirection: 'row', alignItems: 'center', gap: 12, backgroundColor: t.caja }}><Icono nombre={r.faltan ? 'cards' : 'checkCircle'} tamano={21} color={r.faltan ? 'ambar' : 'bien'} /><Texto tipo="fuerte" estilo={{ flex: 1 }}>{r.faltan ? `Te faltan ${r.faltan}` : 'Lo tienes entero'}</Texto>{r.euros > 0 && r.faltan > 0 && <Texto tipo="fuerte" color="medio">{Math.round(r.euros)} €</Texto>}{r.faltan > 0 && <Icono nombre="chevronRight" tamano={18} color="medio" />}</Toque>
    <Hoja abierta={abre} alCerrar={() => setAbre(false)} titulo={`Te faltan ${r.faltan}`} pie={F.length ? <Boton ancho icono="heart" texto={va ? 'Apuntando…' : 'Ponerlas en Quiero'} desactivado={va} onPress={quererlas} /> : null}><View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 10, rowGap: 14, paddingHorizontal: M }}>{F.map((x) => <View key={x.carta.id}><Carta carta={x.carta} ancho={74} /><View style={{ position: 'absolute', right: -4, bottom: -4, minWidth: 28, height: 28, borderRadius: 14, alignItems: 'center', justifyContent: 'center', backgroundColor: '#b9770e' }}><Texto tipo="nota" color="#fff">{x.falta}</Texto></View></View>)}</View></Hoja></>
}
const Contador = ({ n, mas, menos }) => { const t = usarTema(); const b = (i, x, f) => <Toque accessibilityLabel={x} hunde={0.88} onPress={f} estilo={{ width: 60, height: 60, borderRadius: 30, alignItems: 'center', justifyContent: 'center', backgroundColor: t.caja }}><Icono nombre={i} tamano={27} /></Toque>; return <View style={{ flexDirection: 'row', alignItems: 'center', gap: 28 }}>{b('minus', 'Quitar una', menos)}<Texto tipo="cifra" estilo={{ minWidth: 50, textAlign: 'center' }}>{n}</Texto>{b('plus', 'Poner otra', mas)}</View> }
export function PegarLista({ abierta, cerrar, importar }) {
  const t = usarTema(); const [x, setX] = useState(''); const [va, setVa] = useState(false)
  useEffect(() => { if (abierta) { setX(''); Portapapeles.getStringAsync().then((s) => { if (/^\s*\d+\s+\S/m.test(s)) setX(s) }).catch(() => {}) } }, [abierta])
  return <Hoja abierta={abierta} alCerrar={cerrar} titulo="Pega tu lista" pie={<Boton texto={va ? 'Leyendo…' : 'Usar esta lista'} desactivado={!x.trim() || va} onPress={async () => { setVa(true); try { await importar(x) } catch { avisar('No se ha podido leer', 'error') } setVa(false) }} />}><View style={{ paddingHorizontal: M, gap: 10 }}><Texto color="medio">Vale la de TCG Live, Limitless o PokeDoc.</Texto><TextInput value={x} onChangeText={setX} multiline autoCapitalize="none" autoCorrect={false} placeholder={'4 Charmander OBF 26\n3 Charizard ex OBF 125'} placeholderTextColor={t.tenue} style={{ minHeight: 210, maxHeight: 340, borderRadius: 20, padding: 16, fontSize: 15, textAlignVertical: 'top', fontFamily: LETRA.normal, color: t.texto, backgroundColor: t.caja }} /></View></Hoja>
}
// Añadir: cada toque pone una más, sin salir de la búsqueda.
function Buscador({ abierta, cerrar, E, poner, formato, total }) {
  const { width } = useWindowDimensions(); const w = anchoDe(width, 3); const [b, setB] = useState(''); const [cat, setCat] = useState(''); const [sub, setSub] = useState(''); const [x, setX] = useState('')
  useEffect(() => { const k = setTimeout(() => setX(b.trim()), 250); return () => clearTimeout(k) }, [b])
  const q = useQuery({ queryKey: ['para-mazo', x, cat, sub, formato], enabled: abierta && (x.length > 1 || Boolean(cat)), staleTime: 36e5, placeholderData: (y) => y, queryFn: async () => (await buscarCartas({ texto: x, categoria: cat, subtipo: sub, formato, limite: 60 })).cartas })
  const de = new Map(E.map((e) => [e.carta.id, e.n])), L = x.length > 1 || cat ? q.data || [] : []
  return <Hoja abierta={abierta} alCerrar={cerrar} titulo={`Añadir · ${total} de 60`} pie={<Boton texto="Listo" onPress={cerrar} />}><CampoDeBuscar valor={b} alCambiar={setB} pista="Busca una carta" /><FilaDeFiltros>{[['P', 'Pokémon', ''], ['T', 'Partidarios', 'partidario'], ['T', 'Objetos', 'objeto'], ['T', 'Estadios', 'estadio'], ['E', 'Energías', 'basica']].map(([c, n, u]) => <Ficha key={n} texto={n} puesta={cat === c && sub === u} onPress={() => { const si = cat === c && sub === u; setCat(si ? '' : c); setSub(si ? '' : u) }} />)}</FilaDeFiltros>
    <View style={{ flexDirection: 'row', flexWrap: 'wrap', columnGap: 10, rowGap: 14, paddingHorizontal: M, minHeight: 330 }}>{L.map((c) => { const n = de.get(c.id) || 0; return <View key={c.id}><Toque onPress={() => poner(c, 1)} accessibilityLabel={`Añadir ${nombreVisible(c)}`}><Carta carta={c} ancho={w} /></Toque>{n > 0 && <Toque hunde={0.85} accessibilityLabel={`Quitar una de ${nombreVisible(c)}`} onPress={() => poner(c, -1)} estilo={{ position: 'absolute', right: -4, top: -6, flexDirection: 'row', alignItems: 'center', gap: 4, height: 36, paddingHorizontal: 10, borderRadius: 18, borderWidth: 2, borderColor: '#fff', backgroundColor: '#6d3fe0' }}><Icono nombre="minus" tamano={14} color="#fff" /><Texto tipo="fuerte" color="#fff">{n}</Texto></Toque>}</View> })}{!L.length && <View style={{ flex: 1 }}>{q.isFetching ? <Siluetas n={3} alto={120} /> : <Vacio icono="search" titulo={x.length > 1 || cat ? 'Ninguna así' : '¿Qué le falta?'} />}</View>}</View></Hoja>
}
// Probar una mano: siete al azar, y robar como en la mesa.
const barajar = (L) => { const A = [...L]; for (let i = A.length - 1; i > 0; i--) { const k = Math.floor(Math.random() * (i + 1)); [A[i], A[k]] = [A[k], A[i]] } return A }
function Mano({ abierta, cerrar, E }) {
  const { width } = useWindowDimensions(); const w = anchoDe(width, 4, 9); const [P, setP] = useState([]); const [n, setN] = useState(7); const [vez, setVez] = useState(0)
  const otra = () => { vibrar('golpe'); setP(barajar(E.flatMap((e) => Array.from({ length: e.n }, () => e.carta)))); setN(7); setVez((v) => v + 1) }
  useEffect(() => { if (abierta) otra() }, [abierta])
  const M7 = P.slice(0, 7), basico = M7.some((c) => categoriaDe(c) === 'P' && esBasico(c) !== false)
  return <Hoja abierta={abierta} alCerrar={cerrar} titulo="Tu mano" pie={<View style={{ flexDirection: 'row', gap: 10 }}><Boton suave texto="Otra mano" icono="refreshCw" onPress={otra} estilo={{ flex: 1 }} /><Boton texto="Robar" icono="plus" desactivado={n >= P.length} onPress={() => { vibrar(); setN(n + 1) }} estilo={{ flex: 1 }} /></View>}><View style={{ paddingHorizontal: M, gap: 16, minHeight: 330 }}><View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 9 }}>{P.slice(0, n).map((c, i) => <Animated.View key={`${vez}-${i}`} entering={FadeInUp.delay(Math.min(i, 7) * (i < 7 ? 60 : 0)).springify().damping(16)}><Carta carta={c} ancho={w} /></Animated.View>)}</View><Texto color={basico ? 'medio' : 'ambar'} centro>{basico ? `Quedan ${Math.max(0, P.length - n)} en el mazo` : 'Sin Pokémon básico: toca repetir mano'}</Texto></View></Hoja>
}
