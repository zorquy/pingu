// Jueces y chats del torneo (SPEC §10 de TrainerArena, portado):
// solicitudes de juez, llamadas al juez con su conversación, la cola del
// juez con las disputas, y el chat de mesa entre jugadores — que va A LA
// VISTA en «Tu partida» (PINGU lo quiso primero en desplegable y lo
// cambió al probarlo; los chats de juez sí siguen plegados). Sin
// WebSockets: los mensajes se recargan al abrir, tras cada envío y con
// el refresco automático de la ficha (torneo.js, cada 10 s).
//
// torneo.js monta este módulo con montarJueces(ctx) en cada recarga.
import { supabase } from '../supabase.js'
import { escapeHtml } from '../app.js'
import { showToast } from '../toast.js'
import { icons } from '../icons.js'
import { puedeLlevar, faltaLaRpc, avisoDeMigracion } from './comun.js'
import { sinCheckin, cierreDeCheckin } from './mesas.js'
import { pintarDecklistVisual } from './cartas-decklist.js'
import { botonesExportarHtml, engancharExportar } from './decklist-export.js'
import { pintarSiCambia } from './pintar.js'
import { esqueletoFilas } from '../html.js'

let ctx = null // { torneo, session, perfil, inscripciones, esJuez, recargarFicha }
let solicitudes = []
let miSolicitud = null
let llamadas = []
let decklistsTorneo = [] // completas, con texto: solo se piden si eres juez u organizador
let mesasPorId = {}
let miPartida = null
let disputadas = []
let rondaViva = null // la ronda en juego (status 'active'), si la hay
let faltanCheckin = [] // quién no ha hecho check-in en ella (mesas.js)
const perfiles = {} // id → username, para nombres que no están inscritos

const $ = (id) => document.getElementById(id)
// Puede ser null: desde la tanda 229 la ficha se abre también sin
// cuenta (modo escaparate), y entonces no hay «yo».
const yo = () => ctx.session?.user?.id ?? null
// Quién LLEVA este torneo: el equipo, o quien lo creó (tanda 296).
const mando = () => puedeLlevar(ctx.perfil, ctx.torneo, yo(), ctx.esJuez)
// Sin contar a los jueces (970): la puerta vieja de la baja es solo de quien
// organiza; un juez va por `torneos_dar_de_baja`.
const organiza = () => puedeLlevar(ctx.perfil, ctx.torneo, yo(), false)

function nombreDe(userId) {
  const inscrito = ctx.inscripciones.find((i) => i.user_id === userId)
  return inscrito?.perfil?.username || perfiles[userId] || 'Alguien'
}

async function resolverNombres(ids) {
  const faltan = [...new Set(ids)].filter((id) => id && !perfiles[id] && !ctx.inscripciones.some((i) => i.user_id === id))
  if (!faltan.length) return
  // sin rango: la lista de jueces de un torneo los nombra para poder
  // quitarlos, sin enlace al perfil (tanda 386).
  const { data } = await supabase.from('user_profiles').select('id, username').in('id', faltan)
  for (const p of data || []) perfiles[p.id] = p.username
}

// ── Los motivos de una llamada (1441, Ibai: «mejorar la interfaz de jueces y
// el sistema de tickets») ── Quien llama dice qué pasa y el juez lo ve en la
// cola sin tener que preguntarlo. Tienen que ser los mismos que el `check` de
// la migración 1441.
export const MOTIVOS = [
  ['ausente', 'Mi rival no aparece'],
  ['desconexion', 'Desconexión o fallo de TCG Live'],
  ['resultado', 'No coincide el resultado'],
  ['reglas', 'Duda de reglas'],
  ['otro', 'Otra cosa'],
]
const CORTO = { ausente: 'Rival no aparece', desconexion: 'Desconexión', resultado: 'Resultado', reglas: 'Reglas', otro: 'Otra cosa' }
export const motivoCorto = (m) => CORTO[m] || 'Llamada'

// Quién habla como juez en un chat (1441): los jueces aprobados y quien
// organiza. Sus mensajes salen en ámbar y firmados, también en la mesa.
function idsDeJueces() {
  const ids = new Set((ctx?.solicitudes || []).filter((x) => x.status === 'approved').map((x) => x.user_id))
  if (ctx?.torneo?.admin_id) ids.add(ctx.torneo.admin_id)
  return ids
}

