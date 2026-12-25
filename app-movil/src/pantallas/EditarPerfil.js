// Tu perfil, editado sobre él mismo: tocas la foto, el fondo o un hueco de la vitrina y lo cambias.
import { useEffect, useLayoutEffect, useState } from 'react'
import { ScrollView, TextInput, View, useWindowDimensions } from 'react-native'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { KeyboardAvoidingView } from 'react-native-keyboard-controller'
import { useHeaderHeight } from '@react-navigation/elements'
import { LETRA, M, Seccion, usarAcento, usarTema } from '../base/tema'
import { usarSesion } from '../base/sesion'
import { supabase } from '../base/supabase'
import { avisar } from '../base/avisar'
import { Texto } from '../piezas/Texto'
import { Toque, vibrar } from '../piezas/Toque'
import { Icono } from '../piezas/Icono'
import { Carta } from '../piezas/Carta'
import { Hoja } from '../piezas/Hoja'
import { Boton, Fallo, Ficha, Siluetas, nombreDe } from '../piezas/base'
import { elegirFoto, subirFoto } from '../piezas/foto'
import { ElegirCarta } from './Album'
import { SinCuenta } from './Coleccion'
import { CabezaDePersona } from './Persona'
import { claveDeCarta } from '../../../js/mi-coleccion/datos.js'
import { HUECOS, guardarVitrina, leerVitrina } from '../../../js/vitrina.js'
import { REDES, TEMAS, esCreador, nombreDeCuenta } from '../../../js/perfil-redes.js'

