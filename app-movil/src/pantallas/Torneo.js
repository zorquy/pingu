// Un torneo: cuándo es, apuntarse, tu mesa mientras se juega y la clasificación al momento.
import { useEffect, useLayoutEffect, useMemo, useState } from 'react'
import { RefreshControl, ScrollView, Share, TextInput, View, useWindowDimensions } from 'react-native'
import { Image } from 'expo-image'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { BotonDeCabecera } from '../navegacion'
import { LETRA, M, Seccion, usarAcento, usarTema } from '../base/tema'
import { usarYo } from '../base/sesion'
import { supabase } from '../base/supabase'
import { lanzar } from '../base/datos'
import { avisar } from '../base/avisar'
import { WEB } from '../base/arranque'
import { Texto } from '../piezas/Texto'
import { Toque, vibrar } from '../piezas/Toque'
import { Icono } from '../piezas/Icono'
import { Html } from '../piezas/Html'
import { Hoja } from '../piezas/Hoja'
import { PestanasArriba } from '../piezas/PestanasArriba'
import { Avatar, Boton, Fallo, Fila, Siluetas, Vacio, nombreDe } from '../piezas/base'
import { computeStandings } from '../../../js/torneos/motor.js'
import { TERMINALES } from '../../../js/torneos/mesas.js'

