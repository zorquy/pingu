// LOS AVISOS DEL MÓVIL (tanda 1682). La web los manda por el navegador; aquí los trae la app: cada cuarto de hora, más o
// menos, el móvil la despierta un momento y ella mira si hay algo nuevo tuyo. No hace falta la cuenta de nadie, pero
// quien manda es el móvil: con la batería baja espera, y si cierras la app a la fuerza en el iPhone no la despierta. El
// torneo no puede esperar, y en Android tiene lo suyo (`ronda-viva.js`).
import { useEffect } from 'react'
import { AppState, Platform } from 'react-native'
import * as N from 'expo-notifications'
import * as Tareas from 'expo-task-manager'
import * as Fondo from 'expo-background-task'
import { supabase } from '../base/supabase'
import { usarYo } from '../base/sesion'
import { usarNoLeidos } from './avisos'
import { canalDe, esDeNoche, paraSonar, quitar } from './avisos-reglas'
import { guardarPreferencia, leerPreferencia } from '../base/preferencias'

export const HAY_AVISOS = Platform.OS !== 'web'
const TAREA = 'pokedoc-avisos', AZUL = '#1e5175', CADA = 15

// Uno por línea en los ajustes de Android: se apagan sueltos desde allí.
const CANALES = [['mensajes', 'Mensajes'], ['torneos', 'Torneos'], ['general', 'Comunidad, cambios y precios']]
const leerVistos = () => { try { return JSON.parse(leerPreferencia('avisos-vistos') || '[]') } catch { return [] } }
async function traer(yo) {
  const desde = new Date(Date.now() - 3 * 864e5).toISOString()
  const [a, c, m] = await Promise.all([
    supabase.from('user_notifications').select('id, type, title, body, link, created_at').eq('recipient_id', yo).is('read_at', null).gt('created_at', desde).order('created_at', { ascending: false }).limit(20),
    supabase.from('conversation_participants').select('conversation_id, last_read_at').eq('user_id', yo),
    supabase.from('private_messages').select('id, conversation_id, sender_id, body, created_at').neq('sender_id', yo).gt('created_at', desde).order('created_at', { ascending: false }).limit(30),
  ])
  if (a.error || c.error || m.error) throw a.error || c.error || m.error
  const leido = new Map(c.data.map((x) => [x.conversation_id, x.last_read_at || '']))
  return { avisos: a.data, mensajes: m.data.filter((x) => leido.has(x.conversation_id) && Date.parse(x.created_at) > (Date.parse(leido.get(x.conversation_id)) || 0)) }
}
// `callado`: con la app abierta ya lo estás viendo; se apunta para que no suene al cerrarla.
export async function mirarAvisos({ callado = false } = {}) {
  if (!HAY_AVISOS) return 0
  const { data } = await supabase.auth.getSession(); const yo = data.session?.user?.id; if (!yo) return 0
  const d = await traer(yo), vistos = leerVistos()
  const { L, ids } = paraSonar({ ...d, vistos, noche: !callado && esDeNoche() })
  if (!ids.length) return 0
  // Se apunta antes de sonar: si el móvil corta la tarea a medias, mejor uno de menos que el mismo cada cuarto de hora.
  guardarPreferencia('avisos-vistos', JSON.stringify([...ids, ...vistos].slice(0, 200)))
  if (callado) return 0
  const quien = [...new Set(d.mensajes.map((x) => x.sender_id))]
  const P = quien.length ? (await supabase.from('user_profiles').select('id, username, display_name').in('id', quien)).data || [] : []
  const de = new Map(d.mensajes.map((m) => { const p = P.find((y) => y.id === m.sender_id); return [m.conversation_id, p?.display_name || p?.username] }))
  for (const x of L) await N.scheduleNotificationAsync({ identifier: x.sala || x.id, content: { title: quitar(de.get(x.sala)) || x.titulo, body: x.texto, data: { link: x.link, type: x.tipo, title: x.titulo, body: x.texto, created_at: x.fecha || null }, color: AZUL }, trigger: Platform.OS === 'android' ? { channelId: canalDe(x.tipo) } : null })
  return L.length
}

