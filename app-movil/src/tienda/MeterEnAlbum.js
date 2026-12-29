// METER EN UN ÁLBUM (1746): crear uno, elegir cartas del stock desde el álbum y elegir álbum desde el stock.
import { useEffect, useState } from 'react'
import { TextInput, View } from 'react-native'
import { FlashList } from '../piezas/Lista'
import { useNavigation } from '@react-navigation/native'
import { LETRA, M, usarAcento, usarTema } from '../base/tema'
import { usarYo } from '../base/sesion'
import { avisar } from '../base/avisar'
import { usarRetardo } from '../datos/buscar'
import { CampoDeBuscar } from '../piezas/CampoDeBuscar'
import { Deslizable } from '../piezas/Deslizable'
import { Hoja } from '../piezas/Hoja'
import { Icono } from '../piezas/Icono'
import { Texto } from '../piezas/Texto'
import { Toque, vibrar } from '../piezas/Toque'
import { Trio } from '../piezas/Trio'
import { Boton, Ficha, Siluetas, Vacio } from '../piezas/base'
import { Formas, Tapas } from '../pantallas/Album'
import { ORDENES_ALBUM, cartasTexto, ordenarPara, textoDeLugar } from '../../../js/tienda-albumes-puro.js'
import { crearAlbum, meterEn, meterLasDe, usarAlbumesMios, usarCabeOtro, usarCandidatas } from './albumes-datos'
import { mensajeDe, releer } from './datos'
import { TapaDeTienda, precioCorto } from './LibroDeTienda'
import { Grande, LineaDe } from './piezas'

export const abrirAlbumMio = (nav, id, mas) => nav.navigate('AlbumDeStock', { id, ...mas })
export function CampoDeNombre({ valor, poner, foco }) { const t = usarTema(); return <TextInput value={valor} onChangeText={poner} autoFocus={foco} maxLength={80} placeholder="Charizard, Todo a 5 €…" placeholderTextColor={t.medio} accessibilityLabel="Nombre del álbum" style={{ height: 56, borderRadius: 18, paddingHorizontal: 16, fontSize: 18, fontFamily: LETRA.tituloMedio, color: t.texto, backgroundColor: t.caja }} /> }

// Un álbum nuevo. `sitio`: hecho de lo que se escribió en «Dónde está», con sus cartas ya dentro.
export function AlbumNuevoDeTienda({ abierta, cerrar, sitio, abrir }) {
  const yo = usarYo(); const [nombre, setNombre] = useState(''); const [tapa, setTapa] = useState('azul'); const [rejilla, setRejilla] = useState('3x3'); const [va, setVa] = useState(false)
  useEffect(() => { if (abierta) { setNombre(sitio || ''); setTapa('azul') } }, [abierta, sitio])
  const crear = async () => {
    setVa(true)
    try { const id = await crearAlbum(yo, { nombre, tapa, rejilla }); if (sitio) await meterLasDe(sitio, id).catch((e) => avisar(mensajeDe(e, 'El álbum está, pero no se han podido meter sus cartas'), 'error')); releer(); vibrar('bien'); cerrar(); abrir(id) } catch (e) { vibrar('mal'); avisar(mensajeDe(e, 'No se ha podido crear'), 'error') }
    setVa(false)
  }
  return <Hoja abierta={abierta} alCerrar={cerrar} titulo={sitio ? 'Hacer álbum' : 'Un álbum nuevo'} pie={<Grande texto={va ? 'Creando…' : sitio ? 'Crear con sus cartas' : 'Crear álbum'} desactivado={!nombre.trim() || va} onPress={crear} />}><View style={{ paddingHorizontal: M, gap: 16 }}><CampoDeNombre valor={nombre} poner={setNombre} foco={!sitio} /><Tapas puesta={tapa} elegir={setTapa} /><Formas puesta={rejilla} elegir={setRejilla} seccion="Tienda" /></View></Hoja>
}

const Donde = ({ nueva, poner }) => <Trio opciones={[['no', 'En los huecos libres'], ['si', 'En una página nueva']]} elegida={nueva ? 'si' : 'no'} alElegir={(k) => poner(k === 'si')} estilo={{ marginHorizontal: M }} />
const Orden = ({ orden, poner, primera }) => <Deslizable contentContainerStyle={{ gap: 8, paddingHorizontal: M }}>{ORDENES_ALBUM.map(([k, x]) => <Ficha key={k} texto={k === 'tocadas' && primera ? primera : x} puesta={orden === k} onPress={() => poner(k)} />)}</Deslizable>

