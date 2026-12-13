import { supabase } from './supabase.js'
import { escapeHtml } from './html.js'
import { achievementIconHtml } from './app.js'
import { getAllAchievements } from './gamification.js'
import { esLogroDeTorneo, siguienteHito } from './torneos/palmares.js'
import { arquetipoDeMazo, claveDeArquetipo, dexesDeNombre } from './torneos/arquetipos.js'
import { idDeArte } from './torneos/sprites-pokemon.js'
import { artePokemonHtml } from './arte-pokemon.js'
import { icons } from './icons.js'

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
      .select('id, slug, name, status, start_at, champion_id, podium, format, swiss_rounds, rounds_per_matchday, matchday_dates, pairing_seed, image_url, banner_url, modalidad, is_official, admin_id')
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

  // Cada torneo como en Torneos → Terminados (1566, PINGU: «deberían ser más
  // visuales… como se ven en el apartado de jugar de torneos ya terminados»):
  // la fecha en su losa, el logo, el nombre con «Oficial» y tu puesto, y quién
  // ganó. Una fila ligera propia: la hoja de /torneos pesa demasiado para
  // bajarla aquí. Los jugados, 3 a la vista y el resto en un desplegable.
  const ids = [...new Set((torneos || []).flatMap((t) => [t.champion_id, t.admin_id]).filter(Boolean))]
  const [{ data: gente }, { data: inscritos }] = await Promise.all([
    ids.length ? supabase.from('user_profiles').select('id, username, avatar_url, is_admin').in('id', ids) : { data: [] },
    jugados.length ? supabase.from('tournament_registrations').select('tournament_id').in('tournament_id', jugados.map((t) => t.id)).neq('status', 'dropped') : { data: [] },
  ]).catch(() => [{ data: [] }, { data: [] }])
  const quien = new Map((gente || []).map((p) => [p.id, p]))
  const cuantos = new Map()
  for (const r of inscritos || []) cuantos.set(r.tournament_id, (cuantos.get(r.tournament_id) || 0) + 1)
  const fila = (t, chapa) => {
    const f = new Date(t.start_at)
    const ok = !Number.isNaN(f.getTime())
    const oficial = t.is_official ?? Boolean(quien.get(t.admin_id)?.is_admin)
    const campeon = t.status === 'finished' ? quien.get(t.champion_id) : null
    const jugaron = cuantos.get(t.id)
    const donde = t.modalidad === 'presencial' ? 'En persona' : t.format === 'league' ? 'Liga online' : 'Online'
    return `
    <a class="ptf" href="/torneo?slug=${encodeURIComponent(t.slug)}"${t.banner_url ? ` style="--banner:url('${escapeHtml(t.banner_url)}')"` : ''}>
      <span class="ptf-fecha">${ok ? `<small>${escapeHtml(f.toLocaleString('es-ES', { month: 'short' }).replace('.', ''))}</small><b>${f.getDate()}</b>` : ''}</span>
      <span class="ptf-logo">${t.image_url ? `<img src="${escapeHtml(t.image_url)}" alt="" loading="lazy" onerror="this.remove()" />` : icons.trophy(18)}</span>
      <span class="ptf-texto">
        <strong>${escapeHtml(t.name)}</strong>
        <span class="ptf-sub">${oficial ? '<span class="ptf-chapa oficial">Oficial</span>' : ''}${chapa}<span>${escapeHtml(donde)}${jugaron ? ` · ${jugaron} jugador${jugaron === 1 ? '' : 'es'}` : ''}</span></span>
      </span>
      ${campeon ? `<span class="ptf-campeon"><small>Campeón</small><b>${escapeHtml(campeon.username || '')}</b></span>` : ''}
    </a>`
  }
  const puestoDe = (t) => {
    if (t.champion_id === userId) return `<span class="ptf-chapa oro">${icons.trophy(11)} Campeón</span>`
    const p = Array.isArray(t.podium) ? t.podium.indexOf(userId) : -1
    if (p > 0) return `<span class="ptf-chapa tuya">${propia ? 'Quedaste' : 'Quedó'} ${p + 1}.º</span>`
    return `<span class="ptf-chapa">${propia ? 'Jugaste' : 'Jugó'}</span>`
  }
  const grupo = (titulo, filas, { tope = 0 } = {}) => {
    if (!filas.length) return ''
    const vistas = tope ? filas.slice(0, tope) : filas
    const resto = tope ? filas.slice(tope) : []
    return `<h3 class="mis-torneos-grupo">${titulo}</h3><div class="ptf-lista">${vistas.join('')}</div>${
      resto.length ? `<details class="ptf-mas"><summary>Ver los ${filas.length} torneos</summary><div class="ptf-lista">${resto.join('')}</div></details>` : ''
    }`
  }

  const lista =
    grupo('Jugando ahora', jugando.map((t) => fila(t, '<span class="ptf-chapa vivo">En juego</span>'))) +
    grupo(propia ? 'Apuntado' : 'Apuntado a', apuntado.map((t) => fila(t, `<span class="ptf-chapa">${estadoInscripcion.get(t.id) === 'waitlisted' ? 'En lista de espera' : 'Inscrito'}</span>`))) +
    grupo('Jugados', jugados.map((t) => fila(t, puestoDe(t))), { tope: 3 })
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
