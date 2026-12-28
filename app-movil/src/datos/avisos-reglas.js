// Qué suena de lo que hay sin leer, y cuándo toca seguir tu ronda. Sin pantalla ni red, para probarlo.
export const quitar = (s) => String(s || '').replace(/\p{Extended_Pictographic}|\uFE0F/gu, '').replace(/\s+/g, ' ').trim()
export const canalDe = (tipo) => (tipo === 'mensaje' ? 'mensajes' : /^torneo/.test(tipo) ? 'torneos' : 'general')

// De 23 a 9 solo suenan los mensajes y tu torneo (1705, como en `netlify/lib/avisos-horas.mjs`). Lo demás sale por la mañana.
export const esDeNoche = (d = new Date()) => d.getHours() < 9 || d.getHours() > 22
export const esperaALaManana = (tipo) => tipo !== 'mensaje' && !(/^torneo_/.test(tipo || '') && !['torneo_apertura', 'torneo_final'].includes(tipo))

// De lo que hay sin leer a lo que suena. `vistos`: lo que ya sonó o ya viste con la app abierta. Más de tres, uno que
// los cuenta: diez avisos seguidos se apagan y no se vuelven a encender.
export function paraSonar({ avisos, mensajes, vistos, noche = false }) {
  const ya = new Set(vistos), porSala = new Map()
  for (const m of mensajes) { const x = porSala.get(m.conversation_id); if (!x || x.created_at < m.created_at) porSala.set(m.conversation_id, { ...m, n: (x?.n || 0) + 1 }); else x.n++ }
  const L = [
    ...[...porSala.values()].map((m) => ({ id: `m-${m.id}`, tipo: 'mensaje', titulo: quitar(m.de) || 'Mensaje nuevo', texto: m.n > 1 ? `${m.n} mensajes nuevos` : quitar(m.body).slice(0, 140) || 'Te ha mandado una foto', link: `/mensajes?c=${m.conversation_id}`, sala: m.conversation_id })),
    ...avisos.map((a) => ({ id: `a-${a.id}`, tipo: a.type, titulo: quitar(a.title) || 'PokeDoc', texto: quitar(a.body).slice(0, 140), link: a.link || null, fecha: a.created_at })),
  ].filter((x) => !ya.has(x.id) && !(noche && esperaALaManana(x.tipo)))
  const ids = L.map((x) => x.id)
  if (L.length <= 3) return { L, ids }
  const m = L.filter((x) => x.tipo === 'mensaje').length
  return { L: [{ id: 'junto', tipo: m === L.length ? 'mensaje' : 'junto', titulo: `${L.length} cosas nuevas en PokeDoc`, texto: L.slice(0, 3).map((x) => x.titulo).join(' · '), link: m === L.length ? '/mensajes' : '/avisos' }], ids }
}

const H = 3600e3
// Desde dos horas antes: así te llega la primera ronda sin tener la app abierta.
export const tocaRonda = (T, mia, ahora = Date.now()) => Boolean(T && mia && mia.status === 'active' && T.format !== 'league' && (T.status === 'in_progress' || (['registration_open', 'registration_closed'].includes(T.status) && Date.parse(T.start_at) - ahora < 2 * H && ahora - Date.parse(T.start_at) < 6 * H)))

// Lo que enseñan la isla del iPhone y el aviso de Android (`Ronda.kt`), que solo sale si hay mesa.
const VIVAS = new Set(['pending', 'active', 'awaiting_confirmation', 'disputed'])
export function laRonda({ d, ronda, mesa, de }, yo) {
  const T = d.T, base = { torneo: quitar(T.name), slug: T.slug, mesa: 0, rival: '', ronda: ronda ? (ronda.phase === 'top_cut' ? 'La final' : `Ronda ${ronda.round_number}`) : 'Entre rondas', hasta: null }
  if (!ronda) return { ...base, titulo: d.R.length ? 'Esperando la siguiente' : 'Aún no ha empezado' }
  if (!mesa) return { ...base, titulo: 'Esta no la juegas' }
  if (mesa.status === 'bye') return { ...base, titulo: 'Descansas' }
  if (!VIVAS.has(mesa.status)) return { ...base, titulo: 'Mesa terminada' }
  const p = de.get(mesa.player_a_id === yo ? mesa.player_b_id : mesa.player_a_id), rival = quitar(p?.display_name || p?.username)
  return { ...base, titulo: `Mesa ${mesa.table_number}`, mesa: mesa.table_number, rival, hasta: ronda.status === 'active' && ronda.ends_at ? Date.parse(ronda.ends_at) : null }
}
