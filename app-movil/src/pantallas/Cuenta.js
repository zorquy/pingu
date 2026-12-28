// Tú: tu menú, tus cartas, los avisos, entrar y los ajustes.
import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import { ActivityIndicator, Linking, ScrollView, Switch, TextInput, View, useWindowDimensions } from 'react-native'
import { Image } from 'expo-image'
import { FlashList } from '../piezas/Lista'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { KeyboardAvoidingView } from 'react-native-keyboard-controller'
import * as WebBrowser from 'expo-web-browser'
import { BotonDeCabecera } from '../navegacion'
import { LETRA, M, Seccion, enNavidad, temasDeHoy, usarAcento, usarTema } from '../base/tema'
import { Deslizable } from '../piezas/Deslizable'
import { Pokemon } from '../piezas/Pokemon'
import { CambiarDeCuenta } from '../tienda/Cuentas'
import { APPLE, entrarConApple, entrarConCorreo, entrarConGoogle, salir, usarSesion, usarYo } from '../base/sesion'
import { supabase } from '../base/supabase'
import { lanzar } from '../base/datos'
import { avisar } from '../base/avisar'
import { usarPreferencias } from '../base/preferencias'
import { WEB } from '../base/arranque'
import { PAQUETE, VERSION } from '../base/version'
import { ContarFallo } from '../piezas/Bienvenida'
import { BorrarCuenta, BotonApple, GenteBloqueada, UnirApple } from '../piezas/TuCuenta'
import { usarBloqueados } from '../datos/bloqueos'
import { abrirAviso } from '../datos/abrir-aviso'
import { AvisoEntero } from '../piezas/AvisoEntero'
import { seccionDeAviso } from '../../../js/numeros-seccion.js'
import { Tirar } from '../piezas/Tirar'
import { Texto } from '../piezas/Texto'
import { Toque, vibrar } from '../piezas/Toque'
import { Icono } from '../piezas/Icono'
import { Avatar, Boton, Fallo, Ficha, Fila, Siluetas, Tramo, Vacio, nombreDe } from '../piezas/base'
import { CartaConPrecio, SinCuenta } from './Coleccion'
import { Vecinas } from '../piezas/abrir'
import { BarraDeElegir, BotonDeElegir, Elegir, cabeceraDeElegir, usarActiva } from '../piezas/Elegir'
import { usarEleccion } from '../piezas/eleccion'
import { CampoDeBuscar } from '../piezas/CampoDeBuscar'
import { usarNoLeidos } from '../datos/avisos'
import { AvisosApagados, usarAvisosDelMovil } from '../piezas/OfrecerAvisos'
import { cambiarCerrojo, usarCerrojo } from '../base/cerrojo'
import { Hoja } from '../piezas/Hoja'
import { HAY_AZULEJO, HAY_CASA, pegarWidget, ponerAzulejo } from '../../modules/casa'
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
import { casaConLoEscrito } from '../../../js/busqueda-pistas.js'

