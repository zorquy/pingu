// Piezas grandes que se repiten en las pantallas nuevas: cifras, mosaico, caras en fila.
import { View } from 'react-native'
import { M, usarTema } from '../base/tema'
import { Icono } from './Icono'
import { Texto } from './Texto'
import { Toque } from './Toque'
import { Avatar } from './base'

// Cuántas columnas y qué ancho: siempre hacia abajo, que con decimales la última baja de fila.
export const anchoDe = (width, columnas, hueco = 10, margen = M) => Math.floor((width - margen * 2 - hueco * (columnas - 1)) / columnas)
export const num = (n) => Number(n || 0).toLocaleString('es-ES')
export function Cifras({ datos, estilo }) {
  const t = usarTema()
  return <View style={[{ flexDirection: 'row', marginHorizontal: M, borderRadius: 22, backgroundColor: t.caja }, estilo]}>{datos.filter(Boolean).map(([n, q, icono, color], i) => <View key={q} style={{ flex: 1, alignItems: 'center', paddingVertical: 14, gap: 3, borderLeftWidth: i ? 1 : 0, borderColor: t.raya }}>{icono && <Icono nombre={icono} tamano={20} color={color || 'medio'} />}<Texto tipo="titulo">{typeof n === 'number' ? num(n) : n}</Texto><Texto tipo="nota" color="medio" numberOfLines={1}>{q}</Texto></View>)}</View>
}
export function Caras({ gente = [], tamano = 28, max = 5, total }) {
  const t = usarTema(); const L = gente.slice(0, max); const resto = (total ?? gente.length) - L.length
  return <View style={{ flexDirection: 'row', alignItems: 'center' }}>{L.map((p, i) => <View key={p.id || p.user_id || i} style={{ marginLeft: i ? -tamano * 0.3 : 0 }}><Avatar perfil={{ ...p, id: p.id || p.user_id }} tamano={tamano} aro={t.caja} /></View>)}{resto > 0 && <Texto tipo="nota" color="medio" estilo={{ marginLeft: 6 }}>+{num(resto)}</Texto>}</View>
}
// Un cuadro del mosaico: su dibujo arriba, su nombre abajo.
export function Cuadro({ icono, titulo, debajo, color, ancho, alto = 104, onPress, children }) {
  const t = usarTema()
  return <Toque onPress={onPress} estilo={{ width: ancho, height: alto, borderRadius: 22, padding: 14, justifyContent: 'space-between', overflow: 'hidden', backgroundColor: t.caja }}>{children || <Icono nombre={icono} tamano={26} color={color} />}<View><Texto tipo="fuerte" numberOfLines={1}>{titulo}</Texto>{!!debajo && <Texto tipo="nota" color="medio" numberOfLines={1}>{debajo}</Texto>}</View></Toque>
}
