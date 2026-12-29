// Un torneo por dentro: antes, la sala; mientras se juega, tu mesa, las mesas, la tabla y el cuadro;
// al acabar, el podio. Quien lo lleva o arbitra tiene además su consola.
import { useEffect, useLayoutEffect, useMemo, useState } from 'react'
import { Alert, ScrollView, Share, TextInput, View, useWindowDimensions } from 'react-native'
import { Image } from 'expo-image'
import { LinearGradient } from 'expo-linear-gradient'
import { useQuery } from '@tanstack/react-query'
import { BotonDeCabecera } from '../navegacion'
import { LETRA, M, Seccion, usarAcento, usarTema } from '../base/tema'
import { usarSesion, usarYo } from '../base/sesion'
import { mirarLogrosDeTorneo } from '../datos/logros-de-torneo'
import { avisar } from '../base/avisar'
import { WEB } from '../base/arranque'
import { Tirar } from '../piezas/Tirar'
import { Texto } from '../piezas/Texto'
import { Toque, vibrar } from '../piezas/Toque'
import { Icono } from '../piezas/Icono'
import { Html } from '../piezas/Html'
import { Hoja } from '../piezas/Hoja'
import { PestanasArriba } from '../piezas/PestanasArriba'
import { FilaDeFiltros } from '../piezas/Desplegable'
import { Avatar, Boton, Fallo, Ficha, Fila, Siluetas, Vacio, nombreDe } from '../piezas/base'
import { anchoDe } from '../piezas/bloques'
import { AMBAR, Caja, Mesa, ORO, RelojTexto, VERDE, usarReloj } from '../piezas/torneo'
import { FondoDeTorneo } from './Jugar'
import { AvisoDelTorneo, Premios } from '../piezas/DelTorneo'
import { Sprites } from '../piezas/Pokemon'
import { ListaVisual } from '../piezas/ListaVisual'
import { arquetipoDeMazo, dexesDeNombre } from '../../../js/torneos/arquetipos.js'
import { conPuerta, confirmarPlaza, darmeDeBaja, entregarLista, inscribirse, usarTorneo } from '../datos/torneo'
import { caminoDe, estadoDeMesa, ganaDe, nombreDeRonda, recordDe, tuMesa } from '../datos/torneo-reglas'
import { AvisarRonda } from '../piezas/OfrecerAvisos'
import { usarRondaViva } from '../datos/ronda-viva'
import { cargarSets, cartasPorIds, misMazos } from '../../../js/constructor/datos.js'
import { textoTcgLive } from '../../../js/constructor/nucleo.js'
import { parseDecklist, validateDecklist } from '../../../js/torneos/motor.js'

