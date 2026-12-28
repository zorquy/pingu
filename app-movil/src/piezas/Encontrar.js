// Quién tiene lo que buscas (1719): la chapa del escáner, los cruces de un evento y las tiendas en Quiero.
// Nada de esto sale vacío: si no hay, no hay caja.
import { ScrollView, View, useWindowDimensions } from 'react-native'
import { useNavigation } from '@react-navigation/native'
import { LETRA, M, usarTema } from '../base/tema'
import { usarYo } from '../base/sesion'
import { Texto } from './Texto'
import { Toque } from './Toque'
import { Icono } from './Icono'
import { Carta } from './Carta'
import { Avatar, Tramo, nombreDe } from './base'
import { usarCuantas, usarDeseos, usarLineas } from '../datos/coleccion'
import { usarCrucesDelEvento, usarTiendasConLoMio } from '../datos/encontrar'

// Verde lo que te dan, dorado lo que das: los colores de los cruces.
const DAN = '#34b67f', PIDEN = '#e4b44a'
export function LaTengo({ carta }) {
  const yo = usarYo(); const lineas = usarLineas().data, deseos = usarDeseos().data; const n = usarCuantas().get(`${carta.id}|${carta.market || 'WEST'}`) || 0
  if (!yo || !lineas) return null
  const [texto, color, icono] = n ? [`Tienes ${n}`, '#0b7a56', 'check'] : (deseos || []).some((d) => d.card_id === carta.id) ? ['La buscas', '#be185d', 'heart'] : ['Te falta', '#50667a', 'plus']
  return <View style={{ flexDirection: 'row', alignItems: 'center', gap: 5, height: 28, paddingHorizontal: 11, borderRadius: 14, backgroundColor: color }}><Icono nombre={icono} tamano={15} color="#fff" /><Texto tipo="chico" color="#fff" estilo={{ fontFamily: LETRA.negrita }}>{texto}</Texto></View>
}

const dice = (f) => [f.tiene_n ? `Da ${f.tiene_n} que buscas` : '', f.busca_n ? `${f.tiene_n ? 'busca' : 'Busca'} ${f.busca_n} que das` : ''].filter(Boolean).join(' y ')
export function CrucesDelEvento({ evento, voy }) {
  const nav = useNavigation(); const t = usarTema(); const F = usarCrucesDelEvento(evento, voy).data || []
  if (!F.length) return null
  return <View style={{ marginHorizontal: M, marginTop: 14, borderRadius: 24, padding: 16, gap: 16, backgroundColor: t.caja }}>
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}><View style={{ width: 44, height: 44, borderRadius: 22, alignItems: 'center', justifyContent: 'center', backgroundColor: `${PIDEN}30` }}><Icono nombre="arrowLeftRight" tamano={22} color="ambar" /></View><View style={{ flex: 1 }}><Texto tipo="titulo">Tus cruces allí</Texto><Texto tipo="chico" color="medio">{F.length} de los que van</Texto></View></View>
    {F.map((f) => { const da = f.da.slice(0, f.pide.length ? 2 : 3), pide = f.pide.slice(0, 3 - da.length)
      return <Toque key={f.id} hunde={0.985} onPress={() => nav.navigate('Persona', { username: f.username, id: f.id, perfil: f })} accessibilityLabel={`${nombreDe(f)}. ${dice(f)}`} estilo={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}><Avatar perfil={f} tamano={44} /><View style={{ flex: 1 }}><Texto tipo="fuerte" numberOfLines={1}>{nombreDe(f)}</Texto><Texto tipo="chico" color="medio" numberOfLines={2}>{dice(f)}</Texto></View><View style={{ flexDirection: 'row', gap: 5 }}>{[...da.map((c) => [c, DAN]), ...pide.map((c) => [c, PIDEN])].map(([c, color], i) => <View key={`${c.id}${i}`} style={{ borderBottomWidth: 4, borderColor: color, borderRadius: 5, paddingBottom: 3 }}><Carta carta={c} ancho={36} /></View>)}</View></Toque> })}
  </View>
}

export function EnTiendas() {
  const nav = useNavigation(); const t = usarTema(); const { width } = useWindowDimensions(); const w = width * 0.7; const T = usarTiendasConLoMio().data || []
  if (!T.length) return null
  return <View style={{ paddingTop: 10 }}><Tramo titulo="En tiendas" /><ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 12, paddingHorizontal: M }}>{T.map((s) => <Toque key={s.id} hunde={0.985} onPress={() => nav.navigate('Tienda', { id: s.id, perfil: s, tienda: s, buscas: s.cartas })} accessibilityLabel={`${nombreDe(s)}, tiene ${s.cartas} de las que buscas`} estilo={{ width: w, borderRadius: 24, padding: 14, gap: 12, backgroundColor: t.caja }}>
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}><Avatar perfil={s} tamano={44} /><View style={{ flex: 1 }}><Texto tipo="fuerte" numberOfLines={1}>{nombreDe(s)}</Texto>{!!s.ciudad && <Texto tipo="chico" color="medio" numberOfLines={1}>{s.ciudad}</Texto>}</View><View style={{ flexDirection: 'row', alignItems: 'center', gap: 5, height: 28, paddingHorizontal: 11, borderRadius: 14, backgroundColor: '#be185d' }}><Icono nombre="heart" tamano={15} color="#fff" /><Texto tipo="chico" color="#fff" estilo={{ fontFamily: LETRA.negrita }}>{s.cartas}</Texto></View></View>
    {s.L.length > 0 && <View style={{ flexDirection: 'row', gap: 8 }}>{s.L.map((c) => <Carta key={`${c.id}|${c.market}`} carta={c} ancho={(w - 28 - 16) / 3} />)}</View>}</Toque>)}</ScrollView></View>
}