// Editar tu perfil viéndolo: tocas lo que quieres cambiar y se cambia ahí mismo.
export function MisCartas({ navigation }) {
  const { width } = useWindowDimensions(); const t = usarTema(); const w = (width - 2 * M - 20) / 3; const q = usarLineas(); const yo = usarYo()
  const [orden, setOrden] = useState('valor'); const [b, setB] = useState('')
  const E = usarEleccion(), activa = usarActiva(E), lista = useRef(null)
  useLayoutEffect(() => navigation.setOptions(cabeceraDeElegir(E, activa, { title: 'Tus cartas', headerRight: () => <BotonDeElegir E={E} /> })), [activa])
  const L = q.data || []
  const c = useQuery({ queryKey: ['mis-cartas', yo, L.map((x) => x.card_id).join()], enabled: L.length > 0, queryFn: async () => { const [C, P] = await Promise.all([cartasPorClaves(L), preciosGuardados([...new Set(L.map((x) => x.card_id))])]); return { C, P } } })
  const filas = useMemo(() => { if (!c.data) return []; const n = b.trim().toLowerCase(); return L.map((l) => ({ l, carta: c.data.C.get(claveDeLineaEnMercado(l)), v: valorDeCopia({ ...l, cantidad: 1 }, c.data.P) || 0 })).filter((x) => x.carta && casaConLoEscrito(x.carta, n)).sort((x, y) => orden === 'valor' ? y.v - x.v : orden === 'nombre' ? (x.carta.name_es || x.carta.name).localeCompare(y.carta.name_es || y.carta.name, 'es') : String(y.l.created_at || '').localeCompare(String(x.l.created_at || ''))) }, [c.data, L, orden, b])
  const porElegir = useMemo(() => filas.map((x) => ({ k: String(x.l.id), carta: x.carta, linea: x.l })), [filas])
  return <Seccion value="Colección"><Vecinas L={filas.map((x) => x.carta)}><Elegir E={E} items={porElegir} lista={lista} lados><FlashList ref={lista} data={filas} numColumns={3} keyExtractor={(x) => String(x.l.id)} contentContainerStyle={{ paddingBottom: activa ? 150 : 60 }} refreshControl={<Tirar onRefresh={q.refetch} />} ListHeaderComponent={<View style={{ gap: 12, paddingBottom: 16 }}><CampoDeBuscar valor={b} alCambiar={setB} pista="Busca en tus cartas" /><View style={{ flexDirection: 'row', gap: 8, paddingHorizontal: M }}>{[['valor', 'Más caras'], ['nuevo', 'Últimas'], ['nombre', 'A-Z']].map(([k, x]) => <Ficha key={k} texto={x} puesta={orden === k} onPress={() => setOrden(k)} />)}</View></View>} ListEmptyComponent={q.isPending || (L.length && c.isPending) ? <Siluetas n={3} alto={170} /> : q.isError || c.isError ? <Fallo reintentar={() => { q.refetch(); c.refetch() }} /> : <Vacio icono="cards" titulo={b ? 'Ninguna se llama así' : 'Aún no tienes cartas'} />} renderItem={({ item: x, index: i }) => <View style={{ paddingLeft: M - ((i % 3) * (2 * M - 10)) / 3, paddingBottom: 16 }}><CartaConPrecio carta={x.carta} clave={String(x.l.id)} ancho={w} precio={x.v} n={x.l.cantidad} /></View>} /></Elegir></Vecinas><BarraDeElegir E={E} /></Seccion>
}
const ICONO_AVISO = [[/mensaje|message/, 'mail'], [/foro|forum|thread|post|reply/, 'messageSquare'], [/trato|trade|offer|cruce|cambio/, 'arrowLeftRight'], [/torneo|tournament|round|match/, 'trophy'], [/guide|guia/, 'bookOpen'], [/follow|seguid/, 'user'], [/price|precio/, 'trendingUp'], [/achiev|logro/, 'medal'], [/evento/, 'calendar'], [/tienda/, 'store'], [/comment/, 'messageSquare'], [/invitado/, 'gift']]
const DE_SECCION = { Comunidad: 'messageSquare', Jugar: 'trophy', 'Colección': 'arrowLeftRight', Mensajes: 'mail' }
const iconoDe = (x) => ICONO_AVISO.find(([r]) => r.test(x.type))?.[1] || DE_SECCION[seccionDeAviso(x.type)] || 'bell'
export function Avisos({ navigation, route }) {
  const pide = route.params?.aviso || route.params?.titulo ? route.params : null; const [leo, setLeo] = useState(null)
  useEffect(() => { if (pide) { setLeo(pide); navigation.setParams({ aviso: undefined, titulo: undefined, texto: undefined, fuera: undefined }) } }, [pide])
  const yo = usarYo(); const t = usarTema(); const qc = useQueryClient(); const a = usarAcento('Comunidad'); const k = ['avisos', yo]
  const q = useQuery({ queryKey: k, enabled: Boolean(yo), queryFn: async () => lanzar(await supabase.from('user_notifications').select('id, type, title, body, link, read_at, created_at').eq('recipient_id', yo).order('created_at', { ascending: false }).limit(80)) })
  const hay = (q.data || []).some((x) => !x.read_at)
  const todos = async () => { vibrar('bien'); const ahora = new Date().toISOString(); qc.setQueryData(k, (L) => L.map((x) => ({ ...x, read_at: x.read_at || ahora }))); await supabase.from('user_notifications').update({ read_at: ahora }).eq('recipient_id', yo).is('read_at', null); qc.invalidateQueries({ queryKey: ['no-leidos'] }) }
  useLayoutEffect(() => navigation.setOptions({ title: 'Avisos', headerRight: () => hay ? <BotonDeCabecera icono="checkSquare" nombre="Marcar todos como leídos" onPress={todos} /> : null }), [hay])
  if (!yo) return <SinCuenta icono="bell" titulo="Tus avisos" texto="Entra y te diremos cuándo te contestan o sube una carta tuya." />
  const abrir = (x) => { if (!x.read_at) { qc.setQueryData(k, (L) => L.map((y) => y.id === x.id ? { ...y, read_at: new Date().toISOString() } : y)); supabase.from('user_notifications').update({ read_at: new Date().toISOString() }).eq('id', x.id).then(() => qc.invalidateQueries({ queryKey: ['no-leidos'] }), () => {}) } abrirAviso(navigation, x) }
  return <Seccion value="Comunidad"><AvisoEntero x={leo} cerrar={() => setLeo(null)} /><FlashList data={q.data || []} keyExtractor={(x) => x.id} contentContainerStyle={{ paddingBottom: 60 }} refreshControl={<Tirar onRefresh={q.refetch} />} ListHeaderComponent={AvisosApagados} ListEmptyComponent={q.isPending ? <Siluetas n={8} /> : q.isError ? <Fallo reintentar={q.refetch} /> : <Vacio icono="bell" titulo="Todo visto" />} renderItem={({ item: x }) => <Toque hunde={0.985} onPress={() => abrir(x)} estilo={{ flexDirection: 'row', gap: 14, paddingHorizontal: M, paddingVertical: 14, backgroundColor: x.read_at ? 'transparent' : `${a.color}1c` }}><Icono nombre={iconoDe(x)} tamano={24} color={x.read_at ? 'medio' : a.color} /><View style={{ flex: 1, gap: 2 }}><Texto tipo="fuerte" numberOfLines={2}>{x.title}</Texto>{!!x.body && <Texto tipo="chico" color="medio" numberOfLines={2}>{x.body}</Texto>}</View><Texto tipo="nota" color="medio">{haceCuanto(x.created_at).replace(/^hace /, '')}</Texto></Toque>} /></Seccion>
}
export function Entrar({ navigation, route }) {
  const t = usarTema(); const s = useSafeAreaInsets()
  const [conCorreo, setConCorreo] = useState(false); const siempre = Boolean(route.params?.siempre); const [email, setEmail] = useState(''); const [clave, setClave] = useState(''); const [va, setVa] = useState(null)
  const campo = { height: 56, borderRadius: 18, paddingHorizontal: 18, fontSize: 17, fontFamily: LETRA.media, color: t.texto, backgroundColor: t.caja }
  const hacer = async (que, f) => { setVa(que); try { if (await f() !== false) { vibrar('bien'); if (navigation.canGoBack()) navigation.goBack() } } catch (e) { vibrar('mal'); avisar(/Invalid login/i.test(e.message) ? 'El correo o la contraseña no son esos' : /network|fetch/i.test(e.message) ? 'No hay conexión' : e.message, 'error') } setVa(null) }
  useLayoutEffect(() => navigation.setOptions({ title: '', headerRight: () => <BotonDeCabecera icono="settings" nombre="Ajustes" onPress={() => navigation.navigate('Ajustes')} /> }), [])
  return <KeyboardAvoidingView behavior="padding" style={{ flex: 1, padding: 24, paddingBottom: s.bottom + 20, justifyContent: 'flex-end', gap: 12 }}>
    <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center', gap: 10 }}>{!conCorreo && <Image source={require('../../recursos/mascota-saluda.webp')} style={{ width: 130, height: 206 }} contentFit="contain" />}<Texto tipo="grande" centro>Entra en PokeDoc</Texto><Texto color="medio" centro>{siempre ? 'Entra como siempre: con Google o con tu correo.' : 'La misma cuenta que en la web.'}</Texto></View>
    {conCorreo ? <><TextInput style={campo} value={email} onChangeText={setEmail} placeholder="Tu correo" placeholderTextColor={t.medio} keyboardType="email-address" autoCapitalize="none" autoComplete="email" autoFocus /><TextInput style={campo} value={clave} onChangeText={setClave} placeholder="Contraseña" placeholderTextColor={t.medio} secureTextEntry autoComplete="current-password" onSubmitEditing={() => hacer('correo', () => entrarConCorreo(email, clave))} /><Boton texto={va ? 'Entrando…' : 'Entrar'} desactivado={!email || !clave || Boolean(va)} onPress={() => hacer('correo', () => entrarConCorreo(email, clave))} /><Toque onPress={() => WebBrowser.openBrowserAsync(`${WEB}/auth.html`)} estilo={{ minHeight: 44, justifyContent: 'center', alignItems: 'center' }}><Texto tipo="chico" color="medio">He olvidado la contraseña</Texto></Toque></> : <>{APPLE && !siempre && <BotonApple oscuro={t.oscuro} onPress={() => hacer('apple', entrarConApple)} />}<Boton texto={va === 'google' ? 'Abriendo Google…' : 'Entrar con Google'} desactivado={Boolean(va)} onPress={() => hacer('google', entrarConGoogle)} color={t.texto} tinta={t.fondo} /><Boton suave icono="mail" texto="Entrar con el correo" onPress={() => setConCorreo(true)} /><Toque onPress={() => WebBrowser.openBrowserAsync(`${WEB}/auth.html?modo=registro`)} estilo={{ minHeight: 48, justifyContent: 'center', alignItems: 'center' }}><Texto color="medio">¿No tienes cuenta? <Texto tipo="fuerte">Créala</Texto></Texto></Toque></>}
    <Texto tipo="nota" color="medio" centro>Al entrar aceptas las <Texto tipo="nota" onPress={() => WebBrowser.openBrowserAsync(`${WEB}/terminos`)} estilo={{ textDecorationLine: 'underline' }}>normas de PokeDoc</Texto> y la <Texto tipo="nota" onPress={() => WebBrowser.openBrowserAsync(`${WEB}/privacidad`)} estilo={{ textDecorationLine: 'underline' }}>privacidad</Texto>. Nada de insultos ni acoso: se reporta y se cierra la cuenta.</Texto>
  </KeyboardAvoidingView>
}
const WIDGETS = [['coleccion', 'Tu colección', 'barChart', '#203444', '#fff'], ['retos', 'Los retos de hoy', 'target', '#1f8f60', '#fff'], ['proximo', 'El próximo set', 'calendar', '#7d5bd0', '#fff'], ['escaner', 'Escanear', 'scan', '#e4b44a', '#1a1204']]
// El tema de la app: se ve cómo queda antes de elegirlo.
function Temas() {
  const t = usarTema(); const { tema, ponerTema } = usarPreferencias(); const lado = t.oscuro ? 'oscuro' : 'claro'
  return <><Tramo titulo="Tema" /><Deslizable contentContainerStyle={{ gap: 11, paddingHorizontal: M }}>{temasDeHoy().map(([k, x]) => { const c = x[lado] || (t.oscuro ? { fondo: '#0b1219', caja: '#1a2733', cajaAlta: '#223342', acento: ['#7cbae4'] } : { fondo: '#f6f8fa', caja: '#fff', cajaAlta: '#eef3f6', acento: ['#1e5175'] }); const si = (tema === 'navidad' && !enNavidad() ? 'clasico' : tema) === k
    return <Toque key={k} vibra="toque" hunde={0.96} accessibilityLabel={`Tema ${x.nombre}`} accessibilityState={{ selected: si }} onPress={() => ponerTema(k)} estilo={{ gap: 7, alignItems: 'center' }}>
      <View style={{ width: 104, height: 148, borderRadius: 22, overflow: 'hidden', borderWidth: 3, borderColor: si ? c.acento[0] : t.raya, backgroundColor: c.fondo }}>
        <Pokemon dex={x.dex} tamano={92} estilo={{ position: 'absolute', right: -16, top: 10 }} />
        <View style={{ position: 'absolute', left: 9, top: 11, width: 26, height: 7, borderRadius: 4, backgroundColor: c.acento[0] }} />
        <View style={{ position: 'absolute', left: 9, right: 9, bottom: 32, height: 26, borderRadius: 9, backgroundColor: c.caja }} />
        <View style={{ position: 'absolute', left: 9, right: 9, bottom: 9, height: 16, borderRadius: 8, backgroundColor: c.caja, justifyContent: 'center', paddingLeft: 4 }}><View style={{ width: 22, height: 9, borderRadius: 5, backgroundColor: c.acento[0] }} /></View>
        {si && <View style={{ position: 'absolute', left: 8, top: 26, width: 24, height: 24, borderRadius: 12, alignItems: 'center', justifyContent: 'center', backgroundColor: c.acento[0] }}><Icono nombre="check" tamano={15} color={c.acento[1] || c.fondo} /></View>}
      </View><Texto tipo="nota" color={si ? 'texto' : 'medio'}>{x.nombre}</Texto></Toque> })}</Deslizable></>
}
export function Ajustes({ navigation }) {
  const { width } = useWindowDimensions()
  const t = usarTema(); const { sesion, tipo } = usarSesion(); const { modo, ponerModo } = usarPreferencias()
  useLayoutEffect(() => navigation.setOptions({ title: 'Ajustes' }), [])
  const [avisa, encender] = usarAvisosDelMovil(); const cerrojo = usarCerrojo(); const [widgets, setWidgets] = useState(false); const [contar, setContar] = useState(false); const [borrar, setBorrar] = useState(false); const [gente, setGente] = useState(false); const [cual, setCual] = useState(false); const bloqueados = usarBloqueados()
  const web = (r) => WebBrowser.openBrowserAsync(`${WEB}${r}`)
  return <ScrollView contentContainerStyle={{ paddingBottom: 60 }}>
    <Tramo titulo="Aspecto" estilo={{ marginTop: 10 }} /><View style={{ flexDirection: 'row', gap: 10, paddingHorizontal: M }}>{[['sistema', 'Como el móvil', 'smartphone'], ['claro', 'Claro', 'sun'], ['oscuro', 'Oscuro', 'moon']].map(([k, x, i]) => <Toque key={k} vibra="toque" accessibilityState={{ selected: modo === k }} onPress={() => ponerModo(k)} estilo={{ flex: 1, height: 96, borderRadius: 22, alignItems: 'center', justifyContent: 'center', gap: 8, backgroundColor: t.caja, borderWidth: 2.5, borderColor: modo === k ? t.texto : 'transparent' }}><Icono nombre={i} tamano={26} /><Texto tipo="nota">{x}</Texto></Toque>)}</View>
    <Temas />
    <Tramo titulo="PokeDoc" estilo={{ marginBottom: 0 }} />
    {sesion && tipo !== 'tienda' && <Fila titulo="Cerrar mi colección" debajo="Con tu huella, tu cara o tu código" izquierda={<Icono nombre="lock" color="medio" />} derecha={<Switch accessibilityLabel="Cerrar mi colección" value={cerrojo.puesto} onValueChange={async (v) => { const x = await cambiarCerrojo(v); if (x) avisar(x, 'error') }} trackColor={{ true: '#0b8a60', false: t.cajaAlta }} thumbColor="#fff" />} />}
    {HAY_CASA && tipo !== 'tienda' && <Fila titulo="Widgets" debajo="En la pantalla de inicio del móvil" onPress={() => setWidgets(true)} izquierda={<Icono nombre="layoutGrid" color="medio" />} derecha={<Icono nombre="chevronRight" tamano={18} color="tenue" />} />}
    {HAY_AZULEJO && tipo !== 'tienda' && <Fila titulo="Botón de escanear" debajo="En los ajustes rápidos del móvil" onPress={() => { if (!ponerAzulejo()) avisar('Baja la barra de arriba, toca el lápiz y arrastra «Escanear»') }} izquierda={<Icono nombre="scan" color="medio" />} derecha={<Icono nombre="plus" tamano={18} color="tenue" />} />}
    <Fila titulo="¿Algo falla? Cuéntanoslo" onPress={() => setContar(true)} izquierda={<Icono nombre="messageSquare" color="medio" />} derecha={<Icono nombre="chevronRight" tamano={18} color="tenue" />} />
    <Fila titulo="Avisos del móvil" debajo={avisa === 'si' ? 'Encendidos' : 'Apagados'} onPress={() => (avisa === 'si' ? Linking.openSettings() : encender())} derecha={<Icono nombre="externalLink" tamano={18} color="tenue" />} izquierda={<Icono nombre="bell" color="medio" />} />
    {sesion && <Fila titulo="De qué te avisamos" debajo="En la app y por correo" onPress={() => navigation.navigate('QueAvisos')} derecha={<Icono nombre="chevronRight" tamano={18} color="tenue" />} izquierda={<Icono nombre="sliders" color="medio" />} />}
    {sesion && <Fila titulo="Seguridad" debajo="Dos pasos y dónde la tienes abierta" onPress={() => navigation.navigate('Seguridad')} derecha={<Icono nombre="chevronRight" tamano={18} color="tenue" />} izquierda={<Icono nombre="lock" color="medio" />} />}
    {sesion && <Fila titulo="Cambiar de cuenta" debajo="La tuya, la de tu tienda…" onPress={() => setCual(true)} derecha={<Icono nombre="chevronRight" tamano={18} color="tenue" />} izquierda={<Icono nombre="users" color="medio" />} />}
    {sesion && <Fila titulo="Tu cuenta" debajo={sesion.user.email} onPress={() => web('/ajustes?ver=cuenta')} derecha={<Icono nombre="externalLink" tamano={18} color="tenue" />} izquierda={<Icono nombre="user" color="medio" />} />}
    <UnirApple />
    {sesion && <Fila titulo="Borrar mi cuenta" onPress={() => setBorrar(true)} derecha={<Icono nombre="chevronRight" tamano={18} color="tenue" />} izquierda={<Icono nombre="trash" color="medio" />} />}
    {bloqueados?.length > 0 && <Fila titulo="Gente bloqueada" debajo={bloqueados.length === 1 ? '1 persona' : `${bloqueados.length} personas`} onPress={() => setGente(true)} derecha={<Icono nombre="chevronRight" tamano={18} color="tenue" />} izquierda={<Icono nombre="ban" color="medio" />} />}
    <Fila titulo="Normas de PokeDoc" onPress={() => web('/terminos')} derecha={<Icono nombre="externalLink" tamano={18} color="tenue" />} izquierda={<Icono nombre="book" color="medio" />} />
    <Fila titulo="Privacidad" onPress={() => web('/privacidad')} derecha={<Icono nombre="externalLink" tamano={18} color="tenue" />} izquierda={<Icono nombre="shield" color="medio" />} />
    {sesion && <Boton suave icono="logOut" texto="Cerrar sesión" onPress={async () => { await salir(); navigation.navigate('Secciones', undefined, { pop: true }) }} estilo={{ margin: M, marginTop: 28 }} />}
    <Texto tipo="nota" color="tenue" centro estilo={{ marginTop: 14 }}>PokeDoc {VERSION} · {PAQUETE}</Texto><Texto tipo="nota" color="tenue" centro estilo={{ marginTop: 6, marginHorizontal: 34 }}>Hecha por aficionados. No es una app oficial ni tiene relación con Nintendo, Game Freak, Creatures o The Pokémon Company.</Texto><CambiarDeCuenta abierta={cual} cerrar={() => setCual(false)} /><ContarFallo abierta={contar} cerrar={() => setContar(false)} /><BorrarCuenta abierta={borrar} cerrar={() => setBorrar(false)} alBorrar={() => navigation.popToTop()} /><GenteBloqueada abierta={gente} cerrar={() => setGente(false)} />
    <Hoja abierta={widgets} alCerrar={() => setWidgets(false)} titulo="Elige uno y ponlo"><View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 12, paddingHorizontal: M }}>{WIDGETS.map(([k, x, i, c, tinta]) => <Toque key={k} vibra="golpe" onPress={() => { setWidgets(false); if (!pegarWidget(k)) avisar('Mantén pulsada la pantalla de inicio del móvil y busca PokeDoc') }} estilo={{ width: anchoDe(width, 2, 12), height: 112, borderRadius: 24, padding: 16, justifyContent: 'space-between', backgroundColor: c }}><Icono nombre={i} tamano={32} color={tinta} /><Texto tipo="fuerte" color={tinta}>{x}</Texto></Toque>)}</View></Hoja>
  </ScrollView>
}
