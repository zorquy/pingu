// Montar un torneo en tres pantallas: dónde y cuándo, cómo se juega y el repaso.
import { useLayoutEffect, useRef, useState } from 'react'
import { ScrollView, TextInput, View, useWindowDimensions } from 'react-native'
import { Image } from 'expo-image'
import Animated, { FadeInRight } from 'react-native-reanimated'
import { useQueryClient } from '@tanstack/react-query'
import { KeyboardAvoidingView } from 'react-native-keyboard-controller'
import { useHeaderHeight } from '@react-navigation/elements'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { LETRA, M, Seccion, usarAcento, usarTema } from '../base/tema'
import { usarYo } from '../base/sesion'
import { supabase } from '../base/supabase'
import { lanzar } from '../base/datos'
import { avisar } from '../base/avisar'
import { Deslizable } from '../piezas/Deslizable'
import { Texto } from '../piezas/Texto'
import { Toque, vibrar } from '../piezas/Toque'
import { Icono } from '../piezas/Icono'
import { Boton, Ficha } from '../piezas/base'
import { anchoDe } from '../piezas/bloques'
import { elegirFoto, subirFoto } from '../piezas/foto'
import { FondoDeTorneo } from './Jugar'
import { SinCuenta } from './Coleccion'
import { frasesDelFormato, tiraDeDias } from '../../../js/torneos/crear-puro.js'

