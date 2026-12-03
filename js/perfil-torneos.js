import { supabase } from './supabase.js'
import { escapeHtml } from './html.js'
import { achievementIconHtml } from './app.js'
import { getAllAchievements } from './gamification.js'
import { esLogroDeTorneo, siguienteHito } from './torneos/palmares.js'
import { arquetipoDeMazo, claveDeArquetipo, dexesDeNombre } from './torneos/arquetipos.js'
import { idDeArte } from './torneos/sprites-pokemon.js'
import { artePokemonHtml } from './arte-pokemon.js'

const vacio = (propia) =>
  propia
    ? `<p class="empty-state">Todavía no estás en ningún torneo. Pásate por <a href="/torneos.html">Jugar</a> para apuntarte al próximo.</p>`
    : `<p class="empty-state">Todavía no ha jugado ningún torneo.</p>`

function palmaresHtml(definiciones, logros, userId, jugados) {
  const suyos = new Set(logros || [])
  const medallas = definiciones.filter((d) => esLogroDeTorneo(d.id) && suyos.has(d.id))
  let campeonatos = 0
  let podios = 0
  for (const t of jugados) {
    const puesto = Array.isArray(t.podium) ? t.podium.indexOf(userId) : -1
    if (puesto === 0) campeonatos++
    else if (puesto > 0) podios++
  }
  const falta = siguienteHito({ jugados: jugados.length })
  const nombreHito = definiciones.find((d) => d.id === falta?.id)?.title
  const resumen = [
    `${jugados.length} ${jugados.length === 1 ? 'torneo' : 'torneos'}`,
    campeonatos ? `${campeonatos} ${campeonatos === 1 ? 'campeonato' : 'campeonatos'}` : '',
    podios ? `${podios} ${podios === 1 ? 'podio' : 'podios'}` : '',
    falta && nombreHito ? `a ${falta.faltan} de ${nombreHito}` : '',
  ]
    .filter(Boolean)
    .join(' · ')
  const vitrina = medallas.length
    ? `<div class="palmares-vitrina">${medallas
        .map(
          (m) => `<span class="palmares-medalla rarity-${escapeHtml(m.rarity || 'bronze')}" title="${escapeHtml(m.title)} — ${escapeHtml(m.description || '')}" aria-label="${escapeHtml(m.title)}">${achievementIconHtml(m, 20)}</span>`
        )
        .join('')}</div>`
    : ''
  return `<div class="palmares-fila">${vitrina}<p class="subtext torneo-palmares">${escapeHtml(resumen)}</p></div>`
}

export function cifrasDeTorneosHtml(jugados, userId) {
  let mejor = null
  let podios = 0
  for (const t of jugados) {
    const p = t.champion_id === userId ? 0 : Array.isArray(t.podium) ? t.podium.indexOf(userId) : -1
    if (p >= 0) {
      podios++
      if (mejor === null || p < mejor) mejor = p
    }
  }
  const cifra = (valor, texto) => `<div><b>${valor}</b><small>${texto}</small></div>`
  return `<div class="perfil-tres-cifras">${cifra(jugados.length, jugados.length === 1 ? 'torneo' : 'torneos')}${cifra(mejor === null ? '—' : `${mejor + 1}.º`, 'mejor puesto')}${cifra(podios, podios === 1 ? 'podio' : 'podios')}</div>`
}

