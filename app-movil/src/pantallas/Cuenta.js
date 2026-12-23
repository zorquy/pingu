// Tú: tu menú, tus cartas, los avisos, entrar y los ajustes.
import { useLayoutEffect, useMemo, useState } from 'react'
import { ActivityIndicator, Linking, RefreshControl, ScrollView, Switch, TextInput, View, useWindowDimensions } from 'react-native'
import { FlashList } from '@shopify/flash-list'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { KeyboardAvoidingView } from 'react-native-keyboard-controller'
import * as WebBrowser from 'expo-web-browser'
import Constants from 'expo-constants'
import { BotonDeCabecera } from '../navegacion'
import { LETRA, M, Seccion, usarAcento, usarTema } from '../base/tema'
import { entrarConCorreo, entrarConGoogle, salir, usarSesion, usarYo } from '../base/sesion'
import { supabase } from '../base/supabase'
import { lanzar } from '../base/datos'
import { avisar } from '../base/avisar'
import { usarPreferencias } from '../base/preferencias'
import { WEB } from '../base/arranque'
import { PAQUETE } from '../base/version'
import { abrirEnlace } from '../enlaces'
import { Texto } from '../piezas/Texto'
import { Toque, vibrar } from '../piezas/Toque'
import { Icono } from '../piezas/Icono'
import { Pokemon } from '../piezas/Pokemon'
import { Avatar, Boton, Fallo, Ficha, Fila, Siluetas, Tramo, Vacio, nombreDe } from '../piezas/base'
import { CartaConPrecio, SinCuenta } from './Coleccion'
import { Vecinas } from '../piezas/abrir'
import { CampoDeBuscar } from '../piezas/CampoDeBuscar'
import { usarNoLeidos } from '../datos/avisos'
import { cambiarCerrojo, usarCerrojo } from '../base/cerrojo'
import { Hoja } from '../piezas/Hoja'
import { HAY_CASA, pegarWidget } from '../../modules/casa'
import { usarLineas, valorDeCopia } from '../datos/coleccion'
import { cartasPorClaves, claveDeLineaEnMercado, preciosGuardados } from '../../../js/mi-coleccion/datos.js'
import { NIVELES, milesXp, nivelDeXp } from '../../../js/niveles.js'
import { Carta } from '../piezas/Carta'
import { Cuadro, anchoDe, num } from '../piezas/bloques'
import { CabezaDePersona } from './Persona'
import { usarMejores } from '../datos/coleccion'
import { usarTratos } from '../datos/tratos'
import { estaViva } from '../../../js/cambio-propuesta-puro.js'
import { haceCuanto } from '../../../js/foro-comun.js'