// Del stock al álbum abierto. Con `hueco`, la que tocas va a ese y sigue con el siguiente vacío; sin él, varias a la vez.
export function CartasParaMeter({ abierta, cerrar, album, hueco, siguiente, alMeter }) {
  const t = usarTema(); const nav = useNavigation(); const [b, setB] = useState(''); const tb = usarRetardo(b, 250); const [todas, setTodas] = useState(false); const [E, setE] = useState([]); const [orden, setOrden] = useState('tocadas'); const [nueva, setNueva] = useState(false); const [va, setVa] = useState(false)
  useEffect(() => { if (abierta) { setB(''); setE([]) } }, [abierta])
  const q = usarCandidatas(tb.trim(), todas, abierta); const L = (q.data?.pages || []).flatMap((p) => p.filas), total = q.data?.pages[0]?.total || 0; const uno = hueco != null
  const meter = async (F, o) => { setVa(true); try { const r = await meterEn(album.id, F.map((x) => x.id), o); vibrar('bien'); releer(); alMeter(r); return true } catch (e) { vibrar('mal'); avisar(mensajeDe(e, 'No se han podido meter'), 'error'); return false } finally { setVa(false) } }
  const tocar = async (x) => { if (va) return; if (!uno) { vibrar(); return setE((y) => (y.some((z) => z.id === x.id) ? y.filter((z) => z.id !== x.id) : [...y, x])) } if (await meter([x], { posiciones: [hueco] })) siguiente(hueco) }
  const varias = async () => { if (await meter(ordenarPara(E, orden), { nueva })) { avisar(E.length === 1 ? 'Dentro' : `${E.length} dentro`); cerrar() } }
  const suma = E.reduce((a, x) => a + (Number(x.precio) || 0) * x.unidades, 0)
  return <Hoja lista abierta={abierta} alCerrar={cerrar} titulo={uno && album ? textoDeLugar(hueco, album.rejilla) : 'Meter cartas de tu stock'} pie={!uno && E.length > 0 && <View style={{ gap: 12, marginHorizontal: -M }}><Orden orden={orden} poner={setOrden} /><Donde nueva={nueva} poner={setNueva} /><Grande texto={va ? 'Metiendo…' : `Meter ${E.length === 1 ? 'la carta' : `las ${E.length}`} · ${precioCorto(Math.round(suma))}`} desactivado={va} onPress={varias} estilo={{ marginHorizontal: M }} /></View>}>
    <CampoDeBuscar valor={b} alCambiar={setB} pista="Nombre, número o dónde está" />
    <View style={{ flexDirection: 'row', alignItems: 'center', paddingHorizontal: M, paddingTop: 10, paddingBottom: 6, gap: 10 }}><Trio opciones={[['no', 'Sin álbum'], ['si', 'Todas']]} elegida={todas ? 'si' : 'no'} alElegir={(k) => setTodas(k === 'si')} estilo={{ flex: 1 }} />{!uno && L.length > 0 && <Toque vibra="toque" onPress={() => setE(E.length >= L.length ? [] : L)} estilo={{ height: 38, paddingHorizontal: 14, borderRadius: 19, justifyContent: 'center', backgroundColor: t.caja }}><Texto tipo="chico" estilo={{ fontFamily: 'Inter_600SemiBold' }}>{E.length >= L.length ? 'Ninguna' : `Las ${L.length}`}</Texto></Toque>}</View>
    <FlashList data={L} extraData={E} keyExtractor={(x) => x.id} keyboardShouldPersistTaps="handled" keyboardDismissMode="on-drag" contentContainerStyle={{ paddingBottom: 20 }} onEndReached={() => q.hasNextPage && !q.isFetchingNextPage && q.fetchNextPage()} onEndReachedThreshold={0.6}
      ListEmptyComponent={q.isPending ? <Siluetas n={5} /> : <Vacio icono={b ? 'search' : 'package'} titulo={b ? 'Ninguna así en tu stock' : todas ? 'Tu stock está vacío' : 'Todas están ya en un álbum'} {...(!b && todas && { boton: 'Pasar cartas', onPress: () => { cerrar(); setTimeout(() => nav.navigate('EntrarStock'), 160) } })} />}
      renderItem={({ item: x }) => <LineaDe x={x} elige={!uno} puesta={E.some((y) => y.id === x.id)} onPress={() => tocar(x)} debajo={x.album ? `En ${x.album}` : x.ubicacion} derecha={<View style={{ alignItems: 'flex-end' }}><Texto tipo="titulo">{precioCorto(x.precio)}</Texto>{x.unidades > 1 && <Texto tipo="nota" color="medio">×{x.unidades}</Texto>}</View>} />} /></Hoja>
}

