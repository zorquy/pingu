// TU TIENDA, como la ve la gente: el escaparate y su QR, lo que cuentas a tus seguidores, tus
// torneos y tus datos.
import { useEffect, useRef, useState } from 'react'
import { ScrollView, Switch, TextInput, View, useWindowDimensions } from 'react-native'
import { LinearGradient } from 'expo-linear-gradient'
import * as Brillo from 'expo-brightness'
import * as Portapapeles from 'expo-clipboard'
import { useKeepAwake } from 'expo-keep-awake'
import { useQuery } from '@tanstack/react-query'
import { useNavigation } from '@react-navigation/native'
import { KeyboardAwareScrollView } from 'react-native-keyboard-controller'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { usarParte } from '../navegacion'
import { LETRA, M, usarAcento, usarTema } from '../base/tema'
import { usarSesion, usarYo } from '../base/sesion'
import { supabase } from '../base/supabase'
import { avisar } from '../base/avisar'
import { Avatar, Boton, Fallo, Ficha, Siluetas, Vacio } from '../piezas/base'
import { Cifras as FilaDeCifras, num as miles } from '../piezas/bloques'
import { CampoDeBuscar } from '../piezas/CampoDeBuscar'
import { Deslizable } from '../piezas/Deslizable'
import { Hoja } from '../piezas/Hoja'
import { Icono } from '../piezas/Icono'
import { Texto } from '../piezas/Texto'
import { Tirar } from '../piezas/Tirar'
import { Toque, vibrar } from '../piezas/Toque'
import { compartirTexto } from '../piezas/compartir'
import { elegirFoto, subirFoto } from '../piezas/foto'
import { normalizeSearch } from '../../../js/texto.js'
import { FilaDeNota, HojaDeOpiniones, usarNotas } from '../piezas/Valoraciones'
import { instagramDe } from '../../../js/tiendas-puro.js'
import { PLANES } from '../../../js/tienda-plan-puro.js'
import { mensajeDe, releer, usarCobros, usarFicha, usarHacer, usarHoy, usarNovedades, usarPlan, usarVendible } from './datos'
import { Dibujo, E, Grande, LineaDe, PAGO, Titulo, dia, hora } from './piezas'
import { QR } from './Recibo'
import { LaLinea } from './Stock'

const enlaceDe = (p) => `https://pokedoc.es/tiendas/${encodeURIComponent(p?.username || '')}`
// El del QR lleva su marca, para contar cuánta gente entra desde la mesa.
const enlaceDeQR = (p) => `${enlaceDe(p)}?utm_source=qr&utm_medium=mesa`

