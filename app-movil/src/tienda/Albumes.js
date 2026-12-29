// LOS ÁLBUMES DE LA TIENDA (1746), en Stock → Álbumes: la estantería y un álbum abierto. Un hueco apunta a una línea del
// stock, así que al vender se vacía solo y al deshacer vuelve: aquí no hay nada que cuadrar.
import { useEffect, useLayoutEffect, useMemo, useState } from 'react'
import { ScrollView, Switch, View, useWindowDimensions } from 'react-native'
import * as Portapapeles from 'expo-clipboard'
import Animated from 'react-native-reanimated'
import { useNavigation } from '@react-navigation/native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { HAY_HOJAS } from '../../modules/lector'
import { BotonDeCabecera, usarParte } from '../navegacion'
import { M, Seccion, usarAcento, usarTema } from '../base/tema'
import { usarSesion } from '../base/sesion'
import { avisar } from '../base/avisar'
import { usarLlevar } from '../piezas/llevar'
import { Hoja } from '../piezas/Hoja'
import { Icono } from '../piezas/Icono'
import { Texto } from '../piezas/Texto'
import { Tirar } from '../piezas/Tirar'
import { Toque, vibrar } from '../piezas/Toque'
import { Boton, Fallo, Fila, Siluetas, Vacio } from '../piezas/base'
import { Carta } from '../piezas/Carta'
import { compartirTexto } from '../piezas/compartir'
import { Formas, Tapas } from '../pantallas/Album'
import { rejillaDe } from '../../../js/mi-coleccion/album-forma.js'
import { MAX_PAGINAS, ORDENES_ALBUM, cartasTexto, cuentaDe, enlaceDeAlbum, ocupa, ordenarPara, paginasDe, textoDeLugar } from '../../../js/tienda-albumes-puro.js'
import { meterEn, usarAlbumMio, usarAlbumesMios, usarCabeOtro, usarCambiarAlbumMio } from './albumes-datos'
import { mensajeDe, releer } from './datos'
import { HuecoDeTienda, Libro, TapaDeTienda, medidasDe, precioCorto } from './LibroDeTienda'
import { AlbumNuevoDeTienda, CampoDeNombre, CartasParaMeter, abrirAlbumMio } from './MeterEnAlbum'
import { abrirVenta } from './Mostrador'
import { Dibujo, Marcas, Titulo, nombreDeLinea } from './piezas'
import { QR } from './Recibo'

