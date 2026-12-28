// Las piezas del modo tienda: la línea de stock, su dibujo, sus marcas y los botones grandes.
import { idiomasDeProducto, nombreDeIdioma } from '../../../js/productos.js'
import { useState } from 'react'
import { TextInput, View } from 'react-native'
import { LETRA, M, usarAcento, usarTema } from '../base/tema'
import { FotoProducto } from '../piezas/FotoProducto'
import { Bandera } from '../piezas/Bandera'
import { Carta } from '../piezas/Carta'
import { Icono } from '../piezas/Icono'
import { Texto } from '../piezas/Texto'
import { Toque } from '../piezas/Toque'
import { nombreDeCarta, nombreDeSet } from '../../../js/catalogo-series.js'
import { euros } from '../../../js/cardmarket.js'
import { Version } from '../piezas/Senas'
import { CampoDePrecio, Chapa, E, Segmento, num } from '../piezas/dinero'
export { CampoDePrecio, Chapa, E, Segmento, num }

export const VERDE = '#34d399', ORO = '#e4b44a', AZUL = '#7cbae4', ROSA = '#f16da4', ROJO = '#f87171'
export const nombreDeLinea = (x) => x.nombre || (x.carta ? nombreDeCarta(x.carta) : x.producto?.name) || 'Producto'
export const setDeLinea = (x) => (x.product_id ? 'Sellado' : [nombreDeSet(x.carta?.tcg_sets || {}), x.numero || x.carta?.local_id].filter(Boolean).join(' · '))

// En qué idioma está un sellado: las banderas de los que existen, a un toque.
export function IdiomaDeSellado({ producto, idioma, poner }) {
  const t = usarTema(); const a = usarAcento(); const L = idiomasDeProducto(producto || {}); if (L.length < 2) return null
  return <View style={{ flexDirection: 'row', gap: 8, paddingHorizontal: M }}>{L.map((i) => <Toque key={i} vibra="toque" accessibilityLabel={nombreDeIdioma(i)} accessibilityState={{ selected: i === idioma }} onPress={() => poner(i)} estilo={{ flex: 1, height: 52, borderRadius: 18, alignItems: 'center', justifyContent: 'center', borderWidth: 2, borderColor: i === idioma ? a.color : 'transparent', backgroundColor: i === idioma ? `${a.color}26` : t.caja }}><Bandera idioma={i} ancho={30} /></Toque>)}</View>
}
export const Marcas = ({ x, sinVersion }) => <View style={{ flexDirection: 'row', alignItems: 'center', gap: 7, flexShrink: 1 }}><Bandera idioma={x.idioma} ancho={22} />{x.product_id ? <Texto tipo="nota" color="medio">Sellado</Texto> : <Chapa estado={x.estado} gradeo={x.gradeo} />}{!sinVersion && x.variante && x.variante !== 'normal' && !x.product_id && <Version id={x.variante} />}</View>
export function Dibujo({ x, ancho, calidad }) {
  return x.carta ? <Carta carta={x.carta} ancho={ancho} calidad={calidad} /> : <FotoProducto src={x.producto?.image} estilo={{ width: ancho, height: ancho / 0.716, borderRadius: Math.max(5, ancho * 0.06), padding: ancho * 0.05 }} />
}
export function LineaDe({ x, caja, derecha, onPress, onLongPress, puesta, elige, debajo }) {
  const t = usarTema(); const a = usarAcento()
  return <Toque ref={caja} hunde={0.985} onPress={onPress} onLongPress={onLongPress} disabled={!onPress} {...(elige && { accessibilityRole: 'checkbox' })} accessibilityState={elige ? { checked: Boolean(puesta) } : { selected: Boolean(puesta) }} estilo={{ flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 76, paddingVertical: 8, marginHorizontal: M, borderBottomWidth: 1, borderColor: t.raya, opacity: x.unidades === 0 ? 0.55 : 1 }}>
    {elige && <View style={{ width: 28, height: 28, borderRadius: 14, alignItems: 'center', justifyContent: 'center', borderWidth: puesta ? 0 : 2, borderColor: t.tenue, backgroundColor: puesta ? a.color : 'transparent' }}>{puesta && <Icono nombre="check" tamano={17} color={a.tinta} />}</View>}
    <View><Dibujo x={x} ancho={44} />{puesta && <View style={{ position: 'absolute', inset: 0, borderRadius: 5, borderWidth: 2, borderColor: a.color }} />}</View>
    <View style={{ flex: 1, gap: 5 }}><Texto tipo="fuerte" numberOfLines={1}>{nombreDeLinea(x)}</Texto><View style={{ flexDirection: 'row', alignItems: 'center', gap: 7 }}>{(x.idioma || x.estado || x.gradeo || x.product_id) && <Marcas x={x} />}{!!debajo && <Texto tipo="nota" color="medio" numberOfLines={1} estilo={{ flexShrink: 1 }}>{debajo}</Texto>}</View></View>{derecha}
  </Toque>
}
export function Grande({ texto, icono, onPress, desactivado, color, tinta, suave, estilo, vibra = 'golpe' }) {
  const a = usarAcento(); const t = usarTema(); const c = suave ? t.texto : tinta || (color ? '#08131c' : a.tinta)
  return <Toque onPress={onPress} vibra={vibra} disabled={desactivado} accessibilityLabel={texto} estilo={[{ height: 56, borderRadius: 28, paddingHorizontal: 22, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 10, backgroundColor: suave ? t.caja : color || a.color, opacity: desactivado ? 0.4 : 1 }, estilo]}>{icono && <Icono nombre={icono} tamano={21} color={c} />}<Texto tipo="boton" color={c} estilo={{ fontSize: 17 }} numberOfLines={1}>{texto}</Texto></Toque>
}
export const Bola = ({ icono, nombre, onPress, n, fondo, color, tamano = 46, estilo }) => { const t = usarTema(); return <Toque accessibilityLabel={nombre} vibra="toque" hunde={0.88} onPress={onPress} estilo={[{ width: tamano, height: tamano, borderRadius: tamano / 2, alignItems: 'center', justifyContent: 'center', backgroundColor: fondo || t.caja }, estilo]}><Icono nombre={icono} tamano={Math.round(tamano * 0.46)} color={color || t.texto} />{n > 0 && <View style={{ position: 'absolute', top: -3, right: -3, minWidth: 19, height: 19, paddingHorizontal: 5, borderRadius: 10, backgroundColor: '#e5484d', alignItems: 'center', justifyContent: 'center' }}><Texto tipo="nota" color="#fff" estilo={{ fontSize: 11, lineHeight: 14 }}>{n}</Texto></View>}</Toque> }

