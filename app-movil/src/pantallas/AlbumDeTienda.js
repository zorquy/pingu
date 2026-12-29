// EL ÁLBUM DE UNA TIENDA, para quien lo mira (1746): desde las tapas de su escaparate o al escanear el QR de la mesa. Los
// datos son los del escaparate (`tienda_album_ver`): sin coste, sin lo oculto y sin precios si la tienda no los enseña.
import { useEffect, useLayoutEffect, useMemo, useState } from 'react'
import { ScrollView, View, useWindowDimensions } from 'react-native'
import { useQuery } from '@tanstack/react-query'
import { useNavigation } from '@react-navigation/native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { BotonDeCabecera } from '../navegacion'
import { M, Seccion, usarTema } from '../base/tema'
import { usarYo } from '../base/sesion'
import { supabase } from '../base/supabase'
import { lanzar } from '../base/datos'
import { avisar } from '../base/avisar'
import { ComprarEnTienda } from '../piezas/ComprarEnTienda'
import { Deslizable } from '../piezas/Deslizable'
import { BarraDePedido, HojaDePedido, usarPedido } from '../piezas/Pedido'
import { Icono } from '../piezas/Icono'
import { Texto } from '../piezas/Texto'
import { Tirar } from '../piezas/Tirar'
import { Toque, vibrar } from '../piezas/Toque'
import { Avatar, Boton, Fallo, Siluetas, Vacio, nombreDe } from '../piezas/base'
import { compartirTexto } from '../piezas/compartir'
import { conDibujo } from '../tienda/datos'
import { HuecoDeTienda, Libro, TapaDeTienda, medidasDe } from '../tienda/LibroDeTienda'
import { ROSA } from '../tienda/piezas'
import { contarVisita } from '../datos/visita-tienda'
import { findOrCreateConversation } from '../../../js/messages.js'
import { cartasTexto, enlaceDeAlbum } from '../../../js/tienda-albumes-puro.js'
import { rejillaDe } from '../../../js/mi-coleccion/album-forma.js'

export function usarAlbumesDe(tienda) {
  // Sin la migración no hay función: ni tapas ni aviso.
  return useQuery({ queryKey: ['albumes-de-tienda', tienda], enabled: Boolean(tienda), queryFn: async () => { const r = await supabase.rpc('tienda_albumes_publicos', { p_tienda: tienda }); if (r.error || !Array.isArray(r.data)) return []; const M1 = await conDibujo(r.data.map((x) => x.muestra?.[0]).filter(Boolean).map((m, i) => ({ ...m, i }))); let k = 0; return r.data.map((x) => ({ ...x, carta: x.muestra?.[0] ? M1[k++]?.carta : null })) } })
}
export function FilaDeAlbumes({ titulo, L, abrir }) {
  if (!L?.length) return null
  return <View style={{ gap: 12 }}><Texto tipo="titulo" estilo={{ paddingHorizontal: M }}>{titulo}</Texto><Deslizable contentContainerStyle={{ gap: 14, paddingHorizontal: M, paddingBottom: 10 }}>{L.map((x) => <Toque key={x.id} hunde={0.96} accessibilityLabel={`Álbum ${x.nombre}, ${cartasTexto(x.cartas)}`} onPress={() => abrir(x)} estilo={{ width: 112, gap: 7 }}><TapaDeTienda x={x} ancho={112} /><View><Texto tipo="fuerte" numberOfLines={2}>{x.nombre}</Texto><Texto tipo="nota" color="medio">{cartasTexto(x.cartas)}</Texto></View></Toque>)}</Deslizable></View>
}