const ANTES = ['draft', 'registration_open', 'registration_closed']
export default function Torneo({ route, navigation }) {
  const { slug, previa } = route.params
  const yo = usarYo(); const t = usarTema(); const { width } = useWindowDimensions(); const x = usarTorneo(slug); const { d } = x
  const T = d?.T || previa; const nombre = (T?.name || '').replace(/\p{Extended_Pictographic}|️/gu, '').trim()
  const enVivo = usarRondaViva(x, yo); const [ver, setVer] = useState(null); const [mas, setMas] = useState(false); const [jugador, setJugador] = useState(null)
  useLayoutEffect(() => navigation.setOptions({ title: '', headerRight: () => <View style={{ flexDirection: 'row' }}><BotonDeCabecera icono="share" nombre="Compartir" onPress={() => Share.share({ message: `${nombre || 'Torneo'}\n${WEB}/torneo/${slug}` })} />{x.mia && !['finished', 'cancelled'].includes(T?.status) && <BotonDeCabecera icono="moreHorizontal" nombre="Más" onPress={() => setMas(true)} />}</View> }), [nombre, x.mia, T?.status])
  const { releer } = usarSesion()
  useEffect(() => { if (x.mia && d?.T?.status === 'finished') { const r = setTimeout(() => mirarLogrosDeTorneo(yo, releer), 1800); return () => clearTimeout(r) } }, [Boolean(x.mia), d?.T?.status])
  if (x.isError && !d) return <Fallo reintentar={x.refetch} />
  if (x.nohay) return <Vacio icono="trophy" titulo="Este torneo ya no está" />
  const antes = ANTES.includes(T?.status), juega = T?.status === 'in_progress', fin = T?.status === 'finished', cuadro = d?.R.some((r) => r.phase === 'top_cut')
  const P = d ? [['info', 'Info', 'info'], juega && x.mia && ['mia', 'Tu torneo', 'cruce'], d.R.length > 0 && ['mesas', 'Mesas', 'layoutGrid'], d.P.length > 0 && ['tabla', 'Tabla', 'medal'], cuadro && ['cuadro', 'Cuadro', 'trophy'], (antes || !d.P.length) && x.activos.length > 0 && ['gente', 'Quién juega', 'users']].filter(Boolean) : []
  const puesta = P.some((p) => p[0] === ver) ? ver : juega ? (x.mia ? 'mia' : 'mesas') : 'info'
  const aqui = { ...x, enVivo, navigation, yo, slug, width, abrirJugador: setJugador }
  return <Seccion value="Jugar"><ScrollView contentContainerStyle={{ paddingBottom: 60 }} stickyHeaderIndices={d ? [1] : undefined} refreshControl={<Tirar onRefresh={x.refetch} />}>
    <View style={{ gap: 14, paddingBottom: 14 }}>
      {antes || fin || !d ? <Cartel T={T} nombre={nombre} /> : <Texto tipo="grande" estilo={{ paddingHorizontal: M }}>{nombre}</Texto>}
      {T?.status === 'cancelled' && <Caja><Texto tipo="fuerte" color="mal">Este torneo se ha cancelado</Texto></Caja>}
      {x.arbitra && !fin && T?.status !== 'cancelled' && <Toque hunde={0.985} onPress={() => navigation.navigate('Consola', { slug })} estilo={{ marginHorizontal: M, borderRadius: 24, padding: 14, flexDirection: 'row', alignItems: 'center', gap: 13, backgroundColor: '#3b2a08' }}><View style={{ width: 48, height: 48, borderRadius: 24, alignItems: 'center', justifyContent: 'center', backgroundColor: AMBAR }}><Icono nombre="shield" tamano={25} color="#2a1a04" /></View><View style={{ flex: 1 }}><Texto tipo="fuerte" color="#fff">{x.lleva ? 'Llevar el torneo' : 'Modo juez'}</Texto><Texto tipo="chico" color="#e9d3a6">{d.C.length ? `${d.C.length} ${d.C.length === 1 ? 'mesa te espera' : 'mesas te esperan'}` : 'Rondas, mesas y puerta'}</Texto></View><Icono nombre="chevronRight" tamano={20} color="#e9d3a6" /></Toque>}
      {fin && d?.T.podium?.length > 0 && <Podio ids={d.T.podium} de={x.de} navigation={navigation} />}
      {fin && d?.T.champion_id === yo && <Boton texto="Tu copa" icono="trophy" color={ORO} tinta="#1a1204" onPress={() => navigation.navigate('TuMesa', { slug })} estilo={{ marginHorizontal: M }} />}
      {d && <AvisoDelTorneo T={d.T} de={x.de} />}
      {d && antes && <Antes x={aqui} pide={Boolean(route.params.apuntarme)} />}
    </View>
    {d && <View style={{ backgroundColor: t.fondo }}>{P.length > 1 && <PestanasArriba elegida={puesta} alElegir={setVer} opciones={P.map(([id, texto, icono]) => ({ id, texto, icono }))} />}</View>}
    {!d ? <Siluetas n={5} /> : puesta === 'mia' ? <TuTorneo x={aqui} /> : puesta === 'mesas' ? <Mesas x={aqui} /> : puesta === 'tabla' ? <Tabla x={aqui} /> : puesta === 'cuadro' ? <Cuadro x={aqui} /> : puesta === 'gente' ? <View style={{ paddingTop: 8 }}>{x.activos.map((i) => { const p = x.de.get(i.user_id); return <Fila key={i.id} izquierda={<Avatar perfil={p} />} titulo={nombreDe(p)} derecha={i.entrada_at ? <Icono nombre="checkCircle" tamano={20} color="bien" /> : null} onPress={() => irA(navigation, p)} /> })}</View> : <Info T={d.T} activos={x.activos} />}
  </ScrollView>
    {d && <Jugador id={jugador} cerrar={() => setJugador(null)} x={aqui} />}
    <Hoja abierta={mas} alCerrar={() => setMas(false)} titulo="Tu plaza"><View style={{ paddingHorizontal: M, paddingBottom: 10 }}><Boton suave texto="Retirarme del torneo" icono="arrowRight" onPress={() => { setMas(false); Alert.alert('¿Te retiras?', juega ? 'Si estás jugando, tu rival gana la mesa. No se puede volver.' : 'Dejas tu plaza libre.', [{ text: 'No', style: 'cancel' }, { text: 'Retirarme', style: 'destructive', onPress: () => darmeDeBaja(d.T, x.mia).then(() => avisar('Te has retirado', 'bien'), (e) => avisar(e.message, 'error')) }]) }} /></View></Hoja>
  </Seccion>
}
const irA = (nav, p) => p?.username && nav.navigate('Persona', { username: p.username, id: p.id, perfil: p })