export const Titulo = ({ x, onPress, arriba = 24 }) => <Toque disabled={!onPress} hunde={0.985} onPress={onPress} estilo={{ flexDirection: 'row', alignItems: 'center', gap: 5, marginTop: arriba, marginBottom: 10, paddingHorizontal: M }}><Texto tipo="titulo">{x}</Texto>{onPress && <Icono nombre="chevronRight" tamano={18} color="medio" />}</Toque>
export const hora = (iso) => new Date(iso).toLocaleTimeString('es-ES', { hour: '2-digit', minute: '2-digit' })
export const dia = (iso) => { const d = new Date(iso), h = new Date(); const n = Math.round((new Date(h.getFullYear(), h.getMonth(), h.getDate()) - new Date(d.getFullYear(), d.getMonth(), d.getDate())) / 864e5); return n === 0 ? 'Hoy' : n === 1 ? 'Ayer' : n === -1 ? 'Mañana' : d.toLocaleDateString('es-ES', { weekday: 'short', day: 'numeric', month: 'short' }) }
export const PAGO = { efectivo: ['banknote', 'Efectivo', VERDE], tarjeta: ['wallet', 'Tarjeta', ORO], bizum: ['smartphone', 'Bizum', AZUL], paypal: ['send', 'PayPal', '#9d7bf5'], otro: ['moreHorizontal', 'Otro', '#94adb8'], cambio: ['arrowLeftRight', 'En cartas', ROSA], sin: ['helpCircle', 'Sin decir', '#94adb8'] }
