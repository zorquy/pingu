// Buscar en todo: cartas primero (a lo grande) y, debajo, expansiones, gente, guías y foro.
import { useEffect, useMemo, useRef, useState } from 'react'
import { Keyboard, ScrollView, View, useWindowDimensions } from 'react-native'
import { Image } from 'expo-image'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { keepPreviousData, useQuery } from '@tanstack/react-query'
import Almacen from 'expo-sqlite/kv-store'
import { M, Seccion, usarAcento, usarTema } from '../base/tema'
import { Deslizable } from '../piezas/Deslizable'
import { FotoProducto } from '../piezas/FotoProducto'
import { supabase } from '../base/supabase'
import { Texto } from '../piezas/Texto'
import { Toque } from '../piezas/Toque'
import { Icono } from '../piezas/Icono'
import { Desplegable } from '../piezas/Desplegable'
import { TambienEn } from '../piezas/TambienEn'
import { CATALOGOS } from './Cartas'
import { Avatar, Ficha, Fila, Siluetas, Tramo, Vacio, nombreDe } from '../piezas/base'
import { CampoDeBuscar } from '../piezas/CampoDeBuscar'
import { CartaConPrecio } from './Coleccion'
import { Vecinas } from '../piezas/abrir'
import { BarraDeElegir, BotonDeElegir, Elegir, TiraDeElegir, usarActiva } from '../piezas/Elegir'
import { claveDeCasilla, usarEleccion } from '../piezas/eleccion'
import { usarBusqueda, usarRetardo } from '../datos/buscar'
import { AntesDeBuscar } from '../piezas/AntesDeBuscar'
import { ICONO_DE_PISTA, PARA_AFINAR, quitarPista } from '../../../js/busqueda-pistas.js'
import { separarVersiones, versionCorriente, usarVersionesDeVarias } from '../datos/versiones'
import { FiltrosDeCartas, OrdenDeCartas, cuantosPuestos, filtrar } from '../piezas/FiltrosDeCartas'
import { guardarPreferencia, leerPreferencia } from '../base/preferencias'
import { Version } from '../piezas/Senas'
import { nombreDeVariante, pegarVersiones } from '../../../js/mi-coleccion/variantes.js'
import { esDeVersion } from '../../../js/version-dicha.js'
import { logosDe, nombreSet, usarSets } from '../datos/coleccion'
import { nombreCortoDeSet } from '../../../js/catalogo-series.js'
import { preciosGuardados } from '../../../js/mi-coleccion/datos.js'
import { precioRealDe } from '../datos/precio'
import { E } from '../piezas/dinero'
import { usarRecordado } from '../base/recordado'
import { buscarProductos } from '../../../js/productos-valor.js'
import { nombreDeTipo, precioDeProducto } from '../../../js/productos.js'

