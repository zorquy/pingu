// Los logros (1738): medallas por familias, con lo que llevas de cada una, y arriba la que tienes más cerca.
// La lista de 58 filas iguales no decía nada de un vistazo. Al tocar una, qué hay que hacer.
import { memo, useLayoutEffect, useMemo, useState } from 'react'
import { View, useWindowDimensions } from 'react-native'
import Svg, { Defs, LinearGradient, Polygon, Stop } from 'react-native-svg'
import { useQuery } from '@tanstack/react-query'
import { FlashList } from '../piezas/Lista'
import { M, Seccion, usarTema } from '../base/tema'
import { usarSesion } from '../base/sesion'
import { supabase } from '../base/supabase'
import { lanzar } from '../base/datos'
import { Texto } from '../piezas/Texto'
import { Icono } from '../piezas/Icono'
import { Toque } from '../piezas/Toque'
import { Hoja } from '../piezas/Hoja'
import { Boton, Fallo, Siluetas, Vacio } from '../piezas/base'
import { numerosDeTuColeccion } from '../datos/logros-de-coleccion'
import { familiaDeLogro, objetivoDeLogro, textoDeReparto } from '../../../js/logro-objetivo.js'
import { avancesDeLogros } from '../../../js/gamification.js'

const METAL = { bronze: ['#d79a66', '#7a4a2a'], silver: ['#cdd8e2', '#6f808e'], gold: ['#f6cf62', '#b07c14'], platinum: ['#9be8ec', '#3d8fb0'], diamond: ['#b79bff', '#5637a8'], legendary: ['#f29bd0', '#7d3fc0'] }
const FAMILIA = [['coleccion', 'Colección', 'cards', '#e4ad3b'], ['cambios', 'Cambios', 'arrowLeftRight', '#e4ad3b'], ['retos', 'Retos', 'flame', '#f07f4b'], ['cursos', 'Cursos', 'graduationCap', '#34b27b'], ['torneos', 'Torneos', 'trophy', '#a57bf5'], ['foro', 'Foro', 'messageSquare', '#f0699a'], ['guias', 'Guías', 'bookOpen', '#34b27b'], ['comunidad', 'Comunidad', 'users', '#f0699a']]
const suFamilia = (x) => (/^trades_/.test(x.condition?.type || '') ? 'cambios' : familiaDeLogro(x))
// Los viejos guardan un emoji: su icono de la casa.
const DE_EMOJI = { '🎯': 'target', '🌱': 'sprout', '🏅': 'medal', '💰': 'coins', '📖': 'bookOpen', '🕵️': 'search', '🔥': 'flame', '⚡': 'zap', '🌟': 'star', '💎': 'gem', '🔍': 'search', '🛡️': 'shield', '👑': 'crown', '🧠': 'lightbulb', '📦': 'package' }
export const iconoDeLogro = (x) => (/^[a-zA-Z]+$/.test(x?.emoji || '') ? x.emoji : DE_EMOJI[x?.emoji] || 'medal')

const HEX = '50,1 97,25 97,75 50,99 3,75 3,25'
export const Medalla = memo(function Medalla({ x, tiene = true, tamano = 76 }) {
  const t = usarTema(), r = METAL[x.rarity] ? x.rarity : 'bronze', [a, b] = METAL[r]
  return <View style={{ width: tamano, height: tamano, alignItems: 'center', justifyContent: 'center' }}>
    <Svg width={tamano} height={tamano} viewBox="0 0 100 100" style={{ position: 'absolute' }}>
      <Defs><LinearGradient id={`m-${r}`} x1="0" y1="0" x2="1" y2="1"><Stop offset="0" stopColor={a} /><Stop offset="1" stopColor={b} /></LinearGradient></Defs>
      <Polygon points={HEX} fill={tiene ? `url(#m-${r})` : t.oscuro ? t.cajaAlta : '#d3dde6'} /><Polygon points="50,11 88,30 88,70 50,89 12,70 12,30" fill={tiene ? 'rgba(12,18,24,0.2)' : t.fondo} />
    </Svg>
    <View style={{ zIndex: 1 }}><Icono nombre={iconoDeLogro(x)} tamano={tamano * 0.38} color={tiene ? '#fff' : 'medio'} /></View>
  </View>
})
const cifra = (n) => Number(n).toLocaleString('es-ES')
const deCuanto = (x, l, sep = ' de ') => `${cifra(l.lleva)}${sep}${cifra(l.meta)}${/_eur$/.test(x.condition?.type || '') ? ' €' : ''}`
const Barra = ({ parte, color, alto = 6 }) => { const t = usarTema(); return <View style={{ height: alto, borderRadius: alto, overflow: 'hidden', backgroundColor: t.cajaAlta }}><View style={{ height: alto, borderRadius: alto, width: `${Math.max(3, Math.round(parte * 100))}%`, backgroundColor: color }} /></View> }

