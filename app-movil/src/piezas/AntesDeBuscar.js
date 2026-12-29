// Buscar antes de escribir (1738): lo que ya has buscado, las cartas que más gente quiere y las energías.
import { useMemo } from 'react'
import { View, useWindowDimensions } from 'react-native'
import { LinearGradient } from 'expo-linear-gradient'
import { useNavigation } from '@react-navigation/native'
import { useQuery } from '@tanstack/react-query'
import { LETRA, M, usarTema } from '../base/tema'
import { Texto } from './Texto'
import { Toque } from './Toque'
import { Icono } from './Icono'
import { Pokemon } from './Pokemon'
import { Carta } from './Carta'
import { Deslizable } from './Deslizable'
import { Silueta, Tramo } from './base'
import { Vecinas, usarAbrir } from './abrir'
import { ContextoDeElegir } from './eleccion'
import { TODAS } from '../../../js/buscar-cartas.js'
import { ENERGIAS_PARA_TOCAR, masBuscadas } from '../../../js/mas-buscadas.js'
import { nombreDeCarta } from '../../../js/catalogo-series.js'

const PRUEBAS = ['charizard full art', 'slowpoke tomokazu', 'OBF 125', 'pikachu japonés']
const oscurece = (c) => `#${[1, 3, 5].map((i) => Math.round(parseInt(c.slice(i, i + 2), 16) * 0.62).toString(16).padStart(2, '0')).join('')}`
const Chapa = ({ icono, texto, onPress, quitar }) => { const t = usarTema(); return <View style={{ flexDirection: 'row', borderRadius: 21, backgroundColor: t.caja }}><Toque vibra="toque" onPress={onPress} estilo={{ height: 42, flexDirection: 'row', alignItems: 'center', gap: 8, paddingLeft: 14, paddingRight: quitar ? 4 : 16 }}><Icono nombre={icono} tamano={16} color="medio" /><Texto tipo="chico" numberOfLines={1} estilo={{ fontFamily: LETRA.fuerte, maxWidth: 210 }}>{texto}</Texto></Toque>{quitar && <Toque accessibilityLabel={`Quitar ${texto}`} vibra="toque" hunde={0.88} onPress={quitar} estilo={{ width: 42, height: 42, alignItems: 'center', justifyContent: 'center' }}><Icono nombre="x" tamano={16} color="medio" /></Toque>}</View> }
function Buscada({ c, ancho }) {
  const abrir = usarAbrir(useNavigation(), c)
  return <Toque ref={abrir.ref} onPress={abrir.tocar} onLongPress={abrir.mantener} delayLongPress={300} accessibilityLabel={`${nombreDeCarta(c)}. La quieren ${c.personas} personas`} estilo={{ width: ancho, gap: 2 }}><Carta carta={c} ancho={ancho} /><Texto tipo="chico" numberOfLines={1} estilo={{ fontFamily: LETRA.fuerte, marginTop: 5 }}>{nombreDeCarta(c)}</Texto><View style={{ flexDirection: 'row', alignItems: 'center', gap: 5 }}><Icono nombre="heart" tamano={13} color="#e8558d" /><Texto tipo="nota" color="medio" numberOfLines={1}>{c.personas} personas</Texto></View></Toque>
}
export function AntesDeBuscar({ antes, apuntar, poner }) {
  const { width } = useWindowDimensions(), w = (width - 2 * M - 20) / 3
  const q = useQuery({ queryKey: ['mas-buscadas'], staleTime: 36e5, queryFn: () => masBuscadas(TODAS, 12) }), L = useMemo(() => q.data || [], [q.data])
  // Aquí mantener pulsada abre su menú: no hay una lista de la que elegir varias.
  return <ContextoDeElegir.Provider value={null}>
    {antes.length > 0 && <><Tramo titulo="Lo último" estilo={{ marginTop: 14 }} /><Deslizable keyboardShouldPersistTaps="handled" contentContainerStyle={{ gap: 8, paddingHorizontal: M }}>{antes.map((x) => <Chapa key={x} icono="clock" texto={x} onPress={() => poner(x)} quitar={() => apuntar(antes.filter((y) => y !== x))} />)}</Deslizable></>}
    {(q.isPending || L.length > 0) && <><View style={{ flexDirection: 'row', alignItems: 'baseline', justifyContent: 'space-between', paddingHorizontal: M, marginTop: antes.length ? 26 : 14, marginBottom: 12 }}><Texto tipo="titulo">Lo que más se busca</Texto><Texto tipo="chico" color="medio">en Quiero</Texto></View>
      <Deslizable keyboardShouldPersistTaps="handled" contentContainerStyle={{ gap: 10, paddingHorizontal: M }}>{L.length ? <Vecinas L={L}>{L.map((c) => <Buscada key={c.id} c={c} ancho={w} />)}</Vecinas> : [0, 1, 2, 3].map((i) => <Silueta key={i} ancho={w} alto={w * 1.397 + 44} radio={8} />)}</Deslizable></>}
    <Tramo titulo="Por energía" />
    <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 10, paddingHorizontal: M }}>{ENERGIAS_PARA_TOCAR.map((e) => <Toque key={e.nombre} vibra="toque" accessibilityLabel={`Cartas de ${e.nombre}`} onPress={() => poner(e.buscar)} estilo={{ width: w, height: 84, borderRadius: 18, overflow: 'hidden', padding: 12 }}><LinearGradient colors={[e.color, oscurece(e.color)]} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={{ position: 'absolute', inset: 0 }} /><Pokemon dex={e.dex} tamano={58} estilo={{ position: 'absolute', right: -5, bottom: -5 }} /><Texto tipo="fuerte" color="#fff">{e.nombre}</Texto></Toque>)}</View>
    <Tramo titulo="Prueba a escribir" />
    <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8, paddingHorizontal: M }}>{PRUEBAS.map((x) => <Chapa key={x} icono="search" texto={x} onPress={() => poner(x)} />)}</View>
  </ContextoDeElegir.Provider>
}
