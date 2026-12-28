// UN PRODUCTO SELLADO: lo que vale en cada idioma, los que tienes y lo que pagaste, qué lleva dentro y en qué viene.
import { useLayoutEffect, useState } from 'react'
import { ScrollView, Share, View, useWindowDimensions } from 'react-native'
import { Image } from 'expo-image'
import { useQuery } from '@tanstack/react-query'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { avisar } from '../base/avisar'
import { WEB } from '../base/arranque'
import { lanzar } from '../base/datos'
import { usarYo } from '../base/sesion'
import { supabase } from '../base/supabase'
import { M, Seccion, usarTema } from '../base/tema'
import { FotoProducto, fondoDeFoto } from '../piezas/FotoProducto'
import { usarPonerSellado, usarSellado } from '../datos/sellado'
import { BotonDeCabecera } from '../navegacion'
import { Bandera } from '../piezas/Bandera'
import { PreciosPorIdioma, abrirFuera } from '../piezas/DeLaCarta'
import { CampoDePrecio, E } from '../piezas/dinero'
import { Grafica } from '../piezas/Grafica'
import { Hoja } from '../piezas/Hoja'
import { Icono } from '../piezas/Icono'
import { Texto } from '../piezas/Texto'
import { Toque, vibrar } from '../piezas/Toque'
import { Boton, Fallo, Fila, Siluetas, Tramo, Vacio } from '../piezas/base'
import { idiomaDe } from '../../../js/cardmarket.js'
import { productosPorIds } from '../../../js/productos-valor.js'
import { cuentaDelPack, enlaceCardmarketDeProducto, enlaceTcgplayerDeProducto, esPreventa, idiomasDeProducto, nombreDeIdioma, nombreDeTipo, pagadoDeLineas, precioDeProducto, preciosPorIdioma, relacionConPvp, rutaDeProducto, tipoDeProducto } from '../../../js/productos.js'

const Miniatura = ({ src, n }) => <View style={{ width: 54, height: 54, borderRadius: 14, padding: 5, backgroundColor: fondoDeFoto(usarTema()) }}>{!!src && <Image source={src} style={{ flex: 1 }} contentFit="contain" cachePolicy="memory-disk" />}{n > 1 && <View style={{ position: 'absolute', right: -5, top: -5, minWidth: 24, height: 22, paddingHorizontal: 5, borderRadius: 11, alignItems: 'center', justifyContent: 'center', backgroundColor: '#e4b44a' }}><Texto tipo="nota" color="#08131c" estilo={{ fontFamily: 'Inter_700Bold' }}>×{n}</Texto></View>}</View>
const Paso = ({ icono, nombre, onPress }) => <Toque accessibilityLabel={nombre} vibra="toque" hunde={0.85} onPress={onPress} estilo={{ width: 44, height: 44, alignItems: 'center', justifyContent: 'center' }}><Icono nombre={icono} tamano={19} color="medio" /></Toque>

