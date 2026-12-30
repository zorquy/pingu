// Una tienda: su escaparate, con el precio a la vista y «Escribir» siempre a mano.
import { useEffect, useLayoutEffect, useMemo, useState } from 'react'
import { Linking, View, useWindowDimensions } from 'react-native'
import { FlashList } from '../piezas/Lista'
import { Image } from 'expo-image'
import { keepPreviousData, useInfiniteQuery, useQuery } from '@tanstack/react-query'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { M, Seccion, usarTema } from '../base/tema'
import { usarYo } from '../base/sesion'
import { supabase } from '../base/supabase'
import { lanzar } from '../base/datos'
import { avisar } from '../base/avisar'
import { Tirar } from '../piezas/Tirar'
import { Deslizable } from '../piezas/Deslizable'
import { Texto } from '../piezas/Texto'
import { Toque } from '../piezas/Toque'
import { Carta } from '../piezas/Carta'
import { Bandera } from '../piezas/Bandera'
import { Icono } from '../piezas/Icono'
import { Avatar, Boton, Fallo, Ficha, Siluetas, Vacio, nombreDe } from '../piezas/base'
import { ComprarEnTienda } from '../piezas/ComprarEnTienda'
import { FilaDeNota, HojaDeOpiniones, usarNotas } from '../piezas/Valoraciones'
import { BarraDePedido, BotonMas, HojaDePedido, usarPedido } from '../piezas/Pedido'
import { Chapa } from '../piezas/dinero'
import { usarSigo } from '../datos/seguir'
import { contarVisita } from '../datos/visita-tienda'
import { FilaDeAlbumes, usarAlbumesDe } from './AlbumDeTienda'
import { CampoDeBuscar } from '../piezas/CampoDeBuscar'
import { usarRetardo } from '../datos/buscar'
import { cartasPorClaves, claveDeCarta } from '../../../js/mi-coleccion/datos.js'
import { findOrCreateConversation } from '../../../js/messages.js'
import { euros } from '../../../js/cardmarket.js'

