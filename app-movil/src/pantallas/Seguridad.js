// Ajustes que la web tenía y la app no (tanda 1684): elegir de qué te avisa, los dos pasos y dónde tienes la cuenta abierta.
import { useEffect, useLayoutEffect, useState } from 'react'
import { Linking, ScrollView, Switch, TextInput, View } from 'react-native'
import * as Portapapeles from 'expo-clipboard'
import { useQuery } from '@tanstack/react-query'
import { LETRA, M, usarTema } from '../base/tema'
import { salir, usarSesion, usarYo } from '../base/sesion'
import { supabase } from '../base/supabase'
import { lanzar } from '../base/datos'
import { avisar } from '../base/avisar'
import { Hoja } from '../piezas/Hoja'
import { Icono } from '../piezas/Icono'
import { Texto } from '../piezas/Texto'
import { Toque, vibrar } from '../piezas/Toque'
import { Boton, Fallo, Ficha, Fila, Siluetas, Tramo } from '../piezas/base'
import { EMAIL_TYPES, EMAIL_TYPES_EQUIPO, NOTIFICATION_TYPES } from '../../../js/notifications.js'
import { conGrupo, estadoDeSeccion, estaActivo, seccionesDeAvisos, tiposEn } from '../../../js/avisos-prefs.js'
import { empezarAlta, estadoMfa, faltaCodigo, limpiarCodigo, nombreDeNavegador, quitar, textoDeError, verificar } from '../../../js/doble-factor.js'
import { haceCuanto } from '../../../js/foro-comun.js'

const VERDE = '#0b8a60'
const Mando = ({ puesto, poner, nombre }) => { const t = usarTema(); return <Switch accessibilityLabel={nombre} value={puesto} onValueChange={poner} trackColor={{ true: VERDE, false: t.cajaAlta }} thumbColor="#fff" /> }