export function Logros({ route, navigation }) {
  const { perfil: yo } = usarSesion(), p = route.params?.perfil || yo, mio = Boolean(yo && p?.id === yo.id), t = usarTema(), { width } = useWindowDimensions(), [veo, setVeo] = useState(null)
  useLayoutEffect(() => navigation.setOptions({ title: 'Logros' }), [])
  const q = useQuery({ queryKey: ['logros'], staleTime: 36e5, queryFn: async () => lanzar(await supabase.from('achievement_definitions').select('*').neq('is_active', false)) })
  const reparto = useQuery({ queryKey: ['logros-reparto-n'], staleTime: 36e5, queryFn: async () => lanzar(await supabase.rpc('logros_reparto')) || [] }).data
  // Lo que llevas: las mismas cuentas con las que se dan. Solo los tuyos.
  const lleva = useQuery({ queryKey: ['logros-avance', yo?.id], enabled: mio, staleTime: 60_000, queryFn: async () => avancesDeLogros(yo.id, { coleccion: await numerosDeTuColeccion(yo.id).catch(() => null) }) }).data || {}
  const T = q.data || [], tiene = useMemo(() => new Set(p?.achievements || []), [p])
  const gente = useMemo(() => Object.fromEntries((reparto || []).map((x) => [x.id, { p: Number(x.personas) / (Number(x.total) || 1), texto: textoDeReparto(Number(x.personas), Number(x.total)).replace(/\bla\b/, 'lo').replace(/^La\b/, 'Lo') }])), [reparto])
  const parte = (x) => (lleva[x.id] ? lleva[x.id].lleva / lleva[x.id].meta : 0)
  const n = T.filter((x) => tiene.has(x.id)).length
  const cerca = useMemo(() => T.filter((x) => !tiene.has(x.id) && parte(x) > 0 && parte(x) < 1).sort((a, b) => parte(b) - parte(a))[0], [T, tiene, lleva])
  const filas = useMemo(() => FAMILIA.flatMap(([id, nombre, icono, color]) => {
    const L = T.filter((x) => suFamilia(x) === id).sort((a, b) => tiene.has(b.id) - tiene.has(a.id) || parte(b) - parte(a) || (gente[b.id]?.p || 0) - (gente[a.id]?.p || 0))
    if (!L.length) return []
    return [{ k: id, cab: { nombre, icono, color, n: L.filter((x) => tiene.has(x.id)).length, de: L.length } }, ...Array.from({ length: Math.ceil(L.length / 3) }, (_, i) => ({ k: `${id}${i}`, L: L.slice(i * 3, i * 3 + 3) }))]
  }), [T, tiene, lleva, gente])
  const w = (width - 2 * M) / 3
  const pie = (x) => (tiene.has(x.id) ? gente[x.id]?.texto : lleva[x.id] ? deCuanto(x, lleva[x.id]) : gente[x.id]?.texto) || ''
  return <Seccion value="Inicio"><FlashList data={filas} keyExtractor={(x) => x.k} getItemType={(x) => (x.cab ? 'cab' : 'fila')} contentContainerStyle={{ paddingBottom: 40 }}
    ListHeaderComponent={T.length ? <View style={{ paddingHorizontal: M, paddingTop: 4, gap: 16 }}>
      <View style={{ gap: 9 }}><View style={{ flexDirection: 'row', alignItems: 'baseline', gap: 6 }}><Texto tipo="cifra">{n}</Texto><Texto tipo="titulo" color="medio">de {T.length}</Texto></View><Barra parte={n / T.length} color="#e4ad3b" alto={9} /></View>
      {cerca && <Toque hunde={0.98} onPress={() => setVeo(cerca)} estilo={{ borderRadius: 24, padding: 16, gap: 8, backgroundColor: `#e4ad3b${t.oscuro ? '26' : '30'}` }}><Texto tipo="nota" color="ambar" estilo={{ fontFamily: 'Inter_600SemiBold' }}>El que tienes más cerca</Texto><View style={{ flexDirection: 'row', alignItems: 'center', gap: 14 }}><Medalla x={cerca} tamano={64} /><View style={{ flex: 1, gap: 7 }}><View style={{ flexDirection: 'row', alignItems: 'baseline', gap: 8 }}><Texto tipo="titulo" numberOfLines={1} estilo={{ flex: 1 }}>{cerca.title}</Texto><Texto tipo="fuerte">{deCuanto(cerca, lleva[cerca.id], '/')}</Texto></View><Barra parte={parte(cerca)} color="#e4ad3b" /><Texto tipo="chico" color="medio" numberOfLines={2}>{objetivoDeLogro(cerca) || cerca.description}</Texto></View></View></Toque>}
    </View> : null}
    ListEmptyComponent={q.isError ? <Fallo reintentar={q.refetch} /> : q.isPending ? <Siluetas n={5} alto={130} /> : <Vacio icono="medal" titulo="Ninguno aquí" />}
    renderItem={({ item: f }) => f.cab
      ? <View style={{ flexDirection: 'row', alignItems: 'center', gap: 9, paddingHorizontal: M, marginTop: 26, marginBottom: 12 }}><Icono nombre={f.cab.icono} tamano={21} color={f.cab.color} /><Texto tipo="titulo" estilo={{ flex: 1 }}>{f.cab.nombre}</Texto><Texto tipo="chico" color="medio">{f.cab.n} de {f.cab.de}</Texto></View>
      : <View style={{ flexDirection: 'row', paddingHorizontal: M, paddingBottom: 16 }}>{f.L.map((x) => { const si = tiene.has(x.id); return <Toque key={x.id} hunde={0.95} vibra="toque" onPress={() => setVeo(x)} accessibilityLabel={`${x.title}. ${si ? 'Conseguido' : 'Por conseguir'}. ${pie(x)}`} estilo={{ width: w, paddingHorizontal: 4, alignItems: 'center', gap: 3 }}><Medalla x={x} tiene={si} /><Texto tipo="chico" centro numberOfLines={3} color={si ? 'texto' : 'medio'} estilo={{ fontFamily: 'Inter_600SemiBold', marginTop: 4 }}>{x.title.replace(/^Tema completo: /, '')}</Texto><Texto tipo="nota" centro numberOfLines={2} color={si ? 'ambar' : 'medio'}>{pie(x)}</Texto></Toque> })}</View>} />
    <Hoja abierta={Boolean(veo)} alCerrar={() => setVeo(null)} pie={veo && tiene.has(veo.id) && mio ? <Boton texto="Compartir" icono="share" onPress={() => { const x = veo; setVeo(null); navigation.navigate('Historia', { que: 'logro', logro: { title: x.title, description: x.description, rarity: x.rarity, emoji: iconoDeLogro(x) } }) }} /> : null}>
      {veo && <View style={{ alignItems: 'center', gap: 8, paddingHorizontal: M, paddingBottom: 14 }}><Medalla x={veo} tiene={tiene.has(veo.id)} tamano={124} /><Texto tipo="grande" centro>{veo.title}</Texto><Texto color="medio" centro>{(tiene.has(veo.id) ? veo.description : objetivoDeLogro(veo)) || veo.description || 'Este se da a mano.'}</Texto>
        {!tiene.has(veo.id) && lleva[veo.id] && <View style={{ alignSelf: 'stretch', gap: 8, marginTop: 8 }}><Barra parte={parte(veo)} color="#e4ad3b" alto={10} /><Texto tipo="fuerte" centro>{deCuanto(veo, lleva[veo.id])}</Texto></View>}
        {!!gente[veo.id] && <Texto tipo="chico" color="ambar">{gente[veo.id].texto}</Texto>}</View>}
    </Hoja></Seccion>
}
