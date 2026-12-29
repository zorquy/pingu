// Los avisos (1738): por días, con la foto de la carta o la cara de quien es, y un botón en lo que espera respuesta.
import { useEffect, useLayoutEffect, useMemo, useState } from 'react'
import { View } from 'react-native'
import { Image } from 'expo-image'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { FlashList } from '../piezas/Lista'
import { BotonDeCabecera } from '../navegacion'
import { M, Seccion, usarAcento, usarTema } from '../base/tema'
import { usarYo } from '../base/sesion'
import { supabase } from '../base/supabase'
import { lanzar } from '../base/datos'
import { Tirar } from '../piezas/Tirar'
import { Texto } from '../piezas/Texto'
import { Toque, vibrar } from '../piezas/Toque'
import { Icono } from '../piezas/Icono'
import { Carta } from '../piezas/Carta'
import { Deslizable } from '../piezas/Deslizable'
import { Avatar, Fallo, Ficha, Siluetas, Vacio } from '../piezas/base'
import { AvisosApagados } from '../piezas/OfrecerAvisos'
import { AvisoEntero } from '../piezas/AvisoEntero'
import { abrirAviso } from '../datos/abrir-aviso'
import { usarCarasDeAvisos } from '../datos/caras-de-avisos'
import { SinCuenta } from './Coleccion'
import { Medalla } from './Logros'
import { seccionDeAviso } from '../../../js/numeros-seccion.js'
import { tramoDe } from '../../../js/avisos-grupos.js'
import { haceCuanto } from '../../../js/foro-comun.js'

const ICONO_AVISO = [[/^carta_/, 'trendingUp'], [/^set_/, 'cards'], [/^reto/, 'flame'], [/mensaje|message/, 'mail'], [/foro|forum|thread|post|reply/, 'messageSquare'], [/trato|trade|offer|cruce|cambio/, 'arrowLeftRight'], [/torneo|tournament|round|match/, 'trophy'], [/guide|guia/, 'bookOpen'], [/follow|seguid/, 'user'], [/price|precio/, 'trendingUp'], [/achiev|logro/, 'medal'], [/evento/, 'calendar'], [/tienda/, 'store'], [/comment/, 'messageSquare'], [/invitado/, 'gift']]
const DE_SECCION = { Comunidad: ['messageSquare', '#e0578a'], Jugar: ['trophy', '#8d63e0'], 'Colección': ['arrowLeftRight', '#c98f1f'], Mensajes: ['mail', '#c98f1f'] }
const iconoDe = (x) => ICONO_AVISO.find(([r]) => r.test(x.type))?.[1] || DE_SECCION[seccionDeAviso(x.type)]?.[0] || 'bell'
const colorDe = (x) => (/precio|price/.test(x.type) ? '#2b9d6c' : DE_SECCION[seccionDeAviso(x.type)]?.[1] || '#4c86b5')
// Los montones de la fila de arriba. Las guías y la gente van con el foro: es lo que te dicen otros.
const MONTONES = [['cambios', 'Cambios', 'arrowLeftRight', (x) => /^(cambio_|trade_)/.test(x.type) || seccionDeAviso(x.type) === 'Mensajes'], ['cartas', 'Cartas', 'trendingUp', (x) => seccionDeAviso(x.type) === 'Colección' && !/^(cambio_|trade_)/.test(x.type)], ['foro', 'Foro y gente', 'messageSquare', (x) => seccionDeAviso(x.type) === 'Comunidad' || /^(guide_|comment_|new_follower|creador_|private_message)/.test(x.type)], ['jugar', 'Jugar', 'trophy', (x) => seccionDeAviso(x.type) === 'Jugar']]
// Lo que espera algo de ti, y solo mientras no lo has visto.
const botonDe = (x) => (x.read_at || !x.link ? null : /^(forum_(reply|mention)|comment_reply|private_message)$/.test(x.type) ? 'Contestar' : /^cambio_/.test(x.type) ? 'Ver el cambio' : /^tienda_(oferta|fotos)$/.test(x.type) ? 'Ver la oferta' : x.type === 'torneo_ronda' ? 'Ver tu mesa' : null)