// Del stock, lo elegido, a un álbum. El sellado y lo que ya no tiene copias se quedan fuera.
export function AUnAlbum({ filas, cerrar, alAcabar }) {
  const yo = usarYo(); const t = usarTema(); const a = usarAcento(); const nav = useNavigation(); const abierta = Boolean(filas); const q = usarAlbumesMios(abierta); const cabe = usarCabeOtro(); const A = q.data?.albumes || []
  const [cual, setCual] = useState(null); const [nombre, setNombre] = useState(''); const [orden, setOrden] = useState('tocadas'); const [nueva, setNueva] = useState(false); const [va, setVa] = useState(false); const [F, setF] = useState([])
  useEffect(() => { if (filas) { setF(filas.filter((x) => x.card_id && x.unidades > 0)); setCual(null); setNombre(''); setNueva(false) } }, [filas])
  const elegido = cual ?? (q.data ? A[0]?.id || 'nuevo' : null)
  const meter = async () => {
    setVa(true)
    try { const id = elegido === 'nuevo' ? await crearAlbum(yo, { nombre }) : elegido; const r = await meterEn(id, ordenarPara(F, orden).map((x) => x.id), { nueva: elegido !== 'nuevo' && nueva }); releer(); vibrar('bien'); cerrar(); alAcabar?.(); avisar(F.length === 1 ? 'En su álbum' : `${F.length} en su álbum`, 'success', { texto: 'Verlo', hacer: () => abrirAlbumMio(nav, id, { hueco: r.primera }) }) } catch (e) { vibrar('mal'); avisar(mensajeDe(e, 'No se han podido meter'), 'error') }
    setVa(false)
  }
  const Una = ({ id, x, y, dibujo }) => { const si = elegido === id; return <Toque vibra="toque" accessibilityRole="radio" accessibilityState={{ checked: si }} onPress={() => (id !== 'nuevo' || cabe()) && setCual(id)} estilo={{ flexDirection: 'row', alignItems: 'center', gap: 14, padding: 10, borderRadius: 20, borderWidth: 2, borderColor: si ? a.color : 'transparent', backgroundColor: t.caja }}>{dibujo}<View style={{ flex: 1 }}><Texto tipo="fuerte" numberOfLines={1}>{x}</Texto>{!!y && <Texto tipo="chico" color="medio">{y}</Texto>}</View>{si && <Icono nombre="check" color={a.color} />}</Toque> }
  if (abierta && filas.length && !filas.some((x) => x.card_id && x.unidades > 0)) return <Hoja abierta alCerrar={cerrar} titulo="Eso no va en un álbum" pie={<Boton texto="Vale" onPress={cerrar} />}><Texto color="medio" estilo={{ paddingHorizontal: M }}>A un álbum van cartas con alguna copia, no sellado.</Texto></Hoja>
  return <Hoja abierta={abierta} alCerrar={cerrar} titulo={F.length === 1 ? '¿En qué álbum?' : `${F.length} cartas, ¿en qué álbum?`} pie={<Grande texto={va ? 'Metiendo…' : elegido === 'nuevo' ? 'Crear y meter' : `Meter ${F.length === 1 ? 'la carta' : `las ${F.length}`}`} desactivado={va || !elegido || (elegido === 'nuevo' && !nombre.trim())} onPress={meter} />}><View style={{ gap: 14 }}>
    <View style={{ paddingHorizontal: M, gap: 8 }}>{q.isPending && abierta ? <Siluetas n={2} /> : <>{A.map((x) => <Una key={x.id} id={x.id} x={x.nombre} y={cartasTexto(x.cartas)} dibujo={<TapaDeTienda x={x} ancho={40} />} />)}<Una id="nuevo" x="Un álbum nuevo" dibujo={<View style={{ width: 40, height: 50, borderRadius: 8, alignItems: 'center', justifyContent: 'center', backgroundColor: t.cajaAlta }}><Icono nombre="plus" /></View>} /></>}{elegido === 'nuevo' && q.data && <CampoDeNombre valor={nombre} poner={setNombre} />}</View>
    {F.length > 1 && <Orden orden={orden} poner={setOrden} primera="Como salen en la lista" />}{elegido !== 'nuevo' && <Donde nueva={nueva} poner={setNueva} />}
  </View></Hoja>
}