// Antes de empezar: la cuenta atrás, tus tres pasos y quién está en la sala.
function Antes({ x, pide }) {
  const { d, mia, activos, de, navigation, yo, slug, width } = x, { T } = d; const t = usarTema(); const q = usarReloj(T.start_at)
  const [apuntar, setApuntar] = useState(false); const [usuario, setUsuario] = useState(''); const [codigo, setCodigo] = useState(''); const [lista, setLista] = useState(false); const [va, setVa] = useState(false)
  const online = T.modalidad !== 'presencial', puerta = conPuerta(T), llena = T.max_players && activos.length >= T.max_players, w = Math.floor((width - 2 * M - 32 - 40) / 6)
  const yaLista = d.L.some((l) => l.user_id === yo), espera = mia?.status === 'waitlisted'
  const hacer = async (f, bien) => { setVa(true); try { await f(); vibrar('bien'); if (bien) avisar(bien, 'bien'); return true } catch (e) { vibrar('mal'); avisar(e.message, 'error') } finally { setVa(false) } }
  // Con «Tengo un código» se llega con la hoja ya abierta.
  useEffect(() => { if (pide && yo && !mia && T.status === 'registration_open') setApuntar(true) }, [])
  const campo = { height: 54, borderRadius: 18, paddingHorizontal: 16, fontSize: 18, fontFamily: LETRA.normal, color: t.texto, backgroundColor: t.caja }
  const paso = (icono, titulo, debajo, si, onPress) => <Toque key={titulo} disabled={!onPress} hunde={0.985} onPress={onPress} estilo={{ flexDirection: 'row', alignItems: 'center', gap: 13, height: 56 }}><View style={{ width: 40, height: 40, borderRadius: 20, alignItems: 'center', justifyContent: 'center', backgroundColor: si ? VERDE : t.cajaAlta }}><Icono nombre={si ? 'check' : icono} tamano={20} color={si ? '#fff' : 'medio'} /></View><View style={{ flex: 1 }}><Texto tipo="fuerte">{titulo}</Texto><Texto tipo="nota" color="medio">{debajo}</Texto></View>{onPress && <Icono nombre="chevronRight" tamano={18} color="medio" />}</Toque>
  return <>
    <AvisarRonda v={x.enVivo} />
    {q > 0 && q < 2 * 864e5 && <View style={{ flexDirection: 'row', justifyContent: 'center', gap: 8 }}>{[[Math.floor(q / 36e5), 'horas'], [Math.floor((q % 36e5) / 6e4), 'min'], [Math.floor((q % 6e4) / 1000), 's']].map(([n, k]) => <View key={k} style={{ width: 84, height: 80, borderRadius: 22, alignItems: 'center', justifyContent: 'center', backgroundColor: '#4c2a9e' }}><Texto tipo="cifra" color="#fff" estilo={{ fontSize: 36, lineHeight: 40, fontVariant: ['tabular-nums'] }}>{n}</Texto><Texto tipo="nota" color="#cfc3f3">{k}</Texto></View>)}</View>}
    {!mia && T.status === 'registration_open' && (T.format === 'league' || T.inscripcion !== 'organizador' || online ? <Boton texto={llena ? 'Ponerme en la cola' : 'Apuntarme'} icono="plus" onPress={() => (!yo ? navigation.navigate('Entrar') : online || T.is_private ? setApuntar(true) : hacer(() => inscribirse(T, '', Boolean(llena)), 'Estás dentro'))} estilo={{ marginHorizontal: M }} /> : <Texto color="medio" centro>Te apuntan allí, en la mesa de inscripción.</Texto>)}
    {mia && <Caja estilo={{ gap: 4 }}>{paso('user', espera ? 'En la cola' : 'Apuntado', espera ? 'Entras si alguien se baja' : mia.tcg_live_username ? `Como ${mia.tcg_live_username} en TCG Live` : 'Tienes tu plaza', !espera)}
      {(online || yaLista) && paso('layers', 'Tu mazo', yaLista ? 'Tu lista está entregada' : 'Elige cuál llevas', yaLista, () => setLista(true))}
      {puerta ? paso('scan', 'Tu entrada', mia.entrada_at ? 'Ya estás dentro' : 'Enséñala al llegar', Boolean(mia.entrada_at), () => navigation.navigate('EntradaQR', { slug })) : online && T.format !== 'league' && <>{paso('zap', 'Di que estás', mia.participation_confirmed_at ? 'Confirmado' : 'Antes de que empiece', Boolean(mia.participation_confirmed_at))}{!mia.participation_confirmed_at && !espera && <Boton texto="¡Estoy!" color={VERDE} tinta="#fff" desactivado={va} onPress={() => hacer(() => confirmarPlaza(T, mia))} estilo={{ marginTop: 8, minHeight: 58, borderRadius: 29 }} />}</>}</Caja>}
    {activos.length > 0 && <Caja estilo={{ gap: 12 }}><View style={{ flexDirection: 'row', justifyContent: 'space-between' }}><Texto tipo="fuerte">En la sala</Texto><Texto tipo="fuerte" color="medio">{activos.length}{T.max_players ? ` de ${T.max_players}` : ''}</Texto></View><View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8, rowGap: 10 }}>{activos.slice(0, 18).map((i) => { const p = de.get(i.user_id); return <Toque key={i.id} onPress={() => irA(navigation, p)} accessibilityLabel={nombreDe(p)} estilo={{ width: w, alignItems: 'center', gap: 4, opacity: i.participation_confirmed_at || i.entrada_at || !online ? 1 : 0.55 }}><Avatar perfil={p} tamano={Math.min(48, w)} aro={i.user_id === yo ? ORO : undefined} /><Texto tipo="nota" color="medio" numberOfLines={1} estilo={{ fontSize: 11 }}>{i.user_id === yo ? 'Tú' : nombreDe(p)}</Texto></Toque> })}</View></Caja>}
    <Hoja abierta={apuntar} alCerrar={() => setApuntar(false)} titulo="Apuntarme" pie={<Boton texto={llena ? 'Ponerme en la cola' : 'Apuntarme'} desactivado={(online && !usuario.trim()) || (T.is_private && !codigo.trim()) || va} onPress={async () => { if (await hacer(() => inscribirse(T, usuario.trim(), Boolean(llena), codigo.trim()), 'Estás dentro')) setApuntar(false) }} />}><View style={{ paddingHorizontal: M, gap: 12, paddingBottom: 10 }}>{T.is_private && <><Texto color="medio">El código que te ha dado quien lo organiza.</Texto><TextInput value={codigo} onChangeText={setCodigo} autoFocus placeholder="El código" placeholderTextColor={t.medio} accessibilityLabel="Código del torneo" autoCapitalize="none" autoCorrect={false} style={campo} /></>}{online && <><Texto color="medio">Tu usuario en Pokémon TCG Live, para que tu rival te encuentre.</Texto><TextInput value={usuario} onChangeText={setUsuario} autoFocus={!T.is_private} placeholder="Tu usuario" placeholderTextColor={t.medio} accessibilityLabel="Tu usuario en TCG Live" autoCapitalize="none" autoCorrect={false} style={campo} /></>}</View></Hoja>
    <TuLista abierta={lista} cerrar={() => setLista(false)} x={x} />
  </>
}
// Entregar tu lista: uno de tus mazos, con un toque.
export function TuLista({ abierta, cerrar, x }) {
  const { d, yo, navigation } = x; const t = usarTema(); const [va, setVa] = useState(null); const antes = d.L.find((l) => l.user_id === yo)
  const q = useQuery({ queryKey: ['mazos-lista', yo], enabled: Boolean(abierta && yo), queryFn: () => misMazos(yo) })
  const cuantas = (m) => (m.cards || []).reduce((n, c) => n + (Number(c.n) || 1), 0)
  const usar = async (m) => { setVa(m.id); try { const [{ codigoDeId }, C] = await Promise.all([cargarSets(), cartasPorIds(m.cards.map((c) => c.id))]); const texto = textoTcgLive(m.cards.map((c) => ({ n: Number(c.n) || 1, carta: C.get(c.id) })).filter((e) => e.carta), (i) => codigoDeId.get(i)); const p = parseDecklist(texto), mal = validateDecklist(p); if (mal.length) throw new Error(mal[0]); await entregarLista(d.T, yo, texto, p, antes); vibrar('bien'); avisar('Lista entregada', 'bien'); cerrar() } catch (e) { vibrar('mal'); avisar(e.message || 'No se ha podido entregar', 'error') } setVa(null) }
  const cerrada = Boolean(antes?.locked_at)
  return <Hoja abierta={abierta} alCerrar={cerrar} titulo={cerrada ? 'Tu lista' : '¿Qué mazo llevas?'}><View style={{ paddingHorizontal: M, gap: 10, paddingBottom: 10 }}>{antes && <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10, padding: 14, borderRadius: 20, backgroundColor: `${VERDE}26` }}><Icono nombre="checkCircle" tamano={22} color={VERDE} /><Texto tipo="fuerte" estilo={{ flex: 1 }}>{cerrada ? 'Entregada y cerrada' : 'Entregada: puedes cambiarla hasta que empiece'}</Texto></View>}
    {cerrada ? <Texto tipo="chico" color="medio">{antes.raw_text}</Texto> : q.isPending ? <Siluetas n={3} alto={64} /> : (q.data || []).length ? q.data.map((m) => { const n = cuantas(m); return <Toque key={m.id} disabled={Boolean(va) || n !== 60} onPress={() => usar(m)} estilo={{ flexDirection: 'row', alignItems: 'center', gap: 14, padding: 16, borderRadius: 22, backgroundColor: t.caja, opacity: n === 60 ? 1 : 0.5 }}><Icono nombre="layers" tamano={25} color="#9d7bf5" /><Texto tipo="fuerte" numberOfLines={1} estilo={{ flex: 1 }}>{m.name}</Texto><Texto tipo="chico" color={n === 60 ? 'bien' : 'ambar'}>{va === m.id ? 'Entregando…' : `${n}/60`}</Texto></Toque> }) : <Vacio icono="layers" titulo="Aún no tienes mazos" boton="Montar uno" onPress={() => { cerrar(); navigation.navigate('Mazo', {}) }} />}</View></Hoja>
}
// Durante: tu mesa en grande, tu camino y cuántas mesas faltan.
function TuTorneo({ x }) {
  const { d, ronda, mesa, de, yo, navigation, slug, puesto } = x; const m = tuMesa(d, ronda || d.R.at(-1), mesa, yo), rival = m && de.get(m.rival), viva = ronda?.status === 'active' && m && !['fin', 'libre'].includes(m.fase), e = puesto.get(yo)
  const M0 = ronda ? d.P.filter((p) => p.round_id === ronda.id && p.player_b_id) : [], hechas = M0.filter((p) => estadoDeMesa(d, ronda, p) === 'fin').length
  return <View style={{ gap: 14, paddingTop: 14 }}>
    <AvisarRonda v={x.enVivo} />
    <Toque hunde={0.985} onPress={() => navigation.navigate('TuMesa', { slug })} estilo={{ marginHorizontal: M, borderRadius: 28, overflow: 'hidden', padding: 20, gap: 14 }}><LinearGradient colors={viva ? ['#4c2a9e', '#7c2338'] : ['#24506b', '#17324a']} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={{ position: 'absolute', inset: 0 }} />
      <View style={{ flexDirection: 'row', alignItems: 'center' }}><Texto tipo="titulo" color="#fff" estilo={{ flex: 1 }}>{viva ? `Mesa ${mesa.table_number}` : ronda ? nombreDeRonda(d, ronda) : 'Entre rondas'}</Texto>{viva && <RelojTexto ronda={ronda} tipo="titulo" color="#fff" />}</View>
      {viva ? <View style={{ flexDirection: 'row', alignItems: 'center', gap: 13 }}><Avatar perfil={rival} tamano={62} aro="#fff" /><View style={{ flex: 1 }}><Texto tipo="grande" color="#fff" numberOfLines={1}>{nombreDe(rival)}</Texto><Texto color="#ffffffb0">{{ estoy: 'Di que estás', juega: 'Se juega ahora', espera: 'Falta que lo diga tu rival', disputa: 'Va un juez', pronto: 'Está a punto de empezar' }[m.fase]}</Texto></View></View> : <Texto color="#ffffffc0">{m?.fase === 'fin' ? { gana: 'Has ganado tu mesa', pierde: 'Esta no ha podido ser', empate: 'Has empatado' }[m.como] : m?.fase === 'libre' ? 'Esta ronda la tienes libre: suma como ganada' : 'Te avisamos cuando salga la siguiente'}</Texto>}
      <View style={{ height: 52, borderRadius: 26, alignItems: 'center', justifyContent: 'center', backgroundColor: '#fff' }}><Texto tipo="fuerte" color="#0d1b2a">{viva ? 'Ir a tu mesa' : 'Ver cómo vas'}</Texto></View></Toque>
    <Caja estilo={{ gap: 16 }}><View style={{ flexDirection: 'row' }}><Texto tipo="fuerte" estilo={{ flex: 1 }}>Tu camino</Texto>{e && <Texto tipo="fuerte" color="medio">{e.i + 1}.º · {recordDe(e)}</Texto>}</View><Camino d={d} yo={yo} /></Caja>
    {ronda?.status === 'active' && M0.length > 0 && <Caja estilo={{ gap: 10 }}><View style={{ flexDirection: 'row' }}><Texto tipo="fuerte" estilo={{ flex: 1 }}>{hechas === M0.length ? 'Todas han acabado' : `Faltan ${M0.length - hechas} ${M0.length - hechas === 1 ? 'mesa' : 'mesas'}`}</Texto><Texto color="medio">{hechas}/{M0.length}</Texto></View><Tira pct={hechas / M0.length} /></Caja>}
  </View>
}
export const Tira = ({ pct, color = VERDE }) => { const t = usarTema(); return <View style={{ height: 10, borderRadius: 5, backgroundColor: t.cajaAlta }}><View style={{ width: `${pct * 100}%`, height: 10, borderRadius: 5, backgroundColor: color }} /></View> }
export function Camino({ d, yo }) {
  const t = usarTema(); const C = [...caminoDe(d, yo), ...(d.T.top_cut_size ? [{ n: 'top', e: 'top' }] : [])], K = { gana: [VERDE, 'check', '+3'], empate: ['#5b7081', 'arrowLeftRight', '+1'], pierde: ['#d64550', 'x', '0'] }
  return <View style={{ flexDirection: 'row' }}>{C.map((c, i) => { const k = K[c.e]; return <View key={c.n} style={{ flex: 1, alignItems: 'center', gap: 7 }}>{i > 0 && <View style={{ position: 'absolute', top: 16, right: '50%', width: '100%', height: 4, transform: [{ scaleX: 0.34 }], borderRadius: 2, backgroundColor: k ? VERDE : t.cajaAlta }} />}<View style={{ width: 36, height: 36, borderRadius: c.e === 'top' ? 13 : 18, alignItems: 'center', justifyContent: 'center', backgroundColor: k ? k[0] : c.e === 'ahora' ? '#9d7bf5' : t.cajaAlta, borderWidth: c.e === 'ahora' ? 3 : 0, borderColor: '#fff' }}>{c.e === 'top' ? <Icono nombre="trophy" tamano={18} color={ORO} /> : k ? <Icono nombre={k[1]} tamano={18} color="#fff" /> : <Texto tipo="fuerte" color={c.e === 'ahora' ? '#120a26' : 'medio'}>{c.n}</Texto>}</View><Texto tipo="nota" color="medio">{c.e === 'top' ? `Top ${d.T.top_cut_size}` : k ? k[2] : c.e === 'ahora' ? 'Ahora' : ' '}</Texto></View> })}</View>
}
function Mesas({ x }) {
  const { d, de, yo, width, ronda, navigation, slug } = x; const [cual, setCual] = useState(null); const [filtro, setFiltro] = useState('')
  const r = d.R.find((y) => y.id === cual) || ronda || d.R.at(-1), w = anchoDe(width, 2, 12), T = d.P.filter((m) => m.round_id === r.id).sort((a, b) => a.table_number - b.table_number), L = T.filter((m) => !filtro || (estadoDeMesa(d, r, m) === 'fin') === (filtro === 'fin'))
  return <View style={{ paddingTop: 6 }}><FilaDeFiltros>{[...d.R].reverse().map((y) => <Ficha key={y.id} texto={nombreDeRonda(d, y)} puesta={y.id === r.id} onPress={() => setCual(y.id)} />)}</FilaDeFiltros>{r.status === 'active' && T.length > 4 && <FilaDeFiltros estilo={{ paddingTop: 0 }}>{[['', 'Todas'], ['va', 'Jugando'], ['fin', 'Terminadas']].map(([k, n]) => <Ficha key={k} texto={n} puesta={filtro === k} onPress={() => setFiltro(k)} />)}</FilaDeFiltros>}
    <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 12, paddingHorizontal: M }}>{L.map((m) => <Mesa key={m.id} d={d} r={r} m={m} de={de} yo={yo} ancho={w} onPress={[m.player_a_id, m.player_b_id].includes(yo) && r === ronda ? () => navigation.navigate('TuMesa', { slug }) : undefined} />)}</View></View>
}
function Tabla({ x }) {
  const { tabla, de, mov, yo, d, navigation, abrirJugador } = x; const t = usarTema(); const corte = d.T.top_cut_size && !d.R.some((r) => r.phase === 'top_cut') ? d.T.top_cut_size : 0
  return <View style={{ paddingTop: 8 }}>{tabla.map((e, i) => { const p = de.get(e.playerId), n = mov.get(e.playerId) || 0, mio = e.playerId === yo; return <View key={e.playerId}>{corte > 0 && i === corte && <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10, marginHorizontal: M, marginVertical: 4 }}><View style={{ flex: 1, height: 2, backgroundColor: ORO }} /><Texto tipo="nota" color="ambar" estilo={{ fontFamily: 'Inter_700Bold' }}>Pasan {corte}</Texto><View style={{ flex: 1, height: 2, backgroundColor: ORO }} /></View>}
    <Toque hunde={0.985} onPress={() => abrirJugador(e.playerId)} estilo={{ flexDirection: 'row', alignItems: 'center', gap: 9, height: 62, marginHorizontal: 8, paddingHorizontal: 8, borderRadius: 18, backgroundColor: mio ? '#9d7bf53a' : 'transparent' }}><View style={{ width: 32, height: 32, borderRadius: 16, alignItems: 'center', justifyContent: 'center', backgroundColor: [ORO, '#c3ced6', '#c98a55'][i] || t.caja }}><Texto tipo="fuerte" color={i < 3 ? '#1a1204' : 'medio'}>{i + 1}</Texto></View><Texto tipo="nota" color={n > 0 ? 'bien' : n < 0 ? 'mal' : 'tenue'} estilo={{ width: 24, fontFamily: 'Inter_700Bold' }}>{n > 0 ? `▲${n}` : n < 0 ? `▼${-n}` : ''}</Texto><Avatar perfil={p} tamano={40} /><Texto tipo="fuerte" numberOfLines={1} estilo={{ flex: 1 }}>{mio ? 'Tú' : nombreDe(p)}</Texto><Texto tipo="chico" color="medio">{recordDe(e)}</Texto><Texto tipo="titulo" estilo={{ width: 30, textAlign: 'right' }}>{e.matchPoints}</Texto></Toque></View> })}</View>
}
// Un jugador en este torneo: cómo va, con qué juega y ronda a ronda.
const COMO = { gana: [VERDE, 'Gana', 'check'], pierde: ['#d64550', 'Pierde', 'x'], empate: ['#5b7081', 'Empata', 'arrowLeftRight'], libre: ['#5b7081', 'Libre', 'check'] }
function Jugador({ id, cerrar, x }) {
  const { d, de, puesto, navigation } = x; const t = usarTema(); const [ult, setUlt] = useState(id); const [lista, setLista] = useState(false)
  useEffect(() => { if (id) { setUlt(id); setLista(false) } }, [id])
  const p = de.get(ult), e = puesto.get(ult), l = d.L.find((y) => y.user_id === ult), arq = useMemo(() => (l?.parsed_cards ? arquetipoDeMazo(l.parsed_cards, []) : null), [l])
  const iconos = arq ? dexesDeNombre(arq.nombre) : []
  if (!p) return <Hoja abierta={false} />
  const R = d.P.filter((m) => m.player_a_id === ult || m.player_b_id === ult).map((m) => { const r = d.R.find((y) => y.id === m.round_id), a = m.player_a_id === ult, g = ganaDe(d, m); return { m, r, rival: de.get(a ? m.player_b_id : m.player_a_id), como: !(a ? m.player_b_id : m.player_a_id) ? 'libre' : g == null ? (m.status === 'finished' ? 'empate' : null) : (g === 'a') === a ? 'gana' : 'pierde' } }).sort((a, b) => a.r.round_number - b.r.round_number)
  return <Hoja abierta={Boolean(id)} alCerrar={cerrar} pie={<Boton suave texto={`Ver el perfil de ${nombreDe(p)}`} icono="user" onPress={() => { cerrar(); setTimeout(() => irA(navigation, p), 230) }} />}><View style={{ gap: 14, paddingHorizontal: M }}>
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 14 }}><Avatar perfil={p} tamano={72} aro={[ORO, '#c3ced6', '#c98a55'][e?.i]} /><View style={{ flex: 1 }}><Texto tipo="grande" numberOfLines={1}>{nombreDe(p)}</Texto>{arq && <Texto color="medio" numberOfLines={1}>{arq.nombre}</Texto>}</View>{iconos.length > 0 && <View style={{ flexDirection: 'row' }}><Sprites dexes={iconos} tamano={62} /></View>}</View>
    {e && <View style={{ flexDirection: 'row', gap: 10 }}>{[[`${e.i + 1}.º`, 'puesto'], [recordDe(e), 'balance'], [`${e.matchPoints ?? e.wins * 3 + e.draws}`, 'puntos']].map(([v, k]) => <View key={k} style={{ flex: 1, paddingVertical: 12, borderRadius: 20, alignItems: 'center', backgroundColor: t.caja }}><Texto tipo="titulo">{v}</Texto><Texto tipo="nota" color="medio">{k}</Texto></View>)}</View>}
    {l?.parsed_cards ? <Toque hunde={0.985} onPress={() => setLista(!lista)} estilo={{ flexDirection: 'row', alignItems: 'center', gap: 12, padding: 14, borderRadius: 20, backgroundColor: t.caja }}><Icono nombre="layers" tamano={24} color="#9d7bf5" /><Texto tipo="fuerte" estilo={{ flex: 1 }}>Su lista</Texto><View style={{ transform: [{ rotate: lista ? '180deg' : '0deg' }] }}><Icono nombre="chevronDown" tamano={18} color="medio" /></View></Toque> : null}
    {lista && l && <View style={{ marginHorizontal: -M }}><ListaVisual clave={`${d.T.id}|${ult}`} parsed={l.parsed_cards} columnas={5} /></View>}
    <View style={{ borderRadius: 22, overflow: 'hidden', backgroundColor: t.caja }}>{R.map(({ m, r, rival, como }, i) => { const k = COMO[como]; return <View key={m.id} style={{ flexDirection: 'row', alignItems: 'center', gap: 11, height: 58, paddingHorizontal: 13, borderTopWidth: i ? 1 : 0, borderColor: t.raya }}><View style={{ width: 34, height: 34, borderRadius: 17, alignItems: 'center', justifyContent: 'center', backgroundColor: k ? k[0] : t.cajaAlta }}>{k ? <Icono nombre={k[2]} tamano={18} color="#fff" /> : <Texto tipo="fuerte">{r.round_number}</Texto>}</View><Texto tipo="nota" color="medio" estilo={{ width: 58 }} numberOfLines={1}>{nombreDeRonda(d, r).replace('Ronda ', 'R')}</Texto>{rival ? <><Avatar perfil={rival} tamano={34} /><Texto tipo="fuerte" numberOfLines={1} estilo={{ flex: 1 }}>{nombreDe(rival)}</Texto></> : <Texto color="medio" estilo={{ flex: 1 }}>Ronda libre</Texto>}<Texto tipo="chico" color={como === 'gana' ? 'bien' : como === 'pierde' ? 'mal' : 'medio'}>{k?.[1] || 'Jugando'}</Texto></View> })}</View>
  </View></Hoja>
}
// El cuadro, de la final hacia atrás.
function Cuadro({ x }) {
  const { d, de, yo } = x; const t = usarTema(); const C = d.R.filter((r) => r.phase === 'top_cut').reverse()
  const cruce = (m, oro) => { const g = ganaDe(d, m); return <View key={m.id} style={{ borderRadius: 20, overflow: 'hidden', backgroundColor: t.caja, borderWidth: 2, borderColor: oro ? ORO : 'transparent' }}>{[[m.player_a_id, 'a'], [m.player_b_id, 'b']].map(([id, k], i) => <View key={k} style={{ height: 56, flexDirection: 'row', alignItems: 'center', gap: 9, paddingHorizontal: 11, borderTopWidth: i ? 1 : 0, borderColor: t.raya, opacity: g && g !== k ? 0.45 : 1, backgroundColor: g === k ? `${VERDE}30` : 'transparent' }}>{id ? <Avatar perfil={de.get(id)} tamano={34} /> : <View style={{ width: 34, height: 34, borderRadius: 17, borderWidth: 2, borderStyle: 'dashed', borderColor: t.raya }} />}<Texto tipo="fuerte" numberOfLines={1} estilo={{ flex: 1 }}>{id ? (id === yo ? 'Tú' : nombreDe(de.get(id))) : 'Pasa solo'}</Texto>{g === k && <Icono nombre="check" tamano={19} color="bien" />}</View>)}</View> }
  const final = d.P.filter((m) => m.round_id === C[0]?.id)
  return <View style={{ paddingTop: 18, gap: 18 }}>{final.length > 1 && <View style={{ alignItems: 'center', gap: 4 }}><Icono nombre="trophy" tamano={54} color={ORO} /><Texto color="medio">La final, por decidir</Texto></View>}{C.map((r) => { const M0 = d.P.filter((m) => m.round_id === r.id).sort((a, b) => a.bracket_position - b.bracket_position), una = M0.length === 1; return <View key={r.id} style={{ gap: 10 }}>{una && <View style={{ alignItems: 'center' }}><Icono nombre="trophy" tamano={54} color={ORO} /></View>}<View style={{ flexDirection: 'row', justifyContent: 'center', alignItems: 'center', gap: 10 }}><Texto tipo="titulo">{nombreDeRonda(d, r)}</Texto>{r.status === 'active' && <Texto tipo="nota" color="#9d7bf5">Se juega ahora</Texto>}</View><View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 12, paddingHorizontal: una ? 50 : M }}>{M0.map((m) => <View key={m.id} style={{ width: una ? '100%' : '48%' }}>{cruce(m, una)}</View>)}</View></View> })}</View>
}
function Info({ T, activos }) {
  const t = usarTema()
  const D = [[T.modalidad === 'presencial' ? 'mapPin' : 'globe', T.modalidad === 'presencial' ? T.lugar || 'En persona' : 'Online', 'dónde', '#34b67f'], ['layers', T.format === 'league' ? 'Liga' : 'Suizo', T.top_cut_size ? `con top ${T.top_cut_size}` : 'sin final', '#7cbae4'], ['users', T.max_players ? `${activos.length || T.max_players}` : `${activos.length}`, T.max_players ? `de ${T.max_players} plazas` : 'jugadores', '#f16da4'], ['cruce', `${T.swiss_rounds}`, 'rondas', '#9d7bf5'], ['clock', `${T.round_time_minutes} min`, T.swiss_bo === 3 ? 'al mejor de tres' : 'a una', '#f0a940'], ...(T.precio_entrada > 0 ? [['coins', `${Number(T.precio_entrada).toLocaleString('es-ES')} €`, 'la entrada', '#e4b44a']] : [])]
  return <><View style={{ padding: M, gap: 18 }}><View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 10 }}>{D.map(([i, v, n, c]) => <View key={n} style={{ width: '48%', flexGrow: 1, flexDirection: 'row', alignItems: 'center', gap: 12, padding: 14, borderRadius: 22, backgroundColor: t.caja }}><Icono nombre={i} tamano={26} color={c} /><View style={{ flex: 1 }}><Texto tipo="fuerte" numberOfLines={1}>{v}</Texto><Texto tipo="nota" color="medio">{n}</Texto></View></View>)}</View>{T.direccion && <View style={{ flexDirection: 'row', gap: 10 }}><Icono nombre="mapPin" tamano={20} color="medio" /><Texto estilo={{ flex: 1 }}>{T.direccion}</Texto></View>}{!!T.description && <Html html={/</.test(T.description) ? T.description : `<p>${T.description}</p>`} margen={0} />}</View><Premios T={T} /></>
}
// Su cartel, entero sobre él mismo difuminado, con el nombre y el día.
function Cartel({ T, nombre }) {
  const cuando = T && new Date(T.start_at)
  const t = usarTema(); const a = usarAcento('Jugar'); const dia = (x) => new Date(x).setHours(0, 0, 0, 0), quedan = cuando ? Math.round((dia(cuando) - dia(Date.now())) / 864e5) : null, cerca = quedan === 0 ? 'Hoy' : quedan === 1 ? 'Mañana' : quedan > 1 ? `Faltan ${quedan} días` : null
  return <View style={{ marginHorizontal: M, borderRadius: 28, overflow: 'hidden', backgroundColor: t.caja }}>
    <View style={{ height: 172, overflow: 'hidden' }}>{T?.banner_url ? <><Image source={T.banner_url} blurRadius={26} style={{ position: 'absolute', left: -40, right: -40, top: -40, bottom: -40, opacity: 0.8 }} contentFit="cover" /><Image source={T.banner_url} style={{ position: 'absolute', left: 14, right: 14, top: 12, bottom: 30 }} contentFit="contain" cachePolicy="memory-disk" /></> : T && <FondoDeTorneo x={T} alto={172} />}<LinearGradient colors={[`${t.caja}00`, t.caja]} locations={[0.6, 1]} style={{ position: 'absolute', inset: 0 }} /></View>
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 14, padding: 16, paddingTop: 0 }}><View style={{ width: 62, height: 68, borderRadius: 18, alignItems: 'center', justifyContent: 'center', backgroundColor: '#fff' }}><Texto tipo="nota" color="#6d3fe0" estilo={{ fontFamily: 'Inter_700Bold' }}>{cuando?.toLocaleDateString('es-ES', { month: 'short' }).toUpperCase()}</Texto><Texto tipo="grande" color="#0d1b2a">{cuando?.getDate()}</Texto></View><View style={{ flex: 1, gap: 4 }}><Texto tipo="grande" estilo={{ fontSize: 23, lineHeight: 28 }}>{nombre}</Texto><Texto tipo="chico" color={cerca ? a.color : 'medio'}>{cuando ? `${cerca || cuando.toLocaleDateString('es-ES', { weekday: 'long' })} · ${cuando.toLocaleTimeString('es-ES', { hour: '2-digit', minute: '2-digit' })}` : ''}</Texto></View></View>
  </View>
}
function Podio({ ids, de, navigation }) {
  return <View style={{ flexDirection: 'row', alignItems: 'flex-end', gap: 10, marginHorizontal: M, marginTop: 8 }}>{[1, 0, 2].map((i) => { const p = de.get(ids[i]); if (!p) return <View key={i} style={{ flex: 1 }} />; const c = ['#e4b44a', '#c3ced6', '#c98a55'][i]; return <Toque key={i} onPress={() => navigation.navigate('Persona', { username: p.username, id: p.id, perfil: p })} estilo={{ flex: 1, alignItems: 'center', gap: 6 }}>{i === 0 && <Icono nombre="crown" tamano={26} color={c} />}<Avatar perfil={p} tamano={i ? 60 : 78} aro={c} /><Texto tipo="chico" numberOfLines={1} estilo={{ fontFamily: 'Inter_600SemiBold' }}>{nombreDe(p)}</Texto><LinearGradient colors={[c, `${c}55`]} style={{ alignSelf: 'stretch', height: [84, 60, 44][i], borderTopLeftRadius: 16, borderTopRightRadius: 16, alignItems: 'center', paddingTop: 8 }}><Texto tipo="grande" color="#1a1204">{i + 1}</Texto></LinearGradient></Toque> })}</View>
}
