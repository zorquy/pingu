// Tu mesa a pantalla completa: sale contra quién juegas, el reloj, y al acabar dices cómo quedó con
// un toque. La pantalla no se apaga mientras juegas.
import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import { ScrollView, TextInput, View, useWindowDimensions } from 'react-native'
import Animated, { FadeIn, FadeOut, SlideInDown, SlideInUp, ZoomIn } from 'react-native-reanimated'
import { LinearGradient } from 'expo-linear-gradient'
import * as Portapapeles from 'expo-clipboard'
import * as Brillo from 'expo-brightness'
import { useKeepAwake } from 'expo-keep-awake'
import Svg, { Line, Path, Rect } from 'react-native-svg'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { LETRA, M, Seccion, usarTema } from '../base/tema'
import { usarYo } from '../base/sesion'
import { supabase } from '../base/supabase'
import { lanzar } from '../base/datos'
import { avisar } from '../base/avisar'
import { guardarPreferencia, leerPreferencia } from '../base/preferencias'
import { Texto } from '../piezas/Texto'
import { Toque, vibrar } from '../piezas/Toque'
import { Icono } from '../piezas/Icono'
import { Hoja } from '../piezas/Hoja'
import { Avatar, Boton, Fallo, Siluetas, Vacio, nombreDe } from '../piezas/base'
import { anchoDe } from '../piezas/bloques'
import { AMBAR, Anillo, Caja, Chapa, ORO, RelojGrande, VERDE, mmss, usarReloj } from '../piezas/torneo'
import { Camino, TuLista } from './Torneo'
import { QR } from './Tuyo'
import { AvisarRonda } from '../piezas/OfrecerAvisos'
import { usarRondaViva } from '../datos/ronda-viva'
import { estoy, llamarJuez, quitarReporte, reclamarAusencia, reportar, usarTorneo } from '../datos/torneo'
import { estadoDeMesa, nombreDeRonda, recordDe, tuMesa } from '../datos/torneo-reglas'