const COLORES = ['#1f5a7c', '#7d5bd0', '#c5434d', '#2f9468', '#dba636', '#d95c97', '#3b4753']
const DE_RED = { instagram: '#d9488b', youtube: '#e5383b' }
export default function EditarPerfil({ navigation }) {
  const { perfil: p, releer, sesion, sinPerfil } = usarSesion(); const yo = p?.id; const t = usarTema(); const a = usarAcento('Inicio'); const { width } = useWindowDimensions(); const alto = useHeaderHeight(); const qc = useQueryClient()
  const [x, setX] = useState(null); const [V, setV] = useState(null); const [hueco, setHueco] = useState(null); const [red, setRed] = useState(null); const [va, setVa] = useState(false)
  useEffect(() => { if (p && !x) setX({ display_name: p.display_name || nombreDe(p), bio: p.bio || '', banner_color: p.banner_color || COLORES[0], avatar_url: p.avatar_url, banner_url: p.banner_url, creador_temas: p.creador_temas || [], ...Object.fromEntries(REDES.map((r) => [r.col, p[r.col] || ''])) }) }, [p])
  useQuery({ queryKey: ['mi-vitrina', yo], enabled: Boolean(yo), gcTime: 0, queryFn: async () => { const r = await leerVitrina(yo); if (r.estado !== 'ok') throw new Error(r.estado); const L = r.cartas; setV((v) => v || L); return true } })
  const foto = async (tipo, aspecto) => { try { const f = await elegirFoto(aspecto); if (!f) return; setVa(true); const u = await subirFoto(yo, f, tipo); setX((y) => ({ ...y, [`${tipo}_url`]: u })); vibrar('bien') } catch (e) { avisar(e.message, 'error') } setVa(false) }
  const guardar = async () => {
    const fila = { display_name: x.display_name.trim() || null, bio: x.bio.trim(), banner_color: x.banner_color, avatar_url: x.avatar_url || null, banner_url: x.banner_url || null }
    if ('red_instagram' in p) for (const r of REDES) { const c = nombreDeCuenta(r, x[r.col]); if (c === null) { vibrar('mal'); return avisar(`Esa cuenta de ${r.nombre} no parece buena`, 'error') } fila[r.col] = c || null }
    if (esCreador(p)) fila.creador_temas = x.creador_temas
    setVa(true)
    try { const { error } = await supabase.from('user_profiles').update(fila).eq('id', yo); if (error) throw error; if (V) await guardarVitrina(yo, V.map((c) => claveDeCarta(c.id, c.market))); await releer(); for (const k of ['persona', 'de-coleccion', 'mi-vitrina']) qc.invalidateQueries({ queryKey: [k] }); vibrar('bien'); avisar('Perfil guardado', 'bien'); navigation.goBack() } catch (e) { vibrar('mal'); avisar('No se ha podido guardar', 'error'); setVa(false) }
  }
  useLayoutEffect(() => navigation.setOptions({ title: 'Tu perfil', headerRight: () => <Toque disabled={va || !x} onPress={guardar} estilo={{ paddingHorizontal: 14, height: 44, justifyContent: 'center' }}><Texto tipo="fuerte" color={va ? 'medio' : a.color}>{va ? 'Un momento' : 'Guardar'}</Texto></Toque> }))
  if (!p && sesion) return sinPerfil ? <Fallo reintentar={releer} /> : <Siluetas n={5} alto={90} />
  if (!p) return <SinCuenta icono="user" titulo="Tu perfil" texto="Entra y ponlo a tu gusto." />
  if (!x) return null
  const campo = { borderRadius: 18, paddingHorizontal: 16, fontSize: 16, fontFamily: LETRA.normal, color: t.texto, backgroundColor: t.caja, minHeight: 54 }, w = Math.floor((width - 2 * M - 28 - 20) / 3), L = V || []
  return <Seccion value="Inicio"><KeyboardAvoidingView style={{ flex: 1 }} behavior="padding" keyboardVerticalOffset={alto}><ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={{ paddingBottom: 60, gap: 18 }}>
    <CabezaDePersona p={{ ...p, ...x, display_name: x.display_name || ' ', bio: '' }} alto={130} tocar={{ fondo: () => foto('banner', [16, 6]), cara: () => foto('avatar', [1, 1]) }} />
    <View style={{ flexDirection: 'row', gap: 10, paddingHorizontal: M }}>{COLORES.map((c) => <Toque key={c} vibra="toque" accessibilityLabel="Color del fondo" accessibilityState={{ selected: c === x.banner_color }} onPress={() => setX({ ...x, banner_color: c, banner_url: null })} estilo={{ flex: 1, height: 40, borderRadius: 14, backgroundColor: c, borderWidth: c === x.banner_color && !x.banner_url ? 3 : 0, borderColor: t.texto }} />)}</View>
    <View style={{ paddingHorizontal: M, gap: 10 }}><TextInput value={x.display_name} onChangeText={(v) => setX({ ...x, display_name: v })} maxLength={40} style={[campo, { fontFamily: LETRA.tituloMedio, fontSize: 19 }]} accessibilityLabel="Tu nombre" placeholder="Tu nombre" placeholderTextColor={t.medio} /><TextInput value={x.bio} onChangeText={(v) => setX({ ...x, bio: v })} multiline maxLength={300} placeholder="Cuenta algo de ti" placeholderTextColor={t.medio} style={[campo, { minHeight: 90, paddingTop: 15, textAlignVertical: 'top' }]} /></View>
    <View style={{ marginHorizontal: M, padding: 14, borderRadius: 24, gap: 12, backgroundColor: t.caja }}><View style={{ flexDirection: 'row', justifyContent: 'space-between' }}><Texto tipo="titulo">Tu vitrina</Texto><Texto color="medio">{L.length} de {HUECOS}</Texto></View><View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 10 }}>{L.map((c, i) => <View key={claveDeCarta(c.id, c.market)}><Toque onPress={() => setHueco(i)}><Carta carta={c} ancho={w} /></Toque><Toque hunde={0.85} accessibilityLabel="Quitar de la vitrina" onPress={() => { vibrar(); setV(L.filter((_, k) => k !== i)) }} estilo={{ position: 'absolute', right: -5, top: -5, width: 34, height: 34, borderRadius: 17, alignItems: 'center', justifyContent: 'center', borderWidth: 2, borderColor: '#fff', backgroundColor: '#10202c' }}><Icono nombre="x" tamano={16} color="#fff" /></Toque></View>)}{V && L.length < HUECOS && <Toque accessibilityLabel="Poner una carta" onPress={() => setHueco(L.length)} estilo={{ width: w, height: w / 0.716, borderRadius: 10, borderWidth: 2, borderStyle: 'dashed', borderColor: t.tenue, alignItems: 'center', justifyContent: 'center' }}><Icono nombre="plus" tamano={28} color="medio" /></Toque>}</View></View>
    <View style={{ flexDirection: 'row', gap: 10, paddingHorizontal: M }}>{REDES.map((r) => <Toque key={r.col} onPress={() => setRed(r)} accessibilityLabel={r.nombre} estilo={{ flex: 1, height: 82, borderRadius: 20, alignItems: 'center', justifyContent: 'center', gap: 7, paddingHorizontal: 5, backgroundColor: t.caja }}><Icono nombre={r.icono} tamano={26} color={x[r.col] ? DE_RED[r.icono] || 'texto' : 'tenue'} /><Texto tipo="nota" color={x[r.col] ? 'texto' : 'medio'} numberOfLines={1}>{x[r.col] || 'Añadir'}</Texto></Toque>)}</View>
    {esCreador(p) && <View style={{ paddingHorizontal: M, gap: 12 }}><Texto tipo="titulo">De qué hablas</Texto><View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>{TEMAS.map((k) => { const si = x.creador_temas.includes(k.id); return <Ficha key={k.id} texto={k.nombre} puesta={si} onPress={() => setX({ ...x, creador_temas: si ? x.creador_temas.filter((y) => y !== k.id) : [...x.creador_temas, k.id] })} /> })}</View></View>}
    <Boton texto={va ? 'Un momento…' : 'Guardar'} icono={va ? null : 'check'} desactivado={va} onPress={guardar} estilo={{ marginHorizontal: M }} />
  </ScrollView></KeyboardAvoidingView>
    <ElegirCarta abierta={hueco != null} cerrar={() => setHueco(null)} titulo="¿Cuál enseñas?" elegir={(c) => { const k = claveDeCarta(c.id, c.market); if (L.some((y, i) => i !== hueco && claveDeCarta(y.id, y.market) === k)) return avisar('Ya la tienes puesta', 'error'); vibrar('bien'); const N = [...L]; N[hueco] = c; setV(N); setHueco(null) }} />
    <Hoja abierta={Boolean(red)} alCerrar={() => setRed(null)} titulo={red?.nombre || ' '} pie={<Boton texto="Listo" onPress={() => setRed(null)} />}><View style={{ paddingHorizontal: M }}>{red && <TextInput autoFocus autoCapitalize="none" autoCorrect={false} value={x[red.col]} onChangeText={(v) => setX({ ...x, [red.col]: v })} onSubmitEditing={() => setRed(null)} placeholder="@tu_cuenta" placeholderTextColor={t.medio} style={campo} />}</View></Hoja>
  </Seccion>
}
