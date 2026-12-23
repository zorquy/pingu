// Una lista de mazo con sus cartas, no con su texto: cada una con cuántas lleva.
import { View, useWindowDimensions } from 'react-native'
import { useNavigation } from '@react-navigation/native'
import { useQuery } from '@tanstack/react-query'
import { resolverCarta } from '../../../js/lista-canonica.js'
import { usarTema } from '../base/tema'
import { supabase } from '../base/supabase'
import { cartasPorIds } from '../../../js/mi-coleccion/datos.js'
import { Carta } from './Carta'
import { Texto } from './Texto'
import { Toque } from './Toque'

export const SECCIONES = [['pokemon', 'Pokémon'], ['trainer', 'Entrenadores'], ['energy', 'Energías']]
const lineaDe = (l) => ({ name: l.name || l.nombre, set: l.set || l.set_codigo, number: l.number || l.numero })
export const usarCartasDeLista = (clave, L) => useQuery({ queryKey: ['cartas-lista', clave], enabled: L.length > 0, staleTime: 864e5, queryFn: async () => { const R = await Promise.all(L.map((l) => resolverCarta(lineaDe(l)).catch(() => null))); return L.map((l, i) => ({ l, carta: R[i] || { name: l.name || l.nombre } })) } })
export function ListaVisual({ clave, parsed, columnas = 4, margen = 16, chapa }) {
  const t = usarTema(); const nav = useNavigation(); const { width } = useWindowDimensions(); const w = Math.floor((width - margen * 2 - 8 * (columnas - 1)) / columnas)
  const L = SECCIONES.flatMap(([k]) => (parsed?.[k] || []).map((l) => ({ ...l, sec: k }))); const q = usarCartasDeLista(clave, L)
  return <View style={{ gap: 16, paddingHorizontal: margen }}>{SECCIONES.map(([k, titulo]) => { const S = (q.data || L.map((l) => ({ l, carta: null }))).filter((x) => x.l.sec === k); if (!S.length) return null; const n = S.reduce((a, x) => a + (x.l.quantity || x.l.count || 0), 0); return <View key={k} style={{ gap: 9 }}><View style={{ flexDirection: 'row', gap: 8, alignItems: 'baseline' }}><Texto tipo="fuerte">{titulo}</Texto>{n > 0 && <Texto tipo="chico" color="medio">{n}</Texto>}</View><View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8, rowGap: 10 }}>{S.map(({ l, carta }, i) => <Toque key={i} disabled={!carta?.id} accessibilityLabel={`${l.quantity || l.count || ''} ${l.name || l.nombre}`} onPress={() => nav.navigate('Carta', { id: carta.id, market: 'WEST', carta })} estilo={{ width: w }}>{carta ? <Carta carta={carta} ancho={w} /> : <View style={{ width: w, height: w * 1.397, borderRadius: 6, backgroundColor: t.caja }} />}<View style={{ position: 'absolute', right: 4, bottom: 4, minWidth: 28, height: 26, paddingHorizontal: 7, borderRadius: 13, alignItems: 'center', justifyContent: 'center', backgroundColor: 'rgba(6,12,20,.9)' }}><Texto tipo="chico" color="#fff" estilo={{ fontFamily: 'Inter_700Bold' }}>{chapa ? chapa(l) : `×${l.quantity || l.count}`}</Texto></View></Toque>)}</View></View> })}</View>
}

// Uno de tus mazos: sus cartas ya son las del catálogo.
export function CartasDeMazo({ id }) {
  const q = useQuery({ queryKey: ['mazo-cartas', id], enabled: Boolean(id), staleTime: 36e5, queryFn: async () => { const { data } = await supabase.from('user_decks').select('id, name, cards').eq('id', id).maybeSingle(); if (!data) return null; const C = await cartasPorIds(data.cards.map((c) => c.id)); return { nombre: data.name, L: data.cards.map((c) => ({ n: Number(c.n) || 1, carta: C.get(c.id) })).filter((x) => x.carta) } } })
  const t = usarTema(); const nav = useNavigation(); const { width } = useWindowDimensions(); const w = Math.floor((width - 32 - 32) / 5)
  if (!q.data) return null
  return <View style={{ gap: 10 }}><View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}><Texto tipo="fuerte" estilo={{ flex: 1 }}>{q.data.nombre}</Texto><Texto tipo="chico" color="medio">{q.data.L.reduce((a, x) => a + x.n, 0)} cartas</Texto></View><View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>{q.data.L.map(({ n, carta }) => <Toque key={carta.id} onPress={() => nav.navigate('Carta', { id: carta.id, market: 'WEST', carta })} estilo={{ width: w }}><Carta carta={carta} ancho={w} /><View style={{ position: 'absolute', right: 3, bottom: 3, minWidth: 24, height: 22, borderRadius: 11, alignItems: 'center', justifyContent: 'center', backgroundColor: 'rgba(6,12,20,.9)' }}><Texto tipo="nota" color="#fff" estilo={{ fontFamily: 'Inter_700Bold' }}>{n}</Texto></View></Toque>)}</View></View>
}
