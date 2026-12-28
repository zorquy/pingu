// ¿CUÁL TIENES? Si una carta existe en varias versiones se pregunta siempre, como en la web (1714): antes entraba la
// primera de la lista sin decir nada, y en las antiguas esa es la 1.ª edición.
import { useEffect, useRef, useState } from 'react'
import { View, useWindowDimensions } from 'react-native'
import { Image } from 'expo-image'
import { SvgXml } from 'react-native-svg'
import { M, usarAcento, usarTema } from '../base/tema'
import { Deslizable } from './Deslizable'
import { deLaWeb, Boton } from './base'
import { Carta } from './Carta'
import { Hoja } from './Hoja'
import { Icono } from './Icono'
import { Texto } from './Texto'
import { Toque } from './Toque'
import { versionCorriente } from '../datos/versiones'
import { dibujoDeVersion, iconoDeVersion } from '../../../js/mi-coleccion/iconos-version.js'
import { nombreDeCarta, nombreDeSet } from '../../../js/catalogo-series.js'

export function DibujoDeVersion({ id, tamano = 24, color }) {
  const t = usarTema(), d = dibujoDeVersion(id)
  return d?.tipo === 'bola' ? <Image source={deLaWeb(`/assets/versiones/${d.clave}.png`)} style={{ width: tamano, height: tamano }} contentFit="contain" cachePolicy="memory-disk" /> : <SvgXml xml={iconoDeVersion(id, tamano)} width={tamano} height={tamano} color={color || t.texto} />
}
export function CualVersion({ versiones, puesta, tienes, elegir }) {
  const t = usarTema()
  return <View accessibilityRole="radiogroup" style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 10, paddingHorizontal: M }}>{versiones.map((v) => { const si = puesta === v.id, n = tienes?.(v.id) || 0; return <Toque key={v.id} vibra="toque" accessibilityRole="radio" accessibilityLabel={`${v.nombre}${n ? `, tienes ${n}` : ''}`} accessibilityState={{ checked: si }} onPress={() => elegir(v.id)} estilo={{ flexGrow: 1, flexBasis: '46%', minHeight: 62, flexDirection: 'row', alignItems: 'center', gap: 11, paddingHorizontal: 14, paddingVertical: 10, borderRadius: 19, backgroundColor: t.caja, borderWidth: 2, borderColor: si ? '#e4b44a' : 'transparent' }}>
    <DibujoDeVersion id={v.id} /><View style={{ flex: 1 }}><Texto tipo="fuerte" numberOfLines={2}>{v.nombre}</Texto>{n > 0 && <Texto tipo="nota" color="medio">Tienes {n}</Texto>}</View>{si && <Icono nombre="check" tamano={18} color="#e4b44a" />}</Toque> })}</View>
}
// Las versiones de una carta en una fila, en su ficha: tocar una cambia la foto, el precio y lo que se añade.
export function TiraDeVersiones({ L, puesta, elegir }) {
  const t = usarTema(), a = usarAcento(), { width } = useWindowDimensions(), tira = useRef(null), sitios = useRef({})
  // La puesta, a la vista: al llegar desde «charizard metal» quedaba fuera de la fila.
  const traer = (id, animated) => { const x = sitios.current[id]; if (x) tira.current?.scrollTo({ x: Math.max(0, x.x + x.width / 2 - width / 2), animated }) }
  useEffect(() => traer(puesta, true), [puesta])
  return <View style={{ paddingTop: 14 }}><Deslizable ref={tira} contentContainerStyle={{ gap: 8, paddingHorizontal: M, flexGrow: 1, justifyContent: 'center' }}>{[...L].sort((x, y) => (y.id === versionCorriente(L)) - (x.id === versionCorriente(L))).map((v) => { const si = v.id === puesta; return <View key={v.id} onLayout={(e) => { sitios.current[v.id] = e.nativeEvent.layout; if (si) traer(v.id, false) }}><Toque vibra="toque" accessibilityRole="radio" accessibilityLabel={v.nombre} accessibilityState={{ checked: si }} onPress={() => elegir(v.id)} estilo={{ height: 42, paddingHorizontal: 13, borderRadius: 21, flexDirection: 'row', alignItems: 'center', gap: 7, backgroundColor: si ? a.color : t.caja }}><DibujoDeVersion id={v.id} tamano={18} color={si ? a.tinta : null} /><Texto tipo="chico" color={si ? a.tinta : 'texto'} estilo={{ fontFamily: 'Inter_600SemiBold' }}>{v.nombre}</Texto></Toque></View> })}</Deslizable></View>
}
// De una en una, las que quedan por decir: `fichas` = [{ id, carta, versiones }]. Al acabar, un mapa id → versión.
export function PreguntarVersiones({ fichas, alAcabar, alCerrar, tienes }) {
  const [dichas, setDichas] = useState({}); const [u, setU] = useState(fichas)
  useEffect(() => { if (fichas) { setU(fichas); setDichas({}) } }, [fichas])
  const L = fichas || u || [], quedan = L.filter((f) => !dichas[f.id]), f = quedan[0] || L[L.length - 1]
  const decir = (d) => (L.every((x) => d[x.id]) ? alAcabar(d) : setDichas(d))
  return <Hoja abierta={Boolean(fichas?.length)} alCerrar={alCerrar} titulo="¿Cuál tienes?" pie={quedan.length > 1 ? <Boton suave ancho texto={`Las ${quedan.length}, en su versión corriente`} onPress={() => decir({ ...dichas, ...Object.fromEntries(quedan.map((x) => [x.id, versionCorriente(x.versiones)])) })} /> : null}>{f && <View style={{ gap: 18, paddingBottom: 6 }}>
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 16, paddingHorizontal: M }}><Carta carta={f.carta} ancho={74} /><View style={{ flex: 1, gap: 2 }}><Texto tipo="titulo" numberOfLines={2}>{nombreDeCarta(f.carta)}</Texto><Texto tipo="chico" color="medio" numberOfLines={1}>{[nombreDeSet(f.carta.tcg_sets || {}), f.carta.local_id].filter(Boolean).join(' · ')}</Texto>{L.length > 1 && <Texto tipo="chico" color="medio">{L.length - quedan.length + 1} de {L.length}</Texto>}</View></View>
    <CualVersion versiones={f.versiones} tienes={tienes && ((v) => tienes(f.carta, v))} elegir={(v) => decir({ ...dichas, [f.id]: v })} />
  </View>}</Hoja>
}