const llenasConVersiones = (L, V) => { const C = L.map((c) => ({ ...c })); pegarVersiones(C, V?.filas || []); return C }
const plano = (s) => String(s || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase()
// De la más nueva a la más vieja; en la misma expansión, el número más alto antes.
const porNuevas = (L) => [...L].sort((x, y) => String(y.tcg_sets?.release_date || '').localeCompare(String(x.tcg_sets?.release_date || '')) || (parseInt(y.local_id, 10) || 0) - (parseInt(x.local_id, 10) || 0))
export default function Buscar({ navigation }) {
  const t = usarTema(); const s = useSafeAreaInsets(); const { width } = useWindowDimensions()
  const [b, setB] = useState(''); const [market, setMarket] = useState('WEST'); const [antes, setAntes] = useState([])
  useEffect(() => { Almacen.getItem('pd-buscado').then((x) => x && setAntes(JSON.parse(x)), () => {}) }, [])
  const apuntar = (L) => { setAntes(L); Almacen.setItem('pd-buscado', JSON.stringify(L)).catch(() => {}) }
  const guardar = (x) => { if (x.trim().length < 3) return; apuntar([x.trim(), ...antes.filter((y) => plano(y) !== plano(x.trim()))].slice(0, 8)) }
  // 1000, lo que cabe en una petición: con 60 «Pikachu» enseñaba 60 de 247, y con 400 las japonesas eran 360 de 376.
  const q = usarBusqueda(b, market, 1000, { idioma: true }), dicha = b.trim().length > 1 ? q.version : null
  const [f0, setF0] = useState({}), [ordenB, setOrdenB] = usarRecordado('orden-buscar', ''), f = useMemo(() => ({ ...f0, orden: ordenB || undefined }), [f0, ordenB]), setF = (n) => { setF0(n); if ((n.orden || '') !== ordenB) setOrdenB(n.orden || '') }; const [hoja, setHoja] = useState(false); const [separarSi, setSeparar] = useState(() => leerPreferencia('separar') === '1'), separar = separarSi || Boolean(dicha || f.impresion)
  const a = usarAcento('Colección')
  const cartas = useMemo(() => (b.trim().length > 1 ? porNuevas(q.data || []) : []), [q.data, b])
  const [cuantasVer, setCuantasVer] = useState(60); useEffect(() => setCuantasVer(60), [b, market]); const pistas = b.trim().length > 1 ? q.pistas || [] : [], enJapones = pistas.find((p) => p.tipo === 'idioma'), mirando = enJapones ? 'JP' : market
  // Cuántas hay en el otro catálogo, cuando ya han llegado las de este.
  const elOtro = market === 'WEST' ? 'JP' : 'WEST', otra = usarBusqueda(q.isFetching || enJapones ? '' : b, elOtro, 1000), hayOtra = !q.isFetching && !enJapones && !dicha && b.trim().length > 1 && !otra.isFetching && !otra.parecidas ? (otra.data || []).length : 0
  const otras = useMemo(() => (hayOtra ? porNuevas(otra.data).slice(0, 12) : []), [otra.data, hayOtra])
  const irA = (m) => { if (enJapones) setB(quitarPista(b, enJapones.dicho)); setMarket(m) }
  const precios = useQuery({ queryKey: ['precios', cartas.map((c) => c.id).join()], enabled: cartas.length > 0, queryFn: () => preciosGuardados(cartas.map((c) => c.id)) })
  const { sets } = usarSets(market)
  const V = usarVersionesDeVarias(cartas).data
  const llenas = useMemo(() => { const D = new Map((V?.llenas || []).map((c) => [c.id, c])); return cartas.map((c) => ({ ...c, ...(D.get(c.id) || {}) })) }, [cartas, V])
  const Sep = useMemo(() => separarVersiones(llenas, V?.filas || [], []), [llenas, V])
  // Apiladas, el precio es el de la versión corriente: el del Charizard de Base Set salía a 54.800 €, que es la Shadowless.
  const precioDe = (c) => { const L = c.__variante ? [] : Sep.casillas.get(`${c.id}|${c.market || market}`) || []; return precioRealDe(precios.data, L.length > 1 ? { ...c, __variante: versionCorriente(L.map((x) => ({ id: x.__variante }))) } : c) }
  const P = useMemo(() => new Map(cartas.map((c) => [c.id, precioDe(c) || 0])), [cartas, precios.data, Sep])
  const ver = useMemo(() => { const F = { ...f, impresion: null }, base = f.orden ? filtrar(llenas, F, () => 0, P) : (() => { const si = new Set(filtrar(llenas, F, () => 0, P).map((c) => c.id)); return llenas.filter((c) => si.has(c.id)) })(); const va = (v) => (!dicha || esDeVersion(dicha, v)) && (!f.impresion || v === f.impresion); return separar ? base.flatMap((c) => Sep.casillas.get(`${c.id}|${c.market || market}`) || [c]).filter((c) => !c.__variante || va(c.__variante)) : base }, [llenas, f, Sep, separar, P, dicha])
  const cuantas = (c) => Sep.casillas.get(`${c.id}|${c.market || market}`)?.length || 1, puestos = cuantosPuestos(f)
  const mando = { height: 42, paddingHorizontal: 11, borderRadius: 21, flexGrow: 1, flexDirection: 'row', gap: 5, alignItems: 'center', justifyContent: 'center' }, letra = { fontFamily: 'Inter_600SemiBold', fontSize: 13 }
  const S = useMemo(() => { const n = plano(b.trim()); return n.length < 2 ? [] : sets.filter((x) => plano(`${nombreSet(x)} ${x.name_en} ${x.tcg_online_code}`).includes(n)).slice(0, 4) }, [b, sets])
  const tb = usarRetardo(plano(b.trim()).replace(/[%_,()]/g, ' '), 320)
  const otros = useQuery({ queryKey: ['buscar-otros', tb], enabled: tb.length > 2, placeholderData: keepPreviousData, queryFn: async () => { const [g, p, f] = await Promise.all([supabase.from('guides').select('id, slug, title, kind, cover_image').not('published_at', 'is', null).ilike('search_norm', `%${tb}%`).limit(5), supabase.from('user_profiles').select('id, username, display_name, avatar_url').eq('is_banned', false).is('borrado_at', null).ilike('search_norm', `%${tb}%`).limit(4), supabase.from('forum_threads').select('id, title, post_count, last_post_at').ilike('title', `%${b.trim()}%`).limit(4)]); return { g: g.data || [], p: p.data || [], f: f.data || [] } } })
  const sellado = useQuery({ queryKey: ['buscar-sellado-corto', tb, market], enabled: tb.length > 2, placeholderData: keepPreviousData, queryFn: async () => (await buscarProductos(b, { mercado: market, limite: 6 })).data || [] }).data || []
  const w = (width - 2 * M - 20) / 3
  // Elegir varias (1722): lo encontrado va en un rollo normal, así que se le dice dónde está para seguir en el borde.
  const eleccion = usarEleccion(), activa = usarActiva(eleccion), rollo = useRef(null), donde = useRef(0), lista = useRef({ donde: () => donde.current, scrollTo: (o) => rollo.current?.scrollTo(o) })
  const firma = ver.slice(0, cuantasVer).map(claveDeCasilla).join(), porElegir = useMemo(() => ver.slice(0, cuantasVer).map((c) => ({ k: claveDeCasilla(c), carta: c })), [firma])
  useEffect(() => eleccion.salir(), [market])
  const vacio = b.trim().length < 2
  const O = vacio ? null : otros.data
  return <Seccion value="Colección"><View style={{ flex: 1, backgroundColor: t.fondo, paddingTop: s.top + 8 }}>
    {activa ? <TiraDeElegir E={eleccion} alto={52} /> : <View style={{ flexDirection: 'row', alignItems: 'center' }}><Toque accessibilityLabel="Volver" hunde={0.88} onPress={navigation.goBack} estilo={{ width: 48, height: 48, alignItems: 'center', justifyContent: 'center', marginRight: -10 }}><Icono nombre="arrowLeft" tamano={24} /></Toque><View style={{ flex: 1 }}><CampoDeBuscar foco={!cartas.length} valor={b} alCambiar={setB} pista="Carta, número, set, persona…" alEnviar={() => guardar(b)} /></View><Toque accessibilityLabel="Escanear una carta" vibra="toque" hunde={0.88} onPress={() => navigation.navigate('Escaner')} estilo={{ width: 48, height: 48, alignItems: 'center', justifyContent: 'center', marginLeft: -12, marginRight: 6 }}><Icono nombre="scan" tamano={24} /></Toque></View>}
    <Elegir E={eleccion} items={porElegir} lista={lista} lados><ScrollView ref={rollo} onScroll={(e) => { donde.current = e.nativeEvent.contentOffset.y }} scrollEventThrottle={16} keyboardShouldPersistTaps="handled" keyboardDismissMode="on-drag" onScrollBeginDrag={() => guardar(b)} contentContainerStyle={{ paddingBottom: s.bottom + (activa ? 130 : 30) }}>
      {vacio ? <AntesDeBuscar antes={antes} apuntar={apuntar} poner={(x) => { Keyboard.dismiss(); setB(x) }} /> : <>
        {S.length > 0 && <><Tramo titulo="Expansiones" estilo={{ marginTop: 10, marginBottom: 0 }} />{S.map((x) => <Fila key={x.id} izquierda={<Image source={logosDe(x)[0]} style={{ width: 78, height: 40 }} contentFit="contain" />} titulo={nombreCortoDeSet(x)} debajo={x.tcg_online_code} onPress={() => navigation.navigate('Expansion', { id: x.id, market: x.market, set: x })} />)}</>}
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, paddingHorizontal: M, marginTop: 14, marginBottom: 12 }}>
          <Texto tipo="titulo" numberOfLines={1} estilo={{ flex: 1 }}>{q.isPending ? '' : q.parecidas ? 'Parecidas' : cartas.length ? `${ver.length} ${ver.length === 1 ? 'carta' : 'cartas'}` : hayOtra ? 'Ninguna aquí' : ''}</Texto>
          <Desplegable titulo="Catálogo" neutra opciones={CATALOGOS.map((x) => ({ ...x, n: x.id === mirando ? (q.isPending ? null : cartas.length) : hayOtra || null }))} elegida={mirando} alElegir={irA} />
          {cartas.length > 1 && !activa && <BotonDeElegir E={eleccion} />}
        </View>
        {q.isPending ? <Siluetas n={3} alto={150} /> : cartas.length > 0 ? <>{pistas.length > 0 ? <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8, paddingHorizontal: M, marginBottom: 12 }}>{pistas.map((p) => <Toque key={p.dicho} vibra="toque" accessibilityLabel={`Quitar ${p.rotulo}`} onPress={() => (p === enJapones ? irA('WEST') : setB(quitarPista(b, p.dicho)))} estilo={{ height: 38, borderRadius: 19, paddingLeft: 12, paddingRight: 10, flexDirection: 'row', alignItems: 'center', gap: 7, backgroundColor: `${a.color}2e`, borderWidth: 1, borderColor: `${a.color}88` }}><Icono nombre={ICONO_DE_PISTA[p.tipo] || 'gem'} tamano={16} /><Texto tipo="chico" estilo={letra}>{p.rotulo}</Texto><Icono nombre="x" tamano={14} color="medio" /></Toque>)}</View> : !dicha && !q.parecidas && cartas.length > 20 ? <Deslizable contentContainerStyle={{ gap: 8, paddingHorizontal: M }} style={{ marginBottom: 12, flexGrow: 0 }}>{PARA_AFINAR.map(([x, y]) => <Ficha key={x} texto={x} onPress={() => setB(`${b.trim()} ${y}`)} />)}</Deslizable> : null}<View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 7, paddingHorizontal: M, marginBottom: 14 }}>
          {!dicha && <View style={{ flexDirection: 'row', flexGrow: 2, padding: 4, borderRadius: 21, backgroundColor: t.caja }}>{[[false, 'Apilar', 'cards'], [true, 'Separar', 'separar']].map(([v, x, i]) => <Toque key={x} vibra="toque" accessibilityState={{ selected: separar === v }} onPress={() => { setSeparar(v); guardarPreferencia('separar', v ? '1' : '0'); if (!v && f.impresion) setF({ ...f, impresion: null }) }} estilo={[mando, { height: 34, paddingHorizontal: 9, borderRadius: 17, backgroundColor: separar === v ? a.color : 'transparent' }]}><Icono nombre={i} tamano={15} color={separar === v ? a.tinta : 'medio'} /><Texto tipo="chico" color={separar === v ? a.tinta : 'medio'} estilo={letra}>{x}</Texto></Toque>)}</View>}
          <OrdenDeCartas f={f} poner={setF} sin="Ordenar" estilo={[mando, { backgroundColor: t.caja }]} letra={letra} />
          <Toque accessibilityLabel="Filtros" vibra="toque" onPress={() => setHoja(true)} estilo={[mando, { backgroundColor: puestos ? a.color : t.caja }]}><Icono nombre="sliders" tamano={15} color={puestos ? a.tinta : 'texto'} /><Texto tipo="chico" color={puestos ? a.tinta : 'texto'} estilo={letra}>{puestos ? String(puestos) : 'Filtros'}</Texto></Toque>
        </View>{dicha && <View style={{ flexDirection: 'row', alignItems: 'center', gap: 7, paddingHorizontal: M, marginBottom: 14 }}><Version id={dicha} tamano={18} /><Texto tipo="chico" color="medio">Solo la versión {nombreDeVariante(dicha)}</Texto></View>}<View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 10, rowGap: 16, paddingHorizontal: M }}><Vecinas L={ver}>{ver.slice(0, cuantasVer).map((c) => <CartaConPrecio key={`${c.id}|${c.market}|${c.__variante || ''}`} carta={c} versiones={separar ? 0 : cuantas(c)} ancho={w} precio={precioDe(c)} debajo={c.__variante && cuantas(c) > 1 ? <View style={{ flexDirection: 'row', alignItems: 'center', gap: 5, height: 18 }}><Version id={c.__variante} tamano={14} /><Texto tipo="nota" color="medio" numberOfLines={1} estilo={{ flex: 1 }}>{c.__nombre}</Texto></View> : `${c.tcg_sets?.tcg_online_code || c.set_id.toUpperCase()} · ${c.local_id}`} />)}</Vecinas></View>{ver.length > cuantasVer && <Toque onPress={() => setCuantasVer(cuantasVer + 60)} estilo={{ margin: M, height: 50, borderRadius: 25, alignItems: 'center', justifyContent: 'center', backgroundColor: t.caja }}><Texto tipo="fuerte">Ver más · quedan {ver.length - cuantasVer}</Texto></Toque>}{!ver.length && <Vacio icono="sliders" titulo="Ninguna con esos filtros" texto={`Hay ${cartas.length} ${cartas.length === 1 ? 'carta' : 'cartas'} sin ellos.`} boton="Quitar filtros" onPress={() => setF({ orden: f.orden })} />}</> : !hayOtra && !S.length && !sellado.length && !O?.g.length && !O?.p.length && !O?.f.length && <Vacio icono="search" titulo="Nada con ese nombre" />}
        {hayOtra > 0 && !activa && !puestos && <TambienEn market={elOtro} L={otras} n={hayOtra} ancho={Math.round(w * 0.8)} ir={() => { irA(elOtro); rollo.current?.scrollTo({ y: 0, animated: false }) }} />}
        {sellado.length > 0 && <><Tramo titulo="Sellado" estilo={{ marginBottom: 0 }} />{sellado.map((x) => { const v = precioDeProducto(x); return <Fila key={x.id} izquierda={<FotoProducto src={x.image} estilo={{ width: 58, height: 58, borderRadius: 14, padding: 5 }} />} titulo={x.name} lineas={2} debajo={nombreDeTipo(x.tipo)} derecha={v ? <Texto tipo="fuerte">{E(v.valor)}</Texto> : null} onPress={() => navigation.navigate('Producto', { producto: x })} /> })}</>}
        {O?.p.length > 0 && <><Tramo titulo="Gente" estilo={{ marginBottom: 0 }} />{O.p.map((x) => <Fila key={x.id} izquierda={<Avatar perfil={x} />} titulo={nombreDe(x)} debajo={`@${x.username}`} onPress={() => navigation.navigate('Persona', { username: x.username, id: x.id, perfil: x })} />)}</>}
        {O?.g.length > 0 && <><Tramo titulo="Guías y noticias" estilo={{ marginBottom: 0 }} />{O.g.map((x) => <Fila key={x.id} izquierda={x.cover_image ? <Image source={x.cover_image} style={{ width: 64, height: 46, borderRadius: 12 }} contentFit="cover" /> : <Icono nombre="bookOpen" tamano={24} color="medio" />} titulo={x.title} lineas={2} onPress={() => navigation.navigate('Guia', { slug: x.slug, previa: x })} />)}</>}
        {O?.f.length > 0 && <><Tramo titulo="En el foro" estilo={{ marginBottom: 0 }} />{O.f.map((x) => <Fila key={x.id} izquierda={<Icono nombre="messageSquare" tamano={24} color="medio" />} titulo={x.title} lineas={2} onPress={() => navigation.navigate('Tema', { id: x.id, titulo: x.title })} />)}</>}
      </>}
    </ScrollView></Elegir><BarraDeElegir E={eleccion} />
    <FiltrosDeCartas abierta={hoja} cerrar={() => setHoja(false)} cartas={[...Sep.casillas.values()].length ? llenasConVersiones(llenas, V) : llenas} f={f} poner={setF} precios={P} cuantas={ver.length} sinOrden />
  </View></Seccion>
}