export default function AlbumDeTienda({ route, navigation }) {
  const { id, username, qr } = route.params; const t = usarTema(); const s = useSafeAreaInsets(); const yo = usarYo(); const { width, height } = useWindowDimensions(); const nav = useNavigation()
  const q = useQuery({ queryKey: ['album-de-tienda', id, yo], queryFn: async () => { const d = lanzar(await supabase.rpc('tienda_album_ver', { p_album: id })); return d ? { ...d, huecos: await conDibujo(d.huecos) } : null } }); const x = q.data
  const suya = useQuery({ queryKey: ['tienda-del-album', x?.tienda_id], enabled: Boolean(x), staleTime: 6e5, queryFn: async () => lanzar(await supabase.from('user_profiles').select('id, username, display_name, avatar_url').eq('id', x.tienda_id).maybeSingle()) }); const perfil = suya.data
  const otros = (usarAlbumesDe(x?.tienda_id).data || []).filter((y) => y.id !== id)
  const P = useMemo(() => new Map((x?.huecos || []).map((h) => [h.posicion, h])), [x])
  const m = medidasDe(x?.rejilla, width - 2 * M, height - s.top - s.bottom - 58 - 170)
  // Las hojas en blanco del final no se enseñan. Si buscas alguna, se abre por donde está.
  const paginas = Math.max(1, Math.floor(Math.max(0, ...(x?.huecos || []).map((h) => h.posicion)) / m.porPagina) + 1)
  const [i, setI] = useState(0); useEffect(() => { const h = x?.huecos.find((y) => y.de_tu_lista); setI(h ? Math.floor(h.posicion / rejillaDe(x.rejilla).porPagina) : 0) }, [x?.id])
  useEffect(() => { if (x && x.tienda_id !== yo) contarVisita(x.tienda_id, qr) }, [x?.id])
  const [toca, setToca] = useState(null); const pedido = usarPedido(x?.tienda_id, x?.precios === false); const [verPedido, setVerPedido] = useState(false)
  useLayoutEffect(() => navigation.setOptions({ title: x?.nombre || route.params.nombre || '', headerRight: () => x && perfil && <BotonDeCabecera icono="share" nombre="Compartir el álbum" onPress={() => compartirTexto(`${x.nombre}, de ${nombreDe(perfil)}: ${enlaceDeAlbum(perfil.username, x.id)}`)} /> }), [x?.nombre, perfil])
  if (q.isError && !x) return <Fallo reintentar={q.refetch} />
  if (!x) return q.isPending ? <Siluetas n={3} alto={180} /> : <Seccion value="Colección"><Vacio icono="book" titulo="Este álbum ya no está" {...(username && { texto: 'Mira todo lo que tiene la tienda.', boton: 'Ver la tienda', onPress: () => navigation.replace('Tienda', { username }) })} /></Seccion>
  const escribir = async (y) => { if (!yo) return nav.navigate('Entrar'); try { nav.navigate('Conversacion', { id: await findOrCreateConversation(yo, x.tienda_id), persona: { ...perfil, id: x.tienda_id }, texto: y ? `Hola, me interesa ${y.nombre}, de tu álbum ${x.nombre}. ` : '' }) } catch { avisar('No se ha podido abrir', 'error') } }
  const hayPedido = pedido.lineas.length > 0 && pedido.activo
  return <Seccion value="Colección"><View style={{ flex: 1 }}><ScrollView contentContainerStyle={{ paddingBottom: s.bottom + 96, gap: 16 }} refreshControl={<Tirar onRefresh={q.refetch} />}>
    <Toque hunde={0.98} disabled={!perfil} accessibilityLabel={perfil ? `Ver la tienda ${nombreDe(perfil)}` : undefined} onPress={() => nav.navigate('Tienda', { id: x.tienda_id, perfil })} estilo={{ flexDirection: 'row', alignItems: 'center', gap: 10, paddingHorizontal: M }}><Avatar perfil={perfil || { id: x.tienda_id }} tamano={34} /><Texto tipo="fuerte" numberOfLines={1} estilo={{ flexShrink: 1 }}>{perfil ? nombreDe(perfil) : ' '}</Texto><Icono nombre="chevronRight" tamano={17} color="medio" /><View style={{ flex: 1 }} />{x.de_tu_lista > 0 && <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, height: 30, paddingHorizontal: 12, borderRadius: 15, backgroundColor: `${ROSA}2e` }}><Icono nombre="heartLleno" tamano={14} color={ROSA} /><Texto tipo="chico" estilo={{ fontFamily: 'Inter_600SemiBold' }}>Buscas {x.de_tu_lista}</Texto></View>}</Toque>
    <View style={{ alignItems: 'center', gap: 12 }}><Libro m={m} tapa={x.tapa} paginas={paginas} i={i} setI={(k) => { setI(k); vibrar() }} hueco={(n) => { const h = P.get(n); return <HuecoDeTienda h={h} m={m} sinPrecio={x.precios === false} onPress={h && !h.pasa ? () => setToca({ ...h, en_oferta: h.precio_antes != null }) : null} /> }} /><Texto tipo="chico" color="medio">{paginas > 1 ? `Página ${i + 1} de ${paginas} · ` : ''}{cartasTexto(x.cartas)}</Texto></View>
    <FilaDeAlbumes titulo="Más álbumes" L={otros} abrir={(y) => nav.push('AlbumDeTienda', { id: y.id, nombre: y.nombre, username: perfil?.username })} />
  </ScrollView>
    <View style={{ position: 'absolute', left: M, right: M, bottom: s.bottom + 12 }}>{hayPedido ? <BarraDePedido pedido={pedido} abrir={() => setVerPedido(true)} /> : x.tienda_id !== yo && <Boton ancho texto="Escribir a la tienda" icono="messageSquare" onPress={() => escribir()} />}</View>
    <ComprarEnTienda x={toca} cerrar={() => setToca(null)} tienda={{ ...perfil, id: x.tienda_id }} escribir={escribir} pedido={pedido} /><HojaDePedido abierta={verPedido} cerrar={() => setVerPedido(false)} pedido={pedido} tienda={x.tienda_id} nombre={perfil ? nombreDe(perfil) : ''} escribir={escribir} /></View></Seccion>
}
