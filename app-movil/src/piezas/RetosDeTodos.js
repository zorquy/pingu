// Debajo de los seis retos (1718): la clasificación, la gente de hoy y tus números, cada cosa en su caja.
import { useState } from 'react'
import { View, useWindowDimensions } from 'react-native'
import { useNavigation } from '@react-navigation/native'
import { LETRA, M, usarTema } from '../base/tema'
import { usarSesion } from '../base/sesion'
import { Texto } from './Texto'
import { Toque } from './Toque'
import { Icono } from './Icono'
import { Avatar, Silueta, nombreDe } from './base'
import { Caras, num } from './bloques'
import { aCuanto, aciertosDeHoy, comparadoConAyer, cuatroSemanas } from '../datos/retos-cuentas'
import { usarClasificacion, usarGenteDeHoy, usarMisRetos } from '../datos/retos-de-todos'
import { diaDeHoy } from '../datos/reto-del-dia'
import { COLOR_RETO } from '../base/color-reto'

export const ORO = '#e4b44a'
const METAL = ['#e4b44a', '#a9b7c1', '#c98a55']
const TINTA = '#1b1405'
export const CajaDeRetos = ({ children, estilo }) => { const t = usarTema(); return <View style={[{ marginHorizontal: M, marginTop: 22, borderRadius: 24, padding: 16, gap: 16, backgroundColor: t.caja }, estilo]}>{children}</View> }
const entre = { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }

export function SemanaOMes({ periodo, poner }) {
  const t = usarTema()
  return <View style={{ flexDirection: 'row', padding: 4, borderRadius: 22, backgroundColor: t.cajaAlta }}>{[['semana', 'Semana'], ['mes', 'Mes']].map(([k, x]) => { const si = k === periodo; return <Toque key={k} vibra="toque" onPress={() => poner(k)} accessibilityState={{ selected: si }} hitSlop={6} estilo={{ height: 36, paddingHorizontal: 14, borderRadius: 18, justifyContent: 'center', backgroundColor: si ? ORO : 'transparent' }}><Texto tipo="chico" color={si ? TINTA : 'medio'} estilo={{ fontFamily: LETRA.negrita }}>{x}</Texto></Toque> })}</View>
}
// Los tres primeros. Si aún son uno o dos, el hueco se queda y nadie cambia de sitio.
export function Podio({ L }) {
  const nav = useNavigation()
  return <View style={{ flexDirection: 'row', alignItems: 'flex-end', gap: 8 }}>{[1, 0, 2].map((i) => { const x = L[i]; if (!x) return <View key={i} style={{ flex: 1 }} />
    return <Toque key={i} disabled={!x.username} onPress={() => nav.navigate('Persona', { username: x.username, perfil: x })} accessibilityLabel={`${i + 1}.º, ${x.tu ? 'tú' : nombreDe(x)}, ${x.xp} XP`} estilo={{ flex: 1, alignItems: 'center', gap: 5 }}>{i === 0 && <Icono nombre="crown" tamano={24} color={ORO} />}<Avatar perfil={x} tamano={i ? 54 : 68} aro={METAL[i]} /><Texto tipo="fuerte" numberOfLines={1}>{x.tu ? 'Tú' : nombreDe(x)}</Texto><Texto tipo="chico" color="medio">{num(x.xp)} XP</Texto><View style={{ alignSelf: 'stretch', height: [100, 74, 56][i], borderTopLeftRadius: 18, borderTopRightRadius: 18, alignItems: 'center', paddingTop: 8, backgroundColor: METAL[i] }}><Texto tipo="grande" color={TINTA}>{i + 1}</Texto></View></Toque> })}</View>
}
export function TuPuesto({ tu, periodo }) {
  const { perfil } = usarSesion()
  if (!perfil) return null
  return <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12, padding: 12, borderRadius: 18, backgroundColor: `${ORO}2b` }}>{tu && <Texto tipo="titulo" estilo={{ minWidth: 28 }}>{tu.puesto}</Texto>}<Avatar perfil={perfil} tamano={40} /><View style={{ flex: 1 }}><Texto tipo="fuerte">Tú</Texto><Texto tipo="chico" color="medio" numberOfLines={1}>{tu ? aCuanto(tu) : periodo === 'mes' ? 'Este mes aún no puntúas' : 'Esta semana aún no puntúas'}</Texto></View>{tu && <Texto tipo="fuerte">{num(tu.xp)} XP</Texto>}</View>
}
export const NadieAun = ({ periodo }) => <Texto color="medio">{periodo === 'mes' ? 'Este mes' : 'Esta semana'} aún no ha puntuado nadie. Juega uno y estrénala.</Texto>