// Cuánto lleva esperando, «4:12» o «1 h 05».
export function espera(desde, ahora = Date.now()) {
  const s = Math.max(0, Math.floor((ahora - Date.parse(desde)) / 1000))
  if (s >= 3600) return `${Math.floor(s / 3600)} h ${String(Math.floor((s % 3600) / 60)).padStart(2, '0')}`
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`
}

// ── Carga ──

async function cargar() {
  // Las solicitudes de juez las trae ya la ficha: las necesita ANTES que
  // este módulo para saber si quien mira es juez aprobado (y con eso
  // decide, entre otras cosas, si puede ver las decklists ajenas).
  // Volver a pedirlas aquí era pedir dos veces lo mismo en cada refresco.
  solicitudes = ctx.solicitudes || []
  miSolicitud = solicitudes.find((s) => s.user_id === yo()) || null

  // Las rondas y las mesas las acaba de cargar el módulo del ciclo
  // (montarCiclo corre antes que montarJueces y las deja en ctx.ciclo).
  // Si por lo que sea no están, se piden: este módulo tiene que poder
  // funcionar solo.
  let rondas = ctx.ciclo?.rondas
  let mesas = ctx.ciclo?.partidas
  if (!rondas || !mesas) {
    const { data: filas } = await supabase.from('rounds').select('id, status').eq('tournament_id', ctx.torneo.id)
    rondas = filas || []
    const idsRondas = rondas.map((r) => r.id)
    mesas = []
    if (idsRondas.length) {
      const { data } = await supabase.from('tournament_matches').select('*').in('round_id', idsRondas)
      mesas = data || []
    }
  }
  mesasPorId = Object.fromEntries(mesas.map((m) => [m.id, m]))
  disputadas = mesas.filter((m) => m.status === 'disputed')

  // Quién no ha hecho check-in (tanda 394). Solo para quien lo puede
  // usar: a un jugador o a un espectador no le incumbe quién falta.
  rondaViva = rondas.find((r) => r.status === 'active') || null
  faltanCheckin =
    mando() || ctx.esJuez
      ? sinCheckin({ ronda: rondaViva, mesas, reportes: ctx.ciclo?.reportes || [], inscripciones: ctx.inscripciones })
      : []

  // ── Las llamadas al juez, solo a quien le incumben (tanda 255) ──
  //
  // Antes se pedían en CADA refresco para todo el que tuviera la ficha
  // abierta. Con la sección ya pública eso son decenas de espectadores
  // preguntando cada diez segundos por una cola que no van a ver nunca.
  //
  // Quien las atiende (organizador y jueces aprobados) se las lleva
  // enteras. Quien está JUGANDO se lleva solo las suyas, que las
  // necesita para saber si su llamada sigue abierta. Quien solo mira no
  // pide nada: una consulta menos por refresco y por persona.
  const puedeAtender = Boolean(mando() || ctx.esJuez)
  const tengoMesa = Boolean(yo() && mesas.some((m) => m.player_a_id === yo() || m.player_b_id === yo()))
  if (puedeAtender || tengoMesa) {
    let q = supabase.from('judge_calls').select('*').eq('tournament_id', ctx.torneo.id)
    if (!puedeAtender) q = q.eq('created_by', yo())
    const { data: calls } = await q.order('created_at', { ascending: true })
    llamadas = calls || []
  } else {
    llamadas = []
  }

  // La de «tu partida» es la ronda sin cerrar, pareada o en juego: no
  // es la misma pregunta que la de arriba (que solo quiere la que se
  // está jugando, porque antes de empezar no hay check-in que hacer).
  const rondaAbierta = rondas.find((r) => r.status !== 'finished') || null
  // El `mi &&` importa: sin sesión yo() es null, y la mesa del bye tiene
  // player_b_id a null — sin él, un visitante «tendría» esa partida.
  const mi = yo()
  miPartida = mi && rondaAbierta
    ? mesas.find((m) => m.round_id === rondaAbierta.id && (m.player_a_id === mi || m.player_b_id === mi)) || null
    : null

  // Las decklists completas SOLO para juez u organizador (SPEC §9: los
  // jugadores nunca ven las ajenas — desde aquí ni se piden).
  decklistsTorneo = []
  if (mando() || ctx.esJuez) {
    // Igual que arriba: quien es juez u organizador ya se las ha traído
    // enteras en la ficha, y son la MISMA consulta.
    if (ctx.decklistsTorneo) {
      decklistsTorneo = ctx.decklistsTorneo
    } else {
      const { data } = await supabase
        .from('tournament_decklists')
        .select('*')
        .eq('tournament_id', ctx.torneo.id)
        .order('submitted_at', { ascending: true })
      decklistsTorneo = data || []
    }
  }

  await resolverNombres([
    ...solicitudes.map((s) => s.user_id),
    ...llamadas.flatMap((c) => [c.created_by, c.assigned_judge_id]),
  ])
}

// ── Sin check-in (tanda 394) ──
//
// PINGU: «cuando un jugador en una ronda no ha hecho el check-in, que su
// nombre salga en un apartado de los jueces para avisarle y poder darle
// de baja. Esa baja la tiene que dar el juez, siempre».
//
// Así que aquí NO se da de baja a nadie solo: se dice a quién mirar y se
// deja el botón a mano. La mesa sí cae sola al cerrarse la ventana (el
// barredor, SPEC §6.4) — eso es el resultado de ESTA ronda; la baja es
// que no entre en la SIGUIENTE, y esa decisión es de una persona.

const horaCorta = (ms) => new Date(ms).toLocaleTimeString('es-ES', { hour: '2-digit', minute: '2-digit' })

function pintarSinCheckin() {
  const caja = $('torneoSinCheckinCaja')
  if (!caja) return
  const soyJuez = mando() || ctx.esJuez
  if (!soyJuez || !rondaViva?.started_at) {
    caja.classList.add('hidden')
    return
  }
  caja.classList.remove('hidden')

  const cierre = cierreDeCheckin(rondaViva, ctx.torneo.checkin_minutes)
  const cerrado = Date.now() >= cierre
  const ronda = rondaViva.phase === 'top_cut' ? `Top cut, ronda ${rondaViva.round_number}` : `Ronda ${rondaViva.round_number}`
  const cabecera = `<p class="subtext torneo-sincheckin-plazo">${ronda} · el check-in ${cerrado ? 'se cerró' : 'se cierra'} a las <strong>${horaCorta(cierre)}</strong>.</p>`

  if (!faltanCheckin.length) {
    pintarSiCambia(
      $('sinCheckinContenido'),
      `${cabecera}<p class="torneo-sincheckin-todos">${icons.checkCircle(16)} Todo el mundo ha hecho check-in.</p>`
    )
    return
  }

  const filas = faltanCheckin
    .map((f) => {
      const insc = ctx.inscripciones.find((i) => i.user_id === f.userId)
      const tcg = insc?.tcg_live_username ? ` · TCG Live: ${escapeHtml(insc.tcg_live_username)}` : ''
      // Tres momentos distintos, y al juez le importa cuál: aún puede
      // llegar, ya no puede, o su mesa ya ha caído.
      const estado = f.noSePresento
        ? '<span class="torneo-chapa torneo-chapa-neutra">No se presentó</span>'
        : cerrado
          ? '<span class="torneo-chapa torneo-chapa-aviso">Plazo cumplido</span>'
          : '<span class="torneo-chapa torneo-chapa-aviso">Aún en plazo</span>'
      return `
      <li class="torneo-sincheckin-fila">
        <span class="torneo-sincheckin-quien">
          <strong>${escapeHtml(nombreDe(f.userId))}</strong>
          <span class="subtext">Mesa ${f.mesa} · contra ${escapeHtml(nombreDe(f.rivalId))}${tcg}</span>
        </span>
        ${estado}
        <button type="button" class="btn-secondary torneo-sincheckin-baja" data-baja-juez="${escapeHtml(f.inscripcionId)}"
          data-nombre="${escapeHtml(nombreDe(f.userId))}">Dar de baja</button>
      </li>`
    })
    .join('')
  const html = `${cabecera}
    <p class="subtext">Avísales. Si no aparecen, dales de baja: su ronda cuenta como está y no entran en el pareo de la siguiente.</p>
    <ul class="torneo-sincheckin">${filas}</ul>`
  if (!pintarSiCambia($('sinCheckinContenido'), html)) return
  document.querySelectorAll('[data-baja-juez]').forEach((b) => b.addEventListener('click', () => darDeBaja(b)))
}

async function darDeBaja(boton) {
  // Dos toques, como «Expulsar»: una baja no se deshace desde aquí y el
  // botón está en una lista donde es fácil dar al de al lado.
  if (boton.dataset.confirmar !== '1') {
    boton.dataset.confirmar = '1'
    boton.textContent = '¿Seguro?'
    return
  }
  boton.disabled = true
  const id = boton.dataset.bajaJuez
  const nombre = boton.dataset.nombre || 'El jugador'
  const { data, error } = await supabase.rpc('torneos_dar_de_baja', { p_inscripcion: id })
  if (error) {
    if (!faltaLaRpc(error)) {
      showToast(error.message || 'No se ha podido dar de baja.', 'error')
      boton.disabled = false
      return
    }
    // Sin la función (la migración aún no se ha ejecutado): quien LLEVA
    // el torneo sí puede por la puerta de siempre —la de «Expulsar»—,
    // con `.select('id')` para no cantar victoria si la política dice
    // que no. Un juez, no: se le dice qué falta en vez de fingir que
    // funcionó (tanda 293).
    if (!organiza()) {
      showToast(avisoDeMigracion('supabase-migration-torneos-jueces.sql'), 'error')
      boton.disabled = false
      return
    }
    const r = await supabase
      .from('tournament_registrations')
      .update({ status: 'dropped', dropped_at: new Date().toISOString(), dropped_after_round_id: ctx.torneo.current_round_id || null })
      .eq('id', id)
      .eq('status', 'active')
      .select('id')
    if (r.error || !r.data?.length) {
      showToast(r.error?.message || 'No se ha podido dar de baja.', 'error')
      boton.disabled = false
      return
    }
  } else if (data === false) {
    showToast(`${nombre} ya no estaba en el torneo.`)
    await ctx.recargarFicha()
    return
  }
  showToast(`${nombre}, de baja. Su ronda cuenta como está y no entra en la siguiente.`, 'success')
  await ctx.recargarFicha()
}

// Cuántas cosas esperan a un juez, para el número de la pestaña: quien
// no ha hecho check-in, las llamadas sin atender y las mesas en disputa.
// La pestaña puede estar cerrada, y entonces es la única forma de
// enterarse sin ir a mirar.
export function pendientesDeJuez() {
  if (!ctx || !(mando() || ctx.esJuez)) return 0
  return faltanCheckin.length + llamadas.filter((c) => c.status === 'open').length + disputadas.length
}

// ── Las decklists del torneo (SPEC §9 y /juez/.../decklists) ──
// Listado con quién falta y detalle abrible: resumen por secciones y el
// texto crudo tal cual lo pegó el jugador.
function pintarDecklistsJuez() {
  const caja = $('torneoDecklistsJuezCaja')
  const soyJuez = mando() || ctx.esJuez
  const activos = ctx.inscripciones.filter((i) => i.status === 'active')
  if (!soyJuez || (!decklistsTorneo.length && !activos.length)) {
    caja.classList.add('hidden')
    return
  }
  caja.classList.remove('hidden')

  // 1451: en la consola solo el resumen («Listas · 58/60 selladas», quién
  // falta) y un botón; las sesenta, en la ventana con buscador. Antes iban
  // todas debajo de las mesas y el juez tenía que bajar sin fin (PINGU).
  const conLista = new Set(decklistsTorneo.map((d) => d.user_id))
  const faltan = activos.filter((i) => !conLista.has(i.user_id))
  const selladas = decklistsTorneo.filter((d) => d.locked_at).length
  pintarSiCambia(
    $('listasJuezResumen'),
    `<p class="torneo-listas-cifra"><b>${decklistsTorneo.length}</b>/${activos.length} entregadas · ${selladas} selladas</p>
    ${faltan.length ? `<p class="torneo-decklists-faltan">Sin entregar: ${faltan.map((i) => escapeHtml(i.perfil?.username || 'Alguien')).join(', ')} — pierden las rondas que empiecen sin lista.</p>` : ''}
    ${decklistsTorneo.length ? '<button type="button" class="btn-secondary" data-abrir-listas>Ver las listas</button>' : '<p class="subtext">Nadie ha entregado lista todavía.</p>'}`
  )

  const entregadas = decklistsTorneo
    .slice()
    .sort((a, b) => nombreDe(a.user_id).localeCompare(nombreDe(b.user_id), 'es'))
    .map((d) => {
      const p = d.parsed_cards || {}
      return `
      <div class="torneo-decklist-item" data-nombre="${escapeHtml(nombreDe(d.user_id).toLowerCase())}">
        <div class="torneo-decklist-fila">
          <span><strong>${escapeHtml(nombreDe(d.user_id))}</strong> — ${p.total ?? '?'} cartas${d.locked_at ? ' · sellada' : ''}</span>
          <button class="btn-secondary" data-ver-decklist="${escapeHtml(d.user_id)}">Ver</button>
        </div>
        <div class="torneo-decklist-detalle hidden" data-decklist-detalle="${escapeHtml(d.user_id)}">
          <p class="subtext">${p.pokemon?.length ?? 0} líneas de Pokémon · ${p.trainer?.length ?? 0} de Trainer · ${p.energy?.length ?? 0} de Energía — ${p.total ?? '?'} cartas</p>
          ${botonesExportarHtml()}
          <div class="torneo-decklist-visual" data-decklist-cartas="${escapeHtml(d.user_id)}"></div>
          <pre class="torneo-decklist-cruda">${escapeHtml(d.raw_text || '')}</pre>
        </div>
      </div>`
    })
    .join('')
  // Solo si cambia: rehacerla en cada refresco cerraba la lista que el juez
  // tenía abierta.
  if (pintarSiCambia($('decklistsJuezContenido'), (entregadas || '<p class="subtext">Nadie ha entregado lista todavía.</p>') + '<p class="subtext torneo-listas-nadie hidden">Nadie se llama así.</p>')) filtrarListas()
}

function filtrarListas() {
  const q = ($('listasJuezBuscar')?.value || '').trim().toLowerCase()
  let vistas = 0
  for (const el of document.querySelectorAll('#decklistsJuezContenido [data-nombre]')) {
    const pasa = !q || el.dataset.nombre.includes(q)
    el.classList.toggle('hidden', !pasa)
    if (pasa) vistas++
  }
  document.querySelector('#decklistsJuezContenido .torneo-listas-nadie')?.classList.toggle('hidden', vistas > 0 || !q)
}

function verDecklist(b) {
  const detalle = document.querySelector(`[data-decklist-detalle="${b.dataset.verDecklist}"]`)
  if (!detalle) return
  detalle.classList.toggle('hidden')
  b.textContent = detalle.classList.contains('hidden') ? 'Ver' : 'Cerrar'
  // Las cartas se buscan la primera vez que se abre, no antes. Los botones de
  // exportar (tanda 219) se enganchan en esa misma pasada.
  const cartas = detalle.querySelector('[data-decklist-cartas]')
  if (!detalle.classList.contains('hidden') && cartas && !cartas.dataset.pintada) {
    cartas.dataset.pintada = '1'
    const lista = decklistsTorneo.find((d) => d.user_id === b.dataset.verDecklist)
    if (lista?.parsed_cards) pintarDecklistVisual(cartas, lista.parsed_cards)
    if (lista) engancharExportar(detalle, { nombre: nombreDe(lista.user_id), rawText: lista.raw_text, parsed: lista.parsed_cards })
  }
}

// La fila de vistas del móvil (1451): Tickets · Mesas · Listas, con su cifra.
function pintarVistasJuez() {
  const fila = $('torneoJuezVistas')
  const consola = $('torneoJuezConsola')
  if (!fila || !consola) return
  const vista = consola.dataset.vista || 'tickets'
  const tickets = llamadas.filter((c) => c.status !== 'resolved').length + disputadas.length + faltanCheckin.length
  const mesas = rondaViva ? Object.values(mesasPorId).filter((m) => m.round_id === rondaViva.id).length : 0
  const activos = ctx.inscripciones.filter((i) => i.status === 'active').length
  const boton = (id, texto, cifra) => `<button type="button" class="seg-btn${vista === id ? ' activa' : ''}" data-juez-vista="${id}" aria-pressed="${vista === id}">${texto}${cifra !== '' ? ` · ${cifra}` : ''}</button>`
  pintarSiCambia(fila, boton('tickets', 'Tickets', tickets) + boton('mesas', 'Mesas', mesas || '') + boton('listas', 'Listas', `${decklistsTorneo.length}/${activos}`))
}

// Lo que se pulsa en la consola, una vez para siempre: los botones se repintan
// y así no hay que volver a engancharlos.
if (typeof document !== 'undefined') {
  document.addEventListener('click', (e) => {
    const vista = e.target.closest?.('[data-juez-vista]')
    if (vista) {
      $('torneoJuezConsola').dataset.vista = vista.dataset.juezVista
      pintarVistasJuez()
      return
    }
    if (e.target.closest?.('[data-abrir-listas]')) {
      const d = $('torneoListasJuez')
      if (d && !d.open) d.showModal()
      $('listasJuezBuscar')?.focus()
      return
    }
    if (e.target.closest?.('[data-cerrar-listas]')) {
      $('torneoListasJuez')?.close()
      return
    }
    const ver = e.target.closest?.('[data-ver-decklist]')
    if (ver) verDecklist(ver)
  })
  document.addEventListener('input', (e) => {
    if (e.target?.id === 'listasJuezBuscar') filtrarListas()
  })
}

// ── El chat, común a mesas y llamadas ──
// El de la MESA va a la vista (pedido de PINGU: fuera el desplegable
// entre jugadores); los de juez siguen plegados en <details>, y
// `desplegado` conserva los que estaban abiertos cuando la ficha se
// refresca sola.

function montarChat(marcador, { tabla, columna, id, titulo, cerrado, abierto = false, desplegado = false }) {
  const cuerpo = `
      <div class="torneo-chat-cuerpo">
        <div class="torneo-chat-mensajes">${esqueletoFilas(2)}</div>
        ${cerrado
          ? '<p class="subtext">Conversación cerrada: queda como registro.</p>'
          : '<div class="torneo-chat-envio"><input type="text" maxlength="2000" placeholder="Escribe…" /><button type="button" class="btn-secondary">Enviar</button></div>'}
      </div>`
  marcador.innerHTML = abierto
    ? `<div class="torneo-chat-abierto">
        <p class="torneo-chat-titulo">${escapeHtml(titulo)}</p>${cuerpo}
      </div>`
    : `<details class="torneo-chat-desplegable" ${desplegado ? 'open' : ''}>
        <summary>${escapeHtml(titulo)}</summary>${cuerpo}
      </details>`
  const detalles = marcador.querySelector('details')
  const lista = marcador.querySelector('.torneo-chat-mensajes')

  // Cada mensaje en su bocadillo: los tuyos a la derecha en navy, los
  // del otro a la izquierda — con quién y a qué hora.
  async function pintarMensajes() {
    const { data, error } = await supabase
      .from(tabla)
      .select('*')
      .eq(columna, id)
      .order('sent_at', { ascending: true })
      .limit(200)
    // Un mensaje no se borra nunca (1405, PINGU: «puse un hello y al rato se
    // borra y pone no hay mensajes todavía»). Si la consulta falla, o vuelve
    // vacía cuando ya había mensajes (la sesión de la pestaña caducada: la
    // base deja de dejarte verlos y contesta «nada», no «error»), se queda lo
    // que había y se avisa una vez, en vez de pintar un chat vacío.
    const habia = Boolean(lista.querySelector('.torneo-chat-linea'))
    if (error || (habia && !data?.length)) {
      if (!marcador.dataset.avisado) {
        marcador.dataset.avisado = '1'
        showToast('No se ha podido poner al día el chat. Si sigue así, recarga la página.', 'error')
      }
      return
    }
    delete marcador.dataset.avisado
    const mensajes = data || []
    const jueces = idsDeJueces()
    await resolverNombres(mensajes.map((m) => m.sender_id))
    const html =
      mensajes
        .map((m) => {
          const mio = m.sender_id === yo()
          const deJuez = jueces.has(m.sender_id) && tabla === 'match_messages'
          const hora = m.sent_at
            ? new Date(m.sent_at).toLocaleTimeString('es-ES', { hour: '2-digit', minute: '2-digit' })
            : ''
          return `
          <div class="torneo-chat-linea ${mio ? 'mia' : ''} ${deJuez ? 'de-juez' : ''}">
            <div class="torneo-burbuja">
              ${deJuez ? `<span class="torneo-burbuja-quien">Juez · ${escapeHtml(nombreDe(m.sender_id))}</span>` : mio ? '' : `<span class="torneo-burbuja-quien">${escapeHtml(nombreDe(m.sender_id))}</span>`}
              <span class="torneo-burbuja-texto">${escapeHtml(m.message)}</span>
              <span class="torneo-burbuja-hora">${hora}</span>
            </div>
          </div>`
        })
        .join('') || '<p class="subtext">Sin mensajes todavía.</p>'
    // Sin mensajes nuevos no se toca la lista: repintarla la manda al
    // final de golpe (y si estabas leyendo hacia arriba, te saca de ahí).
    if (!pintarSiCambia(lista, html)) return
    lista.scrollTop = lista.scrollHeight
  }

  if (detalles) {
    detalles.addEventListener('toggle', () => {
      if (detalles.open) pintarMensajes()
    })
  }
  // Desde la tanda 259 la ficha ya NO remonta este chat en cada refresco
  // —remontarlo era lo que movía los botones de debajo—, así que el chat
  // deja aquí su propia forma de ponerse al día y quien refresca la
  // llama. Sin esto, no volver a montarlo sería no volver a ver un
  // mensaje nuevo.
  marcador.refrescarMensajes = pintarMensajes
  // A la vista o ya desplegado: los mensajes se cargan al momento.
  if (abierto || desplegado) pintarMensajes()
  const boton = marcador.querySelector('.torneo-chat-envio button')
  if (boton) {
    const enviarMensaje = async () => {
      const input = marcador.querySelector('.torneo-chat-envio input')
      const texto = input.value.trim()
      if (!texto) return
      const { error } = await supabase.from(tabla).insert({ [columna]: id, sender_id: yo(), message: texto })
      if (error) {
        showToast('No se ha podido enviar: ' + error.message, 'error')
        return
      }
      input.value = ''
      pintarMensajes()
    }
    boton.addEventListener('click', enviarMensaje)
    marcador.querySelector('.torneo-chat-envio input').addEventListener('keydown', (e) => {
      if (e.key === 'Enter') enviarMensaje()
    })
    montarEscribiendo(marcador, `escribe-${tabla}-${id}`)
  }
}

// «Fulano está escribiendo…» (1340), por la difusión de Mensajes (1140): va de
// pestaña a pestaña y no se guarda. Un canal por caja de chat; al volver a
// montar esa caja (otra mesa, otra llamada) se suelta el de antes.
const canalesEscribiendo = new Map()

function montarEscribiendo(marcador, tema) {
  const input = marcador.querySelector('.torneo-chat-envio input')
  const envio = marcador.querySelector('.torneo-chat-envio')
  if (!input || !envio) return
  const clave = marcador.id || marcador.dataset.chatLlamada || tema
  canalesEscribiendo.get(clave)?.parar()
  canalesEscribiendo.delete(clave)
  // Con su sitio guardado (una línea): que aparezca no mueve el botón Enviar.
  const aviso = document.createElement('p')
  aviso.className = 'torneo-chat-escribe'
  aviso.setAttribute('aria-live', 'polite')
  envio.before(aviso)
  let apagar = null
  let ultimo = 0
  import('../vivo.js')
    .then(({ difundir }) => {
      const canal = difundir({
        tema,
        evento: 'escribe',
        alRecibir: (p) => {
          if (!p?.quien || p.quien === yo()) return
          aviso.textContent = `${nombreDe(p.quien)} está escribiendo…`
          clearTimeout(apagar)
          apagar = setTimeout(() => { aviso.textContent = '' }, 4000)
        },
      })
      canalesEscribiendo.set(clave, canal)
      // Como mucho un aviso cada dos segundos, aunque teclees deprisa.
      input.addEventListener('input', () => {
        if (!input.value.trim() || Date.now() - ultimo < 2000) return
        ultimo = Date.now()
        canal.enviar({ quien: yo() })
      })
    })
    .catch(() => {})
}

// ── Tu partida: chat de mesa y llamar al juez ──

function pintarMiPartidaExtra() {
  const zona = $('miPartidaExtra')
  // Desde la 1401 es su propia tarjeta (a la derecha en el PC): sin mesa,
  // `hidden`, que es lo que miran las pestañas para saber si Hoy tiene algo.
  zona?.classList.toggle('hidden', !miPartida || miPartida.status === 'bye')
  if (!miPartida || miPartida.status === 'bye') {
    pintarSiCambia(zona, '')
    return
  }

  // El refresco automático remonta esta zona: si el chat con el juez
  // estaba abierto, que siga abierto.
  const llamadaAbierta = Boolean($('chatDeLlamada')?.querySelector('details')?.open)

  // El armazón (chat de mesa + zona de juez) se monta UNA vez por mesa.
  // Antes se rehacía en cada refresco, y con él el chat entero: es la
  // caja que está justo debajo de los botones de Victoria y Derrota, así
  // que al regenerarse con otra altura los movía de sitio en el momento
  // exacto en que ibas a pulsarlos (tanda 259).
  if (pintarSiCambia(zona, `
    <div id="chatDeMesa" data-mesa="${escapeHtml(miPartida.id)}"></div>
    <div class="torneo-llamar-juez" id="zonaLlamarJuez"></div>`)) {
    montarChat($('chatDeMesa'), {
      tabla: 'match_messages',
      columna: 'match_id',
      id: miPartida.id,
      titulo: 'Chat de la mesa',
      cerrado: false,
      abierto: true, // entre jugadores, a la vista: fuera el desplegable
    })
  } else {
    // Ya estaba montado: solo se le piden los mensajes nuevos.
    void $('chatDeMesa')?.refrescarMensajes?.()
  }

  const zonaJuez = $('zonaLlamarJuez')
  const puedeLlamar = ['active', 'awaiting_confirmation', 'disputed'].includes(miPartida.status)
  const miLlamada = llamadas.find((c) => c.match_id === miPartida.id && c.created_by === yo() && c.status !== 'resolved')
  if (miLlamada) {
    const html = `
      <p class="subtext">${miLlamada.motivo ? `<strong>${escapeHtml(motivoCorto(miLlamada.motivo))}</strong> · ` : ''}${miLlamada.status === 'open' ? 'Esperando juez…' : `Un juez la está atendiendo (${escapeHtml(nombreDe(miLlamada.assigned_judge_id))}).`}</p>
      <div id="chatDeLlamada" data-llamada="${escapeHtml(miLlamada.id)}"></div>`
    if (pintarSiCambia(zonaJuez, html)) {
      montarChat($('chatDeLlamada'), {
        tabla: 'judge_messages',
        columna: 'judge_call_id',
        id: miLlamada.id,
        titulo: 'Conversación con el juez',
        cerrado: false,
        desplegado: llamadaAbierta,
      })
    } else {
      void $('chatDeLlamada')?.refrescarMensajes?.()
    }
  } else if (puedeLlamar) {
    if (pintarSiCambia(zonaJuez, '<button class="btn-secondary" id="btnLlamarJuez">Llamar al juez</button>')) {
      $('btnLlamarJuez').addEventListener('click', llamarJuez)
    }
  } else {
    pintarSiCambia(zonaJuez, '')
  }
}

// «Llamar al juez» desde la línea «¿Algo raro?» de tu mesa (1401). Antes
// pulsaba el botón escondido de aquí, y si no estaba —ya tenías una llamada
// abierta, o aún no se había pintado— no pasaba nada y nadie se enteraba
// (1405, PINGU: «tampoco funciona el botón de llamar al juez»).
document.addEventListener('torneo:llamar-juez', () => {
  if (!miPartida) {
    showToast('Aún no tienes mesa en esta ronda.', 'info')
    return
  }
  const viva = llamadas.find((c) => c.match_id === miPartida.id && c.created_by === yo() && c.status !== 'resolved')
  if (viva) {
    showToast('Ya has llamado al juez: te contestará en la tarjeta del chat.', 'info')
    $('zonaLlamarJuez')?.scrollIntoView({ block: 'nearest', behavior: 'smooth' })
    return
  }
  void llamarJuez()
})

// Idempotente (SPEC §10.2): una llamada viva por jugador y mesa se
// reutiliza; solo se crea si no hay ninguna.
async function llamarJuez() {
  const viva = llamadas.find((c) => c.match_id === miPartida.id && c.created_by === yo() && c.status !== 'resolved')
  if (viva) {
    showToast('Ya tienes una llamada en marcha para esta mesa.')
    return
  }
  const motivo = await pedirMotivo()
  if (!motivo) return
  const fila = { tournament_id: ctx.torneo.id, match_id: miPartida.id, created_by: yo(), status: 'open' }
  let { error } = await supabase.from('judge_calls').insert({ ...fila, motivo: motivo.motivo, detalle: motivo.detalle || null })
  // Sin la migración 1441 las columnas no existen: se llama igual, sin motivo.
  if (error && /motivo|detalle|column|42703|PGRST204/i.test(`${error.code} ${error.message}`)) {
    ;({ error } = await supabase.from('judge_calls').insert(fila))
  }
  if (error) {
    // El fallo de permisos casi siempre es la sesión de la pestaña, caducada.
    showToast(/row-level security|permission|JWT/i.test(error.message || '')
      ? 'No se ha podido llamar al juez: recarga la página y vuelve a probar.'
      : 'No se ha podido llamar: ' + error.message, 'error')
    return
  }
  showToast('Llamada enviada: un juez te atenderá en el chat.', 'success')
  await recargarJueces()
}

// La hoja de «¿Qué pasa en tu mesa?» (1441). Resuelve { motivo, detalle } o
// null si se cierra sin elegir.
function pedirMotivo() {
  return new Promise((resolver) => {
    document.getElementById('torneoMotivoJuez')?.remove()
    const d = document.createElement('dialog')
    d.className = 'torneo-lista-ventana torneo-motivo'
    d.id = 'torneoMotivoJuez'
    d.setAttribute('aria-labelledby', 'torneoMotivoTitulo')
    d.innerHTML = `
      <form class="simple-card" method="dialog">
        <h3 id="torneoMotivoTitulo">¿Qué pasa en tu mesa?</h3>
        <div class="torneo-motivos" role="radiogroup" aria-label="Motivo">
          ${MOTIVOS.map(([v, t], i) => `<label class="torneo-motivo-op"><input type="radio" name="motivo" value="${v}" ${i === 0 ? 'checked' : ''}><span>${escapeHtml(t)}</span></label>`).join('')}
        </div>
        <label class="torneo-motivo-detalle"><span class="subtext">Cuéntalo en una línea (si quieres)</span>
          <input type="text" name="detalle" maxlength="200" autocomplete="off"></label>
        <div class="torneo-retirada-botones">
          <button type="submit" class="btn-primary" value="si">Llamar al juez</button>
          <button type="button" class="btn-secondary" data-cerrar>Cancelar</button>
        </div>
      </form>`
    document.body.appendChild(d)
    let respuesta = null
    const form = d.querySelector('form')
    form.addEventListener('submit', (e) => {
      e.preventDefault()
      const datos = new FormData(form)
      respuesta = { motivo: String(datos.get('motivo') || 'otro'), detalle: String(datos.get('detalle') || '').trim().slice(0, 200) }
      d.close()
    })
    d.querySelector('[data-cerrar]').addEventListener('click', () => d.close())
    d.addEventListener('click', (e) => { if (e.target === d) d.close() })
    d.addEventListener('close', () => {
      d.remove()
      resolver(respuesta)
    })
    d.showModal()
  })
}

// ── La cola del juez ──

function pintarCola() {
  const caja = $('torneoColaCaja')
  const soyJuez = mando() || ctx.esJuez
  const nada = !llamadas.some((c) => c.status !== 'resolved') && !disputadas.length && !faltanCheckin.length
  $('torneoJuezNada')?.classList.toggle('hidden', !soyJuez || !nada)
  if (!soyJuez || (!llamadas.length && !disputadas.length)) {
    caja.classList.add('hidden')
    pintarMesasJuez()
    return
  }
  caja.classList.remove('hidden')

  // Los tickets por grupos (1441): lo que espera, lo que alguien atiende y lo
  // resuelto, plegado. Lo que más lleva esperando, primero.
  const abiertas = llamadas.filter((c) => c.status === 'open').sort((a, b) => Date.parse(a.created_at) - Date.parse(b.created_at))
  const atendiendo = llamadas.filter((c) => c.status === 'in_progress')
  const resueltas = llamadas.filter((c) => c.status === 'resolved').reverse()
  const ticket = (c) => {
    const mesa = mesasPorId[c.match_id]
    const acciones =
      c.status === 'open'
        ? `<button type="button" class="btn-primary" data-atender="${c.id}">Atender</button>`
        : c.status === 'in_progress'
          ? `<button type="button" class="btn-secondary" data-resolver-llamada="${c.id}">Resolver</button>`
          : ''
    return `
      <article class="torneo-ticket torneo-ticket-${c.status}" data-ticket="${c.id}">
        <div class="torneo-ticket-cab">
          <button type="button" class="torneo-ticket-mesa" data-ver-mesa="${escapeHtml(c.match_id)}">Mesa ${mesa ? mesa.table_number : '?'}</button>
          <span class="torneo-ticket-motivo">${escapeHtml(motivoCorto(c.motivo))}</span>
          ${c.status === 'open' ? `<span class="torneo-ticket-espera" data-espera="${escapeHtml(c.created_at)}">${espera(c.created_at)}</span>` : c.status === 'in_progress' ? `<span class="torneo-chapa torneo-chapa-aviso">${escapeHtml(nombreDe(c.assigned_judge_id))}</span>` : '<span class="torneo-chapa torneo-chapa-neutra">Resuelta</span>'}
        </div>
        <p class="torneo-ticket-quien"><strong>${escapeHtml(nombreDe(c.created_by))}</strong>${c.detalle ? `: «${escapeHtml(c.detalle)}»` : ''}</p>
        ${c.nota ? `<p class="subtext torneo-ticket-nota">${escapeHtml(c.nota)}</p>` : ''}
        ${acciones ? `<div class="torneo-ticket-acciones">${acciones}</div>` : ''}
        <div data-chat-llamada="${c.id}"></div>
      </article>`
  }
  const grupo = (titulo, lista) => (lista.length ? `<p class="torneo-ticket-grupo">${titulo} · ${lista.length}</p>${lista.map(ticket).join('')}` : '')
  const filasDisputas = disputadas
    .map((m) => `<p class="torneo-disputa">Mesa ${m.table_number} en <strong>disputa</strong>: ${escapeHtml(nombreDe(m.player_a_id))} contra ${escapeHtml(nombreDe(m.player_b_id))} <button type="button" class="link-btn" data-ver-mesa="${escapeHtml(m.id)}">Ver la mesa</button></p>`)
    .join('')
  const html =
    (grupo('Sin atender', abiertas) + grupo('Atendiendo', atendiendo) + filasDisputas || '<p class="subtext">Sin tickets ni disputas pendientes.</p>') +
    (resueltas.length ? `<details class="torneo-ticket-resueltas"><summary>Resueltas · ${resueltas.length}</summary>${resueltas.map(ticket).join('')}</details>` : '')

  // Solo se repinta si cambia algo (1441): antes se rehacía en cada recarga y
  // cerraba los chats que el juez tenía abiertos.
  const resueltasAbiertas = $('colaContenido').querySelector('.torneo-ticket-resueltas')?.open
  if (pintarSiCambia($('colaContenido'), html)) {
    if (resueltasAbiertas) $('colaContenido').querySelector('.torneo-ticket-resueltas')?.setAttribute('open', '')
    for (const c of llamadas) {
      const marcador = document.querySelector(`[data-chat-llamada="${c.id}"]`)
      if (marcador && c.status !== 'resolved') {
        montarChat(marcador, { tabla: 'judge_messages', columna: 'judge_call_id', id: c.id, titulo: 'Conversación', cerrado: false, desplegado: c.status === 'in_progress' && c.assigned_judge_id === yo() })
      }
    }
    $('colaContenido').querySelectorAll('[data-atender]').forEach((b) => b.addEventListener('click', () => atender(b.dataset.atender)))
    $('colaContenido').querySelectorAll('[data-resolver-llamada]').forEach((b) => b.addEventListener('click', () => resolverLlamada(b.dataset.resolverLlamada)))
  } else {
    for (const m of document.querySelectorAll('[data-chat-llamada]')) void m.refrescarMensajes?.()
  }
  pintarMesasJuez()
}

// La espera de los tickets corre sola, sin repintar nada más.
if (typeof document !== 'undefined') {
  setInterval(() => {
    for (const e of document.querySelectorAll('[data-espera]')) e.textContent = espera(e.dataset.espera)
  }, 1000)
  document.addEventListener('click', (e) => {
    const b = e.target.closest?.('[data-ver-mesa]')
    // En el mapa, tocar la mesa abierta la cierra; desde un ticket, siempre abre.
    if (b) abrirMesaJuez(b.hasAttribute('data-alternar') && b.dataset.verMesa === mesaJuezAbierta ? null : b.dataset.verMesa)
  })
}

// ── Las mesas de la ronda, para el juez (1441) ──
//
// El mapa con el estado de cada mesa (sin check-in, jugando, por confirmar,
// disputa, terminada) y, al tocar una, la mesa abierta: sus dos jugadores, el
// ticket si lo hay y SU CHAT, en el que el juez puede escribir (la base ya se
// lo dejaba, faltaba la pantalla; Ibai: «que como juez puedas hablar en el chat
// de la mesa»).
let mesaJuezAbierta = null
const TERMINADAS = new Set(['finished', 'bye', 'forfeit_a', 'forfeit_b', 'forfeit_both'])
export function estadoParaJuez(m, cierreCheckin, ahora = Date.now()) {
  if (TERMINADAS.has(m.status)) return ['terminada', 'Terminada']
  if (m.status === 'disputed') return ['disputa', 'Disputa']
  if (m.status === 'awaiting_confirmation') return ['confirmar', 'Por confirmar']
  if (m.status === 'active' && (!m.check_in_a_at || !m.check_in_b_at)) return ['checkin', ahora < cierreCheckin ? 'Falta check-in' : 'Sin check-in']
  if (m.status === 'pending') return ['espera', 'Sin empezar']
  return ['jugando', 'Jugando']
}

function pintarMesasJuez() {
  const caja = $('torneoMesasJuezCaja')
  if (!caja) return
  const soyJuez = mando() || ctx.esJuez
  const mesas = rondaViva ? Object.values(mesasPorId).filter((m) => m.round_id === rondaViva.id).sort((a, b) => a.table_number - b.table_number) : []
  $('torneoJuezSinMesas')?.classList.toggle('hidden', !soyJuez || mesas.length > 0)
  if (!soyJuez || !mesas.length) {
    caja.classList.add('hidden')
    return
  }
  caja.classList.remove('hidden')
  const cierre = cierreDeCheckin(rondaViva, ctx.torneo.checkin_minutes)
  const conTicket = new Set(llamadas.filter((c) => c.status !== 'resolved').map((c) => c.match_id))
  const html = `<div class="torneo-juez-mesas">${mesas
    .map((m) => {
      const [clase, texto] = estadoParaJuez(m, cierre)
      return `<button type="button" class="torneo-juez-mesa torneo-juez-${clase} ${m.id === mesaJuezAbierta ? 'abierta' : ''}" data-ver-mesa="${escapeHtml(m.id)}" data-alternar>
        <b>${m.table_number}</b>
        <span class="torneo-juez-mesa-quien">${escapeHtml(nombreDe(m.player_a_id))} · ${escapeHtml(m.player_b_id ? nombreDe(m.player_b_id) : 'bye')}</span>
        <span class="torneo-juez-mesa-estado">${escapeHtml(texto)}${conTicket.has(m.id) ? ' · ticket' : ''}</span>
      </button>`
    })
    .join('')}</div>`
  pintarSiCambia($('mesasJuezContenido'), html)
  if (mesaJuezAbierta && !mesasPorId[mesaJuezAbierta]) abrirMesaJuez(null)
  else if (mesaJuezAbierta) void $('chatMesaJuez')?.refrescarMensajes?.()
}

function abrirMesaJuez(id) {
  const caja = $('mesaJuezAbierta')
  if (!caja) return
  // Desde un ticket o una disputa fuera del Modo juez (1447): se entra en él.
  if (id && caja.closest('.torneo-panel')?.classList.contains('hidden')) $('btnModoJuez')?.click()
  mesaJuezAbierta = id || null
  const m = mesaJuezAbierta ? mesasPorId[mesaJuezAbierta] : null
  for (const b of document.querySelectorAll('.torneo-juez-mesa')) b.classList.toggle('abierta', b.dataset.verMesa === mesaJuezAbierta)
  // 1451: el chat vive en su columna; en el móvil, la consola lo saca en una hoja.
  $('torneoJuezConsola')?.classList.toggle('con-chat', Boolean(m))
  document.querySelector('#torneoJuezChatCaja .torneo-juez-chat-vacio')?.classList.toggle('hidden', Boolean(m))
  if (!m) {
    caja.classList.add('hidden')
    caja.innerHTML = ''
    return
  }
  caja.classList.remove('hidden')
  caja.innerHTML = `
    <div class="torneo-juez-mesa-cab">
      <h4>Mesa ${m.table_number} · ${escapeHtml(nombreDe(m.player_a_id))} contra ${escapeHtml(m.player_b_id ? nombreDe(m.player_b_id) : 'nadie')}</h4>
      <button type="button" class="torneo-lista-cerrar" data-cerrar-mesa aria-label="Cerrar la mesa">${icons.x(16)}</button>
    </div>
    <div id="chatMesaJuez"></div>
    <p class="subtext">Para dar el resultado o corregirlo, ve a la mesa en <button type="button" class="link-btn" data-ir-mesas>Mesas</button>.</p>`
  caja.querySelector('[data-cerrar-mesa]').addEventListener('click', () => abrirMesaJuez(null))
  caja.querySelector('[data-ir-mesas]').addEventListener('click', () => document.querySelector('#torneoPestanas [data-pestana="rondas"]')?.click())
  montarChat($('chatMesaJuez'), { tabla: 'match_messages', columna: 'match_id', id: m.id, titulo: 'Chat de la mesa (escribes como juez)', cerrado: false, abierto: true })
  if (!window.matchMedia?.('(max-width: 900px)').matches) caja.scrollIntoView({ block: 'nearest', behavior: 'smooth' })
}

// Atender bajo candado (SPEC §10.2): el filtro por estado hace que si
// dos jueces pulsan a la vez, solo el primero cambie la fila.
async function atender(llamadaId) {
  const { data } = await supabase
    .from('judge_calls')
    .update({ status: 'in_progress', assigned_judge_id: yo() })
    .eq('id', llamadaId)
    .eq('status', 'open')
    .select('id')
  if (!data || !data.length) {
    showToast('Otro juez se ha adelantado con esa llamada.', 'error')
  }
  await recargarJueces()
}

async function resolverLlamada(llamadaId) {
  const llamada = llamadas.find((c) => c.id === llamadaId)
  // La nota de cómo se resolvió (1441): una línea, en el propio ticket.
  const art = document.querySelector(`[data-ticket="${llamadaId}"]`)
  const caja = art?.querySelector('.torneo-ticket-resolver')
  if (art && !caja) {
    art.querySelector('.torneo-ticket-acciones')?.insertAdjacentHTML('beforebegin', `
      <form class="torneo-ticket-resolver">
        <input type="text" maxlength="300" placeholder="Cómo se ha resuelto (opcional)" aria-label="Cómo se ha resuelto">
        <button type="submit" class="btn-primary">Marcar resuelta</button>
      </form>`)
    const form = art.querySelector('.torneo-ticket-resolver')
    form.addEventListener('submit', (e) => {
      e.preventDefault()
      void cerrarLlamada(llamada, form.querySelector('input').value.trim())
    })
    form.querySelector('input').focus()
    return
  }
  await cerrarLlamada(llamada, caja?.querySelector('input')?.value.trim() || '')
}

async function cerrarLlamada(llamada, nota) {
  if (!llamada) return
  const cambios = { status: 'resolved', resolved_at: new Date().toISOString(), assigned_judge_id: llamada.assigned_judge_id || yo() }
  let { error } = await supabase.from('judge_calls').update(nota ? { ...cambios, nota } : cambios).eq('id', llamada.id)
  if (error && nota && /nota|column|42703|PGRST204/i.test(`${error.code} ${error.message}`)) {
    ;({ error } = await supabase.from('judge_calls').update(cambios).eq('id', llamada.id))
  }
  if (error) {
    showToast('No se ha podido resolver: ' + error.message, 'error')
    return
  }
  showToast('Llamada resuelta: el chat queda como registro.', 'success')
  await recargarJueces()
}

// ── Solicitudes de juez ──

function pintarSolicitudes() {
  const caja = $('torneoJuecesCaja')
  // El escaparate (tanda 229) no ve nada de jueces: quien mira sin
  // cuenta no puede solicitar serlo ni le incumbe quién lo es.
  if (!yo()) {
    caja.classList.add('hidden')
    return
  }
  const soyOrganizador = ctx.torneo.admin_id === yo()
  const pendientes = solicitudes.filter((s) => s.status === 'pending')
  const aprobados = solicitudes.filter((s) => s.status === 'approved')

  let propio = ''
  if (!soyOrganizador) {
    if (!miSolicitud) {
      propio = '<button class="btn-secondary" id="btnSolicitarJuez">Solicitar ser juez</button>'
    } else if (miSolicitud.status === 'pending') {
      propio = '<p class="subtext">Solicitud enviada: pendiente del organizador.</p>'
    } else if (miSolicitud.status === 'approved') {
      propio = '<p>Eres <strong>juez</strong> de este torneo: la cola de llamadas es tuya también.</p>'
    } else {
      propio = '<p class="subtext">Tu solicitud fue rechazada.</p>'
    }
  }

  let gestion = ''
  if (mando()) {
    const filas = pendientes
      .map(
        (s) => `
        <div class="torneo-solicitud-juez">
          <span><strong>${escapeHtml(nombreDe(s.user_id))}</strong> quiere ser juez</span>
          <span>
            <button class="btn-secondary" data-decidir-juez="${s.id}" data-decision="approved">Aprobar</button>
            <button class="btn-secondary" data-decidir-juez="${s.id}" data-decision="rejected">Rechazar</button>
          </span>
        </div>`
      )
      .join('')
    const lista = aprobados.length
      ? `<p class="subtext">Jueces del torneo: ${aprobados.map((s) => escapeHtml(nombreDe(s.user_id))).join(', ')}.</p>`
      : ''
    gestion = filas + lista
  }

  if (!propio && !gestion) {
    caja.classList.add('hidden')
    return
  }
  caja.classList.remove('hidden')
  if (!pintarSiCambia($('juecesContenido'), propio + gestion)) return

  if ($('btnSolicitarJuez')) $('btnSolicitarJuez').addEventListener('click', solicitarJuez)
  document.querySelectorAll('[data-decidir-juez]').forEach((b) =>
    b.addEventListener('click', () => decidirJuez(b.dataset.decidirJuez, b.dataset.decision))
  )
}

async function solicitarJuez() {
  const { error } = await supabase.from('judge_applications').insert({
    tournament_id: ctx.torneo.id,
    user_id: yo(),
    status: 'pending',
  })
  if (error) {
    showToast('No se ha podido solicitar: ' + error.message, 'error')
    return
  }
  showToast('Solicitud enviada al organizador.', 'success')
  // Ficha ENTERA y no solo esta caja: desde la tanda 229 las solicitudes
  // las carga torneo.js (para no pedirlas dos veces), así que un
  // recargarJueces() a secas repintaría la lista de antes. Y aprobar a
  // un juez cambia además lo que esa persona puede ver.
  await ctx.recargarFicha()
}

async function decidirJuez(solicitudId, decision) {
  await supabase
    .from('judge_applications')
    .update({ status: decision, decided_at: new Date().toISOString(), decided_by: yo() })
    .eq('id', solicitudId)
  showToast(decision === 'approved' ? 'Juez aprobado.' : 'Solicitud rechazada.', 'success')
  await ctx.recargarFicha()
}

// ── Arranque ──

// Las tres cifras de arriba de Jueces (1345): lo que espera, de un vistazo,
// antes de bajar a cada caja. Cada una lleva a la suya.
function pintarCifrasJuez() {
  const caja = $('torneoJuezCifras')
  if (!caja) return
  const soyJuez = mando() || ctx.esJuez
  caja.classList.toggle('hidden', !soyJuez || ctx.torneo.status !== 'in_progress')
  if (!soyJuez) return
  const cifra = (n, texto, destino) =>
    `<a class="torneo-juez-cifra${n ? ' hay' : ''}" href="#${destino}"><b>${n}</b><span>${texto}</span></a>`
  const abiertas = llamadas.filter((c) => c.status === 'open').length
  const html = cifra(faltanCheckin.length, 'sin check-in', 'torneoSinCheckinCaja') + cifra(abiertas, abiertas === 1 ? 'llamada' : 'llamadas', 'torneoColaCaja') + cifra(disputadas.length, disputadas.length === 1 ? 'disputa' : 'disputas', 'torneoColaCaja')
  if (caja.innerHTML !== html) caja.innerHTML = html
}

function pintarJueces() {
  pintarCifrasJuez()
  pintarSinCheckin()
  pintarSolicitudes()
  pintarCola()
  pintarDecklistsJuez()
  pintarVistasJuez()
  pintarMiPartidaExtra()
  ctx.alRepintar?.()
}

async function recargarJueces() {
  await cargar()
  pintarJueces()
}

export async function montarJueces(contexto) {
  ctx = contexto
  await cargar()
  pintarJueces()
}