function Cara({ x, cara, fondo }) {
  const chapa = (abajo) => <View style={{ position: 'absolute', right: -5, bottom: abajo, width: 24, height: 24, borderRadius: 12, borderWidth: 2.5, borderColor: fondo, backgroundColor: colorDe(x), alignItems: 'center', justifyContent: 'center' }}><Icono nombre={iconoDe(x)} tamano={12} color="#fff" /></View>
  if (cara?.carta) return <View style={{ width: 46 }}><Carta carta={cara.carta} ancho={42} />{chapa(-5)}</View>
  if (cara?.gente) return <View style={{ width: 46, height: 46 }}><Avatar perfil={cara.gente} tamano={46} />{chapa(-5)}</View>
  if (cara?.logro) return <View style={{ width: 46 }}><Medalla x={cara.logro} tamano={50} /></View>
  if (cara?.logo) return <View style={{ width: 46, height: 46, justifyContent: 'center' }}><Image source={cara.logo} style={{ width: 46, height: 34 }} contentFit="contain" cachePolicy="memory-disk" />{chapa(-5)}</View>
  return <View style={{ width: 46, height: 46, borderRadius: 23, alignItems: 'center', justifyContent: 'center', backgroundColor: `${colorDe(x)}2e` }}><Icono nombre={iconoDe(x)} tamano={22} color={colorDe(x)} /></View>
}
export function Avisos({ navigation, route }) {
  const pide = route.params?.aviso || route.params?.titulo ? route.params : null, [leo, setLeo] = useState(null), [ver, setVer] = useState('')
  useEffect(() => { if (pide) { setLeo(pide); navigation.setParams({ aviso: undefined, titulo: undefined, texto: undefined, fuera: undefined }) } }, [pide])
  const yo = usarYo(), t = usarTema(), qc = useQueryClient(), a = usarAcento('Comunidad'), k = ['avisos', yo]
  const q = useQuery({ queryKey: k, enabled: Boolean(yo), queryFn: async () => lanzar(await supabase.from('user_notifications').select('id, type, title, body, link, read_at, created_at').eq('recipient_id', yo).order('created_at', { ascending: false }).limit(80)) })
  const T = q.data || [], caras = usarCarasDeAvisos(T), hay = T.some((x) => !x.read_at)
  const montones = MONTONES.map(([id, texto, icono, es]) => ({ id, texto, icono, L: T.filter(es) })).filter((m) => m.L.length), puesto = montones.find((m) => m.id === ver)
  const filas = useMemo(() => { let antes = null; return (puesto ? puesto.L : T).flatMap((x) => { const d = tramoDe(x.created_at), F = d === antes ? [] : [{ id: `dia-${x.id}`, dia: d }]; antes = d; return [...F, x] }) }, [q.data, ver])
  const todos = async () => { vibrar('bien'); const ahora = new Date().toISOString(); qc.setQueryData(k, (L) => L.map((x) => ({ ...x, read_at: x.read_at || ahora }))); await supabase.from('user_notifications').update({ read_at: ahora }).eq('recipient_id', yo).is('read_at', null); qc.invalidateQueries({ queryKey: ['no-leidos'] }) }
  useLayoutEffect(() => navigation.setOptions({ title: 'Avisos', headerRight: () => hay ? <BotonDeCabecera icono="checkSquare" nombre="Marcar todos como leídos" onPress={todos} /> : null }), [hay])
  if (!yo) return <SinCuenta icono="bell" titulo="Tus avisos" texto="Entra y te diremos cuándo te contestan o sube una carta tuya." />
  const abrir = (x) => { if (!x.read_at) { qc.setQueryData(k, (L) => L.map((y) => y.id === x.id ? { ...y, read_at: new Date().toISOString() } : y)); supabase.from('user_notifications').update({ read_at: new Date().toISOString() }).eq('id', x.id).then(() => qc.invalidateQueries({ queryKey: ['no-leidos'] }), () => {}) } abrirAviso(navigation, x) }
  return <Seccion value="Comunidad"><AvisoEntero x={leo} cerrar={() => setLeo(null)} /><FlashList data={filas} extraData={caras} keyExtractor={(x) => x.id} getItemType={(x) => (x.dia ? 'dia' : 'aviso')} contentContainerStyle={{ paddingBottom: 60 }} refreshControl={<Tirar onRefresh={q.refetch} />}
    ListHeaderComponent={<><AvisosApagados />{montones.length > 1 && <Deslizable contentContainerStyle={{ gap: 8, paddingHorizontal: M, paddingVertical: 8 }}><Ficha texto="Todos" puesta={!puesto} onPress={() => setVer('')} />{montones.map((m) => <Ficha key={m.id} texto={m.texto} icono={m.icono} n={m.L.filter((x) => !x.read_at).length || null} puesta={puesto === m} onPress={() => setVer(m.id)} />)}</Deslizable>}</>}
    ListEmptyComponent={q.isPending ? <Siluetas n={8} /> : q.isError ? <Fallo reintentar={q.refetch} /> : <Vacio icono="bell" titulo="Todo visto" />}
    renderItem={({ item: x }) => {
      if (x.dia) return <Texto tipo="titulo" estilo={{ paddingHorizontal: M, marginTop: 18, marginBottom: 8 }}>{x.dia}</Texto>
      const b = botonDe(x)
      return <Toque hunde={0.985} onPress={() => abrir(x)} estilo={{ flexDirection: 'row', gap: 14, paddingHorizontal: M, paddingVertical: 13, backgroundColor: x.read_at ? 'transparent' : `${a.color}1c` }}><Cara x={x} cara={caras[x.id]} fondo={t.fondo} /><View style={{ flex: 1, gap: 2 }}><View style={{ flexDirection: 'row', gap: 10 }}><Texto tipo="fuerte" numberOfLines={2} estilo={{ flex: 1 }}>{x.title}</Texto><Texto tipo="nota" color="medio" estilo={{ marginTop: 3 }}>{haceCuanto(x.created_at).replace(/^hace /, '')}</Texto></View>{!!x.body && <Texto tipo="chico" color="medio" numberOfLines={2}>{x.body}</Texto>}{b && <View style={{ alignSelf: 'flex-start', height: 36, justifyContent: 'center', paddingHorizontal: 16, borderRadius: 18, marginTop: 8, backgroundColor: a.color }}><Texto tipo="chico" color={a.tinta} estilo={{ fontFamily: 'Inter_600SemiBold' }}>{b}</Texto></View>}</View></Toque>
    }} /></Seccion>
}