export function Escaparate() {
  const p = usarParte('escaparate'); const t = usarTema(); const nav = useNavigation(); const { perfil } = usarSesion(); const h = usarHoy('hoy'); const n = usarNovedades(); const v = usarVendible(); const [linea, setLinea] = useState(null); const nota = usarNotas([perfil?.id])?.(perfil?.id); const [opi, setOpi] = useState(false)
  const D = (v.data || []).filter((x) => x.destacada), O = (v.data || []).filter((x) => x.en_oferta); const u = enlaceDe(perfil)
  const Tira = ({ x, L }) => <><Titulo x={x} /><Deslizable contentContainerStyle={{ gap: 10, paddingHorizontal: M }}>{L.map((y) => <Toque key={y.id} onPress={() => setLinea(y)} estilo={{ gap: 6 }}><Dibujo x={y} ancho={96} /><Texto tipo="fuerte" color={y.en_oferta ? 'mal' : 'texto'}>{E(y.en_oferta ? y.oferta_precio : y.precio)}</Texto></Toque>)}</Deslizable></>
  return <ScrollView {...p} contentContainerStyle={{ paddingBottom: p.abajo, paddingTop: 6 }} refreshControl={<Tirar onRefresh={releer} />}>
    <LinearGradient colors={['#1e8f88', '#1e5175']} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={{ marginHorizontal: M, borderRadius: 30, padding: 20, alignItems: 'center', gap: 14 }}>
      <Toque vibra="golpe" accessibilityLabel="Tu QR a pantalla completa" onPress={() => nav.navigate('QRGrande')} estilo={{ padding: 16, borderRadius: 24, backgroundColor: '#fff' }}><QR texto={enlaceDeQR(perfil)} tamano={158} /></Toque><Texto tipo="chico" color="rgba(255,255,255,.92)" centro>Tócalo y sale en grande, para dejarlo en la mesa</Texto>
      <View style={{ flexDirection: 'row', gap: 10, alignSelf: 'stretch' }}>{[['share', 'Compartir', () => compartirTexto(`Mira lo que tengo: ${u}`)], ['link', 'Copiar', () => Portapapeles.setStringAsync(u).then(() => avisar('Enlace copiado'))], ['eye', 'Verla', () => // La sección también se llama «Tienda»: sin subir a la pila, te dejaba donde estabas.
      nav.getParent()?.navigate('Tienda', { id: perfil.id, perfil, tienda: { ...perfil, id: perfil.id } })]].map(([i, x, f]) => <Toque key={x} vibra="toque" onPress={f} estilo={{ flexGrow: 1, height: 48, borderRadius: 24, paddingHorizontal: 12, flexDirection: 'row', gap: 6, alignItems: 'center', justifyContent: 'center', backgroundColor: 'rgba(255,255,255,.2)' }}><Icono nombre={i} tamano={17} color="#fff" /><Texto tipo="chico" color="#fff" estilo={{ fontFamily: LETRA.fuerte }}>{x}</Texto></Toque>)}</View></LinearGradient>
    <FilaDeCifras estilo={{ marginTop: 14 }} datos={[[miles(h.data?.visitas?.actual), 'visitas hoy'], [miles(n.data?.seguidores), 'te siguen'], [miles((h.data?.demanda || []).reduce((a, x) => a + x.quieren, 0)), 'buscan lo tuyo']]} />
    {nota && <View style={{ marginTop: 14 }}><FilaDeNota n={nota} onPress={() => setOpi(true)} /><HojaDeOpiniones propia abierta={opi} cerrar={() => setOpi(false)} id={perfil.id} nombre={perfil.display_name} /></View>}
    <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 10, paddingHorizontal: M, marginTop: 14 }}>{[['bell', 'Novedades', 'Avisa a quien te sigue', 'NovedadesDeTienda', '#7cbae4'], ['trophy', 'Torneos', 'Monta uno en tu local', 'TorneosDeTienda', '#9d7bf5'], ['mapPin', 'Tus datos', 'Horario, web y logo', 'DatosDeTienda', '#e4b44a'], ['wallet', 'Cómo cobras', 'Bizum, PayPal, en mano', 'DatosDeTienda:cobros', '#34d399']].map(([i, x, y, r, k]) => <Toque key={x} vibra="toque" onPress={() => { const [n, a] = r.split(':'); nav.navigate(n, a && { [a]: true }) }} estilo={{ width: '48%', flexGrow: 1, borderRadius: 24, padding: 16, gap: 12, backgroundColor: t.caja }}><View style={{ width: 42, height: 42, borderRadius: 21, alignItems: 'center', justifyContent: 'center', backgroundColor: `${k}2b` }}><Icono nombre={i} tamano={21} color={t.oscuro ? k : 'texto'} /></View><View><Texto tipo="fuerte">{x}</Texto><Texto tipo="nota" color="medio">{y}</Texto></View></Toque>)}</View>
    {D.length > 0 ? <Tira x="Destacadas" L={D} /> : v.data?.length > 0 && <View style={{ margin: M, marginTop: 20, padding: 16, borderRadius: 22, backgroundColor: t.caja, flexDirection: 'row', gap: 14, alignItems: 'center' }}><Icono nombre="star" color="medio" /><Texto color="medio" estilo={{ flex: 1 }}>Destaca hasta ocho cartas desde su ficha: salen las primeras en tu escaparate.</Texto></View>}
    {O.length > 0 && <Tira x="En oferta" L={O} />}<LaLinea linea={linea} cerrar={() => setLinea(null)} />
  </ScrollView>
}
// El QR para la mesa: en blanco, con todo el brillo y sin apagarse.
export function QRGrande({ navigation }) {
  const { width, height } = useWindowDimensions(); const { perfil } = usarSesion(); const s = useSafeAreaInsets(); useKeepAwake()
  useEffect(() => { let antes = null; Brillo.getBrightnessAsync().then((b) => { antes = b; return Brillo.setBrightnessAsync(1) }).catch(() => {}); return () => { if (antes != null) Brillo.setBrightnessAsync(antes).catch(() => {}) } }, [])
  const w = Math.min(width - 72, height * 0.5)
  return <Toque hunde={1} accessibilityLabel="Cerrar" onPress={navigation.goBack} estilo={{ flex: 1, backgroundColor: '#fff', alignItems: 'center', justifyContent: 'center', gap: 26, paddingTop: s.top, paddingBottom: s.bottom }}><View style={{ alignItems: 'center', gap: 10 }}><Avatar perfil={perfil} tamano={76} /><Texto tipo="grande" color="#0d1b2a" centro>{perfil?.display_name}</Texto></View><QR texto={enlaceDeQR(perfil)} tamano={w} /><View style={{ alignItems: 'center', gap: 4 }}><Texto tipo="titulo" color="#0d1b2a" centro>Mira todo lo que tengo</Texto><Texto color="#52717f" centro>pokedoc.es</Texto></View></Toque>
}