// ── La estantería ──
export function Albumes() {
  const p = usarParte('albumes'); const t = usarTema(); const nav = useNavigation(); const { width } = useWindowDimensions(); const w = (width - 2 * M - 16) / 2; const q = usarAlbumesMios(); const cabe = usarCabeOtro(); const [nuevo, setNuevo] = useState(null)
  if (q.isError && !q.data) return <Fallo reintentar={q.refetch} />
  const A = q.data?.albumes || [], S = q.data?.sitios || []; const crear = (sitio) => cabe() && setNuevo({ sitio })
  return <View style={{ flex: 1 }}><ScrollView {...p} contentContainerStyle={{ paddingBottom: p.abajo, paddingTop: 6 }} refreshControl={<Tirar onRefresh={releer} />}>
    {!q.data ? <Siluetas n={2} alto={220} /> : A.length ? <>
      <View style={{ flexDirection: 'row', alignItems: 'center', paddingHorizontal: M, paddingBottom: 14, gap: 10 }}><Texto color="medio" estilo={{ flex: 1 }}>{cartasTexto(A.reduce((n, x) => n + x.cartas, 0))} en {A.length === 1 ? '1 álbum' : `${A.length} álbumes`}</Texto><Boton texto="Nuevo" icono="plus" onPress={() => crear()} /></View>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 16, rowGap: 22, paddingHorizontal: M }}>{A.map((x) => { const huecos = Math.max(x.paginas, 1) * rejillaDe(x.rejilla).porPagina - x.cartas; return <Toque key={x.id} hunde={0.97} accessibilityLabel={`${x.nombre}, ${cartasTexto(x.cartas)}`} onPress={() => abrirAlbumMio(nav, x.id, { nombre: x.nombre })} estilo={{ width: w, gap: 9 }}><TapaDeTienda x={x} ancho={w} /><View><Texto tipo="titulo" numberOfLines={1}>{x.nombre}</Texto><Texto tipo="chico">{cartasTexto(x.cartas)} · {precioCorto(Math.round(Number(x.valor) || 0))}</Texto><Texto tipo="nota" color="medio" numberOfLines={1}>{[!x.visible && 'No se enseña', huecos > 0 ? `${huecos} ${huecos === 1 ? 'hueco' : 'huecos'}` : 'Sin huecos'].filter(Boolean).join(' · ')}</Texto></View></Toque> })}</View></>
      : <Vacio icono="bookOpen" titulo="Tus álbumes, como los de la mesa" texto="Los llenas con cartas de tu stock. Quien escanee su QR los hojea con tus precios, y al vender una carta su hueco se vacía solo." boton="Crear el primero" onPress={() => crear()} />}
    {q.data && S.length > 0 && <><Titulo x="Lo que ya tienes ordenado" arriba={A.length ? 30 : 6} /><View style={{ marginHorizontal: M, borderRadius: 24, backgroundColor: t.caja, paddingHorizontal: 16 }}>{S.map((s, i) => <View key={s.sitio} style={{ flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 66, borderTopWidth: i ? 1 : 0, borderColor: t.raya }}><Icono nombre="mapPin" tamano={20} color="medio" /><View style={{ flex: 1 }}><Texto tipo="fuerte" numberOfLines={1}>{s.sitio}</Texto><Texto tipo="chico" color="medio">{cartasTexto(s.cartas)}</Texto></View><Toque vibra="toque" accessibilityLabel={`Hacer un álbum de ${s.sitio}`} onPress={() => crear(s.sitio)} estilo={{ height: 42, paddingHorizontal: 16, borderRadius: 21, justifyContent: 'center', backgroundColor: t.cajaAlta }}><Texto tipo="chico" estilo={{ fontFamily: 'Inter_600SemiBold' }}>Hacer álbum</Texto></Toque></View>)}</View></>}
  </ScrollView><AlbumNuevoDeTienda abierta={Boolean(nuevo)} sitio={nuevo?.sitio} cerrar={() => setNuevo(null)} abrir={(id) => abrirAlbumMio(nav, id, { mete: !nuevo?.sitio })} /></View>
}

