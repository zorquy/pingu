// EL ÁLBUM DE UNA TIENDA ABIERTO (1746): la hoja con sus huecos, igual para quien lo monta y para quien lo mira. Quien lo
// usa pone lo que hace cada hueco; aquí, las medidas, el libro y las chapas de encima de la carta.
import { View } from 'react-native'
import { Hojear } from '../piezas/Hojear'
import { Carta, PROPORCION } from '../piezas/Carta'
import { Icono } from '../piezas/Icono'
import { Texto } from '../piezas/Texto'
import { Toque } from '../piezas/Toque'
import { TAPA, Tapa } from '../pantallas/Album'
import { rejillaDe } from '../../../js/mi-coleccion/album-forma.js'
import { lugarDe, textoDeVendida } from '../../../js/tienda-albumes-puro.js'
import { E, ROSA, nombreDeLinea } from './piezas'

// En un hueco, los céntimos solo si los hay.
export const precioCorto = (n) => (n == null ? 'Sin precio' : Number.isInteger(Number(n)) ? `${Number(n).toLocaleString('es-ES')} €` : E(Number(n)))

export function medidasDe(rejilla, ancho, alto) {
  const { columnas, filas, porPagina } = rejillaDe(rejilla)
  const w = Math.floor(Math.min((ancho - 28 - 8 * (columnas - 1)) / columnas, ((alto - 28 - 8 * (filas - 1)) / filas) * PROPORCION)), h = w / PROPORCION
  return { columnas, filas, porPagina, w, h, PW: w * columnas + 8 * (columnas - 1) + 28, PH: Math.ceil(h * filas + 8 * (filas - 1) + 28) }
}
// `hueco(n)` pinta el hueco n del álbum.
export function Libro({ m, tapa, paginas, i, setI, gesto, hueco, children }) {
  return <View style={{ width: m.PW, height: m.PH }}>
    <Hojear n={paginas} i={i} alCambiar={setI} ancho={m.PW} alto={m.PH} junto={gesto} estilo={{ flex: 1 }} hoja={(p) => <View style={{ width: m.PW, height: m.PH, padding: 11, borderRadius: 20, overflow: 'hidden', backgroundColor: '#5b6b78', borderWidth: 3, borderColor: (TAPA[tapa] || TAPA.azul)[0] }}><View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>{Array.from({ length: m.porPagina }, (_, k) => <View key={k} style={{ width: m.w, height: m.h }}>{hueco(p * m.porPagina + k)}</View>)}</View></View>} />
    {children}
  </View>
}
const Fondo = { width: '100%', height: '100%', borderRadius: 7, backgroundColor: 'rgba(8,16,24,.32)', alignItems: 'center', justifyContent: 'center' }
const Chapita = ({ x, w, fondo = 'rgba(5,9,13,.88)', color = '#fff', estilo }) => <View style={[{ position: 'absolute', alignSelf: 'center', maxWidth: '96%', paddingHorizontal: w < 84 ? 5 : 8, height: w < 84 ? 18 : 23, borderRadius: 12, justifyContent: 'center', backgroundColor: fondo }, estilo]}><Texto tipo="nota" color={color} numberOfLines={1} maxFontSizeMultiplier={1.1} estilo={{ fontFamily: 'Inter_700Bold', fontSize: w < 84 ? 10.5 : 12.5, lineHeight: w < 84 ? 14 : 17 }}>{x}</Texto></View>
// Un hueco. `h` nulo: vacío. `vendida`: lo que había, dicho en su sitio, que es por lo que la tienda sabe qué falta.
export function HuecoDeTienda({ h, m, mio, sinPrecio, cogida, vacia, mover, color, onPress }) {
  const w = m.w
  if (!h || vacia) return mio ? <Toque hunde={0.96} onPress={onPress} disabled={!onPress} accessibilityLabel="Hueco vacío" estilo={Fondo}><Icono nombre={mover ? 'arrowDown' : 'plus'} tamano={w < 84 ? 20 : 24} color="rgba(255,255,255,.55)" /></Toque> : <View style={Fondo} />
  const nombre = nombreDeLinea(h), vendida = mio ? !(h.unidades > 0 || h.reservadas > 0) : h.pasa === 'vendida', reservada = !vendida && (mio ? !(h.unidades > 0) : h.pasa === 'reservada')
  if (vendida) return <Toque hunde={0.96} onPress={onPress} disabled={!onPress} accessibilityLabel={`${nombre}, vendida`} estilo={[Fondo, { padding: 4, gap: 2, borderWidth: 1.5, borderStyle: 'dashed', borderColor: 'rgba(255,255,255,.4)' }]}><Texto tipo="nota" color="#fff" centro estilo={{ fontFamily: 'Inter_700Bold' }} maxFontSizeMultiplier={1.1}>{!mio || h.vendida ? 'Vendida' : 'Vacío'}</Texto><Texto tipo="nota" color="rgba(255,255,255,.86)" centro numberOfLines={2} maxFontSizeMultiplier={1.1} estilo={{ fontSize: 11, lineHeight: 14 }}>{nombre}</Texto>{mio && w >= 84 && <Texto tipo="nota" color="rgba(255,255,255,.7)" centro numberOfLines={1} maxFontSizeMultiplier={1.1} estilo={{ fontSize: 11, lineHeight: 14 }}>{textoDeVendida(h.vendida, precioCorto)}</Texto>}</Toque>
  const etiqueta = reservada ? 'Reservada' : mio && !h.visible ? 'Oculta' : sinPrecio ? null : precioCorto(h.precio)
  return <Toque hunde={0.96} onPress={onPress} disabled={!onPress} accessibilityLabel={[nombre, etiqueta, h.de_tu_lista && 'la buscas'].filter(Boolean).join(', ')} estilo={[Fondo, (cogida || h.de_tu_lista) && { borderWidth: 3, borderColor: cogida ? color : ROSA }]}>
    <Carta carta={h.carta} ancho={cogida || h.de_tu_lista ? w - 6 : w} apagada={reservada || (mio && !h.visible)} />
    {etiqueta && <Chapita x={etiqueta} w={w} fondo={h.precio_antes != null && !reservada ? '#c5434d' : undefined} estilo={{ bottom: 5 }} />}
    {h.unidades > 1 && <Chapita x={`×${h.unidades}`} w={w} estilo={{ top: 5, right: 4 }} />}
    {h.gradeo && w >= 84 ? <Chapita x={h.gradeo} w={w} fondo="#c8102e" estilo={{ top: 5, left: 4 }} /> : null}
  </Toque>
}
// La página en pequeño, con el hueco señalado: se encuentra más rápido que leyendo «fila 2».
export function PaginaPequena({ posicion, rejilla, color = '#e4b44a', alto = 62 }) {
  const l = lugarDe(posicion, rejilla), h = (alto - 12 - 3 * (l.filas - 1)) / l.filas, w = h * PROPORCION
  return <View accessibilityElementsHidden importantForAccessibility="no-hide-descendants" style={{ padding: 6, borderRadius: 10, backgroundColor: '#5b6b78', flexDirection: 'row', flexWrap: 'wrap', gap: 3, width: w * l.columnas + 3 * (l.columnas - 1) + 12.5 }}>{Array.from({ length: l.porPagina }, (_, i) => <View key={i} style={{ width: w, height: h, borderRadius: 2, backgroundColor: i === l.i ? color : 'rgba(8,16,24,.38)' }} />)}</View>
}
export const TapaDeTienda = ({ x, ancho }) => <Tapa x={{ nombre: x.nombre, tapa: x.tapa, estilo: x.carta ? {} : { ventana: 'no' } }} ancho={ancho} portada={x.carta} />
