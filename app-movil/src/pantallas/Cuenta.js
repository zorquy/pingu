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
import { abrirEnlace } from '../enlaces'
import { Texto } from '../piezas/Texto'
import { Toque, vibrar } from '../piezas/Toque'
import { Icono } from '../piezas/Icono'
import { Pokemon } from '../piezas/Pokemon'
import { Avatar, Boton, Fallo, Ficha, Fila, Siluetas, Tramo, Vacio, nombreDe } from '../piezas/base'
import { CartaConPrecio, SinCuenta } from './Coleccion'
import { CampoDeBuscar } from './Foro'
import { usarNoLeidos } from '../datos/avisos'
import { usarLineas, valorDeCopia } from '../datos/coleccion'
import { cartasPorClaves, claveDeLineaEnMercado, preciosGuardados } from '../../../js/mi-coleccion/datos.js'
import { milesXp, nivelDeXp } from '../../../js/niveles.js'
import { haceCuanto } from '../../../js/foro-comun.js'

export function Tu({ navigation }) {
  const { perfil: p } = usarSesion(); const t = usarTema(); const n = usarNoLeidos()
  useLayoutEffect(() => navigation.setOptions({ title: '' }), [])
  const N = nivelDeXp(p?.total_xp); const pct = N.next ? Math.min(1, ((p?.total_xp || 0) - N.min) / (N.next - N.min)) : 1
  const fila = (icono, texto, ir, cuanto) => <Fila izquierda={<Icono nombre={icono} tamano={24} color="medio" />} titulo={texto} derecha={cuanto > 0 ? <View style={{ minWidth: 26, height: 26, paddingHorizontal: 8, borderRadius: 13, alignItems: 'center', justifyContent: 'center', backgroundColor: '#e5484d' }}><Texto tipo="nota" color="#fff" estilo={{ fontFamily: LETRA.negrita }}>{cuanto}</Texto></View> : <Icono nombre="chevronRight" tamano={19} color="tenue" />} onPress={ir} />
  return <Seccion value="Inicio"><ScrollView contentContainerStyle={{ paddingBottom: 60 }}>
    <Toque hunde={0.985} onPress={() => p && navigation.navigate('Persona', { username: p.username, id: p.id, perfil: p })} estilo={{ alignItems: 'center', gap: 6, paddingBottom: 20 }}><Avatar perfil={p} tamano={104} aro={N.color} /><Texto tipo="grande">{nombreDe(p)}</Texto><View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}><Icono nombre={N.icono} tamano={18} color={N.color} /><Texto tipo="fuerte" color={t.oscuro ? N.color : 'texto'}>{N.level}</Texto></View><View style={{ width: 200, height: 8, borderRadius: 4, marginTop: 4, backgroundColor: t.cajaAlta }}><View style={{ width: `${pct * 100}%`, height: 8, borderRadius: 4, backgroundColor: N.color }} /></View><Texto tipo="nota" color="medio">{N.next ? `Te faltan ${milesXp(N.next - (p?.total_xp || 0))} XP para el siguiente` : `${milesXp(p?.total_xp)} XP`}</Texto></Toque>
    {fila('bell', 'Avisos', () => navigation.navigate('Avisos'), n.avisos)}
    {fila('mail', 'Mensajes', () => navigation.navigate('Mensajes'), n.mensajes)}
    {fila('cards', 'Tus cartas', () => navigation.navigate('MisCartas'))}
    {fila('settings', 'Ajustes', () => navigation.navigate('Ajustes'))}
  </ScrollView></Seccion>
}
export function MisCartas({ navigation }) {
  const { width } = useWindowDimensions(); const t = usarTema(); const w = (width - 2 * M - 20) / 3; const q = usarLineas(); const yo = usarYo()
  const [orden, setOrden] = useState('valor'); const [b, setB] = useState('')
  useLayoutEffect(() => navigation.setOptions({ title: 'Tus cartas' }), [])
  const L = q.data || []
  const c = useQuery({ queryKey: ['mis-cartas', yo, L.map((x) => x.card_id).join()], enabled: L.length > 0, queryFn: async () => { const [C, P] = await Promise.all([cartasPorClaves(L), preciosGuardados([...new Set(L.map((x) => x.card_id))])]); return { C, P } } })
  const filas = useMemo(() => { if (!c.data) return []; const n = b.trim().toLowerCase(); return L.map((l) => ({ l, carta: c.data.C.get(claveDeLineaEnMercado(l)), v: valorDeCopia({ ...l, cantidad: 1 }, c.data.P) || 0 })).filter((x) => x.carta && (!n || `${x.carta.name_es || ''} ${x.carta.name}`.toLowerCase().includes(n))).sort((x, y) => orden === 'valor' ? y.v - x.v : orden === 'nombre' ? (x.carta.name_es || x.carta.name).localeCompare(y.carta.name_es || y.carta.name, 'es') : String(y.l.created_at || '').localeCompare(String(x.l.created_at || ''))) }, [c.data, L, orden, b])
  return <Seccion value="Colección"><FlashList data={filas} numColumns={3} keyExtractor={(x) => String(x.l.id)} contentContainerStyle={{ paddingBottom: 60 }} refreshControl={<RefreshControl refreshing={false} onRefresh={q.refetch} tintColor={t.medio} />} ListHeaderComponent={<View style={{ gap: 12, paddingBottom: 16 }}><CampoDeBuscar valor={b} alCambiar={setB} pista="Busca en tus cartas" /><View style={{ flexDirection: 'row', gap: 8, paddingHorizontal: M }}>{[['valor', 'Más caras'], ['nuevo', 'Últimas'], ['nombre', 'A-Z']].map(([k, x]) => <Ficha key={k} texto={x} puesta={orden === k} onPress={() => setOrden(k)} />)}</View></View>} ListEmptyComponent={q.isPending || (L.length && c.isPending) ? <Siluetas n={3} alto={170} /> : <Vacio icono="cards" titulo={b ? 'Ninguna se llama así' : 'Aún no tienes cartas'} />} renderItem={({ item: x, index: i }) => <View style={{ paddingLeft: M - ((i % 3) * (2 * M - 10)) / 3, paddingBottom: 16 }}><CartaConPrecio carta={x.carta} ancho={w} precio={x.v} n={x.l.cantidad} /></View>} /></Seccion>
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
export function Ajustes({ navigation }) {
  const t = usarTema(); const { sesion } = usarSesion(); const { modo, ponerModo } = usarPreferencias()
  useLayoutEffect(() => navigation.setOptions({ title: 'Ajustes' }), [])
  const web = (r) => WebBrowser.openBrowserAsync(`${WEB}${r}`)
  return <ScrollView contentContainerStyle={{ paddingBottom: 60 }}>
    <Tramo titulo="Aspecto" estilo={{ marginTop: 10 }} /><View style={{ flexDirection: 'row', gap: 10, paddingHorizontal: M }}>{[['sistema', 'Como el móvil', 'smartphone'], ['claro', 'Claro', 'sun'], ['oscuro', 'Oscuro', 'moon']].map(([k, x, i]) => <Toque key={k} vibra="toque" accessibilityState={{ selected: modo === k }} onPress={() => ponerModo(k)} estilo={{ flex: 1, height: 96, borderRadius: 22, alignItems: 'center', justifyContent: 'center', gap: 8, backgroundColor: t.caja, borderWidth: 2.5, borderColor: modo === k ? t.texto : 'transparent' }}><Icono nombre={i} tamano={26} /><Texto tipo="nota">{x}</Texto></Toque>)}</View>
    <Tramo titulo="PokeDoc" estilo={{ marginBottom: 0 }} />
    <Fila titulo="Avisos del móvil" onPress={() => Linking.openSettings()} derecha={<Icono nombre="externalLink" tamano={18} color="tenue" />} izquierda={<Icono nombre="bell" color="medio" />} />
    {sesion && <Fila titulo="Tu cuenta" debajo={sesion.user.email} onPress={() => web('/ajustes?ver=cuenta')} derecha={<Icono nombre="externalLink" tamano={18} color="tenue" />} izquierda={<Icono nombre="user" color="medio" />} />}
    {sesion && <Fila titulo="Borrar mi cuenta" onPress={() => web('/ajustes?ver=borrar')} derecha={<Icono nombre="externalLink" tamano={18} color="tenue" />} izquierda={<Icono nombre="trash" color="medio" />} />}
    <Fila titulo="Privacidad" onPress={() => web('/privacidad')} derecha={<Icono nombre="externalLink" tamano={18} color="tenue" />} izquierda={<Icono nombre="shield" color="medio" />} />
    {sesion && <Boton suave icono="logOut" texto="Cerrar sesión" onPress={async () => { await salir(); navigation.popToTop() }} estilo={{ margin: M, marginTop: 28 }} />}
    <Texto tipo="nota" color="tenue" centro estilo={{ marginTop: 14 }}>PokeDoc {Constants.expoConfig?.version || ''}</Texto>
  </ScrollView>
}