export default function Producto({ route, navigation }) {
  const id = Number(route.params.id || route.params.producto?.id); const t = usarTema(); const s = useSafeAreaInsets(); const { width } = useWindowDimensions(); const yo = usarYo(); const [elige, setElige] = useState(false)
  const q = useQuery({ queryKey: ['producto', id], staleTime: 36e5, queryFn: async () => lanzar(await supabase.from('tcg_products').select('*').eq('id', id).maybeSingle()) }); const f = q.data || route.params.producto || {}
  const dentro = useQuery({ queryKey: ['producto-dentro', id], staleTime: 36e5, queryFn: async () => {
    const [a, b] = await Promise.all([supabase.from('tcg_product_contenido').select('*').eq('product_id', id).order('cantidad', { ascending: false }).limit(60), supabase.from('tcg_product_contenido').select('*').eq('contenido_tipo', 'product').eq('contenido_id', id).limit(60)])
    const D = a.data || [], V = b.data || []; const F = await productosPorIds([...D.filter((x) => x.contenido_tipo === 'product').map((x) => Number(x.contenido_id)), ...V.map((x) => Number(x.product_id))]).catch(() => new Map())
    return { D, V: V.map((x) => ({ ...x, p: F.get(Number(x.product_id)) })).filter((x) => x.p), F } } })
  const historia = useQuery({ queryKey: ['producto-historia', id], staleTime: 36e5, retry: false, queryFn: async () => { const r = await supabase.from('tcg_product_history').select('*').eq('product_id', id).order('dia').limit(400); return r.error ? [] : r.data } })
  const puntos = (historia.data || []).map((x) => ({ dia: x.dia, valor: Number(x.cm_low ?? x.cm_low_en) || 0 })).filter((x) => x.valor > 0).slice(-180)
  const mios = (usarSellado().data || []).filter((x) => x.product_id === id); const poner = usarPonerSellado()
  const p = precioDeProducto(f), I = preciosPorIdioma(f), idiomas = idiomasDeProducto(f), cm = enlaceCardmarketDeProducto(f), tp = enlaceTcgplayerDeProducto(f), pvp = relacionConPvp(p?.valor, f.pvp_eur), cuenta = dentro.data?.D.length ? cuentaDelPack(p?.valor, dentro.data.D) : null, gasto = pagadoDeLineas(f, mios)
  useLayoutEffect(() => navigation.setOptions({ title: '', headerRight: () => <BotonDeCabecera icono="share" nombre="Compartir" onPress={() => Share.share({ message: `${f.name}\n${WEB}${rutaDeProducto({ id })}` })} /> }), [f.name])
  const anadir = () => { if (!yo) return navigation.navigate('Entrar'); if (idiomas.length === 1) return meter(idiomas[0]); setElige(true) }
  const meter = (i) => { setElige(false); vibrar('bien'); poner.mutate({ product_id: id, idioma: i, cantidad: (mios.find((x) => x.idioma === i)?.cantidad || 0) + 1 }); avisar('En tu colección') }
  if (!f.name) return q.isPending ? <Siluetas n={3} alto={160} /> : q.isError ? <Fallo reintentar={q.refetch} /> : <Vacio icono="package" titulo="Ese producto ya no está" />
  return <Seccion value="Colección"><View style={{ flex: 1 }}>
    <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={{ paddingBottom: s.bottom + 110 }}>
      <FotoProducto src={f.image} estilo={{ marginHorizontal: M, height: width * 0.72, borderRadius: 28, padding: 22 }} />
      <View style={{ paddingHorizontal: M, paddingTop: 16, gap: 5 }}><Texto tipo="grande">{f.name}</Texto><Texto color="medio">{[nombreDeTipo(f.tipo), f.release_date && `${esPreventa(f) ? 'Sale' : 'Salió'} el ${new Date(`${f.release_date}T12:00`).toLocaleDateString('es-ES', { day: 'numeric', month: 'long', year: 'numeric' })}`].filter(Boolean).join(' · ')}</Texto></View>
      <View style={{ marginHorizontal: M, marginTop: 16, borderRadius: 26, overflow: 'hidden', backgroundColor: t.caja }}>
        <View style={{ paddingHorizontal: 18, paddingTop: 16 }}><Texto tipo="chico" color="medio">{p ? `El más barato en ${p.donde}` : 'En Cardmarket'}</Texto><Texto tipo="cifra">{p ? E(p.valor) : 'Sin precio'}</Texto>{f.cm_avg30 > 0 && <Texto tipo="chico" color="medio">Media de 30 días: {E(f.cm_avg30)}</Texto>}{f.pvp_eur != null && <Texto tipo="chico" color="medio">PVP {E(f.pvp_eur)}{pvp ? ` · ${pvp.texto}` : ''}</Texto>}</View>
        {puntos.length > 2 && <View style={{ marginTop: 8 }}><Grafica puntos={puntos} suelo={0.16} ancho={width - 2 * M} alto={90} color={puntos.at(-1).valor >= puntos[0].valor ? t.bien : t.mal} /></View>}
        <PreciosPorIdioma L={(I.length ? I : idiomas.map((id) => ({ id, valor: null }))).map((x) => [x.id, x.valor, cm && `${cm}${idiomaDe(x.id).cm ? `&language=${idiomaDe(x.id).cm}` : ''}`])} puesta={p?.idioma} />
      </View>
      {tp && <View style={{ flexDirection: 'row', marginHorizontal: M, marginTop: 10 }}><Boton suave ancho icono="externalLink" texto="TCGplayer" onPress={() => abrirFuera(tp)} estilo={{ flex: 1 }} /></View>}
      {mios.length > 0 && <><Tramo titulo="Los tuyos" />{mios.map((x) => <View key={x.idioma} style={{ flexDirection: 'row', alignItems: 'center', gap: 12, marginHorizontal: M, marginBottom: 10, borderRadius: 22, paddingLeft: 16, paddingRight: 6, minHeight: 64, backgroundColor: t.caja }}><Bandera idioma={x.idioma} ancho={30} /><View style={{ flex: 1, flexDirection: 'row', alignItems: 'center', gap: 8 }}><Texto tipo="chico" color="medio">Pagaste</Texto><CampoDePrecio nombre={`Lo que pagaste por el de ${nombreDeIdioma(x.idioma).toLowerCase()}`} valor={x.pagado == null ? null : Number(x.pagado)} alAcabar={(v) => { if ((v ?? null) !== (x.pagado == null ? null : Number(x.pagado))) poner.mutate({ product_id: id, idioma: x.idioma, pagado: v ?? null }) }} /></View><Paso icono={x.cantidad > 1 ? 'minus' : 'trash'} nombre="Quitar uno" onPress={() => poner.mutate({ product_id: id, idioma: x.idioma, cantidad: x.cantidad - 1 })} /><Texto tipo="titulo" estilo={{ minWidth: 22, textAlign: 'center' }}>{x.cantidad}</Texto><Paso icono="plus" nombre="Uno más" onPress={() => poner.mutate({ product_id: id, idioma: x.idioma, cantidad: x.cantidad + 1 })} /></View>)}
        {gasto?.vale != null && gasto.pagado > 0 && <Texto tipo="chico" centro color={gasto.vale >= gasto.pagado ? 'bien' : 'mal'}>{gasto.vale >= gasto.pagado ? '▲' : '▼'} {E(Math.abs(gasto.vale - gasto.pagado))} desde que lo compraste</Texto>}</>}
      {dentro.data?.D.length > 0 && <><Tramo titulo="Qué lleva dentro" />{dentro.data.D.map((x, i) => { const h = x.contenido_tipo === 'product' ? dentro.data.F.get(Number(x.contenido_id)) : null, v = x.cm_lowest ?? x.tp_market; return <Fila key={i} izquierda={<Miniatura src={x.image || h?.image} n={x.cantidad} />} titulo={x.nombre} lineas={2} debajo={x.contenido_tipo === 'card' ? 'Carta' : nombreDeTipo(h?.tipo || tipoDeProducto(x.nombre))} derecha={v != null ? <Texto tipo="fuerte">{E(v)}</Texto> : null} onPress={h ? () => navigation.push('Producto', { producto: h }) : undefined} /> })}
        {cuenta && <View style={{ margin: M, padding: 18, borderRadius: 22, gap: 4, backgroundColor: t.caja }}><View style={{ flexDirection: 'row' }}><Texto estilo={{ flex: 1 }}>Todo suelto</Texto><Texto tipo="fuerte">{E(cuenta.suelto)}</Texto></View><View style={{ flexDirection: 'row' }}><Texto estilo={{ flex: 1 }}>Así, junto</Texto><Texto tipo="fuerte">{E(cuenta.pack)}</Texto></View><Texto tipo="chico" color={cuenta.veredicto === 'mejor' ? 'bien' : cuenta.veredicto === 'peor' ? 'mal' : 'medio'}>{cuenta.veredicto === 'mejor' ? `Junto te ahorras ${E(cuenta.diferencia)}` : cuenta.veredicto === 'peor' ? `Suelto te ahorras ${E(-cuenta.diferencia)}` : cuenta.veredicto === 'igual' ? 'Sale igual' : 'Falta el precio de algo de dentro'}</Texto></View>}</>}
      {dentro.data?.V.length > 0 && <><Tramo titulo="Viene en" />{dentro.data.V.slice(0, 8).map((x) => <Fila key={x.product_id} izquierda={<Miniatura src={x.p.image} n={x.cantidad} />} titulo={x.p.name} lineas={2} debajo={nombreDeTipo(x.p.tipo)} derecha={precioDeProducto(x.p) ? <Texto tipo="fuerte">{E(precioDeProducto(x.p).valor)}</Texto> : null} onPress={() => navigation.push('Producto', { producto: x.p })} />)}</>}
    </ScrollView>
    <View style={{ position: 'absolute', left: 0, right: 0, bottom: 0, paddingHorizontal: M, paddingTop: 12, paddingBottom: s.bottom + 12, backgroundColor: t.fondo }}><Boton ancho icono="plus" vibra="golpe" texto={mios.length ? 'Añadir otro' : 'Lo tengo'} onPress={anadir} estilo={{ minHeight: 54, borderRadius: 27 }} /></View>
    <Hoja abierta={elige} alCerrar={() => setElige(false)} titulo="¿En qué idioma?"><View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 10, paddingHorizontal: M, paddingBottom: 10 }}>{idiomas.map((i) => { const v = I.find((x) => x.id === i)?.valor; return <Toque key={i} vibra="golpe" accessibilityLabel={nombreDeIdioma(i)} onPress={() => meter(i)} estilo={{ width: (width - 2 * M - 20) / 3, height: 92, borderRadius: 22, alignItems: 'center', justifyContent: 'center', gap: 8, backgroundColor: t.caja }}><Bandera idioma={i} ancho={36} /><Texto tipo="chico" color="medio">{v ? E(v) : nombreDeIdioma(i)}</Texto></Toque> })}</View></Hoja>
  </View></Seccion>
}