export async function pintarTorneosDe(caja, { userId, propia = false, logros = [] }) {
  if (!caja || !userId) return
  const { data: inscripciones, error } = await supabase.from('tournament_registrations').select('tournament_id, status').eq('user_id', userId)
  if (error || !inscripciones?.length) {
    caja.innerHTML = vacio(propia)
    return
  }
  const estadoInscripcion = new Map(inscripciones.map((i) => [i.tournament_id, i.status]))
  const [{ data: torneos }, definiciones] = await Promise.all([
    supabase
      .from('tournaments')
      .select('id, slug, name, status, start_at, champion_id, podium, format, swiss_rounds, rounds_per_matchday, matchday_dates, pairing_seed')
      .in('id', [...new Set(inscripciones.map((i) => i.tournament_id))])
      .order('start_at', { ascending: false }),
    getAllAchievements().catch(() => []),
  ])

  const jugando = []
  const apuntado = []
  const jugados = []
  for (const t of torneos || []) {
    const inscrito = estadoInscripcion.get(t.id)
    if (t.status === 'finished') jugados.push(t)
    else if (t.status === 'in_progress' && inscrito !== 'dropped') jugando.push(t)
    else if (['registration_open', 'registration_closed'].includes(t.status) && inscrito !== 'dropped') apuntado.push(t)
  }

  const fila = (t, detalle) => `
    <a class="mis-torneos-fila" href="/torneo?slug=${encodeURIComponent(t.slug)}">
      <span class="mis-torneos-nombre">${escapeHtml(t.name)}</span>
      <span class="subtext">${escapeHtml(String(t.start_at || '').slice(0, 10))}</span>
      ${detalle}
    </a>`
  const puestoDe = (t) => {
    if (t.champion_id === userId) return '<span class="mis-torneos-puesto oro">Campeón</span>'
    const p = Array.isArray(t.podium) ? t.podium.indexOf(userId) : -1
    if (p > 0) return `<span class="mis-torneos-puesto">${p + 1}º</span>`
    return '<span class="mis-torneos-puesto subtext">Jugado</span>'
  }
  const grupo = (titulo, filas) => (filas.length ? `<h3 class="mis-torneos-grupo">${titulo}</h3>${filas.join('')}` : '')

  const lista =
    grupo('Jugando ahora', jugando.map((t) => fila(t, '<span class="mis-torneos-puesto vivo">En juego</span>'))) +
    grupo(propia ? 'Apuntado' : 'Apuntado a', apuntado.map((t) => fila(t, `<span class="mis-torneos-puesto subtext">${estadoInscripcion.get(t.id) === 'waitlisted' ? 'En lista de espera' : 'Inscrito'}</span>`))) +
    grupo('Jugados', jugados.map((t) => fila(t, puestoDe(t))))
  const vitrina = jugados.length
    ? `<section class="perfil-vitrina" aria-label="Vitrina de torneos">
        <span class="perfil-vitrina-brillo" aria-hidden="true"></span>
        <small class="perfil-vitrina-kick">VITRINA DE TORNEOS</small>
        ${cifrasDeTorneosHtml(jugados, userId)}${palmaresHtml(definiciones, logros, userId, jugados)}
        <div class="perfil-vitrina-mazo" data-mazo-de-torneo hidden></div>
      </section>`
    : ''
  caja.innerHTML = vitrina + (lista || vacio(propia))
  if (jugados.length) void pintarMazoDeTorneo(caja.querySelector('[data-mazo-de-torneo]'), userId, jugados, propia)
  // Tu temporada en cada liga (1323): por su cuenta, detrás de lo de arriba.
  const ligas = (torneos || []).filter((t) => t.format === 'league' && estadoInscripcion.get(t.id) !== 'dropped')
  if (ligas.length) import('./perfil-liga.js').then((m) => m.pintarLigasDe(supabase, caja, { userId, torneos: ligas })).catch(() => {})
}

export function mazoMasJugado(listas, catalogo = []) {
  const cuenta = new Map()
  for (const l of listas || []) {
    if (!l?.parsed_cards) continue
    const arq = arquetipoDeMazo(l.parsed_cards, catalogo)
    if (!arq?.iconos?.length && !arq?.id) continue
    const clave = claveDeArquetipo(arq)
    const x = cuenta.get(clave) || { nombre: arq.nombre, iconos: arq.iconos, veces: 0 }
    x.veces++
    cuenta.set(clave, x)
  }
  return [...cuenta.values()].sort((a, b) => b.veces - a.veces)[0] || null
}

async function pintarMazoDeTorneo(hueco, userId, jugados, propia) {
  if (!hueco) return
  try {
    const [{ data: listas }, { data: catalogo }] = await Promise.all([
      supabase.from('tournament_decklists').select('tournament_id, parsed_cards').eq('user_id', userId).in('tournament_id', jugados.map((t) => t.id)),
      supabase.from('tcg_archetypes').select('*').eq('activo', true),
    ])
    const mazo = mazoMasJugado(listas, catalogo || [])
    if (!mazo) return
    const dex = dexesDeNombre(mazo.iconos?.[0]?.nombre || mazo.nombre)[0]
    hueco.innerHTML = `${dex ? artePokemonHtml(idDeArte(dex), 'perfil-vitrina-arte') : ''}
      <span><small>${propia ? 'TU MAZO DE TORNEO' : 'SU MAZO DE TORNEO'}</small><b>${escapeHtml(mazo.nombre)}</b><em>${mazo.veces} ${mazo.veces === 1 ? 'torneo' : 'torneos'}</em></span>`
    hueco.hidden = false
  } catch {}
}