export function Novedades() {
  const p = usarParte('novedades'); const t = usarTema(); const q = usarNovedades(); const v = usarVendible(); const [x, setX] = useState(''); const [L, setL] = useState([]); const [b, setB] = useState(false); const [f, setF] = useState(''); const [borra, setBorra] = useState(null)
  const mandar = usarHacer(async () => { const r = await supabase.rpc('tienda_publicar_novedad', { p_texto: x.trim(), p_cartas: L.map((c) => ({ card_id: c.card_id, market: c.market })) }); if (r.error) throw r.error; if (!r.data.vale) throw new Error(r.data.motivo === 'una_por_semana' ? 'Una por semana: aún no toca' : 'Escribe algo más'); return r.data }, (r) => (r.avisados ? `Enviada a ${r.avisados} ${r.avisados === 1 ? 'persona' : 'personas'}` : 'Publicada'))
  const quitar = usarHacer(async (id) => { const r = await supabase.rpc('tienda_borrar_novedad', { p_id: id }); if (r.error) throw r.error }, 'Borrada')
  if (q.isError && !q.data) return <Fallo reintentar={q.refetch} />
  const d = q.data, espera = d?.proxima && new Date(d.proxima) > new Date() ? d.proxima : null; const N = normalizeSearch(f.trim()); const B = (v.data || []).filter((c) => c.card_id && (!N || normalizeSearch(c.nombre || '').includes(N))).slice(0, 60)
  return <ScrollView {...p} keyboardShouldPersistTaps="handled" contentContainerStyle={{ paddingBottom: p.abajo, paddingTop: 6 }} refreshControl={<Tirar onRefresh={releer} />}>{!d ? <Siluetas n={3} alto={120} /> : <>
    <View style={{ marginHorizontal: M, borderRadius: 26, backgroundColor: t.caja, padding: 16, gap: 12 }}>{espera ? <View style={{ flexDirection: 'row', gap: 14, alignItems: 'center' }}><Icono nombre="clock" color="medio" /><View style={{ flex: 1 }}><Texto tipo="fuerte">La siguiente, el {new Date(espera).toLocaleDateString('es-ES', { weekday: 'long', day: 'numeric', month: 'long' })}</Texto><Texto tipo="chico" color="medio">Una por semana, para que la gente las lea</Texto></View></View> : <><TextInput value={x} onChangeText={setX} multiline maxLength={280} placeholder="Han llegado las Delta Reign…" placeholderTextColor={t.medio} accessibilityLabel="Tu novedad" style={{ minHeight: 84, textAlignVertical: 'top', color: t.texto, fontFamily: LETRA.normal, fontSize: 17, lineHeight: 24, padding: 0 }} />
      <Deslizable contentContainerStyle={{ gap: 8 }}>{L.map((c) => <Toque key={c.id} accessibilityLabel="Quitar" onPress={() => setL(L.filter((y) => y !== c))}><Dibujo x={c} ancho={56} /></Toque>)}{L.length < 6 && <Toque vibra="toque" accessibilityLabel="Añadir cartas" onPress={() => setB(true)} estilo={{ width: 56, height: 78, borderRadius: 8, borderWidth: 1.5, borderStyle: 'dashed', borderColor: t.tenue, alignItems: 'center', justifyContent: 'center' }}><Icono nombre="plus" color="medio" /></Toque>}</Deslizable>
      <Grande icono="send" texto={d.seguidores ? `Contárselo a ${miles(d.seguidores)}` : 'Publicar'} desactivado={x.trim().length < 5 || mandar.isPending} onPress={() => mandar.mutate(null, { onSuccess: () => { setX(''); setL([]) } })} /></>}</View>
    {d.lista.length > 0 && <Titulo x="Lo que has contado" />}{d.lista.map((n) => <View key={n.id} style={{ marginHorizontal: M, paddingVertical: 14, borderBottomWidth: 1, borderColor: t.raya, flexDirection: 'row', gap: 12 }}><View style={{ flex: 1, gap: 5 }}><Texto>{n.texto}</Texto><Texto tipo="chico" color="medio">{dia(n.created_at)}{n.avisados ? ` · llegó a ${miles(n.avisados)}` : ''}</Texto></View><Toque accessibilityLabel="Borrar" onPress={() => { if (borra !== n.id) return setBorra(n.id); quitar.mutate(n.id) }} estilo={{ minWidth: 44, height: 44, alignItems: 'center', justifyContent: 'center' }}>{borra === n.id ? <Texto tipo="chico" color="mal" estilo={{ fontFamily: LETRA.fuerte }}>¿Borrar?</Texto> : <Icono nombre="trash" tamano={19} color="medio" />}</Toque></View>)}</>}
    <Hoja abierta={b} alCerrar={() => setB(false)} titulo="Hasta seis cartas" pie={<Boton ancho texto="Listo" onPress={() => setB(false)} />}><View><CampoDeBuscar valor={f} alCambiar={setF} pista="De tu stock" />{B.map((c) => { const si = L.includes(c); return <LineaDe key={c.id} x={c} puesta={si} onPress={() => { vibrar(); setL(si ? L.filter((y) => y !== c) : L.length < 6 ? [...L, c] : L) }} derecha={si && <Icono nombre="check" color="bien" />} /> })}</View></Hoja>
  </ScrollView>
}

