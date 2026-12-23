// Un álbum: páginas que se pasan con el dedo, bolsillos que se llenan tocando y cartas que se
// mueven de sitio. La forma de guardarlo es la de la web (js/mi-coleccion/album-*.js).
import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import { Alert, Switch, TextInput, View, useWindowDimensions } from 'react-native'
import { LinearGradient } from 'expo-linear-gradient'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import PagerView from '../piezas/Paginas'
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
import { anchoDe } from '../piezas/bloques'
import { usarBusqueda } from '../datos/buscar'
import { logosDe, nombreSet, usarLineas, usarSets } from '../datos/coleccion'
import { cartasDeSets, cartasPorClaves, claveDeCarta, claveDeLineaEnMercado } from '../../../js/mi-coleccion/datos.js'
import { REJILLAS, TAPAS, rejillaDe } from '../../../js/mi-coleccion/album-forma.js'
import { MAX_CARTAS, bolsilloDe, esDeSet } from '../../../js/mi-coleccion/album-sitio.js'
import { nombreDeCarta } from '../../../js/catalogo-series.js'
import { CampoDeBuscar } from './Foro'

export const TAPA = { azul: ['#2f6fa3', '#173c5c'], rojo: ['#c5434d', '#6d1d26'], verde: ['#2f9468', '#12482f'], amarillo: ['#dba636', '#7c5510'], morado: ['#7d5bd0', '#3b2574'], rosa: ['#d95c97', '#7a2450'], negro: ['#3b4753', '#151c23'], crema: ['#e6d9bd', '#a8946a'] }
const llave = (b) => claveDeCarta(b.id, b.m)
const comoFila = (b) => ({ card_id: b.id, market: b.m || 'WEST' })
const sinCola = (L) => { const r = [...L]; while (r.length && !r[r.length - 1]?.id) r.pop(); return r }
export const usarAlbumes = () => { const yo = usarYo(); return useQuery({ queryKey: ['albumes', yo], enabled: Boolean(yo), queryFn: async () => { const L = lanzar(await supabase.from('user_albums').select('*').eq('user_id', yo).order('updated_at', { ascending: false })); const F = L.flatMap((x) => (x.cartas || []).filter((b) => b?.id).slice(0, 3).map(comoFila)); const C = F.length ? await cartasPorClaves(F) : new Map(); return L.map((x) => ({ ...x, tres: (x.cartas || []).filter((b) => b?.id).slice(0, 3).map((b) => C.get(llave(b))).filter(Boolean) })) } }) }