// La tarea se declara al cargar el fichero: el móvil puede despertar la app solo para ella, sin pantalla.
if (HAY_AVISOS) {
  Tareas.defineTask(TAREA, async () => {
    // Si este iPhone ya los recibe de Apple, aquí solo se apuntan: si no, sonarían dos veces.
    try { if (AppState.currentState !== 'active') await mirarAvisos({ callado: Boolean(leerPreferencia('iphone-apuntado')) }); return Fondo.BackgroundTaskResult.Success } catch { return Fondo.BackgroundTaskResult.Failed }
  })
  // Los de Apple llegan también con la app abierta: ahí no se tapa la pantalla, que ya lo estás viendo.
  N.setNotificationHandler({ handleNotification: async (n) => ({ shouldShowBanner: n.request?.trigger?.type !== 'push', shouldShowList: true, shouldPlaySound: false, shouldSetBadge: false }) })
}
// ── El iPhone, por Apple (1703) ──
// La app deja la seña de este móvil y los avisos llegan solos, también con ella cerrada. Se pide cada vez que se abre: Apple la
// cambia cuando quiere. Si la base aún no lo admite, se queda como estaba, mirando cada cuarto de hora.
async function apuntarIphone() {
  if (Platform.OS !== 'ios') return
  const { data } = await N.getDevicePushTokenAsync(); if (typeof data !== 'string') return
  const { error } = await supabase.rpc('iphone_avisos_apuntar', { p_token: data.toLowerCase() })
  guardarPreferencia('iphone-apuntado', error ? '' : data.toLowerCase()); if (error) throw error
}
const preparar = async () => {
  if (Platform.OS === 'android') for (const [id, name] of CANALES) await N.setNotificationChannelAsync(id, { name, importance: id === 'general' ? N.AndroidImportance.DEFAULT : N.AndroidImportance.HIGH, lightColor: AZUL })
  if (!(await Tareas.isTaskRegisteredAsync(TAREA))) await Fondo.registerTaskAsync(TAREA, { minimumInterval: CADA })
}
// 'si', 'no' (dicho que no: solo se cambia en los ajustes del móvil) o 'nada' (aún no se ha preguntado).
export async function comoEstanLosAvisos() { if (!HAY_AVISOS) return 'no'; const p = await N.getPermissionsAsync(); return p.granted ? 'si' : p.canAskAgain ? 'nada' : 'no' }
export async function pedirAvisos() {
  if (!HAY_AVISOS) return false
  if (Platform.OS === 'android') await preparar() // sin un canal, Android 13 ni pregunta
  const p = await N.requestPermissionsAsync(); if (p.granted) { await preparar(); await mirarAvisos({ callado: true }).catch(() => {}); apuntarIphone().catch(() => {}) }
  return p.granted
}
export const apagarAvisos = async () => { if (await Tareas.isTaskRegisteredAsync(TAREA)) await Fondo.unregisterTaskAsync(TAREA) }

// Va una vez, en App.js. `ir` abre el aviso que se ha tocado.
export function AvisosDelMovil({ ir }) {
  const yo = usarYo(), { avisos, mensajes } = usarNoLeidos()
  useEffect(() => {
    if (!HAY_AVISOS) return
    const abre = (r) => { const x = r?.notification?.request?.content?.data; if (x?.link || x?.title) { N.clearLastNotificationResponse(); ir(x) } }
    const k = setTimeout(() => abre(N.getLastNotificationResponse()), 80), s = N.addNotificationResponseReceivedListener(abre)
    return () => { clearTimeout(k); s.remove() }
  }, [ir])
  useEffect(() => {
    if (!HAY_AVISOS) return
    if (!yo) { apagarAvisos().catch(() => {}); N.setBadgeCountAsync(0).catch(() => {}); return }
    comoEstanLosAvisos().then((x) => x === 'si' && Promise.all([preparar(), apuntarIphone()])).catch(() => {})
    const mirar = () => mirarAvisos({ callado: true }).catch(() => {}), k = setTimeout(mirar, 4000)
    const s = AppState.addEventListener('change', (e) => { if (e === 'background' || e === 'active') mirar() })
    return () => { clearTimeout(k); s.remove() }
  }, [yo])
  useEffect(() => { if (HAY_AVISOS && yo) N.setBadgeCountAsync(avisos + mensajes).catch(() => {}) }, [yo, avisos, mensajes])
  return null
}