const MORADO = ['#4c2a9e', '#2a1a5e', '#7c2338']
export function TuMesa({ route, navigation }) {
  useKeepAwake()
  const { slug } = route.params; const x = usarTorneo(slug); const { d, ronda, ultima, mesa, de, puesto } = x; const yo = usarYo(); const t = usarTema(); const s = useSafeAreaInsets(); const { width } = useWindowDimensions(); const w = anchoDe(width, 3)
  const enVivo = usarRondaViva(x, yo); const [hoja, setHoja] = useState(null); const [va, setVa] = useState(false); const [intro, setIntro] = useState(false); const antes = useRef(null)
  useLayoutEffect(() => navigation.setOptions({ headerShown: false }), [])
  useEffect(() => { if (route.params.ver === 'juez') { setHoja('juez'); navigation.setParams({ ver: null }) } }, [route.params.ver])
  const r = ronda || ultima, m = d && tuMesa(d, r, mesa, yo), rival = m && de.get(m.rival), viva = m && !['fin', 'libre'].includes(m.fase) && r.status === 'active'
  // «Mesa 7, contra Misty»: una vez por ronda, al empezar.
  useEffect(() => { if (viva && m.rival && leerPreferencia('ronda-vista') !== r.id) { guardarPreferencia('ronda-vista', r.id); setIntro(true); vibrar('golpe'); const k = setTimeout(() => setIntro(false), 4200); return () => clearTimeout(k) } }, [r?.id, r?.status, Boolean(viva)])
  useEffect(() => { if (m && antes.current && antes.current !== m.fase) { if (m.fase === 'fin') vibrar(m.como === 'pierde' ? 'mal' : 'bien'); if (m.fase === 'disputa') vibrar('mal') } antes.current = m?.fase }, [m?.fase])
  if (x.isError && !d) return <Fallo reintentar={x.refetch} />
  if (x.nohay) return <Vacio icono="trophy" titulo="Este torneo ya no está" />
  if (!d) return <View style={{ flex: 1, paddingTop: s.top + 40 }}><Siluetas n={4} alto={110} /></View>
  if (d.T.status === 'finished' && d.T.champion_id === yo) return <Campeon x={x} yo={yo} navigation={navigation} s={s} />
  const hacer = async (f) => { setVa(true); try { return await f() } catch (e) { vibrar('mal'); avisar(e.message, 'error') } finally { setVa(false) } }
  const digo = async (k) => { vibrar('golpe'); const que = await hacer(() => reportar(d.T, mesa, k, m.juego)); if (que === 'conciliado') avisar('Los dos decís lo mismo', 'bien'); if (que === 'disputa') avisar('No coincidís: va un juez', 'error'); if (que === 'sin_checkin') avisar('Se decidió por no presentarse', 'error') }
  const rec = (u) => recordDe(puesto.get(u))
  const barra = (titulo, derecha) => <View style={{ height: 54, flexDirection: 'row', alignItems: 'center', gap: 6, paddingHorizontal: 8, marginTop: s.top }}><Toque accessibilityLabel="Volver" hunde={0.88} onPress={navigation.goBack} estilo={{ width: 46, height: 46, alignItems: 'center', justifyContent: 'center' }}><Icono nombre="arrowLeft" tamano={25} color="#fff" /></Toque><Texto tipo="titulo" color="#fff" numberOfLines={1} estilo={{ flex: 1 }}>{titulo}</Texto><View style={{ paddingRight: 8 }}>{derecha}</View></View>
  if (!viva) return <Entre enVivo={enVivo} x={x} m={m} r={r} yo={yo} barra={barra} s={s} navigation={navigation} slug={slug} />
  const jug = (p, u, mio) => <Toque disabled={mio} onPress={() => navigation.navigate('Persona', { username: p.username, id: u, perfil: p })} estilo={{ flex: 1, alignItems: 'center', gap: 6 }}><Avatar perfil={p} tamano={78} aro="#fff" /><Texto tipo="titulo" color="#fff" numberOfLines={1}>{mio ? 'Tú' : nombreDe(p)}</Texto><Texto tipo="chico" color="rgba(255,255,255,.75)">{rec(u)}</Texto></Toque>
  const tcg = d.I.find((i) => i.user_id === m.rival)?.tcg_live_username, rivalHaDicho = m.rivalDice && !m.dicho
  return <Seccion value="Jugar"><View style={{ flex: 1, backgroundColor: t.fondo }}><ScrollView contentContainerStyle={{ paddingBottom: s.bottom + 24 }}>
    <View style={{ borderBottomLeftRadius: 34, borderBottomRightRadius: 34, overflow: 'hidden', paddingBottom: 20 }}><LinearGradient colors={MORADO} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={{ position: 'absolute', inset: 0 }} />{barra(`Mesa ${mesa.table_number}`, <Chapa texto={r.phase === 'top_cut' ? nombreDeRonda(d, r) : `Ronda ${r.round_number} de ${d.T.swiss_rounds}`} color="#ddd2ff" />)}
      <View style={{ alignItems: 'center', paddingVertical: 8 }}>{r.ends_at ? <RelojGrande ronda={r} minutos={d.T.round_time_minutes} claro /> : <Icono nombre="trophy" tamano={80} color={ORO} />}</View>
      <View style={{ flexDirection: 'row', alignItems: 'center', paddingHorizontal: 16, marginTop: 8 }}>{jug(de.get(yo), yo, true)}<View style={{ alignItems: 'center', minWidth: 84 }}>{m.marcador ? <><Texto tipo="cifra" color="#fff">{m.marcador[0]}-{m.marcador[1]}</Texto><View style={{ flexDirection: 'row', gap: 6 }}>{[1, 2, 3].map((n) => <View key={n} style={{ width: n === m.juego ? 20 : 11, height: 11, borderRadius: 6, backgroundColor: { gana: '#4ade80', pierde: '#ff8080', empate: '#a9b8c4' }[m.confirmados[n]] || (n === m.juego ? '#fff' : 'rgba(255,255,255,.3)') }} />)}</View></> : <Texto tipo="grande" color="rgba(255,255,255,.55)">VS</Texto>}</View>{jug(rival, m.rival)}</View></View>
    {m.falta && !m.rivalDice && !m.dicho && <NoLlega m={m} rival={rival} alAcabar={() => reclamarAusencia(d.T, mesa)} />}
    {m.fase === 'estoy' ? <Estoy m={m} rival={rival} va={va} onPress={() => { vibrar('bien'); hacer(() => estoy(d.T, mesa)) }} />
      : m.fase === 'disputa' ? <Animated.View entering={FadeIn} style={{ padding: M, paddingTop: 26, gap: 14, alignItems: 'center' }}><View style={{ width: 84, height: 84, borderRadius: 42, alignItems: 'center', justifyContent: 'center', backgroundColor: AMBAR }}><Icono nombre="shield" tamano={42} color="#2a1a04" /></View><Texto tipo="grande" centro>No habéis dicho lo mismo</Texto><Texto color="medio" centro>Un juez lo mira y decide. Cuéntaselo en el chat de la mesa.</Texto><Boton texto="Abrir el chat" icono="messageSquare" onPress={() => setHoja('chat')} /></Animated.View>
      : m.fase === 'espera' ? <Animated.View key={m.juego} entering={FadeIn} style={{ padding: M, paddingTop: 26, gap: 16, alignItems: 'center' }}><Animated.View entering={ZoomIn.springify().damping(13)} style={{ width: 84, height: 84, borderRadius: 42, alignItems: 'center', justifyContent: 'center', backgroundColor: { win: VERDE, draw: '#5b7081', loss: '#d64550' }[m.dicho] }}><Icono nombre={{ win: 'check', draw: 'arrowLeftRight', loss: 'x' }[m.dicho]} tamano={44} color="#fff" /></Animated.View><Texto tipo="grande" centro>{{ win: 'Has dicho que ganas', draw: 'Has dicho empate', loss: 'Has dicho que pierdes' }[m.dicho]}</Texto><View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}><Avatar perfil={rival} tamano={30} /><Texto color="medio">Falta que lo diga {nombreDe(rival)}</Texto></View><Boton suave texto="Me he equivocado" icono="refreshCw" desactivado={va} onPress={() => hacer(() => quitarReporte(d.T, mesa, m.juego))} /></Animated.View>
      : <View style={{ padding: M, paddingTop: 18, gap: 14 }}>
        {rivalHaDicho ? <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12, padding: 12, borderRadius: 24, backgroundColor: `${AMBAR}2b` }}><Avatar perfil={rival} tamano={36} /><Texto tipo="fuerte" estilo={{ flex: 1 }}>{nombreDe(rival)} dice {{ win: 'que gana', draw: 'que empatáis', loss: 'que ganas tú' }[m.rivalDice]}. ¿Y tú?</Texto></View>
          : tcg ? <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12, height: 56, paddingLeft: 18, paddingRight: 8, borderRadius: 28, backgroundColor: t.caja }}><Icono nombre="gamepad" tamano={22} color="medio" /><Texto tipo="fuerte" numberOfLines={1} estilo={{ flex: 1 }}>{tcg}</Texto><Toque vibra="bien" onPress={() => { Portapapeles.setStringAsync(tcg); avisar('Copiado: búscalo en TCG Live', 'bien') }} estilo={{ height: 42, paddingHorizontal: 17, borderRadius: 21, justifyContent: 'center', backgroundColor: t.cajaAlta }}><Texto tipo="chico" estilo={{ fontFamily: 'Inter_600SemiBold' }}>Copiar</Texto></Toque></View> : null}
        <Texto tipo="titulo" centro>{m.marcador ? `¿Cómo ha quedado la ${m.juego}.ª?` : '¿Cómo ha quedado?'}</Texto>
        <View style={{ flexDirection: 'row', gap: 10 }}>{[['win', 'Gané', 'trophy', VERDE], ['draw', 'Empate', 'arrowLeftRight', '#5b7081'], ['loss', 'Perdí', 'x', '#d64550']].map(([k, n, i, c]) => <Toque key={k} disabled={va || (k === 'draw' && r.phase === 'top_cut')} hunde={0.93} onPress={() => digo(k)} accessibilityLabel={n} estilo={{ width: w, height: 112, borderRadius: 28, alignItems: 'center', justifyContent: 'center', gap: 9, backgroundColor: c, opacity: va || (k === 'draw' && r.phase === 'top_cut') ? 0.4 : 1 }}><Icono nombre={i} tamano={36} color="#fff" /><Texto tipo="titulo" color="#fff">{n}</Texto></Toque>)}</View></View>}
    <View style={{ flexDirection: 'row', gap: 10, paddingHorizontal: M, paddingTop: 4 }}>{[['messageSquare', 'Chat', '#f16da4', () => setHoja('chat')], ['flag', 'Juez', AMBAR, () => setHoja('juez')], ['layers', 'Tu mazo', '#9d7bf5', () => setHoja('mazo')], ['dado', 'Tablero', '#34b67f', () => navigation.navigate('Tablero', { hasta: r.ends_at, rival: rival && nombreDe(rival) })], ['barChart', 'Tabla', '#7cbae4', () => navigation.navigate('Torneo', { slug })]].map(([i, n, c, f]) => <Toque key={n} vibra="toque" onPress={f} estilo={{ flex: 1, height: 78, borderRadius: 22, alignItems: 'center', justifyContent: 'center', gap: 6, backgroundColor: t.caja }}><Icono nombre={i} tamano={25} color={c} /><Texto tipo="nota">{n}</Texto></Toque>)}</View>
  </ScrollView>
    {intro && <Empieza x={x} m={m} r={r} yo={yo} rec={rec} cerrar={() => setIntro(false)} />}
    <Chat abierta={hoja === 'chat'} cerrar={() => setHoja(null)} m={mesa} de={de} yo={yo} titulo="La mesa" />
    <Juez abierta={hoja === 'juez'} cerrar={() => setHoja(null)} llamar={async (motivo, detalle) => { setHoja(null); await hacer(() => llamarJuez(d.T, mesa, yo, motivo, detalle)); vibrar('bien'); avisar('Va un juez', 'bien') }} ya={d.C.some((c) => c.match_id === mesa.id)} />
    <TuLista abierta={hoja === 'mazo'} cerrar={() => setHoja(null)} x={{ ...x, yo, navigation }} />
  </View></Seccion>
}
// Tú estás y él no (1720). Al acabar el tiempo la mesa se cierra sola, y ganas: aquí solo se cuenta y se pide ya.
function NoLlega({ m, rival, alAcabar }) {
  const t = usarTema(); const q = usarReloj(m.falta), fin = q <= 0; const pedir = useRef(alAcabar); pedir.current = alAcabar
  // Si el reloj del móvil va adelantado, la base dice «pronto»: se vuelve a pedir a los diez segundos.
  useEffect(() => { if (!fin) return; const pide = () => pedir.current().catch(() => {}); pide(); const k = setInterval(pide, 10_000); return () => clearInterval(k) }, [fin])
  return <View accessibilityLiveRegion="polite" style={{ flexDirection: 'row', alignItems: 'center', gap: 13, marginHorizontal: M, marginTop: 18, padding: 14, borderRadius: 24, backgroundColor: t.caja }}><View style={{ opacity: 0.45 }}><Avatar perfil={rival} tamano={48} /></View><View style={{ flex: 1 }}><Texto tipo="fuerte">{nombreDe(rival)} no ha llegado</Texto><Texto tipo="chico" color="medio">{fin ? 'Se acabó su tiempo: la ronda es tuya' : 'Si no aparece, ganas la ronda'}</Texto></View>{!fin && <Texto tipo="grande" color="ambar" estilo={{ fontVariant: ['tabular-nums'] }}>{mmss(q)}</Texto>}</View>
}
function Estoy({ m, rival, va, onPress }) {
  const q = usarReloj(m.hasta)
  return <View style={{ padding: M, paddingTop: 24, gap: 16, alignItems: 'center' }}><Texto tipo="grande" centro>¿Estás listo?</Texto><Texto color="medio" centro>{m.listoEl ? `${nombreDe(rival)} ya está` : 'Dilo antes de que acabe el tiempo'} · {mmss(q)}</Texto><Toque disabled={va} hunde={0.94} onPress={onPress} estilo={{ width: 190, height: 190, borderRadius: 95, alignItems: 'center', justifyContent: 'center', gap: 6, backgroundColor: VERDE, opacity: va ? 0.6 : 1 }}><Icono nombre="zap" tamano={54} color="#fff" /><Texto tipo="grande" color="#fff">¡Estoy!</Texto></Toque></View>
}
// La pantalla partida: arriba tu rival, abajo tú.
function Empieza({ x, m, r, yo, rec, cerrar }) {
  const { width, height } = useWindowDimensions(); const h = height / 2, s = useSafeAreaInsets()
  const lado = (u, abajo) => { const p = x.de.get(u); return <View style={{ height: h, justifyContent: abajo ? 'flex-end' : 'flex-start', alignItems: 'center', paddingTop: abajo ? 0 : s.top + 64, paddingBottom: abajo ? s.bottom + 44 : 0 }}><Animated.View entering={(abajo ? SlideInDown : SlideInUp).delay(120).springify().damping(16)} style={{ alignItems: 'center', gap: 8 }}><Avatar perfil={p} tamano={150} aro="#fff" /><Texto tipo="grande" color="#fff">{abajo ? 'Tú' : nombreDe(p)}</Texto><Texto tipo="titulo" color="rgba(255,255,255,.8)">{rec(u)}</Texto></Animated.View></View> }
  return <Animated.View entering={FadeIn.duration(140)} exiting={FadeOut.duration(260)} style={{ position: 'absolute', inset: 0 }}><Toque hunde={1} onPress={cerrar} accessibilityLabel="Seguir" estilo={{ flex: 1, backgroundColor: '#c23a4e' }}><LinearGradient colors={['#e0566a', '#8f1f33']} style={{ position: 'absolute', left: 0, right: 0, top: 0, height: h + 60 }} /><Svg width={width} height={height} style={{ position: 'absolute' }}><Path d={`M0 ${h + 46} L${width} ${h - 46} L${width} ${height} L0 ${height} Z`} fill="#4c2a9e" /><Line x1={0} y1={h + 46} x2={width} y2={h - 46} stroke="#fff" strokeWidth={5} /></Svg>{lado(m.rival)}{lado(yo, true)}
    <Animated.View entering={ZoomIn.delay(420).springify().damping(11)} style={{ position: 'absolute', top: h - 60, left: width / 2 - 60, width: 120, height: 120, borderRadius: 60, alignItems: 'center', justifyContent: 'center', backgroundColor: '#fff' }}><Texto tipo="nota" color="#52717f" estilo={{ fontFamily: 'Inter_700Bold' }}>Mesa</Texto><Texto tipo="cifra" color="#0d1b2a" estilo={{ fontSize: 50, lineHeight: 54 }}>{x.mesa.table_number}</Texto></Animated.View>
    <View style={{ position: 'absolute', top: s.top + 14, alignSelf: 'center', height: 38, paddingHorizontal: 16, borderRadius: 19, justifyContent: 'center', backgroundColor: 'rgba(8,8,24,.55)' }}><Texto tipo="fuerte" color="#fff">{nombreDeRonda(x.d, r)}</Texto></View></Toque></Animated.View>
}
// Entre rondas: cómo te ha ido, cuánto falta para la siguiente y tu camino.
function Entre({ enVivo, x, m, r, yo, barra, s, navigation, slug }) {
  const { d, ronda, puesto, mov, de } = x; const t = usarTema(); const e = puesto.get(yo), como = m?.fase === 'fin' ? m.como : m?.fase === 'libre' ? 'gana' : null, n = mov.get(yo) || 0
  const M0 = ronda ? d.P.filter((p) => p.round_id === ronda.id && p.player_b_id) : [], fin = M0.filter((p) => estadoDeMesa(d, ronda, p) === 'fin').length, faltan = M0.length - fin, pronto = ronda?.status === 'pending', acabado = d.T.status === 'finished'
  const [c1, c2] = { gana: ['#1f8f60', '#0f4a35'], pierde: ['#8f3a45', '#3a161c'], empate: ['#4b6272', '#22303c'] }[como] || ['#4c2a9e', '#1d1140']
  return <Seccion value="Jugar"><View style={{ flex: 1, backgroundColor: t.fondo }}><ScrollView contentContainerStyle={{ gap: 14, paddingBottom: s.bottom + 30 }}>
    <View style={{ borderBottomLeftRadius: 34, borderBottomRightRadius: 34, overflow: 'hidden', paddingBottom: 26 }}><LinearGradient colors={[c1, c2]} style={{ position: 'absolute', inset: 0 }} />{barra(d.T.name.replace(/\p{Extended_Pictographic}|️/gu, '').trim())}
      <Animated.View entering={ZoomIn.springify().damping(14)} style={{ alignItems: 'center', gap: 8, paddingTop: 6 }}><Avatar perfil={de.get(yo)} tamano={96} aro="#fff" /><Texto tipo="cifra" color="#fff">{pronto ? `Mesa ${x.mesa?.table_number ?? ''}` : { gana: m?.fase === 'libre' ? 'Ronda libre' : '¡Victoria!', pierde: 'Otra vez será', empate: 'Empate' }[como] || (acabado ? 'Se acabó' : 'A esperar')}</Texto>{pronto && m?.rival && <Texto tipo="titulo" color="#ffffffc0">contra {nombreDe(de.get(m.rival))}</Texto>}
        {e && !pronto && <View style={{ flexDirection: 'row', gap: 30, marginTop: 8 }}>{[[como === 'gana' ? '+3' : como === 'empate' ? '+1' : '0', 'esta ronda'], [e.matchPoints, 'puntos'], [`${e.i + 1}.º`, n > 0 ? `subes ${n}` : n < 0 ? `bajas ${-n}` : 'tu puesto']].map(([v, k]) => <View key={k} style={{ alignItems: 'center' }}><Texto tipo="grande" color="#fff">{v}</Texto><Texto tipo="nota" color="#ffffffb0">{k}</Texto></View>)}</View>}</Animated.View></View>
    <Caja estilo={{ gap: 16 }}><Texto tipo="fuerte">Tu camino</Texto><Camino d={d} yo={yo} /></Caja>
    {ronda?.status === 'active' && M0.length > 0 && <Caja estilo={{ flexDirection: 'row', alignItems: 'center', gap: 16 }}><Anillo tam={78} pct={fin / M0.length} color="#9d7bf5" fondo={t.cajaAlta} grueso={9}><Texto tipo="titulo">{fin}/{M0.length}</Texto></Anillo><View style={{ flex: 1 }}><Texto tipo="titulo">{faltan ? `Faltan ${faltan} ${faltan === 1 ? 'mesa' : 'mesas'}` : 'Han acabado todas'}</Texto><Texto tipo="chico" color="medio">{faltan ? 'Te avisamos cuando salga la siguiente' : 'La siguiente está al salir'}</Texto></View></Caja>}
    <AvisarRonda v={enVivo} />
    <Boton suave texto={acabado ? 'Ver cómo ha quedado' : 'Ver las mesas y la tabla'} icono="layoutGrid" onPress={() => navigation.navigate('Torneo', { slug })} estilo={{ marginHorizontal: M }} />
  </ScrollView></View></Seccion>
}
const COLORES = [ORO, '#f16da4', '#7cbae4', '#34d399', '#fff']
function Campeon({ x, yo, navigation, s }) {
  const { width, height } = useWindowDimensions(); const ref = useRef(null); const { d, de, puesto } = x, e = puesto.get(yo)
  useEffect(() => { vibrar('bien') }, [])
  return <View style={{ flex: 1 }}><View ref={ref} collapsable={false} style={{ flex: 1 }}><LinearGradient colors={['#6a4408', '#2a1b05', '#0b1219']} style={{ position: 'absolute', inset: 0 }} /><Svg width={width} height={height} style={{ position: 'absolute' }}>{Array.from({ length: 58 }, (_, i) => <Rect key={i} x={(i * 97) % width} y={(i * 61) % (height * 0.5)} width={8} height={14} rx={2} fill={COLORES[i % 5]} opacity={0.75} transform={`rotate(${(i * 47) % 180} ${(i * 97) % width} ${(i * 61) % (height * 0.5)})`} />)}</Svg>
    <Animated.View entering={ZoomIn.springify().damping(11)} style={{ flex: 1, alignItems: 'center', justifyContent: 'center', gap: 12 }}><Icono nombre="crown" tamano={64} color={ORO} /><Avatar perfil={de.get(yo)} tamano={170} aro={ORO} /><Texto tipo="cifra" color="#fff" estilo={{ fontSize: 46, lineHeight: 52 }}>¡Campeón!</Texto><Texto tipo="titulo" color="#f3dca3" centro estilo={{ paddingHorizontal: 30 }}>{d.T.name}</Texto><View style={{ flexDirection: 'row', gap: 34, marginTop: 14 }}>{[[recordDe(e), 'tu récord'], ['1.º', `de ${d.I.filter((i) => i.status !== 'waitlisted').length}`]].map(([n, k]) => <View key={k} style={{ alignItems: 'center' }}><Texto tipo="grande" color="#fff">{n}</Texto><Texto tipo="nota" color="#d8c79c">{k}</Texto></View>)}</View><Texto tipo="fuerte" color="rgba(255,255,255,.5)" estilo={{ marginTop: 16 }}>pokedoc.es</Texto></Animated.View></View>
    <View style={{ position: 'absolute', left: M, right: M, bottom: s.bottom + 20, gap: 10 }}><Boton texto="A tu historia" icono="instagram" color={ORO} tinta="#1a1204" onPress={() => navigation.navigate('Historia', { que: 'torneo', torneo: { nombre: d.T.name, texto: `${recordDe(e)} · 1.º de ${d.I.filter((i) => i.status !== 'waitlisted').length}` } })} /><Boton texto="Cerrar" color="rgba(255,255,255,.14)" tinta="#fff" onPress={navigation.goBack} /></View></View>
}
const MOTIVOS = [['ausente', 'user', 'No aparece', '#7cbae4'], ['desconexion', 'zap', 'Se ha cortado', AMBAR], ['resultado', 'cruce', 'No coincidimos', '#e5484d'], ['reglas', 'bookOpen', 'Una regla', '#34b67f']]
function Juez({ abierta, cerrar, llamar, ya }) {
  const t = usarTema(); const { width } = useWindowDimensions(); const w = anchoDe(width, 2, 12); const [k, setK] = useState(null); const [x, setX] = useState('')
  useEffect(() => { if (abierta) { setK(null); setX('') } }, [abierta])
  if (ya) return <Hoja abierta={abierta} alCerrar={cerrar} titulo="El juez ya lo sabe" pie={<Boton texto="Vale" onPress={cerrar} />}><Texto color="medio" estilo={{ paddingHorizontal: M }}>Está avisado y va a tu mesa. Si quieres, cuéntalo en el chat.</Texto></Hoja>
  return <Hoja abierta={abierta} alCerrar={cerrar} titulo="¿Qué pasa?" pie={<Boton texto="Llamar al juez" icono="flag" color={AMBAR} tinta="#2a1a04" desactivado={!k && !x.trim()} onPress={() => llamar(k || 'otro', x)} />}><View style={{ gap: 14 }}><View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 12, paddingHorizontal: M }}>{MOTIVOS.map(([id, i, n, c]) => <Toque key={id} vibra="toque" onPress={() => setK(id)} accessibilityState={{ selected: k === id }} estilo={{ width: w, height: 112, borderRadius: 24, padding: 16, justifyContent: 'space-between', backgroundColor: k === id ? `${c}30` : t.caja, borderWidth: 2, borderColor: k === id ? c : 'transparent' }}><Icono nombre={i} tamano={34} color={c} /><Texto tipo="fuerte">{n}</Texto></Toque>)}</View><TextInput value={x} onChangeText={setX} maxLength={200} placeholder="Cuéntalo, si quieres" placeholderTextColor={t.medio} style={{ marginHorizontal: M, height: 54, borderRadius: 27, paddingHorizontal: 20, fontSize: 16, fontFamily: LETRA.normal, color: t.texto, backgroundColor: t.caja }} /></View></Hoja>
}
// El chat de la mesa: los dos jugadores y el juez.
export function Conversa({ m, de, yo, alto = 330 }) {
  const t = usarTema(); const qc = useQueryClient(); const [x, setX] = useState(''); const lista = useRef(null); const k = ['chat-mesa', m.id]
  const q = useQuery({ queryKey: k, refetchInterval: 8000, queryFn: async () => lanzar(await supabase.from('match_messages').select('id, sender_id, message, sent_at').eq('match_id', m.id).order('sent_at').limit(200)) })
  const mandar = async () => { const s = x.trim(); if (!s) return; setX(''); vibrar(); qc.setQueryData(k, (L = []) => [...L, { id: `y${Date.now()}`, sender_id: yo, message: s, sent_at: new Date().toISOString() }]); const { error } = await supabase.from('match_messages').insert({ match_id: m.id, sender_id: yo, message: s }); if (error) { avisar('No se ha enviado', 'error'); setX(s) } q.refetch() }
  return <View style={{ gap: 12 }}><ScrollView ref={lista} nestedScrollEnabled onContentSizeChange={() => lista.current?.scrollToEnd({ animated: true })} style={{ height: alto }} contentContainerStyle={{ gap: 8, paddingHorizontal: M, flexGrow: 1, justifyContent: 'flex-end' }}>{(q.data || []).map((y) => { const mio = y.sender_id === yo, juega = [m.player_a_id, m.player_b_id].includes(y.sender_id); return <View key={y.id} style={{ flexDirection: mio ? 'row-reverse' : 'row', alignItems: 'flex-end', gap: 8 }}>{!mio && <Avatar perfil={de.get(y.sender_id)} tamano={28} />}<View style={{ maxWidth: '78%', padding: 11, borderRadius: 18, [mio ? 'borderBottomRightRadius' : 'borderBottomLeftRadius']: 5, backgroundColor: mio ? '#7b4fe0' : juega ? t.cajaAlta : '#5a3f0a' }}>{!mio && !juega && <Texto tipo="nota" color={AMBAR}>Juez</Texto>}<Texto color={mio || !juega ? '#fff' : 'texto'}>{y.message}</Texto></View></View> })}{q.data?.length === 0 && <Texto color="medio" centro estilo={{ paddingBottom: 60 }}>Di hola</Texto>}</ScrollView>
    <View style={{ flexDirection: 'row', gap: 8, paddingHorizontal: M }}><TextInput value={x} onChangeText={setX} onSubmitEditing={mandar} returnKeyType="send" blurOnSubmit={false} placeholder="Escribe en la mesa" placeholderTextColor={t.medio} maxLength={500} style={{ flex: 1, height: 50, borderRadius: 25, paddingHorizontal: 18, fontSize: 16, fontFamily: LETRA.normal, color: t.texto, backgroundColor: t.caja }} /><Toque accessibilityLabel="Enviar" onPress={mandar} estilo={{ width: 50, height: 50, borderRadius: 25, alignItems: 'center', justifyContent: 'center', backgroundColor: '#7b4fe0' }}><Icono nombre="send" tamano={21} color="#fff" /></Toque></View></View>
}
const Chat = ({ abierta, cerrar, titulo, ...r }) => <Hoja abierta={abierta} alCerrar={cerrar} titulo={titulo}>{abierta && <Conversa {...r} />}</Hoja>

