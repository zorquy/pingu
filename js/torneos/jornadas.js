
import { supabase } from '../supabase.js'
import { icons } from '../icons.js'
import { escapeHtml } from '../app.js'
import { rondasPorJornada, numJornadas, jornadaDeRonda, rondaEnJornada, primeraRondaDe, nombreDeRondaDeLiga, entreJornadas, proximaJornada } from './rondas-jornada.js'
export { rondasPorJornada, numJornadas, jornadaDeRonda, rondaEnJornada, primeraRondaDe, nombreDeRondaDeLiga, entreJornadas, proximaJornada }

export async function cargarJornadas(torneo, { userId = null, todas = false } = {}) {
  if (torneo?.format !== 'league') return null
  const listas = userId
    ? (() => {
        let q = supabase
          .from('tournament_matchday_decklists')
          .select('user_id, matchday, raw_text, parsed_cards, submitted_at')
          .eq('tournament_id', torneo.id)
        if (!todas) q = q.eq('user_id', userId)
        return q
      })()
    : Promise.resolve({ data: [], error: null })
  const [cerradas, rondas, mias] = await Promise.all([
    supabase.from('tournament_matchday_closures').select('matchday').eq('tournament_id', torneo.id),
    supabase.from('rounds').select('round_number, phase, status, started_at').eq('tournament_id', torneo.id),
    listas,
  ])
  if (cerradas.error || rondas.error || mias.error) return null
  const suizas = (rondas.data || []).filter((r) => r.phase !== 'top_cut')
  const empezadas = new Set(suizas.map((r) => jornadaDeRonda(torneo, r.round_number)))
  const jugadas = new Set(suizas.filter((r) => !esRondaSaltada(r)).map((r) => jornadaDeRonda(torneo, r.round_number)))
  return {
    cerradas: new Set((cerradas.data || []).map((c) => c.matchday)),
    empezadas,
    // Las que se saltaron sin jugarse (tanda 833).
    saltadas: new Set([...empezadas].filter((n) => !jugadas.has(n))),
    listas: mias.data || [],
    todas,
    // Las rondas tal cual, para saber si la liga está entre jornadas (850).
    rondas: rondas.data || [],
  }
}

export const jornadaEmpezada = (j, n) => Boolean(j?.empezadas.has(n))

export const esRondaSaltada = (r) => Boolean(r) && r.phase === 'swiss' && r.status === 'finished' && !r.started_at
export const jornadaCerrada = (j, n) => Boolean(j?.cerradas.has(n)) || jornadaEmpezada(j, n)

export function quienesJuegan(j, n) {
  if (!j?.todas) return null
  return new Set(j.listas.filter((l) => l.matchday === n).map((l) => l.user_id))
}

// La primera jornada que todavía admite listas, o null si no queda ninguna.
export function primeraAbierta(torneo, j) {
  if (!j) return null
  for (let n = 1; n <= numJornadas(torneo); n++) if (!jornadaCerrada(j, n)) return n
  return null
}

// Tus jornadas: número, fecha, tu lista (o null) y si se puede cambiar.
export function misJornadas(torneo, j, userId) {
  if (!j || !userId) return []
  const fechas = Array.isArray(torneo.matchday_dates) ? torneo.matchday_dates : []
  const total = numJornadas(torneo) || fechas.length
  return Array.from({ length: total }, (_, i) => {
    const n = i + 1
    return {
      n,
      fecha: fechas[i] || null,
      lista: j.listas.find((l) => l.matchday === n && l.user_id === userId) || null,
      abierta: !jornadaCerrada(j, n),
      empezada: jornadaEmpezada(j, n),
      saltada: Boolean(j.saltadas?.has(n)),
    }
  })
}

export function listaAnterior(lista, n) {
  return [...lista].reverse().find((x) => x.n < n && x.lista)?.lista || null
}