// ── De qué te avisa ──
const ICONO = { mensajes: ['mail', '#f16da4'], foro: ['messageSquare', '#f16da4'], guias: ['bookOpen', '#34b67f'], gente: ['users', '#7cbae4'], torneos: ['trophy', '#9d7bf5'], tuyo: ['trendingUp', '#34b67f'], cambios: ['arrowLeftRight', '#e4b44a'], pokedoc: ['sparkles', '#7cbae4'], otros: ['bell', '#8394a0'] }
const CANALES = [['avisos', 'En la app', 'bell', 'notification_prefs_disabled'], ['correo', 'Por correo', 'mail', 'notification_email_disabled']]
export function QueAvisos({ navigation }) {
  const { perfil, releer, sinPerfil } = usarSesion(), yo = usarYo(), t = usarTema(), [canal, setCanal] = useState('avisos'), [abierta, setAbierta] = useState(null), [local, setLocal] = useState({})
  useLayoutEffect(() => navigation.setOptions({ title: 'De qué te avisamos' }), [])
  if (!perfil) return sinPerfil ? <Fallo reintentar={releer} /> : <Siluetas n={6} />
  const T = { avisos: NOTIFICATION_TYPES, correo: { ...EMAIL_TYPES, ...(perfil.is_admin ? EMAIL_TYPES_EQUIPO : {}) } }, col = CANALES.find((c) => c[0] === canal)[3], no = local[col] || perfil[col] || []
  // Cambia ya, se guarda después y vuelve si la base dice que no.
  const poner = async (tipos, si) => { vibrar('toque'); const nuevo = conGrupo(no, { tipos }, si); setLocal((x) => ({ ...x, [col]: nuevo })); const { error } = await supabase.from('user_profiles').update({ [col]: nuevo }).eq('id', yo); if (error) { setLocal((x) => ({ ...x, [col]: no })); vibrar('mal'); avisar('No se ha podido guardar', 'error') } else releer() }
  return <ScrollView contentContainerStyle={{ paddingBottom: 60 }}>
    <View style={{ flexDirection: 'row', gap: 8, paddingHorizontal: M, paddingVertical: 12 }}>{CANALES.map(([k, x, i]) => <Ficha key={k} texto={x} icono={i} puesta={canal === k} onPress={() => setCanal(k)} />)}</View>
    {seccionesDeAvisos({ [canal]: T[canal] }).map((s) => {
      const filas = s.filas.filter((f) => tiposEn(f, T[canal]).length), e = estadoDeSeccion(s, T[canal], no), todos = filas.flatMap((f) => tiposEn(f, T[canal])), [i, c] = ICONO[s.id] || ICONO.otros, si = abierta === s.id, n = filas.filter((f) => estaActivo({ tipos: tiposEn(f, T[canal]) }, no)).length
      return <View key={s.id} style={{ marginHorizontal: M, marginBottom: 10, borderRadius: 24, backgroundColor: t.caja, overflow: 'hidden' }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', paddingRight: 14 }}><Toque onPress={() => setAbierta(si ? null : s.id)} accessibilityState={{ expanded: si }} accessibilityLabel={`${s.titulo}, ${n} de ${filas.length}`} estilo={{ flex: 1, minHeight: 72, flexDirection: 'row', alignItems: 'center', gap: 14, paddingLeft: 16 }}><Icono nombre={i} tamano={26} color={c} /><View style={{ flex: 1 }}><Texto tipo="fuerte">{s.titulo}</Texto>{filas.length > 1 && <Texto tipo="chico" color="medio">{n === filas.length ? 'Todos' : n ? `${n} de ${filas.length}` : 'Ninguno'}</Texto>}</View>{filas.length > 1 && <Icono nombre={si ? 'chevronUp' : 'chevronDown'} tamano={18} color="medio" />}</Toque><Mando nombre={s.titulo} puesto={e !== 'no'} poner={(v) => poner(todos, v)} /></View>
        {si && filas.length > 1 && filas.map((f) => <View key={f.id} style={{ flexDirection: 'row', alignItems: 'center', gap: 14, minHeight: 60, paddingLeft: 56, paddingRight: 14, paddingVertical: 8 }}><Texto tipo="chico" estilo={{ flex: 1 }}>{f.titulo}</Texto><Mando nombre={f.titulo} puesto={estaActivo({ tipos: tiposEn(f, T[canal]) }, no)} poner={(v) => poner(tiposEn(f, T[canal]), v)} /></View>)}
      </View>
    })}
    <Texto tipo="nota" color="tenue" centro estilo={{ marginTop: 8 }}>Vale también para la web</Texto>
  </ScrollView>
}

// ── Los dos pasos ──
export function CampoDeCodigo({ alCompletar, error, va }) {
  const t = usarTema(), [c, setC] = useState('')
  return <View style={{ gap: 8 }}><TextInput value={c} onChangeText={(x) => { const y = limpiarCodigo(x); setC(y); if (y.length === 6 && y !== c) alCompletar(y) }} editable={!va} autoFocus keyboardType="number-pad" autoComplete="one-time-code" textContentType="oneTimeCode" maxLength={7} placeholder="000000" placeholderTextColor={t.tenue} accessibilityLabel="Código de 6 cifras"
    style={{ height: 68, borderRadius: 20, textAlign: 'center', fontSize: 30, letterSpacing: 8, fontFamily: LETRA.titulo, color: t.texto, backgroundColor: t.cajaAlta, borderWidth: 2, borderColor: error ? '#e5484d' : 'transparent' }} />{!!error && <Texto tipo="chico" color="#e5484d" centro>{error}</Texto>}</View>
}
export function Seguridad({ navigation }) {
  const yo = usarYo(), t = usarTema(), [hoja, setHoja] = useState(null), [alta, setAlta] = useState(null), [error, setError] = useState(''), [va, setVa] = useState(false)
  useLayoutEffect(() => navigation.setOptions({ title: 'Seguridad' }), [])
  const m = useQuery({ queryKey: ['dos-pasos', yo], enabled: Boolean(yo), meta: { guardar: false }, queryFn: () => estadoMfa(supabase) })
  const s = useQuery({ queryKey: ['mis-sesiones', yo], enabled: Boolean(yo), meta: { guardar: false }, queryFn: async () => lanzar(await supabase.rpc('mis_sesiones')) })
  const f = m.data?.factores?.[0], otras = (s.data || []).filter((x) => !x.esta)
  const activar = async () => { setVa(true); setError(''); const a = await empezarAlta(supabase); setVa(false); if (a.error) return avisar('No se ha podido empezar. Prueba otra vez', 'error'); setAlta(a); setHoja('alta') }
  const dejar = async () => { const a = alta; setHoja(null); setAlta(null); if (a) await quitar(supabase, a.factorId) }
  const confirmar = async (c) => { setVa(true); const e = await verificar(supabase, hoja === 'alta' ? alta.factorId : f.id, c); setVa(false); if (e) { vibrar('mal'); return setError(textoDeError(e)) } vibrar('bien'); setError('')
    if (hoja === 'quitar') { const x = await quitar(supabase, f.id); avisar(x ? 'No se ha podido quitar' : 'Dos pasos, quitados', x ? 'error' : 'bien') } else avisar('Listo: te pediremos el código al entrar', 'bien')
    setHoja(null); setAlta(null); m.refetch() }
  const quitarlo = async () => { setError(''); if (m.data.actual !== 'aal2') return setHoja('quitar'); setVa(true); const x = await quitar(supabase, f.id); setVa(false); avisar(x ? 'No se ha podido quitar' : 'Dos pasos, quitados', x ? 'error' : 'bien'); m.refetch() }
  const cerrar = async (x) => { vibrar('golpe'); const r = await supabase.rpc('cerrar_sesion', { p_id: x.id }); avisar(r.error || !r.data ? 'No se ha podido cerrar' : 'Cerrada. En una hora deja de funcionar del todo', r.error || !r.data ? 'error' : 'bien'); s.refetch() }
  const cerrarOtras = async () => { vibrar('golpe'); const { error: e } = await supabase.auth.signOut({ scope: 'others' }); avisar(e ? 'No se han podido cerrar' : 'Solo queda abierta esta', e ? 'error' : 'bien'); s.refetch() }
  return <ScrollView contentContainerStyle={{ paddingBottom: 60, paddingTop: 10 }}>
    <View style={{ marginHorizontal: M, padding: 20, borderRadius: 28, gap: 14, alignItems: 'center', backgroundColor: f ? `${VERDE}2b` : t.caja }}><Icono nombre="shield" tamano={52} color={f ? '#34d399' : 'medio'} /><Texto tipo="titulo" centro>{f ? 'Dos pasos, puestos' : 'Entrar en dos pasos'}</Texto><Texto color="medio" centro>{f ? 'Al entrar te pedimos el código de tu app.' : 'Aunque alguien sepa tu contraseña, sin tu móvil no entra.'}</Texto>
      {m.data && <Boton ancho suave={Boolean(f)} texto={f ? 'Quitarlos' : va ? 'Un momento…' : 'Activar'} desactivado={va} onPress={f ? quitarlo : activar} />}</View>
    <Tramo titulo="Dónde la tienes abierta" />
    {s.isPending ? <Siluetas n={2} /> : s.isError && !s.data ? <Fallo reintentar={s.refetch} /> : s.data.map((x) => <Fila key={x.id} titulo={nombreDeNavegador(x.navegador)} debajo={x.esta ? 'Este móvil, ahora' : haceCuanto(x.ultima)} izquierda={<Icono nombre={/App|iPhone|Android/.test(nombreDeNavegador(x.navegador)) ? 'smartphone' : 'monitor'} color={x.esta ? '#34d399' : 'medio'} />} derecha={x.esta ? <Icono nombre="check" color="bien" /> : <Toque vibra="toque" onPress={() => cerrar(x)} accessibilityLabel={`Cerrar ${nombreDeNavegador(x.navegador)}`} estilo={{ height: 44, paddingHorizontal: 16, borderRadius: 22, justifyContent: 'center', backgroundColor: t.caja }}><Texto tipo="chico" estilo={{ fontFamily: LETRA.fuerte }}>Cerrar</Texto></Toque>} />)}
    {otras.length > 1 && <Boton suave texto="Cerrar todas menos esta" onPress={cerrarOtras} estilo={{ margin: M }} />}
    <Hoja abierta={hoja === 'alta'} alCerrar={dejar} titulo="Tu app de códigos">{alta && <View style={{ paddingHorizontal: M, gap: 14 }}>
      {!!alta.enlace && <Boton icono="externalLink" texto="Abrirla y añadir PokeDoc" onPress={() => Linking.openURL(alta.enlace).catch(() => avisar('No tienes ninguna. Instala Google Authenticator o Authy', 'error'))} />}
      <Toque vibra="bien" onPress={() => { Portapapeles.setStringAsync(alta.secreto); avisar('Clave copiada', 'bien') }} estilo={{ flexDirection: 'row', alignItems: 'center', gap: 12, padding: 16, borderRadius: 20, backgroundColor: t.caja }}><View style={{ flex: 1 }}><Texto tipo="nota" color="medio">O pega esta clave en ella</Texto><Texto tipo="fuerte" numberOfLines={2}>{alta.secreto.replace(/(.{4})/g, '$1 ').trim()}</Texto></View><Icono nombre="copy" tamano={22} color="medio" /></Toque>
      <Texto tipo="fuerte" centro estilo={{ marginTop: 6 }}>Y escribe el código que te da</Texto><CampoDeCodigo alCompletar={confirmar} error={error} va={va} /></View>}</Hoja>
    <Hoja abierta={hoja === 'quitar'} alCerrar={() => setHoja(null)} titulo="Tu código, para quitarlos"><View style={{ paddingHorizontal: M }}>{hoja === 'quitar' && <CampoDeCodigo alCompletar={confirmar} error={error} va={va} />}</View></Hoja>
  </ScrollView>
}
// Al entrar en una cuenta con dos pasos, el código. Sin él no se queda abierta, como en la web.
export function PideCodigo() {
  const yo = usarYo(), [f, setF] = useState(null), [error, setError] = useState(''), [va, setVa] = useState(false)
  useEffect(() => { let v = true; setF(null); setError(''); if (yo) estadoMfa(supabase).then((e) => { if (v && faltaCodigo(e)) setF(e.factores[0].id) }); return () => { v = false } }, [yo])
  const fuera = async () => { setF(null); await salir(); avisar('Sin el código no se puede entrar', 'error') }
  const mirar = async (c) => { setVa(true); const e = await verificar(supabase, f, c); setVa(false); if (e) { vibrar('mal'); return setError(textoDeError(e)) } vibrar('bien'); setF(null) }
  return <Hoja abierta={Boolean(f)} alCerrar={fuera} titulo="Escribe tu código"><View style={{ paddingHorizontal: M, gap: 16 }}><Texto color="medio">El de tu app de códigos, para PokeDoc.</Texto>{f && <CampoDeCodigo alCompletar={mirar} error={error} va={va} />}<Boton suave texto="Salir de la cuenta" onPress={fuera} /></View></Hoja>
}