// Tú: quién eres, cómo vas y a un toque todo lo tuyo.
export function Tu({ navigation }) {
  const { perfil: p } = usarSesion(); const t = usarTema(); const n = usarNoLeidos(); const { width } = useWindowDimensions(); const w = anchoDe(width, 2, 12), w4 = anchoDe(width, 4, 8)
  useLayoutEffect(() => navigation.setOptions({ title: '' }), [])
  const N = nivelDeXp(p?.total_xp); const S = NIVELES.find((x) => x.min === N.next); const pct = N.next ? Math.min(1, ((p?.total_xp || 0) - N.min) / (N.next - N.min)) : 1
  const { data: lineas } = usarLineas()
  const vivos = (usarTratos().data || []).filter(estaViva).length
  const mejor = usarMejores(4).data || []
  const cuadro = (icono, titulo, debajo, color, ir, cuanto) => <Cuadro key={titulo} ancho={w} alto={100} titulo={titulo} debajo={debajo} onPress={ir}><View style={{ flexDirection: 'row', justifyContent: 'space-between' }}><Icono nombre={icono} tamano={26} color={color} />{cuanto > 0 && <View style={{ minWidth: 26, height: 26, paddingHorizontal: 8, borderRadius: 13, alignItems: 'center', justifyContent: 'center', backgroundColor: '#e5484d' }}><Texto tipo="nota" color="#fff" estilo={{ fontFamily: LETRA.negrita }}>{cuanto}</Texto></View>}</View></Cuadro>
  const ir = (s, parte) => () => navigation.navigate('Secciones', { screen: s, params: { parte: { id: parte } } })
  return <Seccion value="Inicio"><ScrollView contentContainerStyle={{ paddingBottom: 60, gap: 14 }}>
    <View style={{ marginHorizontal: M, borderRadius: 28, overflow: 'hidden', paddingBottom: 16, backgroundColor: t.caja }}><CabezaDePersona p={p} alto={96} />
      <View style={{ paddingHorizontal: M, paddingTop: 14, gap: 8 }}><View style={{ height: 10, borderRadius: 5, backgroundColor: t.cajaAlta }}><View style={{ width: `${pct * 100}%`, height: 10, borderRadius: 5, backgroundColor: N.color }} /></View><View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}><Texto tipo="chico" color="medio">{milesXp(p?.total_xp)} XP</Texto>{S && <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}><Texto tipo="chico" color="medio">Te faltan {milesXp(S.min - (p?.total_xp || 0))} para</Texto><Icono nombre={S.icono} tamano={16} color={S.color} /><Texto tipo="chico">{S.level}</Texto></View>}</View>
        <View style={{ flexDirection: 'row', gap: 10, marginTop: 6 }}><Boton texto="Ver mi perfil" icono="user" onPress={() => p && navigation.navigate('Persona', { username: p.username, id: p.id, perfil: p })} estilo={{ flex: 1, minHeight: 46, paddingHorizontal: 10 }} /><Boton suave texto="Editar" icono="edit" onPress={() => navigation.navigate('EditarPerfil')} estilo={{ flex: 1, minHeight: 46, backgroundColor: t.cajaAlta }} /></View></View></View>
    <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 12, paddingHorizontal: M }}>
      {cuadro('bell', 'Avisos', n.avisos ? 'Tienes nuevos' : 'Todo visto', '#7cbae4', () => navigation.navigate('Avisos'), n.avisos)}{cuadro('mail', 'Mensajes', n.mensajes ? 'Te han escrito' : 'Al día', '#f16da4', () => navigation.navigate('Mensajes'), n.mensajes)}
      <Cuadro ancho={w} alto={128} titulo="Tus cartas" debajo={`${num((lineas || []).reduce((a, x) => a + (x.cantidad || 1), 0))} cartas`} onPress={() => navigation.navigate('MisCartas')}><View style={{ flexDirection: 'row', height: 64 }}>{mejor.map((x, i) => <Carta key={i} carta={x.carta} ancho={44} estilo={{ marginLeft: i ? -16 : 0, transform: [{ rotate: `${(i - 1.5) * 5}deg` }] }} />)}</View></Cuadro>
      <Cuadro ancho={w} alto={128} titulo="Tus cambios" debajo={vivos ? `${vivos} en curso` : 'Propón uno'} onPress={ir('Colección', 'cambios')}><View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, height: 60 }}>{mejor.slice(1, 3).map((x, i) => <View key={i} style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>{i > 0 && <Icono nombre="arrowLeftRight" tamano={20} color="#e4b44a" />}<Carta carta={x.carta} ancho={42} /></View>)}</View></Cuadro>
    </View>
    <View style={{ marginHorizontal: M, padding: 16, borderRadius: 24, gap: 14, backgroundColor: t.caja }}><View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}><Icono nombre="flame" tamano={28} color="ambar" /><Texto tipo="titulo" estilo={{ flex: 1 }}>{p?.current_streak || 0} días seguidos</Texto>{p?.streak_shields > 0 && <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}><Icono nombre="shield" tamano={18} color="#7cbae4" /><Texto tipo="fuerte">{p.streak_shields}</Texto></View>}</View><View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>{['L', 'M', 'X', 'J', 'V', 'S', 'D'].map((x, i) => { const h = (new Date().getDay() + 6) % 7, ya = i <= h; return <View key={x} style={{ alignItems: 'center', gap: 6 }}><View style={{ width: 36, height: 36, borderRadius: 18, alignItems: 'center', justifyContent: 'center', backgroundColor: ya ? '#f0a940' : t.cajaAlta, borderWidth: i === h ? 3 : 0, borderColor: t.texto }}>{ya && <Icono nombre="flame" tamano={18} color="#3a2405" />}</View><Texto tipo="nota" color="medio">{x}</Texto></View> })}</View></View>
    <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8, rowGap: 16, paddingHorizontal: M, marginTop: 4 }}>{[['medal', 'Logros', '#e4b44a', () => navigation.navigate('Logros', { perfil: p })], ['book', 'Álbumes', '#9d7bf5', ir('Colección', 'cartas')], ['layers', 'Mazos', '#9d7bf5', ir('Jugar', 'mazos')], ['cruce', 'Partidas', '#34b67f', ir('Jugar', 'partidas')], ['bookmark', 'Guardados', '#7cbae4', () => navigation.navigate('Guardados')], ['camera', 'Escanear', '#e4b44a', () => navigation.navigate('Escaner')], ['dado', 'Tablero', '#34b67f', () => navigation.navigate('Tablero')], ['scan', 'Mi QR', '#f16da4', () => navigation.navigate('MiQR')], ['gift', 'Invitar', '#34b67f', () => navigation.navigate('Invitar')], ['settings', 'Ajustes', t.medio, () => navigation.navigate('Ajustes')]].map(([i, x, c, f]) => <Toque key={x} onPress={f || (() => {})} estilo={{ width: w4, alignItems: 'center', gap: 7 }}><View style={{ width: 58, height: 58, borderRadius: 20, alignItems: 'center', justifyContent: 'center', backgroundColor: t.caja }}><Icono nombre={i} tamano={25} color={c} /></View><Texto tipo="nota">{x}</Texto></Toque>)}</View>
  </ScrollView></Seccion>
}
// Editar tu perfil viéndolo: tocas lo que quieres cambiar y se cambia ahí mismo.
export function MisCartas({ navigation }) {
  const { width } = useWindowDimensions(); const t = usarTema(); const w = (width - 2 * M - 20) / 3; const q = usarLineas(); const yo = usarYo()
  const [orden, setOrden] = useState('valor'); const [b, setB] = useState('')
  useLayoutEffect(() => navigation.setOptions({ title: 'Tus cartas' }), [])
  const L = q.data || []
  const c = useQuery({ queryKey: ['mis-cartas', yo, L.map((x) => x.card_id).join()], enabled: L.length > 0, queryFn: async () => { const [C, P] = await Promise.all([cartasPorClaves(L), preciosGuardados([...new Set(L.map((x) => x.card_id))])]); return { C, P } } })
  const filas = useMemo(() => { if (!c.data) return []; const n = b.trim().toLowerCase(); return L.map((l) => ({ l, carta: c.data.C.get(claveDeLineaEnMercado(l)), v: valorDeCopia({ ...l, cantidad: 1 }, c.data.P) || 0 })).filter((x) => x.carta && (!n || `${x.carta.name_es || ''} ${x.carta.name}`.toLowerCase().includes(n))).sort((x, y) => orden === 'valor' ? y.v - x.v : orden === 'nombre' ? (x.carta.name_es || x.carta.name).localeCompare(y.carta.name_es || y.carta.name, 'es') : String(y.l.created_at || '').localeCompare(String(x.l.created_at || ''))) }, [c.data, L, orden, b])
  return <Seccion value="Colección"><Vecinas L={filas.map((x) => x.carta)}><FlashList data={filas} numColumns={3} keyExtractor={(x) => String(x.l.id)} contentContainerStyle={{ paddingBottom: 60 }} refreshControl={<RefreshControl refreshing={false} onRefresh={q.refetch} tintColor={t.medio} />} ListHeaderComponent={<View style={{ gap: 12, paddingBottom: 16 }}><CampoDeBuscar valor={b} alCambiar={setB} pista="Busca en tus cartas" /><View style={{ flexDirection: 'row', gap: 8, paddingHorizontal: M }}>{[['valor', 'Más caras'], ['nuevo', 'Últimas'], ['nombre', 'A-Z']].map(([k, x]) => <Ficha key={k} texto={x} puesta={orden === k} onPress={() => setOrden(k)} />)}</View></View>} ListEmptyComponent={q.isPending || (L.length && c.isPending) ? <Siluetas n={3} alto={170} /> : <Vacio icono="cards" titulo={b ? 'Ninguna se llama así' : 'Aún no tienes cartas'} />} renderItem={({ item: x, index: i }) => <View style={{ paddingLeft: M - ((i % 3) * (2 * M - 10)) / 3, paddingBottom: 16 }}><CartaConPrecio carta={x.carta} ancho={w} precio={x.v} n={x.l.cantidad} /></View>} /></Vecinas></Seccion>
}
const ICONO_AVISO = [[/mensaje|message/, 'mail'], [/foro|forum|thread|post|reply/, 'messageSquare'], [/trato|trade|offer|cruce/, 'arrowLeftRight'], [/torneo|tournament|round|match/, 'trophy'], [/guide|guia/, 'bookOpen'], [/follow|seguid/, 'user'], [/price|precio/, 'trendingUp'], [/achiev|logro/, 'medal'], [/evento/, 'calendar']]
const iconoDe = (x) => ICONO_AVISO.find(([r]) => r.test(x.type))?.[1] || 'bell'
export function Avisos({ navigation }) {
  const yo = usarYo(); const t = usarTema(); const qc = useQueryClient(); const a = usarAcento('Comunidad'); const k = ['avisos', yo]
  const q = useQuery({ queryKey: k, enabled: Boolean(yo), queryFn: async () => lanzar(await supabase.from('user_notifications').select('id, type, title, body, link, read_at, created_at').eq('recipient_id', yo).order('created_at', { ascending: false }).limit(80)) })
  const hay = (q.data || []).some((x) => !x.read_at)
  const todos = async () => { vibrar('bien'); const ahora = new Date().toISOString(); qc.setQueryData(k, (L) => L.map((x) => ({ ...x, read_at: x.read_at || ahora }))); await supabase.from('user_notifications').update({ read_at: ahora }).eq('recipient_id', yo).is('read_at', null); qc.invalidateQueries({ queryKey: ['no-leidos'] }) }
  useLayoutEffect(() => navigation.setOptions({ title: 'Avisos', headerRight: () => hay ? <BotonDeCabecera icono="checkSquare" nombre="Marcar todos como leídos" onPress={todos} /> : null }), [hay])
  if (!yo) return <SinCuenta icono="bell" titulo="Tus avisos" texto="Entra y te diremos cuándo te contestan o sube una carta tuya." />
  const abrir = (x) => { if (!x.read_at) { qc.setQueryData(k, (L) => L.map((y) => y.id === x.id ? { ...y, read_at: new Date().toISOString() } : y)); supabase.from('user_notifications').update({ read_at: new Date().toISOString() }).eq('id', x.id).then(() => qc.invalidateQueries({ queryKey: ['no-leidos'] }), () => {}) } if (x.link) abrirEnlace(navigation, x.link) }
  return <Seccion value="Comunidad"><FlashList data={q.data || []} keyExtractor={(x) => x.id} contentContainerStyle={{ paddingBottom: 60 }} refreshControl={<RefreshControl refreshing={false} onRefresh={q.refetch} tintColor={t.medio} />} ListEmptyComponent={q.isPending ? <Siluetas n={8} /> : q.isError ? <Fallo reintentar={q.refetch} /> : <Vacio icono="bell" titulo="Todo visto" />} renderItem={({ item: x }) => <Toque hunde={0.985} onPress={() => abrir(x)} estilo={{ flexDirection: 'row', gap: 14, paddingHorizontal: M, paddingVertical: 14, backgroundColor: x.read_at ? 'transparent' : `${a.color}1c` }}><Icono nombre={iconoDe(x)} tamano={24} color={x.read_at ? 'medio' : a.color} /><View style={{ flex: 1, gap: 2 }}><Texto tipo="fuerte" numberOfLines={2}>{x.title}</Texto>{!!x.body && <Texto tipo="chico" color="medio" numberOfLines={2}>{x.body}</Texto>}</View><Texto tipo="nota" color="medio">{haceCuanto(x.created_at).replace(/^hace /, '')}</Texto></Toque>} /></Seccion>
}
export function Entrar({ navigation }) {
  const t = usarTema(); const s = useSafeAreaInsets()
  const [conCorreo, setConCorreo] = useState(false); const [email, setEmail] = useState(''); const [clave, setClave] = useState(''); const [va, setVa] = useState(null)
  const campo = { height: 56, borderRadius: 18, paddingHorizontal: 18, fontSize: 17, fontFamily: LETRA.media, color: t.texto, backgroundColor: t.caja }
  const hacer = async (que, f) => { setVa(que); try { if (await f() !== false) { vibrar('bien'); navigation.goBack() } } catch (e) { vibrar('mal'); avisar(/Invalid login/i.test(e.message) ? 'El correo o la contraseña no son esos' : /network|fetch/i.test(e.message) ? 'No hay conexión' : e.message, 'error') } setVa(null) }
  useLayoutEffect(() => navigation.setOptions({ title: '' }), [])
  return <KeyboardAvoidingView behavior="padding" style={{ flex: 1, padding: 24, paddingBottom: s.bottom + 20, justifyContent: 'flex-end', gap: 12 }}>
    <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center', gap: 10 }}>{!conCorreo && <Pokemon dex={25} tamano={190} />}<Texto tipo="grande" centro>Entra en PokeDoc</Texto><Texto color="medio" centro>La misma cuenta que en la web.</Texto></View>
    {conCorreo ? <><TextInput style={campo} value={email} onChangeText={setEmail} placeholder="Tu correo" placeholderTextColor={t.medio} keyboardType="email-address" autoCapitalize="none" autoComplete="email" autoFocus /><TextInput style={campo} value={clave} onChangeText={setClave} placeholder="Contraseña" placeholderTextColor={t.medio} secureTextEntry autoComplete="current-password" onSubmitEditing={() => hacer('correo', () => entrarConCorreo(email, clave))} /><Boton texto={va ? 'Entrando…' : 'Entrar'} desactivado={!email || !clave || Boolean(va)} onPress={() => hacer('correo', () => entrarConCorreo(email, clave))} /><Toque onPress={() => WebBrowser.openBrowserAsync(`${WEB}/auth.html`)} estilo={{ minHeight: 44, justifyContent: 'center', alignItems: 'center' }}><Texto tipo="chico" color="medio">He olvidado la contraseña</Texto></Toque></> : <><Boton texto={va ? 'Abriendo Google…' : 'Entrar con Google'} desactivado={Boolean(va)} onPress={() => hacer('google', entrarConGoogle)} color={t.texto} tinta={t.fondo} /><Boton suave icono="mail" texto="Entrar con el correo" onPress={() => setConCorreo(true)} /><Toque onPress={() => WebBrowser.openBrowserAsync(`${WEB}/auth.html?modo=registro`)} estilo={{ minHeight: 48, justifyContent: 'center', alignItems: 'center' }}><Texto color="medio">¿No tienes cuenta? <Texto tipo="fuerte">Créala</Texto></Texto></Toque></>}
  </KeyboardAvoidingView>
}
const WIDGETS = [['coleccion', 'Tu colección', 'barChart', '#203444', '#fff'], ['retos', 'Los retos de hoy', 'target', '#1f8f60', '#fff'], ['proximo', 'El próximo set', 'calendar', '#7d5bd0', '#fff'], ['escaner', 'Escanear', 'scan', '#e4b44a', '#1a1204']]
export function Ajustes({ navigation }) {
  const { width } = useWindowDimensions()
  const t = usarTema(); const { sesion } = usarSesion(); const { modo, ponerModo } = usarPreferencias()
  useLayoutEffect(() => navigation.setOptions({ title: 'Ajustes' }), [])
  const cerrojo = usarCerrojo(); const [widgets, setWidgets] = useState(false)
  const web = (r) => WebBrowser.openBrowserAsync(`${WEB}${r}`)
  return <ScrollView contentContainerStyle={{ paddingBottom: 60 }}>
    <Tramo titulo="Aspecto" estilo={{ marginTop: 10 }} /><View style={{ flexDirection: 'row', gap: 10, paddingHorizontal: M }}>{[['sistema', 'Como el móvil', 'smartphone'], ['claro', 'Claro', 'sun'], ['oscuro', 'Oscuro', 'moon']].map(([k, x, i]) => <Toque key={k} vibra="toque" accessibilityState={{ selected: modo === k }} onPress={() => ponerModo(k)} estilo={{ flex: 1, height: 96, borderRadius: 22, alignItems: 'center', justifyContent: 'center', gap: 8, backgroundColor: t.caja, borderWidth: 2.5, borderColor: modo === k ? t.texto : 'transparent' }}><Icono nombre={i} tamano={26} /><Texto tipo="nota">{x}</Texto></Toque>)}</View>
    <Tramo titulo="PokeDoc" estilo={{ marginBottom: 0 }} />
    {sesion && <Fila titulo="Cerrar mi colección" debajo="Con tu huella, tu cara o tu código" izquierda={<Icono nombre="lock" color="medio" />} derecha={<Switch accessibilityLabel="Cerrar mi colección" value={cerrojo.puesto} onValueChange={async (v) => { const x = await cambiarCerrojo(v); if (x) avisar(x, 'error') }} trackColor={{ true: '#0b8a60', false: t.cajaAlta }} thumbColor="#fff" />} />}
    {HAY_CASA && <Fila titulo="Widgets" debajo="En la pantalla de inicio del móvil" onPress={() => setWidgets(true)} izquierda={<Icono nombre="layoutGrid" color="medio" />} derecha={<Icono nombre="chevronRight" tamano={18} color="tenue" />} />}
    <Fila titulo="Avisos del móvil" onPress={() => Linking.openSettings()} derecha={<Icono nombre="externalLink" tamano={18} color="tenue" />} izquierda={<Icono nombre="bell" color="medio" />} />
    {sesion && <Fila titulo="Tu cuenta" debajo={sesion.user.email} onPress={() => web('/ajustes?ver=cuenta')} derecha={<Icono nombre="externalLink" tamano={18} color="tenue" />} izquierda={<Icono nombre="user" color="medio" />} />}
    {sesion && <Fila titulo="Borrar mi cuenta" onPress={() => web('/ajustes?ver=borrar')} derecha={<Icono nombre="externalLink" tamano={18} color="tenue" />} izquierda={<Icono nombre="trash" color="medio" />} />}
    <Fila titulo="Privacidad" onPress={() => web('/privacidad')} derecha={<Icono nombre="externalLink" tamano={18} color="tenue" />} izquierda={<Icono nombre="shield" color="medio" />} />
    {sesion && <Boton suave icono="logOut" texto="Cerrar sesión" onPress={async () => { await salir(); navigation.popToTop() }} estilo={{ margin: M, marginTop: 28 }} />}
    <Texto tipo="nota" color="tenue" centro estilo={{ marginTop: 14 }}>PokeDoc {Constants.expoConfig?.version || ''} · prueba {PAQUETE}</Texto>
    <Hoja abierta={widgets} alCerrar={() => setWidgets(false)} titulo="Elige uno y ponlo"><View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 12, paddingHorizontal: M }}>{WIDGETS.map(([k, x, i, c, tinta]) => <Toque key={k} vibra="golpe" onPress={() => { setWidgets(false); if (!pegarWidget(k)) avisar('Mantén pulsada la pantalla de inicio del móvil y busca PokeDoc') }} estilo={{ width: anchoDe(width, 2, 12), height: 112, borderRadius: 24, padding: 16, justifyContent: 'space-between', backgroundColor: c }}><Icono nombre={i} tamano={32} color={tinta} /><Texto tipo="fuerte" color={tinta}>{x}</Texto></Toque>)}</View></Hoja>
  </ScrollView>
}