// Desde un enlace solo se sabe su nombre de usuario.
export default function Tienda(props) {
  const { id, username } = props.route.params
  const q = useQuery({ queryKey: ['tienda-de', username], enabled: !id, queryFn: async () => lanzar(await supabase.from('user_profiles').select('id, username, display_name, avatar_url').eq('username', username).maybeSingle()) })
  if (id) return <LaTienda {...props} />
  if (q.isError && !q.data) return <Fallo reintentar={q.refetch} />
  if (!q.data) return q.isPending ? <Siluetas n={4} alto={150} /> : <Vacio icono="store" titulo="Esta tienda ya no está" />
  return <LaTienda {...props} route={{ ...props.route, params: { ...props.route.params, id: q.data.id, perfil: q.data } }} />
}
const conSuCarta = async (d) => { const F = d.filas.filter((x) => x.card_id); const C = F.length ? await cartasPorClaves(F) : new Map(); return { ...d, filas: d.filas.map((x) => ({ ...x, carta: x.card_id ? C.get(claveDeCarta(x.card_id, x.market)) : null })) } }
function LaTienda({ route, navigation }) {
  const { id, perfil, tienda, carta, buscas } = route.params
  const t = usarTema(); const s = useSafeAreaInsets(); const yo = usarYo(); const { width } = useWindowDimensions(); const w = (width - 2 * M - 12) / 2
  const [sec, setSec] = useState(buscas ? 'lista' : ''); const [b, setB] = useState(''); const tb = usarRetardo(b, 300)
  useLayoutEffect(() => navigation.setOptions({ title: '' }), [])
  useEffect(() => { if (id !== yo) contarVisita(id, route.params.qr) }, [id, yo])
  const q = useInfiniteQuery({ queryKey: ['tienda', id, sec, tb], placeholderData: keepPreviousData, initialPageParam: 0, getNextPageParam: (u, P) => { const n = P.reduce((a, x) => a + (x?.filas.length || 0), 0); return u && n < u.total ? n : undefined }, queryFn: async ({ pageParam }) => { const d = lanzar(await supabase.rpc('tienda_escaparate', { p_tienda: id, p_filtros: { ...(sec === 'lista' ? { de_tu_lista: true } : sec ? { seccion: sec } : {}), ...(tb ? { q: tb } : {}) }, p_orden: 'recientes', p_desde: pageParam, p_cuantas: 40 })); return d ? conSuCarta(d) : null } })
  const d = q.data?.pages[0]; const L = useMemo(() => (q.data?.pages || []).flatMap((x) => x?.filas || []), [q.data])
  const pr = useQuery({ queryKey: ['tienda-productos', L.filter((x) => x.product_id).map((x) => x.product_id).join()], enabled: L.some((x) => x.product_id), queryFn: async () => new Map(lanzar(await supabase.from('tcg_products').select('*').in('id', L.filter((x) => x.product_id).map((x) => x.product_id))).map((x) => [x.id, x])) })
  // El aviso habla de una carta: se abre esa.
  const suya = useQuery({ queryKey: ['tienda-carta', id, carta], enabled: Boolean(carta), queryFn: async () => { const x = lanzar(await supabase.rpc('tienda_escaparate', { p_tienda: id, p_filtros: { carta }, p_orden: 'precio_asc', p_desde: 0, p_cuantas: 1 })); return x ? (await conSuCarta(x)).filas[0] || null : null } })
  useEffect(() => { if (suya.data) setToca(suya.data); else if (suya.data === null) avisar('Esa carta ya no la tiene') }, [suya.data])
  const pedido = usarPedido(id, d?.precios === false); const [verPedido, setVerPedido] = useState(false)
  const [toca, setToca] = useState(null); const [sigo, seguir] = usarSigo(id)
  const nota = usarNotas([id])?.(id); const [opi, setOpi] = useState(Boolean(route.params.opiniones))
  const escribir = async (x) => { if (!yo) return navigation.navigate('Entrar'); try { navigation.navigate('Conversacion', { id: await findOrCreateConversation(yo, id), persona: { ...perfil, id }, texto: x ? `Hola, me interesa ${x.nombre} (${euros(x.precio)}). ` : '' }) } catch { avisar('No se ha podido abrir', 'error') } }
  const albumes = usarAlbumesDe(id).data
  const cab = <View style={{ gap: 14, paddingBottom: 14 }}><View style={{ flexDirection: 'row', gap: 14, alignItems: 'center', paddingHorizontal: M }}><Avatar perfil={perfil} tamano={72} /><View style={{ flex: 1, gap: 3 }}><Texto tipo="grande" estilo={{ fontSize: 24 }}>{nombreDe(perfil)}</Texto>{!!(tienda?.ciudad || tienda?.direccion) && <Toque onPress={() => Linking.openURL(`https://maps.google.com/?q=${encodeURIComponent([tienda.direccion, tienda.ciudad].filter(Boolean).join(', '))}`)} estilo={{ flexDirection: 'row', alignItems: 'center', gap: 5 }}><Icono nombre="mapPin" tamano={16} color="medio" /><Texto tipo="chico" color="medio" numberOfLines={1}>{tienda.ciudad || tienda.direccion}</Texto></Toque>}</View></View>{!tb && !sec && <FilaDeNota n={nota} onPress={() => setOpi(true)} />}{!tb && !sec && <FilaDeAlbumes titulo="Sus álbumes" L={albumes} abrir={(x) => navigation.navigate('AlbumDeTienda', { id: x.id, nombre: x.nombre, username: perfil?.username })} />}<CampoDeBuscar valor={b} alCambiar={setB} pista="Busca en la tienda" />{d && <Deslizable contentContainerStyle={{ gap: 8, paddingHorizontal: M }}>{[['', 'Todo', d.en_escaparate], ['lista', 'Las que buscas', d.de_tu_lista], ['ofertas', 'Ofertas', d.ofertas], ['nuevas', 'Nuevo', d.nuevas], ['destacadas', 'Destacado', d.destacadas]].filter(([, , n], i) => !i || n).map(([k, x, n]) => <Ficha key={k} texto={x} n={n} puesta={sec === k} onPress={() => setSec(k)} />)}</Deslizable>}</View>
  return <Seccion value="Colección"><View style={{ flex: 1 }}><FlashList data={L} numColumns={2} keyExtractor={(x) => x.id} ListHeaderComponent={cab} extraData={pedido.lineas} contentContainerStyle={{ paddingBottom: s.bottom + 100 }} onEndReached={() => q.hasNextPage && !q.isFetchingNextPage && q.fetchNextPage()} refreshControl={<Tirar onRefresh={q.refetch} />} ListEmptyComponent={q.isPending ? <Siluetas n={3} alto={180} /> : <Vacio icono="store" titulo="Nada por aquí ahora" />}
    renderItem={({ item: x, index }) => <View style={{ width: w, marginLeft: index % 2 ? 6 : M, marginBottom: 18 }}><Toque onPress={() => setToca(x.product_id ? { ...x, producto: pr.data?.get(x.product_id) && { ...pr.data.get(x.product_id), image: pr.data.get(x.product_id).image_tcggo || pr.data.get(x.product_id).image } } : x)} estilo={{ gap: 7 }}>{x.carta ? <Carta carta={x.carta} ancho={w} /> : <View style={{ width: w, height: w * 1.3, borderRadius: 16, backgroundColor: t.caja, padding: 10 }}><Image source={pr.data?.get(x.product_id)?.image_tcggo || pr.data?.get(x.product_id)?.image || pr.data?.get(x.product_id)?.image_url} style={{ flex: 1 }} contentFit="contain" /></View>}{x.gradeo && <View style={{ position: 'absolute', top: 8, left: 8, paddingHorizontal: 9, height: 25, borderRadius: 8, justifyContent: 'center', backgroundColor: '#c8102e' }}><Texto tipo="nota" color="#fff" estilo={{ fontFamily: 'Inter_700Bold' }}>{x.gradeo}</Texto></View>}<View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>{x.precio != null && <Texto tipo="titulo" color={x.en_oferta ? 'mal' : 'texto'}>{euros(x.precio)}</Texto>}{x.idioma && <Bandera idioma={x.idioma} alto={13} />}{!x.gradeo && !x.product_id && <Chapa estado={x.estado} />}</View><Texto tipo="chico" color="medio" numberOfLines={1}>{x.nombre}</Texto></Toque><BotonMas x={x} pedido={pedido} estilo={{ position: 'absolute', right: 8, top: (x.carta ? w / 0.716 : w * 1.3) - 48 }} /></View>} />
    {pedido.lineas.length > 0 && pedido.activo ? <View style={{ position: 'absolute', left: M, right: M, bottom: s.bottom + 12 }}><BarraDePedido pedido={pedido} abrir={() => setVerPedido(true)} /></View> : <View style={{ position: 'absolute', left: M, right: M, bottom: s.bottom + 12, flexDirection: 'row', gap: 10 }}><Boton suave texto={sigo ? 'Siguiendo' : 'Seguir'} icono={sigo ? 'check' : 'plus'} onPress={() => (yo ? seguir() : navigation.navigate('Entrar'))} estilo={{ backgroundColor: t.cajaAlta }} /><Boton texto="Escribir" icono="messageSquare" onPress={() => escribir()} estilo={{ flex: 1 }} /></View>}<HojaDeOpiniones abierta={opi} cerrar={() => setOpi(false)} id={id} nombre={nombreDe(perfil)} propia={id === yo} /><ComprarEnTienda x={toca} cerrar={() => setToca(null)} tienda={{ ...perfil, id }} escribir={escribir} pedido={pedido} /><HojaDePedido abierta={verPedido} cerrar={() => setVerPedido(false)} pedido={pedido} tienda={id} nombre={nombreDe(perfil)} escribir={escribir} /></View></Seccion>
}
