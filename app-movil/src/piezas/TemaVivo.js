// Un tema del foro con lo último que se ha dicho (1736): en Inicio como una conversación, con su
// bocadillo; en las listas del foro, en filas como las de un chat. Las frases, de js/foro-vivo.js.
import { memo } from 'react'
import { View } from 'react-native'
import { Image } from 'expo-image'
import { useNavigation } from '@react-navigation/native'
import { useQuery } from '@tanstack/react-query'
import { M, usarAcento, usarTema } from '../base/tema'
import { usarYo } from '../base/sesion'
import { supabase } from '../base/supabase'
import { lanzar } from '../base/datos'
import { Texto } from './Texto'
import { Toque } from './Toque'
import { Icono } from './Icono'
import { Avatar, deLaWeb, nombreDe } from './base'
import { cuantasRespuestas, respuestas, temasConLoUltimo } from '../../../js/foro-vivo.js'
import { PERFIL_POKEDOC, firmaPokedoc, haceCuanto } from '../../../js/foro-comun.js'
import { estaSinLeer, marcasDeLectura } from '../../../js/foro-lecturas.js'
import { iconoDeSala } from '../../../js/foro-salas.js'
import { misBloqueados } from '../../../js/bloqueos.js'

const FUERTE = { fontFamily: 'Inter_600SemiBold' }
const hace = (x) => haceCuanto(x.last_post_at).replace(/^hace /, '').replace('un momento', 'ahora')
// Los temas con su frase, quién la dice y si te falta por leer.
export async function pedirTemas(yo, opciones = {}) {
  const [bloqueados, marcas] = await Promise.all([yo ? misBloqueados(yo).catch(() => null) : null, marcasDeLectura(yo)])
  const T = await temasConLoUltimo(supabase, { ...opciones, bloqueados })
  const ids = [...new Set(T.map((x) => x.dicho.autor).filter(Boolean))]
  const [G, S] = await Promise.all([ids.length ? supabase.from('user_profiles').select('id, username, display_name, avatar_url').in('id', ids).then(lanzar) : [], supabase.from('forum_boards').select('id, name, slug').in('id', [...new Set(T.map((x) => x.board_id))]).then(lanzar)])
  return T.map((x) => { const s = S.find((y) => y.id === x.board_id); return { ...x, sala: s?.name, icono: s ? iconoDeSala(s) : 'messageSquare', nuevo: estaSinLeer(x, marcas), quien: firmaPokedoc(x, x.dicho.autor) ? PERFIL_POKEDOC : G.find((p) => p.id === x.dicho.autor) } })
}
// En Inicio, tres y ninguno cerrado: allí no se puede entrar a hablar.
export const usarForoVivo = () => { const yo = usarYo(); return useQuery({ queryKey: ['foro-vivo', yo], queryFn: () => pedirTemas(yo, { limite: 3 }) }) }

const Punto = ({ color }) => <View accessibilityLabel="Sin leer" style={{ width: 9, height: 9, borderRadius: 5, backgroundColor: color }} />
const Foto = ({ x, lado, radio, estilo }) => (x.dicho?.foto ? <Image source={deLaWeb(x.dicho.foto)} style={[{ width: lado, height: lado, borderRadius: radio }, estilo]} contentFit="cover" transition={120} recyclingKey={x.id} /> : null)
const abre = (nav, x) => () => nav.navigate('Tema', { id: x.id, titulo: x.title })