// ── Un álbum abierto ──
export function AlbumDeStock({ route, navigation }) {
  const { id } = route.params; const t = usarTema(); const a = usarAcento('Tienda'); const s = useSafeAreaInsets(); const { width, height } = useWindowDimensions()
  const q = usarAlbumMio(id); const x = q.data; const { mover, sacar, guardar, borrar } = usarCambiarAlbumMio(id)
  const [i, setI] = useState(0); const [cogida, setCogida] = useState(null); const [mete, setMete] = useState(Boolean(route.params.mete)); const [hueco, setHueco] = useState(null); const [ficha, setFicha] = useState(null); const [que, setQue] = useState(null)
  const P = useMemo(() => new Map((x?.huecos || []).map((h) => [h.posicion, h])), [x]); const paginas = paginasDe(x)
  const m = medidasDe(x?.rejilla, width - 2 * M, height - s.top - s.bottom - 58 - 92 - 26)
  // Quien llega por una carta (desde su ficha del stock o tras meterla) cae en su página.
  const pedido = route.params.hueco; useEffect(() => { if (pedido != null && x) setI(Math.floor(pedido / m.porPagina)) }, [pedido, Boolean(x)])
  useEffect(() => { if (x && i >= paginas) setI(paginas - 1) }, [paginas])
  useLayoutEffect(() => navigation.setOptions({ title: x?.nombre || route.params.nombre || '', headerRight: () => x && <View style={{ flexDirection: 'row' }}><BotonDeCabecera icono="qrcode" nombre="QR y enlace" onPress={() => setQue('qr')} /><BotonDeCabecera icono="moreHorizontal" nombre="Más" onPress={() => setQue('mas')} /></View> }), [x?.nombre, Boolean(x)])
  const llevarA = (de, b) => { setCogida(null); mover(de, b) }
  const { lleva, gesto, estilo } = usarLlevar({ activo: Boolean(x), i, setI, paginas, ...m, ancho: m.PW, hay: (n) => ocupa(P.get(n)), alCoger: () => setCogida(null), alMover: llevarA, alSoltarIgual: setCogida })
  if (q.isError && !x) return <Fallo reintentar={q.refetch} />
  if (!x) return q.isPending ? <Siluetas n={3} alto={180} /> : <Vacio icono="book" titulo="Este álbum ya no está" />
  const c = cuentaDe(x)
  const tocar = (n) => { const h = P.get(n); if (cogida != null) return cogida === n ? setCogida(null) : llevarA(cogida, n); if (ocupa(h)) return setFicha(h); setHueco(n) }
  const siguiente = (n) => { let k = n + 1; while (ocupa(P.get(k))) k++; if (k >= paginas * m.porPagina) return setHueco(null); setHueco(k); setI(Math.floor(k / m.porPagina)) }
  const Bola = ({ icono, nombre, f }) => <Toque accessibilityLabel={nombre} vibra="toque" onPress={f} estilo={{ width: 52, height: 52, borderRadius: 26, alignItems: 'center', justifyContent: 'center', backgroundColor: t.caja }}><Icono nombre={icono} tamano={22} /></Toque>
  const abajo = { flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: M, paddingBottom: s.bottom + 14, paddingTop: 10 }
  return <Seccion value="Tienda"><View style={{ flex: 1 }}>
    <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center' }}><Libro m={m} tapa={x.tapa} paginas={paginas} i={i} setI={(k) => { setI(k); vibrar() }} gesto={gesto} hueco={(n) => <HuecoDeTienda h={P.get(n)} m={m} mio cogida={cogida === n} vacia={lleva === n} mover={cogida != null || lleva != null} color={a.color} onPress={() => tocar(n)} />}>
      {lleva != null && <Animated.View pointerEvents="none" style={[{ position: 'absolute', left: 0, top: 0, width: m.w, zIndex: 9999, boxShadow: '0 16px 30px rgba(0,0,0,.5)', borderRadius: 7 }, estilo]}><Carta carta={P.get(lleva)?.carta || { name: '' }} ancho={m.w} /></Animated.View>}</Libro></View>
    {cogida != null ? <View style={abajo}><Texto tipo="fuerte" estilo={{ flex: 1 }}>Toca dónde va</Texto><Boton texto="Cancelar" suave onPress={() => setCogida(null)} /></View>
      : <View style={abajo}><View style={{ flex: 1 }}><Texto tipo="fuerte">Página {i + 1} de {paginas}</Texto><Texto tipo="chico" color="medio" numberOfLines={1}>{cartasTexto(c.cartas)} · {precioCorto(Math.round(c.valor))}</Texto></View>{HAY_HOJAS && <Bola icono="camera" nombre="Llenar esta página con una foto" f={() => navigation.navigate('HojaDeAlbum', { tienda: { id: x.id, nombre: x.nombre, rejilla: x.rejilla }, pagina: i })} />}<Boton texto="Meter" icono="plus" onPress={() => setMete(true)} /></View>}
    <CartasParaMeter abierta={mete || hueco != null} hueco={mete ? null : hueco} album={x} cerrar={() => { setMete(false); setHueco(null) }} siguiente={siguiente} alMeter={(r) => mete && r?.primera != null && setI(Math.floor(r.primera / m.porPagina))} />
    <DelHueco h={ficha} x={x} cerrar={() => setFicha(null)} vender={(h) => abrirVenta(navigation, [{ ...h, precio: Number(h.precio) || null }])} mover={(h) => { setI(Math.floor(h.posicion / m.porPagina)); setCogida(h.posicion) }} portada={(h) => guardar({ portada: h.id }, 'Es la portada del álbum')} sacar={sacar} />
    <Mas abierta={que === 'mas'} cerrar={() => setQue(null)} ir={setQue} x={x} pagina={() => { if (paginas >= MAX_PAGINAS) return avisar(`Como mucho, ${MAX_PAGINAS} páginas`, 'error'); guardar({ paginas: paginas + 1 }); setTimeout(() => setI(paginas), 60) }} />
    <ElQR abierta={que === 'qr'} cerrar={() => setQue(null)} x={x} />
    <Ordenar abierta={que === 'ordenar'} cerrar={() => setQue(null)} x={x} alAcabar={() => setI(0)} />
    <Editar abierta={que === 'editar'} cerrar={() => setQue(null)} x={x} paginas={paginas} guardar={guardar} borrar={async () => { if (await borrar()) navigation.goBack() }} />
  </View></Seccion>
}
function DelHueco({ h, x, cerrar, vender, mover, portada, sacar }) {
  const [u, setU] = useState(null); if (h && h !== u) setU(h); if (!u) return null
  const ir = (f) => () => { cerrar(); setTimeout(() => f(u), 160) }
  return <Hoja abierta={Boolean(h)} alCerrar={cerrar}><View style={{ gap: 12 }}>
    <View style={{ flexDirection: 'row', gap: 16, paddingHorizontal: M, alignItems: 'center' }}><Dibujo x={u} ancho={96} calidad="high" /><View style={{ flex: 1, gap: 7 }}><Texto tipo="titulo" numberOfLines={2}>{nombreDeLinea(u)}</Texto><Texto tipo="grande">{precioCorto(u.precio)}</Texto><Marcas x={u} /><Texto tipo="chico" color="medio">{textoDeLugar(u.posicion, x.rejilla)}</Texto>{u.reservadas > 0 && <Texto tipo="chico" color="medio">{u.reservadas === 1 ? '1 reservada' : `${u.reservadas} reservadas`}</Texto>}</View></View>
    <View>{[u.unidades > 0 && ['wallet', 'Vender', vender], ['arrowLeftRight', 'Cambiar de hueco', mover], x.portada !== u.id && ['image', 'Poner de portada', portada], ['x', 'Sacar del álbum', sacar]].filter(Boolean).map(([i, y, f]) => <Fila key={y} titulo={y} izquierda={<Icono nombre={i} color="medio" />} onPress={ir(f)} />)}</View>
  </View></Hoja>
}
function Mas({ abierta, cerrar, ir, x, pagina }) {
  const a = (k) => () => { cerrar(); setTimeout(() => (k === 'pagina' ? pagina() : ir(k)), 230) }
  return <Hoja abierta={abierta} alCerrar={cerrar} titulo={x.nombre}><View>{[['listOrdered', 'Ordenar', 'Por número, precio o nombre', 'ordenar'], ['plus', 'Añadir una página', null, 'pagina'], ['edit', 'Editar', 'Nombre, color, tamaño, si se enseña o borrarlo', 'editar']].map(([i, y, z, k]) => <Fila key={k} titulo={y} debajo={z} izquierda={<Icono nombre={i} color="medio" />} onPress={a(k)} />)}</View></Hoja>
}
function ElQR({ abierta, cerrar, x }) {
  const t = usarTema(); const { perfil } = usarSesion(); const u = enlaceDeAlbum(perfil?.username, x.id)
  return <Hoja abierta={abierta} alCerrar={cerrar} pie={<View style={{ flexDirection: 'row', gap: 10 }}><Boton suave texto="Copiar" icono="link" estilo={{ flex: 1 }} onPress={() => Portapapeles.setStringAsync(u).then(() => avisar('Enlace copiado'))} /><Boton texto="Compartir" icono="share" estilo={{ flex: 1 }} onPress={() => compartirTexto(`${x.nombre}: ${u}`)} /></View>}><View style={{ alignItems: 'center', gap: 16, paddingHorizontal: M }}>
    <View style={{ alignItems: 'center', gap: 12, padding: 22, borderRadius: 28, backgroundColor: '#fff' }}><Texto tipo="titulo" color="#0d1b2a" centro numberOfLines={2}>{x.nombre}</Texto><QR texto={enlaceDeAlbum(perfil?.username, x.id, { qr: true })} tamano={210} /><Texto tipo="chico" color="#41535f" centro>Míralo en tu móvil, con los precios al día</Texto></View>
    {x.visible ? <Texto tipo="chico" color="medio" centro>Para pegarlo en el álbum, imprímelo desde el ordenador: Stock, Álbumes, QR y enlace.</Texto> : <View style={{ flexDirection: 'row', gap: 10, alignItems: 'center', padding: 14, borderRadius: 18, backgroundColor: t.caja }}><Icono nombre="eyeOff" color="medio" /><Texto tipo="chico" estilo={{ flex: 1 }}>Este álbum no se enseña: quien lo escanee no lo verá. Cámbialo en Editar.</Texto></View>}
  </View></Hoja>
}
function Ordenar({ abierta, cerrar, x, alAcabar }) {
  const [va, setVa] = useState(false); const V = x.huecos.filter(ocupa)
  const poner = async (k) => { setVa(true); try { const ids = ordenarPara(V.map((h) => ({ ...h, nombre: nombreDeLinea(h) })), k).map((h) => h.id); await meterEn(x.id, ids, { posiciones: ids.map((_, i) => i) }); releer(); vibrar('bien'); alAcabar(); cerrar() } catch (e) { vibrar('mal'); avisar(mensajeDe(e, 'No se ha podido ordenar'), 'error') } setVa(false) }
  return <Hoja abierta={abierta} alCerrar={cerrar} titulo="Ordenar el álbum"><Texto color="medio" estilo={{ paddingHorizontal: M, paddingBottom: 8 }}>Se colocan seguidas desde la primera página y los huecos quedan al final. Hazlo si vas a reordenar también el álbum de verdad.</Texto>{ORDENES_ALBUM.slice(1).map(([k, y]) => <Fila key={k} titulo={y} izquierda={<Icono nombre={{ numero: 'listOrdered', precio: 'tag', nombre: 'alignLeft' }[k]} color="medio" />} onPress={() => !va && V.length > 1 && poner(k)} />)}</Hoja>
}
function Editar({ abierta, cerrar, x, paginas, guardar, borrar }) {
  const t = usarTema(); const [nombre, setNombre] = useState(x.nombre); const [seguro, setSeguro] = useState(false)
  useEffect(() => { if (abierta) { setNombre(x.nombre); setSeguro(false) } }, [abierta])
  const fin = () => { const n = nombre.trim(); if (n && n !== x.nombre) guardar({ nombre: n.slice(0, 80) }); cerrar() }
  // Al cambiar de tamaño las cartas siguen seguidas: hacen falta las páginas que pida la última.
  const forma = (rejilla) => { const ultima = Math.max(-1, ...x.huecos.map((h) => h.posicion)); guardar({ rejilla, paginas: Math.max(paginas, Math.floor(ultima / rejillaDe(rejilla).porPagina) + 1) }) }
  return <Hoja abierta={abierta} alCerrar={fin} titulo="Editar el álbum" pie={<Boton texto="Listo" onPress={fin} />}><View style={{ paddingHorizontal: M, gap: 18 }}><CampoDeNombre valor={nombre} poner={setNombre} /><Tapas puesta={x.tapa} elegir={(tapa) => guardar({ tapa })} /><Formas puesta={x.rejilla} elegir={forma} seccion="Tienda" />
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}><Icono nombre={x.visible ? 'eye' : 'eyeOff'} tamano={23} color="medio" /><View style={{ flex: 1 }}><Texto tipo="fuerte">Se enseña</Texto><Texto tipo="chico" color="medio">En tu escaparate y con su QR</Texto></View><Switch accessibilityLabel="Se enseña" value={Boolean(x.visible)} onValueChange={(visible) => guardar({ visible })} trackColor={{ true: '#0b8a60', false: t.cajaAlta }} thumbColor="#fff" /></View>
    <Boton suave icono="trash" texto={seguro ? '¿Borrarlo? Toca otra vez' : 'Borrar el álbum'} color={seguro ? '#b42828' : undefined} tinta={seguro ? '#fff' : undefined} onPress={() => { if (!seguro) { vibrar('mal'); return setSeguro(true) } cerrar(); borrar() }} />{seguro && <Texto tipo="chico" color="medio" centro>Tus cartas se quedan en el stock.</Texto>}
  </View></Hoja>
}
