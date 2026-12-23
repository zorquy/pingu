// Una expansión: su logo y su color, lo que llevas y todas sus cartas. La lista solo crea las que
// se ven, así que una de 300 va igual de suelta que una de 20.
import { useLayoutEffect, useMemo, useState } from 'react'
import { ScrollView, View, useWindowDimensions } from 'react-native'
import { FlashList } from '@shopify/flash-list'
import { Image } from 'expo-image'
import { BotonDeCabecera } from '../navegacion'
import { M, Seccion, usarTema } from '../base/tema'
import { Texto } from '../piezas/Texto'
import { Fallo, Ficha, Silueta, Vacio } from '../piezas/base'
import { CartaConPrecio } from './Coleccion'
import { Vecinas } from '../piezas/abrir'
import { logosDe, nombreSet, usarCartasDeSet, usarCuantas, usarSets } from '../datos/coleccion'
import { rarezaDeCarta } from '../../../js/rarezas-nombres.js'
import { Hoja } from '../piezas/Hoja'
import { usarYo } from '../base/sesion'

export default function Expansion({ route, navigation }) {
  const { id, market = 'WEST' } = route.params
  const t = usarTema()
  const yo = usarYo()
  const { width } = useWindowDimensions()
  const { sets } = usarSets(market)
  const set = sets.find((s) => s.id === id) || route.params.set
  const q = usarCartasDeSet(id, market)
  const mias = usarCuantas()
  const [ver, setVer] = useState('todas')
  const [rareza, setRareza] = useState(null)
  const [hoja, setHoja] = useState(false)
  const [i, setI] = useState(0)
  useLayoutEffect(() => { navigation.setOptions({ title: set ? nombreSet(set) : '', headerRight: () => <BotonDeCabecera icono="layers" nombre="Filtrar por rareza" onPress={() => setHoja(true)} punto={Boolean(rareza)} /> }) }, [set, rareza])
  const cartas = q.data || []
  const tengo = (c) => mias.get(`${c.id}|${c.market || market}`) || 0
  const n = useMemo(() => cartas.filter(tengo).length, [cartas, mias])
  const rarezas = useMemo(() => { const m = new Map(); for (const c of cartas) { const r = rarezaDeCarta(c) || 'Sin rareza'; m.set(r, (m.get(r) || 0) + 1) } return [...m] }, [cartas])
  const L = useMemo(() => cartas.filter((c) => (ver === 'todas' || (ver === 'tengo') === Boolean(tengo(c))) && (!rareza || (rarezaDeCarta(c) || 'Sin rareza') === rareza)), [cartas, ver, mias, rareza])
  const col = width > 600 ? 6 : 3, w = (width - M * 2 - 10 * (col - 1)) / col
  const logo = set && logosDe(set)[i]
  const total = cartas.length || set?.card_count_total || 0
  const cabeza = (
    <View style={{ paddingHorizontal: M, paddingBottom: 14, gap: 14 }}>
      {logo && <Image source={logo} style={{ height: 92, width: '78%', alignSelf: 'center' }} contentFit="contain" cachePolicy="memory-disk" onError={() => setI(i + 1)} />}
      {yo && total > 0 && <View style={{ gap: 7 }}><View style={{ flexDirection: 'row', justifyContent: 'space-between' }}><Texto tipo="fuerte">{n} de {total}</Texto><Texto tipo="fuerte" color="bien">{Math.round((n / total) * 100)} %</Texto></View><View style={{ height: 8, borderRadius: 4, backgroundColor: t.caja, overflow: 'hidden' }}><View style={{ width: `${(n / total) * 100}%`, height: 8, borderRadius: 4, backgroundColor: t.bien }} /></View></View>}
      {yo && <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8 }}><Ficha texto="Todas" puesta={ver === 'todas'} onPress={() => setVer('todas')} /><Ficha texto="Tengo" n={n} puesta={ver === 'tengo'} onPress={() => setVer('tengo')} /><Ficha texto="Me faltan" n={total - n} puesta={ver === 'faltan'} onPress={() => setVer('faltan')} /></ScrollView>}
    </View>
  )
  if (q.isError && !cartas.length) return <Fallo reintentar={q.refetch} />
  return (
    <Seccion value="Colección">
      <Vecinas L={L}><FlashList data={L} numColumns={col} keyExtractor={(c) => `${c.id}|${c.market}`} ListHeaderComponent={cabeza} contentContainerStyle={{ paddingTop: 8, paddingBottom: 60 }} showsVerticalScrollIndicator={false} drawDistance={500}
        ListEmptyComponent={q.isPending ? <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 10, paddingHorizontal: M }}>{Array.from({ length: 12 }, (_, k) => <Silueta key={k} ancho={w} alto={w * 1.4} radio={7} />)}</View> : <Vacio icono="cards" titulo={ver === 'faltan' ? '¡La tienes entera!' : 'Ninguna así'} texto={ver === 'tengo' ? 'Aún no tienes cartas de esta expansión.' : ''} />}
        renderItem={({ item: c, index }) => <View style={{ paddingLeft: M - ((index % col) * (2 * M - 10)) / col, paddingBottom: 14 }}><CartaConPrecio carta={c} ancho={w} n={tengo(c)} apagada={Boolean(yo) && ver === 'todas' && !tengo(c)} debajo={c.local_id} /></View>} /></Vecinas>
      <Hoja abierta={hoja} alCerrar={() => setHoja(false)} titulo="Rareza"><View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8, paddingHorizontal: M }}><Ficha texto="Todas" puesta={!rareza} onPress={() => { setRareza(null); setHoja(false) }} />{rarezas.map(([r, k]) => <Ficha key={r} texto={r} n={k} puesta={rareza === r} onPress={() => { setRareza(r); setHoja(false) }} />)}</View></Hoja>
    </Seccion>
  )
}