export function TorneosDeTienda() {
  const p = usarParte('torneos'); const t = usarTema(); const nav = useNavigation(); const yo = usarYo(); const a = usarAcento()
  const q = useQuery({ queryKey: ['tienda-mia', yo, 'torneos'], queryFn: async () => { const r = await supabase.from('tournaments').select('*').eq('admin_id', yo).order('start_at', { ascending: false }).limit(60); if (r.error) throw r.error; const ids = r.data.map((x) => x.id); const n = ids.length ? (await supabase.from('tournament_registrations').select('tournament_id').in('tournament_id', ids).limit(3000)).data || [] : []; return r.data.map((x) => ({ ...x, n: n.filter((y) => y.tournament_id === x.id).length })) } })
  if (q.isError && !q.data) return <Fallo reintentar={q.refetch} />
  const L = q.data || [], fin = (x) => ['finished', 'cancelled'].includes(x.status), A = L.filter((x) => !fin(x)).reverse(), B = L.filter(fin)
  const Uno = ({ x }) => { const d = new Date(x.start_at); return <Toque hunde={0.985} onPress={() => nav.navigate('Torneo', { slug: x.slug, previa: x })} estilo={{ flexDirection: 'row', gap: 14, alignItems: 'center', marginHorizontal: M, marginBottom: 12, padding: 12, borderRadius: 24, backgroundColor: t.caja, opacity: fin(x) ? 0.7 : 1 }}><View style={{ width: 62, height: 66, borderRadius: 18, alignItems: 'center', justifyContent: 'center', backgroundColor: fin(x) ? t.cajaAlta : `${a.color}30` }}><Texto tipo="grande" color={fin(x) ? 'medio' : a.color}>{d.getDate()}</Texto><Texto tipo="nota" color="medio">{d.toLocaleDateString('es-ES', { month: 'short' }).replace('.', '')}</Texto></View><View style={{ flex: 1, gap: 3 }}><Texto tipo="fuerte" numberOfLines={1}>{x.name || x.title}</Texto><Texto tipo="chico" color="medio" numberOfLines={1}>{[hora(x.start_at), `${x.n} apuntados`, x.status === 'draft' && 'borrador', x.status === 'in_progress' && 'en juego'].filter(Boolean).join(' · ')}</Texto></View><Icono nombre="chevronRight" tamano={18} color="tenue" /></Toque> }
  return <ScrollView {...p} contentContainerStyle={{ paddingBottom: p.abajo, paddingTop: 6 }} refreshControl={<Tirar onRefresh={q.refetch} />}><Grande suave icono="plus" texto="Montar un torneo" onPress={() => nav.navigate('CrearTorneo')} estilo={{ marginHorizontal: M, marginBottom: 16 }} />{q.isPending ? <Siluetas n={3} alto={90} /> : L.length ? <>{A.map((x) => <Uno key={x.id} x={x} />)}{B.length > 0 && <Titulo x="Ya jugados" arriba={12} />}{B.map((x) => <Uno key={x.id} x={x} />)}</> : <Vacio icono="trophy" titulo="Aún no has montado ninguno" texto="La gente se apunta desde PokeDoc y tú llevas las rondas desde el móvil." />}</ScrollView>
}