const slugify = (x) => String(x || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().trim().replace(/[^a-z0-9\s-]/g, '').replace(/[\s-]+/g, '-').slice(0, 80)
const HORAS = ['10:00', '11:00', '12:00', '16:00', '17:00', '18:00', '19:00', '20:00', '21:00', '22:00']
const PLAZAS = [8, 16, 32, 64, 128, 0]
export const rondasPara = (n) => (!n ? 5 : Math.max(3, Math.ceil(Math.log2(n))))
export default function CrearTorneo({ navigation }) {
  const yo = usarYo(); const t = usarTema(); const a = usarAcento('Jugar'); const s = useSafeAreaInsets(); const alto = useHeaderHeight(); const { width } = useWindowDimensions(); const qc = useQueryClient()
  const dias = useRef(tiraDeDias()).current
  const [paso, setPaso] = useState(0); const [va, setVa] = useState(false)
  const [f, setF] = useState({ modalidad: 'online', lugar: '', direccion: '', inscripcion: 'pedir', dia: null, hora: '18:00', plazas: 16, liga: false, nombre: '', rondas: null, minutos: 50, bo: 3, corte: 4, precio: '', descripcion: '', cartel: null, listas: 'al_terminar' })
  const pon = (x) => { vibrar(); setF((y) => ({ ...y, ...x })) }
  useLayoutEffect(() => navigation.setOptions({ title: ['Dónde y cuándo', 'Cómo se juega', 'Así queda'][paso], gestureEnabled: paso === 0 }), [paso])
  if (!yo) return <SinCuenta icono="trophy" titulo="Monta tu torneo" texto="Entra y en un minuto lo tienes abierto." />
  const online = f.modalidad === 'online', rondas = f.rondas || rondasPara(f.plazas), inicio = f.dia && new Date(`${f.dia}T${f.hora}`)
  const campo = { minHeight: 54, borderRadius: 18, paddingHorizontal: 16, fontSize: 17, fontFamily: LETRA.normal, color: t.texto, backgroundColor: t.caja }
  const frases = frasesDelFormato({ liga: false, rondas, bo: f.bo, corte: f.corte, boCorte: 3 })
  const falta = paso === 0 ? (!f.dia ? 'Elige el día' : inicio < Date.now() ? 'Esa hora ya ha pasado' : !online && !f.lugar.trim() ? 'Di dónde es' : '') : paso === 1 ? (f.nombre.trim().length < 3 ? 'Ponle nombre' : '') : ''
  const crear = async () => {
    setVa(true)
    try {
      const banner = f.cartel ? await subirFoto(yo, f.cartel, 'torneo-banner') : null, precio = Number(String(f.precio).replace(',', '.'))
      const slug = `${slugify(f.nombre)}-${Date.now().toString(36)}`, abc = 'abcdefghijklmnopqrstuvwxyz0123456789'
      const fila = { slug, admin_id: yo, name: f.nombre.trim(), description: f.descripcion.trim() ? `<p>${f.descripcion.trim().replace(/[&<>]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;' })[c]).replace(/\n+/g, '</p><p>')}</p>` : null, start_at: inicio.toISOString(), status: 'draft', format: 'standard', banner_url: banner, decklist_visibility: f.listas, show_opponent_decklists: f.listas === 'en_juego', max_players: f.plazas || null, swiss_rounds: rondas, round_time_minutes: f.minutos, checkin_minutes: online ? 5 : 0, swiss_bo: f.bo, top_cut_bo: 3, top_cut_size: f.corte, pairing_seed: Array.from({ length: 32 }, () => abc[Math.floor(Math.random() * 36)]).join(''), ...(precio > 0 ? { precio_entrada: precio } : {}), ...(online ? {} : { modalidad: 'presencial', lugar: f.lugar.trim().slice(0, 80), direccion: f.direccion.trim().slice(0, 160) || null, inscripcion: f.inscripcion }) }
      const T = lanzar(await supabase.from('tournaments').insert(fila).select('*').single())
      lanzar(await supabase.from('tournaments').update({ status: 'registration_open' }).eq('id', T.id))
      qc.invalidateQueries({ queryKey: ['torneos'] }); vibrar('bien'); avisar('Torneo abierto', 'bien'); navigation.replace('Torneo', { slug, previa: { ...T, status: 'registration_open' } })
    } catch (e) { vibrar('mal'); avisar(e.message || 'No se ha podido crear', 'error'); setVa(false) }
  }
  const Bloque = (titulo, hijos) => <View style={{ gap: 12 }}><Texto tipo="titulo">{titulo}</Texto>{hijos}</View>
  const Grande = ({ si, icono, titulo, debajo, onPress }) => <Toque vibra="toque" onPress={onPress} accessibilityState={{ selected: si }} estilo={{ width: anchoDe(width, 2, 12), height: 128, borderRadius: 26, padding: 16, justifyContent: 'space-between', borderWidth: 2.5, borderColor: si ? a.color : 'transparent', backgroundColor: si ? `${a.color}26` : t.caja }}><Icono nombre={icono} tamano={34} color={si ? a.color : 'medio'} /><View><Texto tipo="titulo">{titulo}</Texto><Texto tipo="nota" color="medio">{debajo}</Texto></View></Toque>
  const Fichas = ({ L, v, k }) => <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>{L.map(([x, n]) => <Ficha key={String(x)} texto={n} puesta={v === x} onPress={() => pon({ [k]: x })} />)}</View>
  return <Seccion value="Jugar"><KeyboardAvoidingView style={{ flex: 1 }} behavior="padding" keyboardVerticalOffset={alto - s.bottom}>
    <View style={{ flexDirection: 'row', gap: 6, paddingHorizontal: M, paddingBottom: 14 }}>{[0, 1, 2].map((i) => <View key={i} style={{ flex: 1, height: 5, borderRadius: 3, backgroundColor: i <= paso ? a.color : t.caja }} />)}</View>
    <ScrollView key={paso} keyboardShouldPersistTaps="handled" contentContainerStyle={{ paddingBottom: 30 }}><Animated.View entering={FadeInRight.duration(220)} style={{ gap: 28, paddingHorizontal: M }}>
      {paso === 0 && <><View style={{ flexDirection: 'row', gap: 12 }}><Grande si={online} icono="globe" titulo="Online" debajo="En TCG Live" onPress={() => pon({ modalidad: 'online' })} /><Grande si={!online} icono="mapPin" titulo="En persona" debajo="En una tienda o un local" onPress={() => pon({ modalidad: 'presencial' })} /></View>
        {!online && Bloque('El sitio', <><TextInput style={campo} value={f.lugar} onChangeText={(lugar) => setF((y) => ({ ...y, lugar }))} maxLength={80} placeholder="Nombre de la tienda o el local" placeholderTextColor={t.medio} /><TextInput style={campo} value={f.direccion} onChangeText={(direccion) => setF((y) => ({ ...y, direccion }))} maxLength={160} placeholder="Dirección (si quieres)" placeholderTextColor={t.medio} /><Fichas L={[['pedir', 'Piden plaza'], ['libre', 'Se apuntan solos'], ['organizador', 'Los apunto yo']]} v={f.inscripcion} k="inscripcion" /></>)}
        {Bloque('El día', <Deslizable style={{ marginHorizontal: -M }} contentContainerStyle={{ gap: 8, paddingHorizontal: M }}>{dias.map((d) => { const si = f.dia === d.valor; return <Toque key={d.valor} accessibilityLabel={d.nombre} onPress={() => pon({ dia: d.valor })} estilo={{ width: 56, height: 78, borderRadius: 20, alignItems: 'center', justifyContent: 'center', gap: 2, backgroundColor: si ? a.color : t.caja }}><Texto tipo="chico" color={si ? a.tinta : 'medio'}>{d.letra}</Texto><Texto tipo="titulo" color={si ? a.tinta : 'texto'}>{d.n}</Texto></Toque> })}</Deslizable>)}
        {Bloque('La hora', <><Fichas L={HORAS.map((h) => [h, h])} v={f.hora} k="hora" /></>)}
        {Bloque('Plazas', <Fichas L={PLAZAS.map((n) => [n, n ? String(n) : 'Sin límite'])} v={f.plazas} k="plazas" />)}</>}
      {paso === 1 && <>{Bloque('Cómo se llama', <TextInput style={[campo, { fontSize: 20, fontFamily: LETRA.tituloMedio }]} value={f.nombre} onChangeText={(nombre) => setF((y) => ({ ...y, nombre }))} maxLength={80} placeholder={online ? 'Copa del viernes' : `Torneo en ${f.lugar || 'la tienda'}`} placeholderTextColor={t.medio} />)}
        <Toque onPress={async () => { const x = await elegirFoto([16, 9]); if (x) pon({ cartel: x }) }} accessibilityLabel="Poner un cartel" estilo={{ height: 150, borderRadius: 26, overflow: 'hidden', alignItems: 'center', justifyContent: 'center', gap: 8, borderWidth: f.cartel ? 0 : 2, borderStyle: 'dashed', borderColor: t.raya }}>{f.cartel ? <Image source={f.cartel.uri} style={{ position: 'absolute', inset: 0 }} contentFit="cover" /> : <><Icono nombre="image" tamano={30} color="medio" /><Texto color="medio">Pon un cartel, si quieres</Texto></>}</Toque>
        {Bloque('Las rondas', <View style={{ flexDirection: 'row', alignItems: 'center', gap: 14, padding: 14, borderRadius: 24, backgroundColor: t.caja }}>{[['minus', -1], ['plus', 1]].map(([i, d], k) => <Toque key={i} accessibilityLabel={d > 0 ? 'Una ronda más' : 'Una ronda menos'} onPress={() => pon({ rondas: Math.max(1, Math.min(15, rondas + d)) })} estilo={{ width: 52, height: 52, borderRadius: 26, alignItems: 'center', justifyContent: 'center', order: k * 2, backgroundColor: t.cajaAlta }}><Icono nombre={i} tamano={24} /></Toque>)}<View style={{ flex: 1, alignItems: 'center' }}><Texto tipo="cifra">{rondas}</Texto><Texto tipo="nota" color="medio">{f.rondas ? 'rondas suizas' : `las justas para ${f.plazas || 'empezar'}`}</Texto></View></View>)}
        {Bloque('Cada partida', <><Fichas L={[[1, 'A una'], [3, 'Al mejor de tres']]} v={f.bo} k="bo" /><Fichas L={[30, 40, 50, 60, 75].map((n) => [n, `${n} min`])} v={f.minutos} k="minutos" /></>)}
        {Bloque('La final', <Fichas L={[[0, 'Sin final'], [4, 'Top 4'], [8, 'Top 8'], [16, 'Top 16']]} v={f.corte} k="corte" />)}
        {Bloque('Las listas de mazo', <Fichas L={[['al_terminar', 'Se ven al acabar'], ['en_juego', 'Desde la ronda 1'], ['nunca', 'Nunca']]} v={f.listas} k="listas" />)}
        {Bloque('Si quieres', <><TextInput style={campo} value={f.precio} onChangeText={(precio) => setF((y) => ({ ...y, precio }))} keyboardType="decimal-pad" placeholder="Precio de la entrada, en €" placeholderTextColor={t.medio} /><TextInput style={[campo, { minHeight: 100, paddingTop: 15, textAlignVertical: 'top' }]} multiline value={f.descripcion} onChangeText={(descripcion) => setF((y) => ({ ...y, descripcion }))} placeholder="Premios, normas, lo que haya que saber" placeholderTextColor={t.medio} /></>)}</>}
      {paso === 2 && <View style={{ borderRadius: 28, overflow: 'hidden', backgroundColor: t.caja }}><View style={{ height: 180, overflow: 'hidden' }}>{f.cartel ? <Image source={f.cartel.uri} style={{ flex: 1 }} contentFit="cover" /> : <FondoDeTorneo x={{ format: 'standard' }} alto={180} />}</View><View style={{ padding: 20, gap: 16 }}><Texto tipo="grande">{f.nombre}</Texto>{[['calendar', `${inicio?.toLocaleDateString('es-ES', { weekday: 'long', day: 'numeric', month: 'long' })}, a las ${f.hora}`, 0], [online ? 'globe' : 'mapPin', online ? 'Online, en TCG Live' : f.lugar, 0], ['users', f.plazas ? `${f.plazas} plazas` : 'Sin límite de plazas', 0], ['cruce', frases.suizas, 1], ['trophy', frases.corte, 1], ['clock', `${f.minutos} minutos por ronda`, 1], ...(Number(String(f.precio).replace(',', '.')) > 0 ? [['coins', `${f.precio} € la entrada`, 1]] : [])].map(([i, x, p]) => <Toque key={i} onPress={() => setPaso(p)} estilo={{ flexDirection: 'row', alignItems: 'center', gap: 13 }}><Icono nombre={i} tamano={22} color={a.color} /><Texto estilo={{ flex: 1 }}>{x}</Texto><Icono nombre="edit" tamano={16} color="tenue" /></Toque>)}</View></View>}
    </Animated.View></ScrollView>
    <View style={{ flexDirection: 'row', gap: 10, paddingHorizontal: M, paddingTop: 10, paddingBottom: s.bottom + 12 }}>{paso > 0 && <Boton suave icono="arrowLeft" onPress={() => setPaso(paso - 1)} estilo={{ width: 58, paddingHorizontal: 0 }} />}<Boton texto={va ? 'Creando…' : falta || (paso === 2 ? 'Crear y abrir' : 'Seguir')} icono={paso === 2 && !va ? 'trophy' : null} desactivado={Boolean(falta) || va} onPress={() => (paso < 2 ? setPaso(paso + 1) : crear())} estilo={{ flex: 1 }} /></View>
  </KeyboardAvoidingView></Seccion>
}