export const TemaEnBocadillo = memo(function TemaEnBocadillo({ x }) {
  const t = usarTema(), a = usarAcento('Comunidad'), nav = useNavigation()
  return <Toque onPress={abre(nav, x)} hunde={0.98} estilo={{ borderRadius: 24, padding: 14, gap: 11, backgroundColor: t.caja }}>
    <View style={{ flexDirection: 'row', alignItems: 'flex-start', gap: 10 }}>
      {x.nuevo && <View style={{ height: 22, justifyContent: 'center', marginRight: -3 }}><Punto color={a.color} /></View>}
      <Texto tipo="fuerte" numberOfLines={2} estilo={{ flex: 1, fontSize: 17, lineHeight: 22 }}>{x.title}</Texto>
      {!!x.sala && <View style={{ minHeight: 24, maxWidth: '42%', paddingHorizontal: 10, borderRadius: 12, justifyContent: 'center', backgroundColor: `${a.color}24` }}><Texto tipo="nota" numberOfLines={1} color={a.color} estilo={FUERTE}>{x.sala}</Texto></View>}
    </View>
    <View style={{ flexDirection: 'row', gap: 9, alignItems: 'flex-end' }}>
      <Avatar perfil={x.quien} tamano={32} />
      <View style={{ flex: 1, borderRadius: 18, borderBottomLeftRadius: 5, paddingHorizontal: 13, paddingVertical: 9, backgroundColor: t.cajaAlta }}>
        <Texto tipo="nota" numberOfLines={1} color={a.color} estilo={FUERTE}>{nombreDe(x.quien)}</Texto>
        <Texto tipo="chico" numberOfLines={2}>{x.dicho?.dice || 'Ha escrito aquí'}</Texto>
      </View>
      <Foto x={x} lado={58} radio={13} />
    </View>
    <View style={{ flexDirection: 'row', justifyContent: 'space-between', paddingLeft: 41 }}><Texto tipo="nota" color="medio">{cuantasRespuestas(x)}</Texto><Texto tipo="nota" color="medio">{hace(x)}</Texto></View>
  </Toque>
})
export const FilaDeTema = memo(function FilaDeTema({ x, sinSala, primera }) {
  const t = usarTema(), a = usarAcento('Comunidad'), nav = useNavigation(), n = respuestas(x)
  return <Toque onPress={abre(nav, x)} hunde={0.985} estilo={{ flexDirection: 'row', gap: 13, marginHorizontal: M, paddingVertical: 13, borderTopWidth: primera ? 0 : 1, borderColor: t.raya }}>
    <View><Avatar perfil={x.quien} tamano={50} />{!sinSala && <View style={{ position: 'absolute', right: -3, top: 32, width: 22, height: 22, borderRadius: 11, borderWidth: 2, borderColor: t.fondo, backgroundColor: a.color, alignItems: 'center', justifyContent: 'center' }}><Icono nombre={x.icono} tamano={12} color={a.tinta} /></View>}</View>
    <View style={{ flex: 1, gap: 3 }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>{x.nuevo && <Punto color={a.color} />}{x.is_pinned && sinSala && <Icono nombre="pin" tamano={14} color={a.color} />}<Texto tipo="fuerte" numberOfLines={1} estilo={{ flex: 1, ...(x.nuevo && { fontFamily: 'Inter_700Bold' }) }}>{x.title}</Texto><Texto tipo="nota" color={x.nuevo ? a.color : 'medio'}>{hace(x)}</Texto></View>
      <Texto tipo="chico" color="medio" numberOfLines={2}><Texto tipo="chico" estilo={FUERTE}>{nombreDe(x.quien)}: </Texto>{x.dicho?.dice || 'ha escrito aquí'}</Texto>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12, marginTop: 3 }}>
        {!sinSala && !!x.sala && <Texto tipo="nota" numberOfLines={1} color={a.color} estilo={{ ...FUERTE, flexShrink: 1 }}>{x.sala}</Texto>}
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 5 }}><Icono nombre="messageSquare" tamano={14} color="medio" /><Texto tipo="nota" color="medio">{n}</Texto></View>
        {x.solved_post_id && <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}><Icono nombre="checkCircle" tamano={14} color={t.bien} /><Texto tipo="nota" color={t.bien}>Resuelto</Texto></View>}
        {x.is_locked && <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}><Icono nombre="lock" tamano={13} color="medio" /><Texto tipo="nota" color="medio">Cerrado</Texto></View>}
      </View>
    </View>
    <Foto x={x} lado={62} radio={13} estilo={{ alignSelf: 'center' }} />
  </Toque>
})
// Al leerlo, su punto se va de todas las listas sin volver a pedirlas.
export function yaLeido(qc, id) {
  const L = (T) => (Array.isArray(T) && T.some((x) => x.id === id && x.nuevo) ? T.map((x) => (x.id === id ? { ...x, nuevo: false } : x)) : T)
  for (const k of ['temas', 'foro-vivo']) qc.setQueriesData({ queryKey: [k] }, L)
  qc.setQueriesData({ queryKey: ['sala'] }, (d) => (d?.T ? { ...d, T: L(d.T) } : d))
}
export const foroHaCambiado = (qc) => { for (const k of ['temas', 'foro-vivo', 'sala']) qc.invalidateQueries({ queryKey: [k] }) }
