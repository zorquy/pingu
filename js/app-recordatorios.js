// LOS AVISOS DEL PROPIO MÓVIL (tanda 1636): los que no necesitan servidor porque la app ya
// sabe cuándo tocan. Tu racha (la noche en que se acabaría), tus torneos (una hora antes) y
// los eventos a los que vas (la tarde de antes). Cada vez que se abre Inicio se quitan los
// que había y se ponen los de ahora: si has entrado hoy, el de la racha pasa a mañana.
//
// Los que dependen de otra persona (te escriben, te proponen un cambio) piden Firebase y la
// cuenta de Apple: aparte.
import { icons } from './icons.js'
import { escapeHtml } from './html.js'

const LLAVE = 'pd-app-recordar'
const DIA = 864e5
const ln = () => globalThis.window?.Capacitor?.Plugins?.LocalNotifications
export const TIPOS = [
  ['racha', 'Tu racha', 'A las 20:30, si ese día aún no has entrado'],
  ['torneos', 'Tus torneos', 'Una hora antes de que empiece el tuyo'],
  ['eventos', 'Eventos con «Voy»', 'La tarde de antes'],
]
export const elegidos = () => { try { return JSON.parse(localStorage.getItem(LLAVE) || '{}') || {} } catch { return {} } }

// Qué avisos tocan y cuándo. Pura, con la hora de aquí.
export function planDeRecordatorios({ quiere = {}, racha = 0, torneos = [], eventos = [] } = {}, ahora = new Date()) {
  const plan = []
  if (quiere.racha && racha >= 2) {
    const en = new Date(ahora)
    en.setDate(en.getDate() + 1)
    en.setHours(20, 30, 0, 0)
    plan.push({ id: 1, en, titulo: `Tu racha de ${racha} días acaba a las 00:00`, texto: 'Entra un momento y sigue.', va: '/' })
  }
  if (quiere.torneos) torneos.slice(0, 20).forEach((t, i) => {
    const en = new Date(Date.parse(t.empieza) - 36e5)
    plan.push({ id: 100 + i, en, titulo: `${t.nombre} empieza en una hora`, texto: t.jornada ? `Jornada ${t.jornada}` : 'Ten tu mazo a mano.', va: `/torneo/${t.slug || t.id}` })
  })
  if (quiere.eventos) eventos.slice(0, 20).forEach((e, i) => {
    const en = new Date(Date.parse(e.empieza) - DIA)
    en.setHours(18, 0, 0, 0)
    plan.push({ id: 200 + i, en, titulo: `Mañana, ${e.nombre}`, texto: e.ciudad ? `En ${e.ciudad}. Mira qué busca la gente que va.` : 'Mira qué busca la gente que va.', va: `/evento/${e.slug}` })
  })
  return plan.filter((p) => p.en.getTime() > ahora.getTime() + 60000)
}

async function loQueTienes(uid) {
  const { supabase } = await import('./supabase.js')
  const lista = (p) => p.then(({ data }) => data || [], () => [])
  const [insc, van] = await Promise.all([
    lista(supabase.from('tournament_registrations').select('tournament_id').eq('user_id', uid).eq('status', 'active')),
    lista(supabase.from('evento_asistentes').select('evento_id').eq('user_id', uid)),
  ])
  const [ts, evs] = await Promise.all([
    insc.length ? lista(supabase.from('tournaments').select('id,slug,name,start_at,status,format,matchday_dates').in('id', insc.map((x) => x.tournament_id))) : [],
    van.length ? lista(supabase.from('eventos').select('slug,nombre,empieza,ciudad').in('id', van.map((x) => x.evento_id)).gte('empieza', new Date().toISOString())) : [],
  ])
  const { proximaCita } = await import('./torneos/rondas-jornada.js')
  const torneos = ts.map((t) => ({ t, cita: proximaCita(t) })).filter((x) => x.cita).map(({ t, cita }) => ({ id: t.id, slug: t.slug, nombre: t.name, empieza: cita.fecha, jornada: cita.jornada }))
  return { torneos, eventos: evs }
}

export async function programar(uid) {
  const n = ln()
  const quiere = elegidos()
  if (!n || !uid) return []
  const { notifications: puestas = [] } = await n.getPending().catch(() => ({}))
  if (puestas.length) await n.cancel({ notifications: puestas.map(({ id }) => ({ id })) }).catch(() => {})
  if (!Object.values(quiere).some(Boolean) || (await n.checkPermissions().catch(() => ({}))).display !== 'granted') return []
  const { getProfile } = await import('./app.js')
  const [perfil, mio] = await Promise.all([getProfile(uid).catch(() => null), loQueTienes(uid)])
  const plan = planDeRecordatorios({ quiere, racha: Number(perfil?.current_streak) || 0, ...mio })
  if (plan.length) await n.schedule({ notifications: plan.map((p) => ({ id: p.id, title: p.titulo, body: p.texto, schedule: { at: p.en, allowWhileIdle: true }, extra: { va: p.va } })) }).catch(() => {})
  return plan
}

export async function pintarRecordatorios(caja, uid) {
  const n = ln()
  const quiere = elegidos()
  const permiso = n ? (await n.checkPermissions().catch(() => ({}))).display : 'denied'
  caja.innerHTML = `<p class="aj-nota">Te los pone tu propio móvil, aunque PokeDoc esté cerrado.</p>
    ${permiso === 'denied' ? '<p class="aj-nota"><strong>PokeDoc no tiene permiso para avisarte.</strong> Dáselo en los ajustes del móvil › Aplicaciones › PokeDoc.</p>' : ''}
    <div class="aja-grupo">${TIPOS.map(([id, t, d]) => `<label class="aja-fila"><span>${escapeHtml(t)}<small>${escapeHtml(d)}</small></span><input type="checkbox" role="switch" data-recordar="${id}"${quiere[id] && permiso === 'granted' ? ' checked' : ''}></label>`).join('')}</div>
    <p class="aj-nota">${icons.bell(15)} Los mensajes y las propuestas te llegan a la campanita y por correo.</p>`
  caja.querySelectorAll('[data-recordar]').forEach((i) => i.addEventListener('change', async () => {
    if (i.checked && (await n?.requestPermissions?.().catch(() => ({})))?.display !== 'granted') {
      i.checked = false
      return void pintarRecordatorios(caja, uid)
    }
    const q = Object.fromEntries([...caja.querySelectorAll('[data-recordar]')].map((x) => [x.dataset.recordar, x.checked]))
    try { localStorage.setItem(LLAVE, JSON.stringify(q)) } catch {}
    await programar(uid)
  }))
}

// En el marco: tocar uno abre lo suyo.
export function montarToqueDeAviso(marco, win = window) {
  win.Capacitor?.Plugins?.LocalNotifications?.addListener?.('localNotificationActionPerformed', (e) => {
    const va = e?.notification?.extra?.va
    if (typeof va === 'string' && va.startsWith('/') && !va.startsWith('//')) void marco.cuandoLista(marco.tarjeta).then(() => marco.abrir(va))
  })
}

// Quien cierra la sesión no deja sus avisos ni sus cifras en el móvil.
export async function olvidar(win = window) {
  const p = win.Capacitor?.Plugins || {}
  const { notifications = [] } = (await p.LocalNotifications?.getPending?.().catch(() => null)) || {}
  if (notifications.length) await p.LocalNotifications.cancel({ notifications: notifications.map(({ id }) => ({ id })) }).catch(() => {})
  await p.PokeDoc?.ponerWidgets?.({}).catch(() => {})
}
