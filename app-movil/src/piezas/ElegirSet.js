// Elegir una expansión: su logo, buscando por el nombre o el código.
import { useState } from 'react'
import { View, useWindowDimensions } from 'react-native'
import { Image } from 'expo-image'
import { M, usarTema } from '../base/tema'
import { logosDe, nombreSet, usarSets } from '../datos/coleccion'
import { nombreCortoDeSet } from '../../../js/catalogo-series.js'
import { normalizeSearch } from '../../../js/texto.js'
import { CampoDeBuscar } from './CampoDeBuscar'
import { Hoja } from './Hoja'
import { Texto } from './Texto'
import { Toque } from './Toque'
import { anchoDe } from './bloques'

export function ElegirSet({ abierta, cerrar, elegir, market = 'WEST' }) {
  const t = usarTema(); const { width } = useWindowDimensions(); const w = anchoDe(width, 2, 10); const [b, setB] = useState('')
  const { sets } = usarSets(market); const f = normalizeSearch(b)
  const L = sets.filter((s) => !f || normalizeSearch(`${nombreSet(s)} ${s.name_en || ''} ${s.tcg_online_code || ''}`).includes(f)).sort((x, y) => String(y.release_date || '').localeCompare(String(x.release_date || ''))).slice(0, 40)
  return <Hoja abierta={abierta} alCerrar={cerrar} titulo="¿De qué expansión?"><View style={{ marginBottom: 14 }}><CampoDeBuscar valor={b} alCambiar={setB} pista="Busca la expansión" /></View><View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 10, paddingHorizontal: M, minHeight: 300 }}>{L.map((s) => <Toque key={s.id} vibra="toque" accessibilityLabel={nombreSet(s)} onPress={() => { elegir(s); setB('') }} estilo={{ width: w, height: 104, borderRadius: 20, padding: 12, alignItems: 'center', justifyContent: 'space-between', backgroundColor: t.caja }}><Image source={logosDe(s)[0]} style={{ width: w - 34, height: 48 }} contentFit="contain" cachePolicy="memory-disk" /><Texto tipo="nota" color="medio" numberOfLines={1}>{nombreCortoDeSet(s)}</Texto></Toque>)}</View></Hoja>
}
