// El Glosario (1738): cada palabra con su carta de ejemplo. Arriba la de hoy y las que se distinguen por el dibujo.
import { useMemo, useState } from 'react'
import { View, useWindowDimensions } from 'react-native'
import { Image } from 'expo-image'
import { LinearGradient } from 'expo-linear-gradient'
import { FlashList } from '../piezas/Lista'
import { usarParte } from '../navegacion'
import { M, usarTema } from '../base/tema'
import { Texto } from '../piezas/Texto'
import { Toque } from '../piezas/Toque'
import { Icono } from '../piezas/Icono'
import { Pokemon } from '../piezas/Pokemon'
import { Deslizable } from '../piezas/Deslizable'
import { Hoja } from '../piezas/Hoja'
import { Ficha, Fila, Tramo, Vacio } from '../piezas/base'
import { CampoDeBuscar } from '../piezas/CampoDeBuscar'
import { PROPORCION } from '../piezas/Carta'
import { GLOSARIO } from '../../../js/glosario-datos.js'
import { TEMAS, palabraDelDia, temaDe } from '../../../js/glosario-temas.js'
import { DE_UN_VISTAZO, cartaDeTermino } from '../../../js/glosario-cartas.js'
import { pokemonDe } from '../../../js/arte-pokemon.js'

const plano = (s) => String(s || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase()
const POR_ID = new Map(GLOSARIO.map((g) => [g.id, g]))
const VISTAZO = DE_UN_VISTAZO.map((id) => POR_ID.get(id)).filter(Boolean)
function Foto({ id, ancho, calidad = 'low', estilo }) {
  const t = usarTema(), [mal, setMal] = useState(false), u = cartaDeTermino(id, calidad)
  if (!u || mal) return null
  return <Image source={u} placeholder={calidad === 'high' ? cartaDeTermino(id) : null} placeholderContentFit="cover" onError={() => setMal(true)} style={[{ width: ancho, height: ancho / PROPORCION, borderRadius: Math.max(4, ancho * 0.045), backgroundColor: t.cajaAlta }, estilo]} contentFit="cover" cachePolicy="memory-disk" transition={120} />
}
// El hueco de la izquierda mide lo mismo con carta que sin ella: si no, los nombres bailan.
const Delante = ({ g }) => { const t = usarTema(); return <View style={{ width: 40, height: 56, alignItems: 'center', justifyContent: 'center' }}>{!cartaDeTermino(g.id) && <View style={{ width: 40, height: 40, borderRadius: 12, alignItems: 'center', justifyContent: 'center', backgroundColor: t.caja }}><Icono nombre={temaDe(g.id).icono} tamano={19} color="medio" /></View>}<Foto id={g.id} ancho={40} /></View> }

export function Glosario() {
  const p = usarParte('glosario'), t = usarTema(), { width } = useWindowDimensions()
  const [b, setB] = useState(''), [x, setX] = useState(null), [tema, setTema] = useState('')
  const n = plano(b.trim()), hoy = useMemo(() => palabraDelDia(), []), w = (width - 2 * M - 20) / 3
  const L = useMemo(() => GLOSARIO.filter((g) => (n ? plano([g.termino, g.en, ...(g.alias || [])].join(' ')).includes(n) : !tema || temaDe(g.id).id === tema)).sort((a, c) => a.termino.localeCompare(c.termino, 'es')), [n, tema])
  const cabecera = n ? null : <View>
    {hoy && !tema && <Toque hunde={0.98} onPress={() => setX(hoy)} estilo={{ marginHorizontal: M, marginTop: 4, borderRadius: 24, overflow: 'hidden', padding: 16, flexDirection: 'row', gap: 16, alignItems: 'center', backgroundColor: t.caja }}><LinearGradient colors={['#1f8f6066', '#1f8f6000']} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={{ position: 'absolute', inset: 0 }} />{cartaDeTermino(hoy.id) ? <Foto id={hoy.id} ancho={104} calidad="high" /> : <Pokemon dex={pokemonDe(hoy.id)} tamano={96} />}<View style={{ flex: 1, gap: 5 }}><Texto tipo="chico" color="bien">La palabra de hoy</Texto><Texto tipo="titulo">{hoy.termino}</Texto><Texto tipo="chico" color="medio" numberOfLines={4}>{hoy.def}</Texto></View></Toque>}
    <Deslizable contentContainerStyle={{ gap: 8, paddingHorizontal: M, paddingTop: 16, paddingBottom: 4 }}><Ficha texto="Todas" puesta={!tema} onPress={() => setTema('')} />{TEMAS.map((y) => <Ficha key={y.id} texto={y.nombre} icono={y.icono} n={GLOSARIO.filter((g) => temaDe(g.id).id === y.id).length} puesta={tema === y.id} onPress={() => setTema(tema === y.id ? '' : y.id)} />)}</Deslizable>
    {!tema && <><Tramo titulo="Reconócelas de un vistazo" estilo={{ marginTop: 20 }} /><View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 10, rowGap: 18, paddingHorizontal: M }}>{VISTAZO.map((g) => <Toque key={g.id} hunde={0.96} onPress={() => setX(g)} estilo={{ width: w, gap: 3 }}><Foto id={g.id} ancho={w} /><Texto tipo="chico" numberOfLines={2} estilo={{ fontFamily: 'Inter_600SemiBold', marginTop: 5 }}>{g.termino}</Texto></Toque>)}</View></>}
  </View>
  return <View style={{ flex: 1 }}><View style={{ paddingVertical: 8 }}><CampoDeBuscar valor={b} alCambiar={setB} pista="Reverse, slab, staple…" /></View><FlashList {...p} data={L} ListHeaderComponent={cabecera} keyboardShouldPersistTaps="handled" keyboardDismissMode="on-drag" keyExtractor={(g) => g.id} contentContainerStyle={{ paddingBottom: p.abajo }} ListEmptyComponent={<Vacio icono="book" titulo="No lo tenemos" />} renderItem={({ item: g, index: i }) => <>{(!i || plano(L[i - 1].termino)[0] !== plano(g.termino)[0]) && <Texto tipo="titulo" color="medio" estilo={{ paddingHorizontal: M, paddingTop: 18 }}>{plano(g.termino)[0].toUpperCase()}</Texto>}<Fila izquierda={<Delante g={g} />} titulo={g.termino} debajo={g.def} onPress={() => setX(g)} /></>} />
    <Hoja abierta={Boolean(x)} alCerrar={() => setX(null)} titulo={x?.termino || ' '}><View style={{ paddingHorizontal: M, gap: 14, paddingBottom: 12 }}>{!!x?.en && x.en !== x.termino && <Texto color="medio">En inglés: {x.en}</Texto>}{x && cartaDeTermino(x.id) && <Foto key={x.id} id={x.id} ancho={Math.min(210, width * 0.52)} calidad="high" estilo={{ alignSelf: 'center' }} />}<Texto estilo={{ fontSize: 17, lineHeight: 26 }}>{x?.def}</Texto>{!!x?.ejemplo && <View style={{ padding: 14, borderRadius: 16, backgroundColor: t.caja }}><Texto color="medio">{x.ejemplo}</Texto></View>}</View></Hoja></View>
}