// Tu entrada: el QR en grande y la pantalla al máximo de brillo mientras lo enseñas.
export function EntradaQR({ route, navigation }) {
  useKeepAwake()
  const { slug } = route.params; const x = usarTorneo(slug); const { d, mia, de } = x; const yo = usarYo(); const { width } = useWindowDimensions(); const T = d?.T
  useLayoutEffect(() => navigation.setOptions({ title: 'Tu entrada' }), [])
  useEffect(() => { let antes = null; Brillo.getBrightnessAsync().then((b) => { antes = b; return Brillo.setBrightnessAsync(1) }).catch(() => {}); return () => { (antes == null ? Promise.resolve() : Brillo.setBrightnessAsync(antes)).catch(() => {}) } }, [])
  const dentro = Boolean(mia?.entrada_at); const era = useRef(null)
  useEffect(() => { if (era.current === false && dentro) vibrar('bien'); if (mia) era.current = dentro }, [dentro, Boolean(mia)])
  if (!d) return <Siluetas n={3} alto={160} />
  if (!mia) return <Vacio icono="scan" titulo="Aún no tienes plaza" />
  return <Seccion value="Jugar"><ScrollView contentContainerStyle={{ gap: 16, paddingBottom: 40 }}><View style={{ marginHorizontal: M, borderRadius: 30, overflow: 'hidden', backgroundColor: '#fff', alignItems: 'center' }}><View style={{ alignSelf: 'stretch', padding: 20, paddingTop: 34 }}><LinearGradient colors={dentro ? ['#1f8f60', '#0f4a35'] : ['#6d3fe0', '#2a1a5e']} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={{ position: 'absolute', inset: 0 }} /><Texto tipo="grande" color="#fff">{T.name}</Texto><Texto color="#ffffffc0">{T.lugar}</Texto></View><View style={{ paddingTop: 12 }}>{dentro ? <Animated.View entering={ZoomIn.springify().damping(12)} style={{ width: 230, height: 230, margin: 20, borderRadius: 115, alignItems: 'center', justifyContent: 'center', backgroundColor: VERDE }}><Icono nombre="check" tamano={120} color="#fff" /></Animated.View> : <QR texto={`pokedoc-entrada:${T.id}:${yo}`} tamano={Math.min(270, width - 110)} />}</View><View style={{ flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 20 }}><Avatar perfil={de.get(yo)} tamano={48} /><View><Texto tipo="titulo" color="#0d1b2a">{nombreDe(de.get(yo))}</Texto><Texto tipo="chico" color="#52717f">{dentro ? 'Estás dentro' : 'Enséñalo al llegar'}</Texto></View></View></View></ScrollView></Seccion>
}