const CAMPOS = [['ciudad', 'Ciudad', 'mapPin', 80], ['direccion', 'Dirección, si tienes local', 'store', 160], ['horario', 'Horario: L-V 10:00-14:00 y 17:00-20:00', 'clock', 120], ['web', 'Tu web', 'globe', 160], ['instagram', 'Tu Instagram', 'instagram', 40]]
export function Datos({ route }) {
  const p = usarParte('datos'); const t = usarTema(); const { perfil, releer: releerPerfil } = usarSesion(); const yo = usarYo(); const f = usarFicha(); const c = usarCobros(); const plan = usarPlan().data; const [x, setX] = useState(null); const [k, setK] = useState(null); const [va, setVa] = useState(false); const bajado = useRef(false)
  useEffect(() => { if (f.data && perfil && !x) setX({ nombre: perfil.display_name || '', precio_visible: f.data.precio_visible !== false, ...Object.fromEntries(CAMPOS.map(([y]) => [y, f.data[y] || ''])) }) }, [f.data, perfil])
  useEffect(() => { if (c.data && !k) setK({ pagos: c.data.pagos || [], bizum: c.data.bizum || '', paypal: c.data.paypal || '', minimo: c.data.minimo }) }, [c.data])
  if (f.isError && !f.data) return <Fallo reintentar={f.refetch} />
  if (!x) return <Siluetas n={6} />
  const guardar = async () => {
    if (x.nombre.trim().length < 2) return avisar('Escribe el nombre de la tienda', 'error')
    const ig = x.instagram.trim() ? instagramDe(/^@|instagram\.com/i.test(x.instagram) ? x.instagram : `@${x.instagram.trim()}`) : null; if (x.instagram.trim() && !ig) return avisar('Ese Instagram no parece un usuario', 'error')
    setVa(true)
    try {
      const r = await supabase.from('tiendas').update({ ciudad: x.ciudad.trim() || null, direccion: x.direccion.trim() || null, horario: x.horario.trim() || null, web: x.web.trim() || null, precio_visible: x.precio_visible, instagram: ig, updated_at: new Date().toISOString() }).eq('user_id', yo).select('user_id'); if (r.error) throw r.error; if (!r.data.length) throw new Error('No se ha podido guardar')
      if (x.nombre.trim() !== perfil.display_name) { const r2 = await supabase.from('user_profiles').update({ display_name: x.nombre.trim() }).eq('id', yo); if (r2.error) throw r2.error }
      if (k) { if (!k.pagos.length) throw new Error('Elige al menos una forma de cobrar'); const r3 = await supabase.rpc('tienda_cobros_poner', { p_pagos: k.pagos, p_bizum: k.bizum, p_paypal: k.paypal, p_minimo: k.minimo || null }); if (r3.error) throw r3.error }
      await releerPerfil(); releer(); vibrar('bien'); avisar('Guardado')
    } catch (e) { vibrar('mal'); avisar(mensajeDe(e), 'error') } finally { setVa(false) }
  }
  const logo = async () => { const y = await elegirFoto([1, 1]); if (!y) return; setVa(true); try { const u = await subirFoto(yo, y, 'avatar'); const r = await supabase.from('user_profiles').update({ avatar_url: u }).eq('id', yo); if (r.error) throw r.error; await releerPerfil(); vibrar('bien') } catch (e) { avisar(mensajeDe(e, 'No se ha podido subir'), 'error') } finally { setVa(false) } }
  const linea = { flex: 1, height: 52, color: t.texto, fontFamily: LETRA.normal, fontSize: 16, padding: 0 }; const caja = { marginHorizontal: M, borderRadius: 24, backgroundColor: t.caja, paddingHorizontal: 16 }
  return <KeyboardAwareScrollView {...p} bottomOffset={80} keyboardShouldPersistTaps="handled" contentContainerStyle={{ paddingBottom: p.abajo + 70, paddingTop: 6 }}>
    <View style={{ alignItems: 'center', gap: 12, marginBottom: 18 }}><Toque accessibilityLabel="Cambiar tu logo" vibra="toque" onPress={logo}><Avatar perfil={perfil} tamano={104} /><View style={{ position: 'absolute', right: -2, bottom: -2, width: 38, height: 38, borderRadius: 19, alignItems: 'center', justifyContent: 'center', backgroundColor: t.cajaAlta, borderWidth: 3, borderColor: t.fondo }}><Icono nombre="camera" tamano={18} /></View></Toque><TextInput value={x.nombre} onChangeText={(v) => setX({ ...x, nombre: v })} maxLength={40} accessibilityLabel="Nombre de la tienda" style={{ alignSelf: 'stretch', marginHorizontal: M, textAlign: 'center', color: t.texto, fontFamily: LETRA.titulo, fontSize: 26, paddingVertical: 4 }} /></View>
    <View style={caja}>{CAMPOS.map(([y, pista, i, n], z) => <View key={y} style={{ flexDirection: 'row', alignItems: 'center', gap: 12, borderTopWidth: z ? 1 : 0, borderColor: t.raya }}><Icono nombre={i} tamano={20} color="medio" /><TextInput value={x[y]} onChangeText={(v) => setX({ ...x, [y]: v })} maxLength={n} placeholder={pista} placeholderTextColor={t.tenue} accessibilityLabel={pista} autoCapitalize={['web', 'instagram'].includes(y) ? 'none' : 'sentences'} style={linea} /></View>)}</View>
    <View style={[caja, { marginTop: 14, flexDirection: 'row', alignItems: 'center', minHeight: 64 }]}><Texto tipo="fuerte" estilo={{ flex: 1 }}>Enseñar mis precios</Texto><Switch style={{ alignSelf: 'center' }} accessibilityLabel="Enseñar mis precios" value={x.precio_visible} onValueChange={(v) => { vibrar(); setX({ ...x, precio_visible: v }) }} trackColor={{ true: '#0b7a70', false: t.cajaAlta }} thumbColor="#fff" /></View>
    {k && <><View onLayout={(e) => { if (route?.params?.cobros && !bajado.current) { bajado.current = true; p.ref.current?.scrollTo({ y: e.nativeEvent.layout.y, animated: false }) } }}><Titulo x="Cómo cobras" /></View><View style={{ flexDirection: 'row', gap: 10, paddingHorizontal: M }}>{['bizum', 'paypal', 'efectivo'].map((y) => { const si = k.pagos.includes(y), [i, n, col] = PAGO[y]; return <Toque key={y} vibra="toque" accessibilityState={{ selected: si }} onPress={() => setK({ ...k, pagos: si ? k.pagos.filter((z) => z !== y) : [...k.pagos, y] })} estilo={{ flex: 1, height: 82, borderRadius: 22, alignItems: 'center', justifyContent: 'center', gap: 7, backgroundColor: si ? `${col}2e` : t.caja, borderWidth: 2, borderColor: si ? col : 'transparent' }}><Icono nombre={i} color={si ? col : 'texto'} /><Texto tipo="chico" estilo={{ fontFamily: LETRA.fuerte }}>{n}</Texto></Toque> })}</View>
      <View style={[caja, { marginTop: 12 }]}>{[['bizum', 'Tu teléfono de Bizum', 40, 'phone-pad'], ['paypal', 'Tu PayPal', 120, 'email-address']].filter(([y]) => k.pagos.includes(y)).map(([y, pista, n, kb], z) => <View key={y} style={{ flexDirection: 'row', alignItems: 'center', gap: 12, borderTopWidth: z ? 1 : 0, borderColor: t.raya }}><Icono nombre={PAGO[y][0]} tamano={20} color="medio" /><TextInput value={k[y]} onChangeText={(v) => setK({ ...k, [y]: v })} maxLength={n} placeholder={pista} placeholderTextColor={t.tenue} accessibilityLabel={pista} keyboardType={kb} autoCapitalize="none" style={linea} /></View>)}</View>
      <Texto tipo="chico" color="medio" estilo={{ margin: M, marginTop: 10 }}>Solo lo ve quien te compra, y solo cuando aceptas su oferta.</Texto><Texto tipo="fuerte" estilo={{ marginHorizontal: M, marginBottom: 9 }}>Ofertas que no quieres ni ver</Texto><Deslizable contentContainerStyle={{ gap: 8, paddingHorizontal: M }}>{[[null, 'Me llegan todas'], [90, 'Menos del 90 %'], [80, 'Menos del 80 %'], [70, 'Menos del 70 %'], [50, 'Menos del 50 %']].map(([y, n]) => <Ficha key={n} texto={n} puesta={(k.minimo || null) === y} onPress={() => setK({ ...k, minimo: y })} />)}</Deslizable></>}
    {plan?.plan && <><Titulo x="Tu plan" /><View style={[caja, { paddingVertical: 16, gap: 4 }]}><Texto tipo="titulo">{PLANES[plan.plan]?.nombre || plan.plan}</Texto><Texto tipo="chico" color="medio">{plan.prueba_hasta && new Date(plan.prueba_hasta) > new Date() ? `Todo abierto hasta el ${new Date(plan.prueba_hasta).toLocaleDateString('es-ES', { day: 'numeric', month: 'long', year: 'numeric' })}` : plan.fundadora ? 'Eres de las tiendas fundadoras' : 'Se cambia desde la web, en Tu plan'}</Texto></View></>}
    <Grande icono="check" texto={va ? 'Guardando…' : 'Guardar'} desactivado={va} onPress={guardar} estilo={{ margin: M, marginTop: 24 }} />
  </KeyboardAwareScrollView>
}