export default function Torneo({ route, navigation }) {
  const { slug, previa } = route.params
  const t = usarTema(); const a = usarAcento('Jugar'); const yo = usarYo(); const qc = useQueryClient(); const { width } = useWindowDimensions()
  const [ver, setVer] = useState('info'); const [rb, setRb] = useState(3); const [apuntar, setApuntar] = useState(false); const [usuario, setUsuario] = useState(''); const [ahora, setAhora] = useState(Date.now())
  const k = ['torneo', slug, yo]
  const q = useQuery({ queryKey: k, refetchInterval: (x) => (x.state.data?.T?.status === 'in_progress' ? 20_000 : false), queryFn: async () => {
    const T = lanzar(await supabase.from('tournaments').select('*').eq('slug', slug).maybeSingle())
    if (!T) return { T: null }
    const [i, r] = await Promise.all([supabase.from('tournament_registrations').select('id, tournament_id, user_id, status, registered_at, dropped_at, dropped_after_round_id').eq('tournament_id', T.id).order('registered_at'), supabase.from('rounds').select('*').eq('tournament_id', T.id).order('round_number')])
    const I = i.data || [], R = r.data || []
    const m = R.length ? await supabase.from('tournament_matches').select('*').in('round_id', R.map((x) => x.id)).limit(3000) : { data: [] }
    const P = m.data || []
    const ids = [...new Set([...I.map((x) => x.user_id), ...P.flatMap((x) => [x.player_a_id, x.player_b_id]), T.admin_id].filter(Boolean))]
    const [g, s] = await Promise.all([ids.length ? supabase.from('user_profiles').select('id, username, display_name, avatar_url').in('id', ids) : { data: [] }, P.length ? supabase.from('match_results').select('match_id, result').in('match_id', P.map((x) => x.id)) : { data: [] }])
    return { T, I, R, P, G: g.data || [], S: s.data || [] }
  } })
  const d = q.data
  const T = d?.T || previa
  useEffect(() => { if (d?.T?.status !== 'in_progress') return; const x = setInterval(() => setAhora(Date.now()), 1000); return () => clearInterval(x) }, [d?.T?.status])
  useLayoutEffect(() => navigation.setOptions({ title: '', headerRight: () => <BotonDeCabecera icono="share" nombre="Compartir" onPress={() => Share.share({ message: `${T?.name || 'Torneo'}\n${WEB}/torneo/${slug}` })} /> }), [T?.name])
  const de = useMemo(() => new Map((d?.G || []).map((p) => [p.id, p])), [d])
  const num = useMemo(() => new Map((d?.R || []).map((r) => [r.id, r.round_number])), [d])
  const tabla = useMemo(() => { if (!d?.T || !d.P?.length) return []; const S = new Map(d.S.map((x) => [x.match_id, x.result])); const pl = new Map(d.I.filter((i) => i.status !== 'waitlisted').map((i) => [i.user_id, { id: i.user_id, dropped: i.status === 'dropped', droppedAfterRoundNumber: num.get(i.dropped_after_round_id) ?? null }])); for (const m of d.P) for (const u of [m.player_a_id, m.player_b_id]) if (u && !pl.has(u)) pl.set(u, { id: u, dropped: false, droppedAfterRoundNumber: null }); try { return computeStandings({ pairingSeed: d.T.pairing_seed, currentRoundNumber: d.R.length, players: [...pl.values()], matches: d.P.filter((m) => TERMINALES.has(m.status)).map((m) => ({ roundNumber: num.get(m.round_id), tableNumber: m.table_number, playerAId: m.player_a_id, playerBId: m.player_b_id, outcome: m.status === 'finished' ? S.get(m.id) || 'draw' : m.status, finishedAt: m.finished_at })) }).filter((e) => e.points > 0 || pl.has(e.playerId)) } catch { return [] } }, [d])
  if (q.isError && !d) return <Fallo reintentar={q.refetch} />
  if (d && !d.T) return <Vacio icono="trophy" titulo="Este torneo ya no está" />
  const mia = d?.I?.find((i) => i.user_id === yo && i.status !== 'dropped')
  const activos = d?.I?.filter((i) => i.status === 'active') || []
  const ronda = d?.R?.find((r) => r.status !== 'finished')
  const mesa = ronda && d.P.find((m) => m.round_id === ronda.id && [m.player_a_id, m.player_b_id].includes(yo))
  const rival = mesa && de.get(mesa.player_a_id === yo ? mesa.player_b_id : mesa.player_a_id)
  const cuando = T && new Date(T.start_at)
  const presencial = T?.modalidad === 'presencial'
  const abierto = d?.T?.status === 'registration_open'
  const inscribir = async () => { setApuntar(false); const { error } = await supabase.rpc('torneos_inscribirse', { p_torneo: d.T.id, p_tcg_live: usuario.trim(), p_cola: Boolean(d.T.max_players && activos.length >= d.T.max_players), p_codigo: null }); if (error) return avisar(error.message, 'error'); vibrar('bien'); avisar('Estás dentro', 'bien'); qc.invalidateQueries({ queryKey: k }) }
  const reportar = async (r) => { vibrar('golpe'); const { error } = await supabase.rpc('torneos_reportar', { p_partida: mesa.id, p_resultado: r, p_juego: 0 }); if (error) return avisar(error.message, 'error'); avisar('Apuntado. Falta que lo diga tu rival.', 'bien'); q.refetch() }
  const queda = ronda?.ends_at && Math.max(0, new Date(ronda.ends_at) - ahora)
  const nombre = (T?.name || '').replace(/\p{Extended_Pictographic}|️/gu, '').trim()
  return <Seccion value="Jugar"><ScrollView contentContainerStyle={{ paddingBottom: 60 }} stickyHeaderIndices={d ? [1] : undefined} refreshControl={<RefreshControl refreshing={false} onRefresh={q.refetch} tintColor={t.medio} />}>
    <View style={{ gap: 14, paddingBottom: 14 }}>
      {T?.banner_url && <Image source={T.banner_url} style={{ marginHorizontal: M, height: (width - 2 * M) / rb, borderRadius: 20 }} onLoad={(e) => setRb(Math.max(1.6, Math.min(5, e.source.width / e.source.height)))} contentFit="cover" cachePolicy="memory-disk" />}
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 16, paddingHorizontal: M }}><View style={{ width: 70, height: 76, borderRadius: 20, alignItems: 'center', justifyContent: 'center', backgroundColor: a.color }}><Texto tipo="grande" color={a.tinta}>{cuando?.getDate()}</Texto><Texto tipo="nota" color={a.tinta}>{cuando?.toLocaleDateString('es-ES', { month: 'short' })}</Texto></View><View style={{ flex: 1, gap: 4 }}><Texto tipo="grande" estilo={{ fontSize: 23, lineHeight: 28 }}>{nombre}</Texto><Texto tipo="chico" color="medio">{cuando?.toLocaleDateString('es-ES', { weekday: 'long' })}, {cuando?.toLocaleTimeString('es-ES', { hour: '2-digit', minute: '2-digit' })} · {presencial ? 'Presencial' : 'Online'}</Texto></View></View>
      {mesa && <View style={{ marginHorizontal: M, padding: 18, borderRadius: 24, gap: 14, backgroundColor: t.caja }}><View style={{ flexDirection: 'row', justifyContent: 'space-between' }}><Texto tipo="titulo">Mesa {mesa.table_number}</Texto>{queda != null && <Texto tipo="titulo" color={queda < 3e5 ? 'mal' : 'texto'} estilo={{ fontVariant: ['tabular-nums'] }}>{Math.floor(queda / 6e4)}:{String(Math.floor((queda % 6e4) / 1000)).padStart(2, '0')}</Texto>}</View><Fila sinRaya izquierda={<Avatar perfil={rival} tamano={52} />} titulo={mesa.is_bye ? 'Descansas: victoria' : nombreDe(rival)} debajo={`Ronda ${ronda.round_number}`} />{!mesa.is_bye && !TERMINALES.has(mesa.status) && <View style={{ flexDirection: 'row', gap: 10 }}><Boton texto="Gané" color="#22a06b" tinta="#fff" onPress={() => reportar('win')} estilo={{ flex: 1, paddingHorizontal: 4 }} /><Boton texto="Empate" suave onPress={() => reportar('draw')} estilo={{ flex: 1, paddingHorizontal: 4, backgroundColor: t.cajaAlta }} /><Boton texto="Perdí" color="#d64550" tinta="#fff" onPress={() => reportar('loss')} estilo={{ flex: 1, paddingHorizontal: 4 }} /></View>}</View>}
      {d && abierto && !presencial && <View style={{ paddingHorizontal: M }}><Boton texto={mia ? 'Estás dentro' : 'Apuntarme'} icono={mia ? 'check' : 'plus'} suave={Boolean(mia)} desactivado={Boolean(mia)} onPress={() => (yo ? setApuntar(true) : navigation.navigate('Entrar'))} /></View>}
      {d && abierto && presencial && <Texto color="medio" estilo={{ paddingHorizontal: M }}>Te apuntan allí, en la mesa de inscripción.</Texto>}
    </View>
    {d && <View style={{ backgroundColor: t.fondo }}><PestanasArriba elegida={ver} alElegir={setVer} opciones={[{ id: 'info', texto: 'Información', icono: 'info' }, ...(tabla.length ? [{ id: 'tabla', texto: 'Clasificación', icono: 'medal' }] : []), ...(d.R.length ? [{ id: 'rondas', texto: 'Rondas', icono: 'cruce' }] : []), ...(activos.length ? [{ id: 'gente', texto: 'Jugadores', icono: 'users' }] : [])]} /></View>}
    {!d ? <Siluetas n={5} /> : ver === 'info' ? <View style={{ padding: M, gap: 18 }}><View style={{ flexDirection: 'row', borderRadius: 20, backgroundColor: t.caja }}>{[[T.max_players || activos.length, 'plazas'], [T.swiss_rounds, 'rondas'], [`${T.round_time_minutes}'`, 'por ronda']].map(([n, x]) => <View key={x} style={{ flex: 1, alignItems: 'center', paddingVertical: 14 }}><Texto tipo="titulo">{n}</Texto><Texto tipo="nota" color="medio">{x}</Texto></View>)}</View>{(T.podium || []).slice(0, 3).map((u, i) => <View key={u} style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}><Icono nombre={i ? 'medal' : 'crown'} tamano={28} color={['#eab308', '#a9b8c4', '#b87a4a'][i]} /><Avatar perfil={de.get(u)} tamano={40} /><Texto tipo="fuerte">{nombreDe(de.get(u))}</Texto></View>)}{!!T.description && <Html html={T.description} chico />}</View>
      : ver === 'tabla' ? tabla.map((e, i) => { const p = de.get(e.playerId); return <Toque key={e.playerId} hunde={0.985} onPress={() => p?.username && navigation.navigate('Persona', { username: p.username, id: p.id, perfil: p })} estilo={{ flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 62, paddingHorizontal: M, backgroundColor: e.playerId === yo ? `${a.color}33` : 'transparent' }}><Texto tipo="fuerte" color={i < 3 ? 'ambar' : 'medio'} estilo={{ width: 26 }}>{i + 1}</Texto><Avatar perfil={p} tamano={40} /><Texto tipo="fuerte" numberOfLines={1} estilo={{ flex: 1 }}>{nombreDe(p)}</Texto><Texto tipo="chico" color="medio">{[e.wins, e.losses, e.draws ?? e.ties].filter((x) => x != null).join('-')}</Texto><Texto tipo="titulo" estilo={{ minWidth: 34, textAlign: 'right' }}>{e.points ?? e.matchPoints}</Texto></Toque> })
      : ver === 'rondas' ? [...d.R].reverse().map((r) => <View key={r.id} style={{ padding: M, paddingBottom: 0, gap: 4 }}><Texto tipo="titulo">{r.phase === 'top_cut' ? 'Eliminatoria' : `Ronda ${r.round_number}`}</Texto>{d.P.filter((m) => m.round_id === r.id).sort((x, y) => x.table_number - y.table_number).map((m) => { const s = d.S.find((x) => x.match_id === m.id)?.result; const A = s === 'a_wins' || m.status === 'bye' || m.status === 'forfeit_b', B = s === 'b_wins' || m.status === 'forfeit_a'; return <View key={m.id} style={{ flexDirection: 'row', alignItems: 'center', gap: 10, minHeight: 48 }}><Texto tipo="nota" color="medio" estilo={{ width: 22 }}>{m.table_number}</Texto><Texto tipo={A ? 'fuerte' : 'normal'} color={A ? 'texto' : 'medio'} numberOfLines={1} estilo={{ flex: 1, textAlign: 'right' }}>{nombreDe(de.get(m.player_a_id))}</Texto><Icono nombre="cruce" tamano={16} color="tenue" /><Texto tipo={B ? 'fuerte' : 'normal'} color={B ? 'texto' : 'medio'} numberOfLines={1} estilo={{ flex: 1 }}>{m.player_b_id ? nombreDe(de.get(m.player_b_id)) : 'descansa'}</Texto></View> })}</View>)
      : activos.map((i) => { const p = de.get(i.user_id); return <Fila key={i.id} izquierda={<Avatar perfil={p} />} titulo={nombreDe(p)} onPress={() => p?.username && navigation.navigate('Persona', { username: p.username, id: p.id, perfil: p })} /> })}
  </ScrollView>
    <Hoja abierta={apuntar} alCerrar={() => setApuntar(false)} titulo="Apuntarme" pie={<Boton texto={d?.T?.max_players && activos.length >= d.T.max_players ? 'Ponerme en la cola' : 'Apuntarme'} desactivado={!usuario.trim()} onPress={inscribir} />}><View style={{ paddingHorizontal: M, gap: 12, paddingBottom: 10 }}><Texto color="medio">Tu usuario en Pokémon TCG Live, para que tu rival te encuentre.</Texto><TextInput value={usuario} onChangeText={setUsuario} placeholder="Tu usuario" placeholderTextColor={t.medio} autoCapitalize="none" autoCorrect={false} style={{ height: 54, borderRadius: 18, paddingHorizontal: 18, fontSize: 17, fontFamily: LETRA.media, color: t.texto, backgroundColor: t.caja }} /></View></Hoja>
  </Seccion>
}