export default function Album({ route, navigation }) {
  const { id } = route.params
  const yo = usarYo(); const t = usarTema(); const a = usarAcento('Colección'); const s = useSafeAreaInsets(); const { width, height } = useWindowDimensions(); const qc = useQueryClient()
  const q = useQuery({ queryKey: ['album', id], initialData: route.params.album, initialDataUpdatedAt: 0, queryFn: async () => lanzar(await supabase.from('user_albums').select('*').eq('id', id).maybeSingle()) })
  const x = q.data, mio = x?.user_id === yo
  const B = useMemo(() => x?.cartas || [], [x])
  const cartas = useQuery({ queryKey: ['album-cartas', id, B.map((b) => b?.id || '-').join()], placeholderData: (z) => z, enabled: B.some((b) => b?.id), queryFn: () => cartasPorClaves(B.filter((b) => b?.id).map(comoFila)) })
  const { data: lineas } = usarLineas()
  const tengo = useMemo(() => new Set((lineas || []).map(claveDeLineaEnMercado)), [lineas])
  const { columnas, filas, porPagina } = rejillaDe(x?.rejilla)
  const paginas = Math.max(1, Number(x?.paginas) || 0, Math.ceil(B.length / porPagina) + (mio && !x?.paginas ? 1 : 0))
  const [i, setI] = useState(0); const pager = useRef(null)
  const [hueco, setHueco] = useState(null); const [cogida, setCogida] = useState(null); const [ajustes, setAjustes] = useState(false); const [todas, setTodas] = useState(false)
  const guardando = useRef(Promise.resolve())
  const guardar = (cambios) => { const antes = qc.getQueryData(['album', id]); qc.setQueryData(['album', id], (z) => ({ ...z, ...cambios })); guardando.current = guardando.current.then(async () => { const { error } = await supabase.from('user_albums').update({ ...cambios, updated_at: new Date().toISOString() }).eq('id', id); if (error) { qc.setQueryData(['album', id], antes); vibrar('mal'); avisar('No se ha podido guardar', 'error') } else qc.invalidateQueries({ queryKey: ['albumes'] }) }) }
  useLayoutEffect(() => navigation.setOptions({ title: x?.nombre || '', headerRight: () => x && mio && <BotonDeCabecera icono="settings" nombre="Ajustes del álbum" onPress={() => setAjustes(true)} /> }), [x, mio])
  const poner = (n, c) => { vibrar('bien'); const L = [...B]; while (L.length < n) L.push({}); L[n] = bolsilloDe(c); guardar({ cartas: L.slice(0, MAX_CARTAS) }) }
  const quitar = (n) => { vibrar('golpe'); guardar({ cartas: sinCola(B.map((b, k) => (k === n ? {} : b))) }) }
  const mover = (de, a2) => { vibrar('bien'); const L = [...B]; while (L.length <= a2) L.push({}); [L[de], L[a2]] = [L[a2], L[de]]; guardar({ cartas: sinCola(L) }); setCogida(null) }
  if (!x) return q.isPending ? <Siluetas n={3} alto={180} /> : <Vacio icono="book" titulo="Este álbum ya no está" />
  const alto = height - s.top - s.bottom - 58 - 92 - 26, w = Math.floor(Math.min((width - 2 * M - 28 - 8 * (columnas - 1)) / columnas, ((alto - 28 - 8 * (filas - 1)) / filas) * PROPORCION))
  const llenos = B.filter((b) => b?.id), tuyas = llenos.filter((b) => tengo.has(llave(b))).length
  const tocar = (n) => { const b = B[n]; if (cogida != null) return cogida === n ? setCogida(null) : mover(cogida, n); if (!b?.id) return mio && setHueco(n); const c = cartas.data?.get(llave(b)); if (c) navigation.navigate('Carta', { id: c.id, market: c.market, carta: c }) }
  return <Seccion value="Colección"><View style={{ flex: 1 }}>
    <PagerView ref={pager} style={{ flex: 1 }} initialPage={0} offscreenPageLimit={1} onPageSelected={(e) => { if (e.nativeEvent.position !== i) { setI(e.nativeEvent.position); vibrar() } }}>
      {Array.from({ length: paginas }, (_, p) => <View key={p} style={{ flex: 1, alignItems: 'center', justifyContent: 'center' }} collapsable={false}>{Math.abs(p - i) <= 2 && <View style={{ padding: 14, borderRadius: 20, overflow: 'hidden' }}><LinearGradient colors={TAPA[x.tapa] || TAPA.azul} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={{ position: 'absolute', inset: 0, opacity: t.oscuro ? 0.5 : 0.85 }} /><View style={{ width: w * columnas + 8 * (columnas - 1), flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>{Array.from({ length: porPagina }, (_, k) => { const n = p * porPagina + k, b = B[n], c = b?.id && cartas.data?.get(llave(b)); return <Toque key={k} hunde={0.96} onPress={() => tocar(n)} onLongPress={mio && b?.id ? () => setCogida(n) : undefined} accessibilityLabel={c ? nombreDeCarta(c) : 'Bolsillo vacío'} estilo={{ width: w, height: w / PROPORCION, borderRadius: 7, backgroundColor: 'rgba(8,16,24,.32)', alignItems: 'center', justifyContent: 'center', borderWidth: cogida === n ? 3 : 0, borderColor: a.color }}>{b?.id ? <Carta carta={c || { name: '' }} ancho={cogida === n ? w - 6 : w} apagada={!tengo.has(llave(b))} /> : mio ? <Icono nombre={cogida != null ? 'arrowDown' : 'plus'} tamano={24} color="rgba(255,255,255,.5)" /> : null}</Toque> })}</View></View>}</View>)}
    </PagerView>
    {cogida != null ? <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10, paddingHorizontal: M, paddingBottom: s.bottom + 14, paddingTop: 10 }}><Texto tipo="fuerte" estilo={{ flex: 1 }}>Toca dónde va</Texto><Boton suave texto="Quitarla" icono="trash" onPress={() => { quitar(cogida); setCogida(null) }} /><Boton texto="Listo" onPress={() => setCogida(null)} /></View>
      : <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: M, paddingBottom: s.bottom + 14, paddingTop: 10 }}><View style={{ flex: 1 }}><Texto tipo="fuerte">Página {i + 1} de {paginas}</Texto><Texto tipo="chico" color="medio">Tienes {tuyas} de {llenos.length}</Texto></View><Toque accessibilityLabel="Ver todas las páginas" onPress={() => setTodas(true)} estilo={{ width: 52, height: 52, borderRadius: 26, alignItems: 'center', justifyContent: 'center', backgroundColor: t.caja }}><Icono nombre="layoutGrid" tamano={22} /></Toque>{mio && <Boton texto="Añadir" icono="plus" onPress={() => { const de = i * porPagina; let n = -1; for (let k = de; k < de + porPagina; k++) if (!B[k]?.id) { n = k; break } setHueco(n >= 0 ? n : B.length) }} />}</View>}
    <ElegirCarta abierta={hueco != null} cerrar={() => setHueco(null)} elegir={(c) => { poner(hueco, c); let n = hueco + 1; while (B[n]?.id) n++; setHueco(n) }} />
    <Hoja abierta={todas} alCerrar={() => setTodas(false)} titulo="Las páginas"><View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 10, paddingHorizontal: M }}>{Array.from({ length: paginas }, (_, p) => { const W = anchoDe(width, 3), cw = Math.floor((W - 16 - 3 * (columnas - 1)) / columnas); return <Toque key={p} onPress={() => { pager.current?.setPage(p); setTodas(false) }} estilo={{ width: W, padding: 8, borderRadius: 14, alignItems: 'center', gap: 6, backgroundColor: p === i ? `${a.color}33` : t.caja }}><View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 3 }}>{Array.from({ length: porPagina }, (_, k) => { const b = B[p * porPagina + k]; return b?.id ? <Carta key={k} carta={cartas.data?.get(llave(b))} ancho={cw} radio={2} apagada={!tengo.has(llave(b))} /> : <View key={k} style={{ width: cw, height: cw / PROPORCION, borderRadius: 2, backgroundColor: t.cajaAlta }} /> })}</View><Texto tipo="nota" color="medio">{p + 1}</Texto></Toque> })}</View></Hoja>
    <Ajustes abierta={ajustes} cerrar={() => setAjustes(false)} x={x} guardar={guardar} borrar={() => Alert.alert('¿Borrar el álbum?', 'Tus cartas se quedan en tu colección.', [{ text: 'No', style: 'cancel' }, { text: 'Borrar', style: 'destructive', onPress: async () => { setAjustes(false); const { error } = await supabase.from('user_albums').delete().eq('id', id); if (error) return avisar('No se ha podido borrar', 'error'); qc.invalidateQueries({ queryKey: ['albumes'] }); navigation.goBack() } }])} />
  </View></Seccion>
}
const Tapas = ({ puesta, elegir }) => { const t = usarTema(); return <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 10 }}>{TAPAS.map((c) => <Toque key={c.id} vibra="toque" accessibilityLabel={c.nombre} accessibilityState={{ selected: puesta === c.id }} onPress={() => elegir(c.id)} estilo={{ width: 58, height: 74, borderRadius: 12, overflow: 'hidden', borderWidth: puesta === c.id ? 3 : 0, borderColor: t.texto }}><LinearGradient colors={TAPA[c.id]} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={{ flex: 1 }} /></Toque>)}</View> }
const Formas = ({ puesta, elegir }) => { const t = usarTema(); const a = usarAcento('Colección'); return <View style={{ flexDirection: 'row', gap: 10 }}>{REJILLAS.map((r) => { const si = puesta === r.id; return <Toque key={r.id} vibra="toque" onPress={() => elegir(r.id)} accessibilityState={{ selected: si }} estilo={{ flex: 1, height: 92, borderRadius: 20, alignItems: 'center', justifyContent: 'center', gap: 8, borderWidth: 2, borderColor: si ? a.color : 'transparent', backgroundColor: t.caja }}><View style={{ gap: 3 }}>{Array.from({ length: r.filas }, (_, y) => <View key={y} style={{ flexDirection: 'row', gap: 3 }}>{Array.from({ length: r.columnas }, (_, k) => <View key={k} style={{ width: 8, height: 10, borderRadius: 2, backgroundColor: si ? a.color : t.tenue }} />)}</View>)}</View><Texto tipo="nota">{r.columnas} × {r.filas}</Texto></Toque> })}</View> }
function Ajustes({ abierta, cerrar, x, guardar, borrar }) {
  const t = usarTema(); const [nombre, setNombre] = useState(x.nombre)
  useEffect(() => { if (abierta) setNombre(x.nombre) }, [abierta])
  const fin = () => { const n = nombre.trim().slice(0, 80); if (n && n !== x.nombre) guardar({ nombre: n }); cerrar() }
  return <Hoja abierta={abierta} alCerrar={fin} titulo="El álbum" pie={<Boton texto="Listo" onPress={fin} />}><View style={{ paddingHorizontal: M, gap: 18 }}>
    <TextInput value={nombre} onChangeText={setNombre} maxLength={80} accessibilityLabel="Nombre" style={{ height: 54, borderRadius: 18, paddingHorizontal: 16, fontSize: 18, fontFamily: LETRA.tituloMedio, color: t.texto, backgroundColor: t.caja }} />
    <Tapas puesta={x.tapa || 'azul'} elegir={(tapa) => guardar({ tapa })} />{!esDeSet(x) && <Formas puesta={x.rejilla} elegir={(rejilla) => guardar({ rejilla })} />}
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}><Icono nombre="globe" tamano={23} color="medio" /><Texto tipo="fuerte" estilo={{ flex: 1 }}>Que lo vea cualquiera</Texto><Switch value={Boolean(x.is_public)} onValueChange={(v) => guardar({ is_public: v })} trackColor={{ true: '#0b8a60', false: t.cajaAlta }} thumbColor="#fff" /></View>
    <Boton suave texto="Borrar el álbum" icono="trash" onPress={borrar} />
  </View></Hoja>
}
// Buscar la carta de un bolsillo: entre las tuyas o en todo el catálogo.
export function ElegirCarta({ abierta, cerrar, elegir, titulo = '¿Qué carta va aquí?' }) {
  const { width } = useWindowDimensions(); const w = anchoDe(width, 3); const [b, setB] = useState(''); const [de, setDe] = useState('mias')
  const { data: lineas } = usarLineas()
  const mias = useQuery({ queryKey: ['mias-elegir', lineas?.length], enabled: Boolean(abierta && lineas?.length), queryFn: async () => { const C = await cartasPorClaves(lineas); return [...new Map(lineas.map((l) => [claveDeLineaEnMercado(l), C.get(claveDeLineaEnMercado(l))])).values()].filter(Boolean) } })
  const q = usarBusqueda(de === 'mias' ? '' : b, de === 'jp' ? 'JP' : 'WEST', 45)
  const f = b.trim().toLowerCase()
  const L = de === 'mias' ? (mias.data || []).filter((c) => !f || nombreDeCarta(c).toLowerCase().includes(f)) : f.length > 1 ? q.data || [] : []
  return <Hoja abierta={abierta} alCerrar={cerrar} titulo={titulo} pie={<Boton texto="Listo" onPress={cerrar} />}><View style={{ flexDirection: 'row', gap: 8, paddingHorizontal: M, paddingBottom: 12 }}>{[['mias', 'Las tuyas'], ['todas', 'Todas'], ['jp', 'Japonesas']].map(([k, x]) => <Ficha key={k} texto={x} puesta={de === k} onPress={() => setDe(k)} />)}</View><CampoDeBuscar valor={b} alCambiar={setB} pista="Nombre, número o expansión" /><View style={{ flexDirection: 'row', flexWrap: 'wrap', columnGap: 10, rowGap: 12, padding: M, minHeight: 280 }}>{L.slice(0, 75).map((c) => <Toque key={claveDeCarta(c.id, c.market)} accessibilityLabel={nombreDeCarta(c)} onPress={() => elegir(c)}><Carta carta={c} ancho={w} /></Toque>)}{!L.length && <View style={{ flex: 1 }}><Vacio icono="search" titulo={de === 'mias' && !f ? 'Aún no tienes cartas' : f.length > 1 ? 'Ninguna así' : 'Escribe su nombre'} /></View>}</View></Hoja>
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
    {tipo === 'set' && <><View style={{ marginHorizontal: -M }}><CampoDeBuscar valor={b} alCambiar={setB} pista="Busca la expansión" /></View><View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 10, minHeight: 260 }}>{sets.filter((s) => !f || `${nombreSet(s)} ${s.name_en} ${s.tcg_online_code}`.toLowerCase().includes(f)).sort((x, y) => String(y.release_date).localeCompare(String(x.release_date))).slice(0, 24).map((s) => <Toque key={s.id} disabled={va} onPress={() => deSet(s)} estilo={{ width: w, height: 96, borderRadius: 20, padding: 10, alignItems: 'center', justifyContent: 'space-between', backgroundColor: t.caja }}><Image source={logosDe(s)[0]} style={{ width: '88%', height: 48 }} contentFit="contain" /><Texto tipo="nota" numberOfLines={1}>{nombreSet(s)}</Texto></Toque>)}</View></>}
  </View></Hoja>
}