function Clasificacion() {
  const nav = useNavigation(); const t = usarTema(); const [periodo, poner] = useState('semana'); const q = usarClasificacion(periodo); const L = q.data?.ranking || []
  if (q.isError && !q.data) return null
  return <CajaDeRetos><View style={entre}><Texto tipo="titulo">Clasificación</Texto><SemanaOMes periodo={periodo} poner={poner} /></View>
    {!q.data ? <Silueta alto={190} /> : L.length ? <Podio L={L} /> : !q.data.tu && <NadieAun periodo={periodo} />}
    {q.data && (L.length > 0 || q.data.tu) && !L.slice(0, 3).some((x) => x.tu) && <TuPuesto tu={q.data.tu} periodo={periodo} />}
    {L.length > 0 && <Toque onPress={() => nav.navigate('Clasificacion', { periodo })} estilo={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6, height: 48, borderRadius: 16, backgroundColor: t.cajaAlta }}><Texto tipo="fuerte">Ver los diez primeros</Texto><Icono nombre="chevronRight" tamano={18} color="medio" /></Toque>}
  </CajaDeRetos>
}
function Hoy() {
  const t = usarTema(); const q = usarGenteDeHoy(); const d = q.data
  if (!d) return q.isError ? null : <CajaDeRetos><Silueta alto={260} /></CajaDeRetos>
  const n = d.jugadores || 0, L = aciertosDeHoy(d.porJuego)
  return <CajaDeRetos><View style={[entre, { gap: 12 }]}><View style={{ flex: 1 }}><Texto tipo="titulo">{n ? `Hoy ${n === 1 ? 'ha jugado 1' : `han jugado ${num(n)}`}` : 'Hoy aún no ha jugado nadie'}</Texto>{!!comparadoConAyer(n, d.ayer) && <Texto tipo="chico" color="medio">{n ? comparadoConAyer(n, d.ayer) : 'Estrena tú el día'}</Texto>}</View><Caras gente={(d.caras || []).slice(0, 3)} tamano={36} total={(d.caras || []).length} /></View>
    {L.map((r) => <View key={r.juego} accessible accessibilityLabel={`${r.titulo} Acierta el ${r.por} %`} style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}><View style={{ width: 38, height: 38, borderRadius: 13, alignItems: 'center', justifyContent: 'center', backgroundColor: COLOR_RETO[r.juego] }}><Icono nombre={r.icono} tamano={20} color="#fff" /></View><View style={{ flex: 1, gap: 6 }}><View style={entre}><Texto tipo="chico" numberOfLines={1} estilo={{ flexShrink: 1 }}>{r.titulo}</Texto><Texto tipo="chico" estilo={{ fontFamily: LETRA.negrita }}>{r.por} %</Texto></View><View style={{ height: 8, borderRadius: 4, backgroundColor: t.cajaAlta }}><View style={{ width: `${r.por}%`, height: 8, borderRadius: 4, backgroundColor: COLOR_RETO[r.juego] }} /></View></View></View>)}
    {L.length > 0 && <Texto tipo="nota" color="medio">Cuánto se acierta en cada uno</Texto>}</CajaDeRetos>
}
// Las cuatro semanas, una casilla por día. También es lo que sale en la imagen de compartir.
export function Semanas({ dias, ancho, hueco = 6, vacia, alto = 30 }) {
  const w = Math.floor((ancho - hueco * 6) / 7), D = cuatroSemanas(dias, diaDeHoy()); const llenos = D.filter((x) => x.n === 6).length, jugados = D.filter((x) => x.n).length
  return <View accessible accessibilityLabel={`En cuatro semanas, ${jugados} días jugados y ${llenos} con los seis`} style={{ flexDirection: 'row', flexWrap: 'wrap', gap: hueco }}>{D.map(({ dia, n }) => <View key={dia} style={{ width: w, height: alto, borderRadius: alto * 0.3, alignItems: 'center', justifyContent: 'center', backgroundColor: n === 6 ? ORO : n ? `rgba(228,180,74,${0.16 + n * 0.08})` : vacia }}>{n === 6 && <Icono nombre="check" tamano={alto * 0.54} color={TINTA} />}</View>)}</View>
}
function Mios() {
  const nav = useNavigation(); const t = usarTema(); const { width } = useWindowDimensions(); const { data: d } = usarMisRetos()
  if (!d?.jugados) return null
  return <CajaDeRetos><View style={entre}><Texto tipo="titulo">Tus retos</Texto><Toque accessibilityLabel="Compartir mi mes" hitSlop={8} onPress={() => nav.navigate('Historia', { que: 'mes', mes: { dias: d.dias, jugados: d.jugados, racha: d.mejorRacha, perfectos: d.diasPerfectos } })} estilo={{ width: 40, height: 40, margin: -8, alignItems: 'center', justifyContent: 'center' }}><Icono nombre="share" tamano={21} color="medio" /></Toque></View>
    <View style={{ flexDirection: 'row', gap: 12 }}>{[[d.jugados, 'jugados'], [d.mejorRacha, 'mejor racha'], [d.diasPerfectos, d.diasPerfectos === 1 ? 'día perfecto' : 'días perfectos']].map(([v, n]) => <View key={n} style={{ flex: 1 }}><Texto tipo="grande">{num(v)}</Texto><Texto tipo="nota" color="medio">{n}</Texto></View>)}</View>
    <Semanas dias={d.dias} ancho={width - 2 * M - 32} vacia={t.cajaAlta} />
    <View style={entre}><Texto tipo="nota" color="medio">Las últimas cuatro semanas</Texto><Texto tipo="nota" color="medio">Dorado: los seis</Texto></View></CajaDeRetos>
}
export const RetosDeTodos = () => <><Clasificacion /><Hoy /><Mios /></>