export function misJornadasHtml(lista, fechaBonita) {
  if (!lista.length) return ''
  const proxima = (lista.find((j) => j.abierta && !j.lista) || lista.find((j) => j.abierta))?.n ?? null
  const fila = (j) => {
      const fecha = j.fecha ? ` · ${escapeHtml(fechaBonita(j.fecha))}` : ''
      // Una jornada saltada no la jugó nadie, tuviera lista o no (833).
      const estado = j.saltada
        ? `<span class="torneo-chapa torneo-chapa-neutra">No se jugó</span>`
        : j.lista
          ? `<span class="torneo-chapa torneo-chapa-exito">${icons.checkCircle(14)} Juegas</span>`
          : `<span class="torneo-chapa torneo-chapa-neutra">${j.abierta ? 'Sin lista' : 'No juegas'}</span>`
      let acciones
      if (!j.abierta) {
        acciones = `<span class="subtext torneo-jornada-cerrada">${j.saltada ? 'Se saltó' : j.empezada ? 'Ya empezó' : 'Cerrada'}</span>`
      } else if (j.lista) {
        acciones = `<button type="button" class="btn-secondary torneo-jornada-cambiar" data-jornada="${j.n}" data-accion="lista">Cambiar lista</button>
          <button type="button" class="btn-secondary torneo-jornada-cambiar" data-jornada="${j.n}" data-accion="quitar"
            aria-label="No juego la jornada ${j.n}">No juego</button>`
      } else {
        // Botón grande solo en la próxima (1378); en las de después, un enlace.
        acciones = `<button type="button" class="${j.n === proxima ? 'btn-primary' : 'link-btn'} torneo-jornada-cambiar" data-jornada="${j.n}" data-accion="lista">Enviar lista</button>`
      }
      const esProxima = j.n === proxima
      const aviso = esProxima && !j.lista ? '<span class="torneo-mis-jornadas-aviso">Sin lista todavía. Si no la envías antes, no juegas esta jornada.</span>' : ''
      return `<li class="torneo-mis-jornadas-fila${j.lista && !j.saltada ? '' : ' torneo-mis-jornadas-fuera'}${esProxima ? ' torneo-mis-jornadas-proxima' : ''}">
          <span class="torneo-mis-jornadas-cual">${icons.calendar(14)} <strong>Jornada ${j.n}</strong>${fecha}</span>
          ${estado}${aviso}<span class="torneo-mis-jornadas-acciones">${acciones}</span>
        </li>`
  }
  const cerradas = lista.filter((j) => !j.abierta)
  const abiertas = lista.filter((j) => j.abierta)
  return `<div class="torneo-mis-jornadas" id="torneoMisJornadas">
      <p class="torneo-mis-jornadas-titulo"><strong>Tus jornadas</strong></p>
      <p class="subtext">Cada jornada se juega con su lista (puede ser la misma); sin lista, esa no la juegas y sigues en la liga.</p>
      ${cerradas.length ? `<details class="torneo-mis-jornadas-pasadas"><summary>Jornadas cerradas (${cerradas.length})</summary><ul class="torneo-mis-jornadas-lista">${cerradas.map(fila).join('')}</ul></details>` : ''}
      ${abiertas.length ? `<ul class="torneo-mis-jornadas-lista">${abiertas.map(fila).join('')}</ul>` : ''}
    </div>`
}

export async function enviarListaJornada(torneoId, n, texto, cartas) {
  const { error } = await supabase.rpc('torneos_lista_jornada', { p_torneo: torneoId, p_jornada: n, p_texto: texto, p_cartas: cartas })
  return error || null
}

export async function quitarListaJornada(torneoId, n) {
  const { error } = await supabase.rpc('torneos_quitar_lista_jornada', { p_torneo: torneoId, p_jornada: n })
  return error || null
}

export async function cerrarJornada(torneoId, n, cerrar) {
  const { error } = await supabase.rpc('torneos_cerrar_jornada', { p_torneo: torneoId, p_jornada: n, p_cerrar: cerrar })
  return error || null
}

export async function publicarListasJornada(torneoId, n) {
  const { error } = await supabase.rpc('torneos_publicar_listas_jornada', { p_torneo: torneoId, p_jornada: n })
  return error || null
}
