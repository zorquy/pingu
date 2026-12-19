// El ciclo de ronda de un torneo (SPEC §6 de TrainerArena, portado):
// generar pareos, iniciar, check-in, reportes con confirmación del rival,
// resolución a mano del organizador y cierre. Sin colas ni WebSockets:
// los relojes automáticos llegan con la función programada (tanda 206) y
// el refresco es por sondeo — decisiones fijadas en CLAUDE.md.
//
// torneo.js monta este módulo con montarCiclo(ctx) en cada recarga.
import { faltaLaRpc, avisoDeMigracion, puedeLlevar, colorDeNombre, premiosDeTorneo, quienSeLleva } from './comun.js'
import { supabase } from '../supabase.js'
import { pintarSiCambia } from './pintar.js'
import { escapeHtml } from '../app.js'
import { showToast } from '../toast.js'
import { icons } from '../icons.js'
import { caraHtml, formaHtml, movimientoHtml, faltaPara } from './caras.js'
import { avatarStyle } from '../avatar.js'
import {
  activePlayersForRound,
  pairRound1,
  pairSwissRound,
  pairKey,
  ManualPairingRequired,
  computeStandings,
  reconcileReports,
  resolutionWinnerSide,
  serieBo3,
  juegoAbierto,
  seedTopCut,
  advanceTopCut,
} from './motor.js'
import { pintarDecklistVisual, chapaArquetipoHtml, rellenarChapasArquetipo } from './cartas-decklist.js'
import { arquetipoDeMazo } from './arquetipos.js'
import { botonesExportarHtml, engancharExportar } from './decklist-export.js'
import { TERMINALES, progresoDeMesas, mesasQueFaltan, fraseDeMesas } from './mesas.js'
import { celebrarRonda, celebrarFinal, yaCelebrada, entrarEnRonda, MINUTOS_DE_ENTRADA } from './celebrar.js'
import { apuntarEnTablon } from './tablon.js'
import { misJornadas, listaAnterior, enviarListaJornada, cargarJornadas, quienesJuegan, jornadaCerrada, jornadaEmpezada, publicarListasJornada, cerrarJornada, esRondaSaltada, rondasPorJornada, numJornadas, jornadaDeRonda, rondaEnJornada, nombreDeRondaDeLiga, entreJornadas, proximaJornada } from './jornadas.js'
import { cuandoLaCita, snapshotDeJornada, hastaDondeSeJugo, textoDeCancelado } from './rondas-jornada.js'
import { guardarListaEnMisMazos, enlaceParaEntrar } from '../guardar-lista.js'
import { enlaceConstructor } from '../meta/nucleo.js'
import { agruparMeta, metaHtml, ordenFinal } from './meta-torneo.js'
import { cifrasDeArquetipo } from './meta-cruces.js'
import { adjuntarATorneo, quitarDeTorneo, repeticionesDePartidas, misRepeticiones, guardar as guardarRepeticion, adjuntarDeMesa, quitarDeMesa } from '../repeticiones/datos.js'
import { ICONOS_REPETICION } from '../repeticiones/iconos.js'

let ctx = null // { torneo, session, perfil, inscripciones, recargarFicha }
let rondas = []
let partidas = []
let reportes = []
let resultados = []
let historial = []
let reloj = null
// El tictac del reloj, a mano (1343): «Tu partida» se repinta entera y su
// anillo nace en «–:––»; se llama al momento para no esperar al segundo.
let tictacYa = null
// Qué mesas se ven en Mesas (1344; 1450 por estado): todas, jugando, en
// disputa o cerradas. Y lo que se busca: «¿dónde juega rubengp?».
let filtroMesas = 'todas'
let mesasBusca = ''

// Los filtros salen con más de cuatro mesas: con menos, se ven todas de un
// vistazo. Por estado solo con la ronda en juego (en una cerrada todas lo
// están); el buscador, siempre.
function filtroDeMesasHtml(ronda) {
  const mesas = partidas.filter((m) => m.round_id === ronda.id)
  if (mesas.length <= 4) return ''
  const cuenta = { jugando: 0, disputa: 0, cerrada: 0, espera: 0 }
  for (const m of mesas) cuenta[estadoDeMesa(m)]++
  const opcion = (id, texto, n) => `<button type="button" class="seg-btn${filtroMesas === id ? ' activa' : ''}" data-filtro-mesas="${id}">${texto}${n != null ? ` · ${n}` : ''}</button>`
  const seg =
    ronda.status === 'active'
      ? `<div class="seg torneo-mesas-filtro" role="group" aria-label="Qué mesas ver">${opcion('todas', 'Todas', mesas.length)}${opcion('jugando', 'Jugando', cuenta.jugando + cuenta.espera)}${cuenta.disputa || filtroMesas === 'disputa' ? opcion('disputa', 'Disputa', cuenta.disputa) : ''}${opcion('cerradas', 'Cerradas', cuenta.cerrada)}</div>`
      : ''
  return `${seg}<label class="torneo-mesas-buscar"><span class="sr-only">Busca un jugador</span>${icons.search?.(16) || ''}<input type="search" id="torneoMesasBuscar" placeholder="Busca un jugador" autocomplete="off" enterkeyhint="search"></label>`
}

// Filtra a mano, sin repintar (1450): el buscador se queda con su foco y
// lo que lleva escrito, y el filtro por estado se suma a la búsqueda.
function filtrarMesas() {
  const caja = $('mesasContenido')
  if (!caja) return
  const q = mesasBusca.trim().toLowerCase()
  const pasaEstado = (e) =>
    filtroMesas === 'todas' ||
    (filtroMesas === 'jugando' && (e === 'jugando' || e === 'espera')) ||
    (filtroMesas === 'disputa' && e === 'disputa') ||
    (filtroMesas === 'cerradas' && e === 'cerrada')
  let vistas = 0
  caja.querySelectorAll('.torneo-mesa[data-estado]').forEach((el) => {
    const pasa = pasaEstado(el.dataset.estado) && (!q || (el.dataset.nombres || '').includes(q))
    el.classList.toggle('hidden', !pasa)
    if (pasa) vistas++
  })
  const nada = $('torneoMesasNada')
  if (nada) {
    nada.textContent = q ? `Nadie se llama «${mesasBusca.trim()}» en esta ronda.` : 'Ninguna mesa así ahora mismo.'
    nada.classList.toggle('hidden', vistas > 0)
  }
}
let rondaVista = null // qué ronda se está mirando en «Mesas» (null = la viva)
// Los arquetipos (tanda 230): userId → {id, nombre, iconos, curado}.
// Se deducen de las decklists que la base nos deja leer, así que existen
// exactamente cuando pueden verse las listas — ni antes, ni por otro
// camino.
let arquetipos = new Map()
let catalogoArquetipos = null // el catálogo curado, una vez por página
// Las repeticiones adjuntas a las mesas (tanda 496): { match_id, user_id,
// replay_id }. Las que la base deja ver: las de tus mesas, o todas si
// llevas o arbitras el torneo.
let repeticionesMesas = []
// Los premios ya dados (tanda 516): userId → fecha. null = la tabla aún no
// existe (falta la migración) y no se sabe; undefined = sin pedir todavía.
let entregasPremios

const $ = (id) => document.getElementById(id)
// Quién mira. Puede ser NULL: desde la tanda 229 la ficha se abre
// también sin cuenta (modo escaparate). Sin identidad no hay «tu
// partida» ni reportes — solo mesas, rondas y clasificación.
const miId = () => ctx.session?.user?.id ?? null
// Quién LLEVA este torneo: el equipo, o quien lo creó (tanda 296).
const mando = () => puedeLlevar(ctx.perfil, ctx.torneo, miId(), ctx.esJuez)
// Quien lleva el torneo SIN contar a los jueces (970): un juez resuelve una
// mesa VIVA por su función de la 394, que vale con y sin la migración 970.
const organiza = () => puedeLlevar(ctx.perfil, ctx.torneo, miId(), false)

const ahora = () => new Date().toISOString()

function nombreDe(userId) {
  const i = ctx.inscripciones.find((x) => x.user_id === userId)
  return i?.perfil?.username || 'Alguien'
}

// La cara de un jugador del torneo (1347), con su foto o su inicial.
function caraDe(userId, tam = '') {
  const perfil = ctx.inscripciones.find((x) => x.user_id === userId)?.perfil || null
  return caraHtml(perfil, nombreDe(userId), tam)
}

// Sus últimos resultados (1347), del más viejo al más nuevo: V, D, E o B.
function formaDe(userId, cuantos = 5) {
  return partidas
    .filter((m) => TERMINALES.has(m.status) && (m.player_a_id === userId || m.player_b_id === userId))
    .sort((a, b) => (numeroDeRonda(a.round_id) || 0) - (numeroDeRonda(b.round_id) || 0))
    .slice(-cuantos)
    .map((m) => {
      const t = resultadoParaJugadorEn(m, userId).texto
      return t === 'Bye' ? 'B' : t
    })
}

// El puesto de cada uno ANTES de la última jornada (liga) o la última ronda
// (1347), para la flecha de la clasificación. Null si no hay un antes.
function puestosAntes() {
  const cerradas = rondas.filter((r) => r.status === 'finished' && r.phase !== 'top_cut')
  const ultima = cerradas[cerradas.length - 1]
  if (!ultima) return null
  const hasta = esLiga() ? (jornadaDeRonda(ctx.torneo, ultima.round_number) - 1) * rondasPorJornada(ctx.torneo) : ultima.round_number - 1
  if (hasta < 1) return null
  const snapshot = montarSnapshot(hasta + 1)
  snapshot.matches = snapshot.matches.filter((m) => m.roundNumber && m.roundNumber <= hasta)
  return new Map(computeStandings(snapshot).map((e, i) => [e.playerId, i + 1]))
}

function numeroDeRonda(roundId) {
  return rondas.find((r) => r.id === roundId)?.round_number ?? null
}

function resultadoDe(matchId) {
  return resultados.find((r) => r.match_id === matchId) || null
}

// El desenlace de una mesa terminal, con el resultado ya resuelto.
function outcomeDe(m) {
  if (m.status === 'finished') return resultadoDe(m.id)?.result || 'draw'
  if (m.status === 'bye') return 'bye'
  return m.status
}

// ── Cargar el estado del ciclo ──

// La ficha en UNA consulta (1438): `torneo_ciclo` trae rondas, mesas,
// resultados, los reportes que puedes ver y las bajas. Hasta que se ejecute su
// migración la función no existe y se sigue por las consultas de siempre.
// `cicloPorRpc`: null = aún no se sabe, false = falta la migración.
let cicloPorRpc = null
export const hayCanal = () => cicloPorRpc === true

async function cargarCiclo() {
  if (cicloPorRpc !== false) {
    const { data, error } = await supabase.rpc('torneo_ciclo', { p_torneo: ctx.torneo.id })
    if (!error && data && Array.isArray(data.rondas)) {
      cicloPorRpc = true
      rondas = data.rondas
      partidas = data.mesas || []
      resultados = data.resultados || []
      reportes = data.reportes || []
      aplicarBajas(data.bajas || [])
      const idsPartidas = partidas.map((m) => m.id)
      repeticionesMesas = idsPartidas.length ? (await repeticionesDePartidas(idsPartidas)) || [] : []
      await despuesDeCargar()
      return
    }
    if (faltaLaRpc(error)) cicloPorRpc = false
  }
  await cargarPorConsultas()
  await despuesDeCargar()
}

// Las bajas que trae `torneo_ciclo`, sobre los mismos objetos de la ficha.
function aplicarBajas(bajas) {
  const porId = new Map(bajas.map((b) => [b.id, b]))
  for (const i of ctx.inscripciones) {
    const b = porId.get(i.id)
    if (!b) continue
    i.status = b.status
    i.dropped_at = b.dropped_at
    i.dropped_after_round_id = b.dropped_after_round_id
  }
}

async function cargarPorConsultas() {
  const { data: filas } = await supabase
    .from('rounds')
    .select('*')
    .eq('tournament_id', ctx.torneo.id)
    .order('round_number', { ascending: true })
  rondas = filas || []

  const idsRondas = rondas.map((r) => r.id)
  partidas = []
  reportes = []
  resultados = []
  if (idsRondas.length) {
    const { data: mesas } = await supabase.from('tournament_matches').select('*').in('round_id', idsRondas)
    partidas = mesas || []
  }
  const idsPartidas = partidas.map((m) => m.id)
  if (idsPartidas.length) {
    // Los RESULTADOS los necesita todo el mundo: son la clasificación y
    // el marcador de cada mesa, que es lo que viene a ver un espectador.
    //
    // Los REPORTES no. Son el paso intermedio —«fulano ya ha dicho lo
    // suyo, falta el rival»— y solo le sirven a quien juega esa mesa, al
    // organizador y a los jueces, que son quienes pueden hacer algo con
    // ellos. Con la sección ya pública, pedirlos en cada refresco para
    // todo el que mire era una consulta cada diez segundos por persona
    // para pintar algo que esa persona no ve (tanda 255).
    const mi = miId()
    const necesitaReportes = Boolean(
      mando() || ctx.esJuez || (mi && partidas.some((m) => m.player_a_id === mi || m.player_b_id === mi))
    )
    // Las repeticiones de las mesas: las de los jugadores (tanda 496) solo
    // las ve quien juega, lleva o arbitra; las DE MESA que añade un juez
    // (tanda 555), cualquiera, así que se piden para todo el mundo — la
    // base decide qué filas devuelve a cada uno.
    const [{ data: reps }, { data: ress }, adjuntas] = await Promise.all([
      necesitaReportes
        ? supabase.from('match_reports').select('*').in('match_id', idsPartidas)
        : Promise.resolve({ data: [] }),
      supabase.from('match_results').select('*').in('match_id', idsPartidas),
      repeticionesDePartidas(idsPartidas),
    ])
    reportes = reps || []
    resultados = ress || []
    repeticionesMesas = adjuntas || []
  } else {
    repeticionesMesas = []
  }
}

async function despuesDeCargar() {
  rondasCargadas = true
  // OJO: el historial de cruces (pairing_history) NO se pide aquí.
  // Solo lo usa el pareo suizo, que es un botón del organizador, y
  // pedirlo en cada refresco era una consulta cada diez segundos para
  // todo el que mirase la ficha. Se carga en cargarHistorial(), justo
  // antes de parear.

  // Y lo que se acaba de cargar se deja a mano del módulo de jueces,
  // que necesita las mismas rondas y las mismas mesas: montarJueces()
  // corre después de este, así que las lee de aquí en vez de volver a
  // pedirlas a la base. Dos consultas menos por refresco. Los reportes
  // también (tanda 394): la caja de «Sin check-in» de los jueces los
  // necesita para no señalar a quien ya ha reportado — y a ellos solo se
  // les cargan si son jueces u organizador, que es justo quien la ve.
  ctx.ciclo = { rondas, partidas, reportes }

  // Una vez por página y no en cada refresco: solo cambian cuando quien
  // lleva el torneo marca una, y entonces se vuelven a pedir.
  if (entregasPremios === undefined && ctx.torneo.status === 'finished' && premiosDeTorneo(ctx.torneo).length) await cargarEntregas()

  await cargarArquetipos()
  await conciliarPendientes()
}

// ── Los arquetipos de la mesa (tanda 230) ──
//
// Se deducen de las decklists LEGIBLES. Cuando no pueden verse las
// listas no se pide nada y el mapa se queda vacío: sin chapas, que es lo
// correcto — enseñar a qué juega alguien a mitad de un torneo de lista
// cerrada es regalarle la partida a su rival.
//
// Ojo con el coste: esto NO puede pedirse en cada refresco (la ficha se
// repinta sola cada pocos segundos). Las listas se sellan al empezar la
// ronda 1 y ya no cambian, así que se piden UNA vez y solo se vuelven a
// pedir si aparece alguien de quien no sabemos nada.
async function cargarArquetipos() {
  if (!puedenVerseLasListas()) {
    arquetipos = new Map()
    return
  }
  if (catalogoArquetipos === null) {
    const { data } = await supabase.from('tcg_archetypes').select('*').eq('activo', true)
    catalogoArquetipos = data || []
  }

  // Quien es juez u organizador ya tiene las listas cargadas por la
  // ficha: no se vuelven a pedir (ver el recorte de consultas de la 229).
  let listas = ctx.decklistsTorneo
  if (!listas) {
    const faltan = ctx.inscripciones.some((i) => i.status !== 'waitlisted' && !arquetipos.has(i.user_id))
    if (!faltan) return
    const { data } = await supabase
      .from('tournament_decklists')
      .select('user_id, parsed_cards')
      .eq('tournament_id', ctx.torneo.id)
    listas = data || []
  }

  const nuevo = new Map()
  for (const d of listas) {
    if (!d?.parsed_cards) continue
    nuevo.set(d.user_id, arquetipoDeMazo(d.parsed_cards, catalogoArquetipos))
  }
  arquetipos = nuevo
}

// La chapa de un jugador, si la hay. El «sin catalogar» solo se le marca
// a quien puede hacer algo al respecto: al organizador y a los jueces.
function chapaDe(userId) {
  const arq = arquetipos.get(userId)
  if (!arq) return ''
  return chapaArquetipoHtml(arq, { marcar: Boolean(mando() || ctx.esJuez) })
}

// El historial de cruces, bajo demanda. Sin él, pairSwissRound repetiría
// emparejamientos ya jugados: no es opcional, es que no hace falta hasta
// el momento de parear.
async function cargarHistorial() {
  const { data } = await supabase
    .from('pairing_history')
    .select('player_low_id, player_high_id')
    .eq('tournament_id', ctx.torneo.id)
  historial = data || []
}

// En una liga, quién juega la RONDA n: quien ha mandado su lista para la
// jornada de esa ronda (tanda 635; con varias rondas por jornada, la misma
// lista vale para todas, 849). NULL = no aplica (no es liga, no se ven las
// listas, o es una jornada en la que nadie mandó lista porque se jugó antes
// de que existieran — ahí juega quien jugaba, como siempre).
function juegaLaRonda(n) {
  const juegan = quienesJuegan(ctx.jornadas, jornadaDeRonda(ctx.torneo, n))
  return juegan && juegan.size ? juegan : null
}

// El snapshot inmutable que pide el motor (SPEC §5.1): jugadores con su
// baja y solo las partidas terminales, con el resultado resuelto.
function montarSnapshot(numeroRonda) {
  const juegan = juegaLaRonda(numeroRonda)
  return {
    pairingSeed: ctx.torneo.pairing_seed,
    currentRoundNumber: numeroRonda,
    players: ctx.inscripciones.map((i) => {
      // Quien no tiene lista para la jornada de ESTA ronda (tanda 635) va al motor
      // como retirado justo antes de ella: no se le sienta en esta y en
      // la siguiente vuelve si manda lista, porque cada snapshot se monta
      // para UNA ronda. El motor no se toca (es TrainerArena 1:1).
      if (juegan && i.status !== 'dropped' && !juegan.has(i.user_id)) {
        return { id: i.user_id, dropped: true, droppedAfterRoundNumber: numeroRonda - 1 }
      }
      return {
        id: i.user_id,
        dropped: i.status === 'dropped',
        droppedAfterRoundNumber: i.dropped_after_round_id ? numeroDeRonda(i.dropped_after_round_id) : null,
      }
    }),
    matches: partidas
      .filter((m) => TERMINALES.has(m.status))
      .map((m) => ({
        roundNumber: numeroDeRonda(m.round_id),
        tableNumber: m.table_number,
        playerAId: m.player_a_id,
        playerBId: m.player_b_id,
        outcome: outcomeDe(m),
        finishedAt: m.finished_at,
      })),
  }
}

function historialSet() {
  return new Set(historial.map((h) => `${h.player_low_id}:${h.player_high_id}`))
}

// La ronda viva (pending o active); las cerradas solo cuentan puntos.
function rondaActual() {
  return rondas.find((r) => r.status !== 'finished') || null
}

// Una jornada de liga SALTADA (tanda 833): una ronda suiza cerrada que no
// llegó a empezar. Se reconoce sin columna nueva —toda ronda jugada pasa
// por iniciarRonda, que le pone `started_at`— y jornadas.js usa la misma
// regla (`esRondaSaltada`) para «Tus jornadas». Aquí, que se tienen las
// mesas, se exige además que no tenga ninguna: una ronda vieja con mesas y
// sin `started_at` (los datos de demostración) se jugó.
const rondaSaltada = (r) => esRondaSaltada(r) && !partidas.some((m) => m.round_id === r.id)
const esLiga = () => ctx.torneo.format === 'league'
// Cómo se llama una ronda en los botones y avisos: en una liga, por su
// jornada (849: «ronda 2 de la jornada 3» si hay varias por jornada).
const nombreDeRonda = (n) => (esLiga() ? nombreDeRondaDeLiga(ctx.torneo, n) : `ronda ${n}`)
const conMayuscula = (t) => t.charAt(0).toUpperCase() + t.slice(1)

// ── Saltar una jornada de liga (tanda 833) ──
//
// La Liga FDN cerró su J1 el 9 de octubre y no la emparejó en PokeDoc: el
// panel solo sabe ofrecer «la siguiente ronda» (rondas.length + 1), así que
// seguía diciendo «Generar pareos de la jornada 1» y no había forma de
// llegar a la J2 ni a ninguna otra. Saltar crea la ronda de esa jornada YA
// CERRADA y sin mesas: así se conserva lo que todo lo demás da por hecho
// —ronda N = jornada N, en orden—, la jornada queda cerrada para las
// listas (la base mira si hay ronda) y nadie suma puntos en ella. Se
// deshace con «Deshacer», que borra esa ronda como cualquier otra.
async function saltarJornada() {
  if (rondaActual()) {
    showToast('Hay una jornada en marcha: ciérrala antes de saltar la siguiente.', 'error')
    return
  }
  const primera = rondas.length + 1
  if (!esLiga() || primera > ctx.torneo.swiss_rounds) return
  // Con varias rondas por jornada (849) se salta la jornada ENTERA, y solo
  // desde su principio: a media jornada, lo que toca es jugar la ronda que
  // queda o deshacer.
  if (rondaEnJornada(ctx.torneo, primera) !== 1) {
    showToast(`La jornada ${jornadaDeRonda(ctx.torneo, primera)} ya ha empezado: juega la ronda que queda o deshaz la anterior.`, 'error')
    return
  }
  const n = jornadaDeRonda(ctx.torneo, primera)
  const ultimaRonda = Math.min(primera + rondasPorJornada(ctx.torneo) - 1, ctx.torneo.swiss_rounds)
  const ultima = ultimaRonda >= ctx.torneo.swiss_rounds
  const aviso =
    `Vas a saltar la jornada ${n}: queda como «no se jugó», sin mesas y sin puntos para nadie, y ya no admite listas. ` +
    (ultima
      ? 'Es la última jornada, así que la liga pasa a su final.'
      : `El panel pasa a la jornada ${n + 1}. Puedes deshacerlo mientras no la emparejes.`)
  if (!window.confirm(aviso)) return

  const filas = []
  for (let r = primera; r <= ultimaRonda; r++) filas.push({ tournament_id: ctx.torneo.id, round_number: r, phase: 'swiss', status: 'finished', closed_at: ahora() })
  const { data: hechas, error } = await supabase.from('rounds').insert(filas).select('id')
  if (error || (hechas || []).length !== filas.length) {
    showToast(`No se ha podido saltar la jornada ${n}: ${error?.message || 'la base no la ha guardado'}`, 'error')
    return
  }
  // Saltar una jornada es que la liga ya va por el calendario: mismo paso
  // que da iniciarRonda con una jugada. Sin él, saltar la última dejaría la
  // liga sin camino adelante (el «Terminar» pide `in_progress`).
  if (['registration_open', 'registration_closed'].includes(ctx.torneo.status)) {
    await supabase.from('tournaments').update({ status: 'in_progress' }).eq('id', ctx.torneo.id)
    ctx.torneo.status = 'in_progress'
  }
  if (ultima) {
    // Lo mismo que hace cerrarRonda con la última suiza.
    await recargarCiclo()
    if (ctx.torneo.top_cut_size === 0) await terminarTorneo('Liga terminada: la clasificación de abajo es la final.')
    else await sembrarTopCut()
  } else {
    showToast(`Jornada ${n} saltada: no se jugó. Ya puedes emparejar la jornada ${n + 1}.`, 'success')
  }
  await ctx.recargarFicha()
}

// ── Generar pareos (SPEC §6.1) y aplicar el plan ──

async function crearMesa(rondaId, mesa, aId, bId, { bracket = null, conHistorial = true } = {}) {
  await supabase.from('tournament_matches').insert({
    round_id: rondaId,
    table_number: mesa,
    player_a_id: aId,
    player_b_id: bId,
    status: 'pending',
    is_bye: false,
    bracket_position: bracket,
  })
  // El histórico solo cuenta para el suizo (el cut cruza por siembra).
  // En el pareo manual el admin puede repetir un cruce a sabiendas: el
  // UNIQUE del histórico lo rechaza en silencio, porque ya consta.
  if (!conHistorial) return
  const [low, high] = aId < bId ? [aId, bId] : [bId, aId]
  await supabase.from('pairing_history').insert({
    tournament_id: ctx.torneo.id,
    player_low_id: low,
    player_high_id: high,
    round_id: rondaId,
  })
}

// El bye es terminal desde que nace: mesa cerrada y resultado apuntado.
async function crearBye(rondaId, mesa, jugadorId, { bracket = null } = {}) {
  const { data: fila } = await supabase
    .from('tournament_matches')
    .insert({
      round_id: rondaId,
      table_number: mesa,
      player_a_id: jugadorId,
      player_b_id: null,
      status: 'bye',
      is_bye: true,
      finished_at: ahora(),
      bracket_position: bracket,
    })
    .select('id')
    .single()
  if (fila) {
    await supabase.from('match_results').insert({ match_id: fila.id, result: 'bye', winner_id: jugadorId, resolved_by: null })
  }
}

// La inscripción en dos pasos (tanda 219): apuntarse no basta — hay que
// entregar la decklist Y confirmar la participación. Al generar la R1,
// quien no completó ambos queda retirado SIN ronda jugada (ni mesa ni
// bye: directamente no juega el torneo). Se hace aquí y no antes para
// que cualquier rezagado tenga hasta el último minuto.
// Si la columna del paso 2 aún no existe (migración pendiente), no se
// echa a nadie: sin regla anunciada no hay castigo.
async function retirarNoConfirmados() {
  // En persona con puerta (1453) lo que decide quién juega es la PUERTA: ya
  // se cerró antes de emparejar, y quien entró juega aunque no haya pulsado
  // «¡Estoy!» ni mandado lista (en una tienda, la lista la pide el juez).
  if (ctx.torneo.modalidad === 'presencial' && (ctx.torneo.inscripcion || 'pedir') !== 'libre') return []
  const activos = ctx.inscripciones.filter((i) => i.status === 'active')
  // La columna se busca en CUALQUIER inscripción (una fila recién
  // insertada por la app aún no la trae aunque la base ya la tenga).
  if (!activos.length || !ctx.inscripciones.some((i) => 'participation_confirmed_at' in i)) return []
  const { data: listas } = await supabase
    .from('tournament_decklists')
    .select('user_id')
    .eq('tournament_id', ctx.torneo.id)
  const conLista = new Set((listas || []).map((d) => d.user_id))
  const fuera = activos.filter((i) => !conLista.has(i.user_id) || !i.participation_confirmed_at)
  const retirados = []
  for (const i of fuera) {
    // El `.select('id')` no es de adorno: un UPDATE que la política
    // rechaza NO da error, devuelve CERO filas. Sin mirar cuántas
    // volvieron, aquí se daba por retirado a alguien que sigue activo en
    // la base — y la ronda se pareaba sin él. Divergir así es peor que
    // fallar: no se ve hasta que alguien pregunta por qué no juega.
    const { data, error } = await supabase
      .from('tournament_registrations')
      .update({ status: 'dropped', dropped_at: ahora(), dropped_after_round_id: null })
      .eq('id', i.id)
      .select('id')
    if (error || !data?.length) continue
    // El estado local se parchea a mano: el snapshot que se monta justo
    // después ya no debe sentarlos.
    i.status = 'dropped'
    retirados.push(i)
  }
  return retirados
}

// Quién sigue dentro, leído AHORA (1436). Se emparejaba con las
// inscripciones del último refresco de la pantalla de quien organiza, y la
// ficha no escuchaba las bajas: alguien se retiraba desde su móvil y salía
// emparejado en la ronda siguiente (Tardeo de Testeo, 25-11, Ibai: «si
// dropeas sigues saliendo en el emparejamiento»). Se parchean los MISMOS
// objetos de `ctx.inscripciones`, que son los de torneo.js, y se devuelve
// quién se ha ido desde lo que había en pantalla.
export async function refrescarBajas() {
  const { data, error } = await supabase
    .from('tournament_registrations')
    .select('id, status, dropped_at, dropped_after_round_id')
    .eq('tournament_id', ctx.torneo.id)
  if (error || !data) return null
  const porId = new Map(data.map((f) => [f.id, f]))
  const recien = []
  for (const i of ctx.inscripciones) {
    const fresca = porId.get(i.id)
    if (!fresca) continue
    if (fresca.status === 'dropped' && i.status !== 'dropped') recien.push(i)
    i.status = fresca.status
    i.dropped_at = fresca.dropped_at
    i.dropped_after_round_id = fresca.dropped_after_round_id
  }
  return recien
}

// El «⋯» de tu mesa (1436): retirarse se busca donde estás durante el
// torneo, no en Info. Lo hace torneo.js, que es quien tiene tu inscripción
// (evento `torneo:retirarme`, como `torneo:llamar-juez`).
function mesaMasHtml() {
  const yo = ctx.inscripciones.find((i) => i.user_id === miId())
  if (!yo || yo.status !== 'active') {
    return yo?.status === 'dropped' ? '<span class="torneo-chapa torneo-chapa-neutra torneo-mesa-retirado">Te has retirado</span>' : ''
  }
  return `<details class="torneo-mas torneo-mas-claro torneo-mimesa-mas">
      <summary class="torneo-mas-boton" aria-label="Más opciones de tu mesa">${icons.moreHorizontal(18)}</summary>
      <div class="torneo-mas-menu"><button type="button" data-retirarme>Retirarme del torneo</button></div>
    </details>`
}

// Una vez por mesa y página: si la base dice «pronto» (el reloj del móvil va
// adelantado), se vuelve a probar a los 20 s.
//
// QUIÉN la pide (1445, PINGU: «solo pasaba si recargabas la página»): antes,
// solo la ficha del que SÍ hizo check-in, y si tenía el móvil bloqueado nadie
// la pedía hasta el barredor del minuto. Ahora cualquier ficha abierta que
// pueda: los dos jugadores de la mesa y, para TODAS las mesas de la ronda,
// quien lleva o arbitra (suele tener el PC abierto). La regla la aplica la
// base, así que da igual quién llegue primero; los demás reciben «ya estaba».
const reclamadas = new Map()

// «Sin check-in» es checkin_minutes 0 (1609): entonces nadie lo hace, nadie
// lo espera y ninguna mesa cae por él (el barredor tampoco, desde la 1609).
export function pideCheckin(torneo = ctx.torneo) {
  return (Number(torneo?.checkin_minutes) || 0) > 0
}

function reclamarAusencia(ronda) {
  if (cicloPorRpc === false) return
  const yo = miId()
  if (!yo) return
  const arbitro = Boolean(mando() || ctx.esJuez)
  const pendientes = partidas.filter(
    (m) =>
      m.round_id === ronda.id &&
      m.status === 'active' &&
      !(m.check_in_a_at && m.check_in_b_at) &&
      (arbitro || m.player_a_id === yo || m.player_b_id === yo)
  )
  for (const m of pendientes) {
    const antes = reclamadas.get(m.id)
    if (antes && Date.now() - antes < 20000) continue
    reclamadas.set(m.id, Date.now())
    void supabase.rpc('torneos_reclamar_ausencia', { p_partida: m.id }).then(({ data, error }) => {
      if (faltaLaRpc(error)) {
        cicloPorRpc = false
        return
      }
      if (error || !String(data || '').startsWith('forfeit')) return
      // Lo cerrado llega también por el canal; esto es para no esperarlo.
      recargaTrasReclamar()
    })
  }
}

// Varias mesas cerradas de golpe (el organizador) son UNA recarga, no una por mesa.
let recargaReclamo = null
function recargaTrasReclamar() {
  clearTimeout(recargaReclamo)
  recargaReclamo = setTimeout(async () => {
    await cargarCiclo()
    pintarCiclo()
  }, 400)
}

// Delegado: la cabecera de la mesa se pinta por varios caminos (sin empezar,
// en juego, entre rondas) y no todos enganchan sus botones.
if (typeof document !== 'undefined') {
  document.addEventListener('click', (e) => {
    const b = e.target.closest?.('[data-retirarme]')
    if (!b) return
    b.closest('details')?.removeAttribute('open')
    document.dispatchEvent(new CustomEvent('torneo:retirarme'))
  })
}

// Tu mesa sin cerrar, para la ventana de la baja: «la ronda 2» y el rival.
export function miMesaViva() {
  const actual = rondaActual()
  if (!actual) return null
  const mia = partidas.find((m) => m.round_id === actual.id && (m.player_a_id === miId() || m.player_b_id === miId()))
  if (!mia || TERMINALES.has(mia.status) || mia.status === 'bye') return null
  const rival = mia.player_a_id === miId() ? mia.player_b_id : mia.player_a_id
  const n = actual.phase === 'top_cut' ? null : actual.round_number
  return { ronda: n ? nombreDeRonda(n) : 'esta ronda del top', rival: rival ? nombreDe(rival) : null }
}

async function generarPareos() {
  if (rondaActual()) {
    showToast('Ya hay una ronda en marcha: ciérrala antes de generar la siguiente.', 'error')
    return
  }
  const n = rondas.length + 1
  if (n > ctx.torneo.swiss_rounds) {
    showToast('Las suizas están completas. La siembra del top cut llega en la próxima tanda.', 'error')
    return
  }

  // La puerta (1453): en persona, emparejar la ronda 1 la cierra y quien no ha
  // entrado se queda fuera. Se avisa antes, con cuántos son.
  if (n === 1 && ctx.torneo.modalidad === 'presencial' && (ctx.torneo.inscripcion || 'pedir') !== 'libre') {
    const fuera = ctx.inscripciones.filter((i) => ['active', 'waitlisted'].includes(i.status) && !i.entrada_at)
    if (fuera.length && !window.confirm(`${fuera.length === 1 ? 'Hay 1 persona que no ha entrado' : `Hay ${fuera.length} personas que no han entrado`} por la puerta: se ${fuera.length === 1 ? 'queda' : 'quedan'} fuera del torneo. ¿Emparejar la ronda 1?`)) return
    const { error } = await supabase.rpc('torneos_cerrar_puerta', { p_torneo: ctx.torneo.id })
    if (error) {
      showToast(/does not exist|Could not find the function/i.test(error.message || '') ? 'Falta ejecutar la migración 1446 (supabase-migration-1446-torneos-en-persona.sql).' : `No se ha podido cerrar la puerta: ${error.message}`, 'error')
      return
    }
    // Ya fuera, y dicho una vez: que el aviso de bajas de abajo no los cuente
    // como «se ha retirado».
    for (const i of fuera) i.status = 'dropped'
    if (fuera.length) showToast(`Puerta cerrada: ${fuera.length === 1 ? '1 persona se queda fuera' : `${fuera.length} personas se quedan fuera`}.`, 'info')
  }

  // Las bajas, frescas (1436): sin esto, quien se retiró después del último
  // refresco de esta pantalla entraba en el emparejamiento.
  const recienIdos = await refrescarBajas()
  if (recienIdos === null) {
    showToast('No he podido comprobar quién sigue en el torneo. Vuelve a darle en un momento.', 'error')
    return
  }
  if (recienIdos.length) {
    showToast(`Se ha retirado ${recienIdos.map((i) => nombreDe(i.user_id)).join(', ')}: no entra en la ${nombreDeRonda(n)}.`, 'info')
  }

  // En una liga, quién juega esta jornada se lee AHORA y no del último
  // refresco: alguien puede haber mandado su lista hace cinco segundos
  // (tanda 635). Y la jornada tiene que estar CERRADA: emparejar con las
  // inscripciones abiertas dejaría fuera al que la manda después. Con
  // varias rondas por jornada (849) todo eso pasa en su PRIMERA ronda; las
  // demás se juegan con las mismas listas y la misma gente.
  const porJornadas = ctx.torneo.format === 'league' && Boolean(ctx.jornadas)
  const j = jornadaDeRonda(ctx.torneo, n)
  const abreJornada = rondaEnJornada(ctx.torneo, n) === 1
  let juegan = null
  if (porJornadas) {
    const laVeiaCerrada = jornadaCerrada(ctx.jornadas, j)
    const frescas = await cargarJornadas(ctx.torneo, { userId: ctx.session?.user?.id || null, todas: true })
    if (frescas) ctx.jornadas = frescas
    // Si la página la creía cerrada y ya no lo está, alguien la acaba de
    // reabrir a propósito (635): no se cierra por encima de esa decisión.
    if (abreJornada && laVeiaCerrada && !jornadaCerrada(ctx.jornadas, j)) {
      showToast(`Alguien ha reabierto la jornada ${j} hace un momento: no la emparejo. Si quieres cerrarla y emparejarla, vuelve a darle.`, 'error')
      pintarRondas()
      return
    }
    // Emparejar una jornada ES cerrarla (tanda 801): antes había que ir
    // abajo a «Cerrar inscripciones» y, tras la ronda 1, arriba no salía
    // ningún botón — la liga parecía terminada.
    if (!jornadaCerrada(ctx.jornadas, j)) {
      const error = await cerrarJornada(ctx.torneo.id, j, true)
      if (error) {
        showToast(`No se ha podido cerrar la jornada ${j}: ${error.message}`, 'error')
        return
      }
      ctx.jornadas.cerradas.add(j)
    }
    juegan = quienesJuegan(ctx.jornadas, j) || new Set()
    const activos = ctx.inscripciones.filter((i) => i.status === 'active')
    const sentables = activos.filter((i) => juegan.has(i.user_id)).length
    if (!juegan.size) {
      // Nadie ha mandado lista para ESTA jornada: es una liga que se juega
      // con la lista de siempre (o de antes de la 635). Juegan todos los
      // activos con su lista de la liga — lo mismo que hace montarSnapshot
      // con una jornada sin listas —, y no se deja la liga parada.
      juegan = null
      if (activos.length < 2) {
        showToast(`No hay con quién emparejar la ${nombreDeRonda(n)}: quedan menos de dos jugadores activos.`, 'error')
        return
      }
    } else if (sentables < 2) {
      showToast(
        `No hay con quién emparejar la ${nombreDeRonda(n)}: solo ${nombreDe([...juegan][0])} ha mandado su lista para la jornada ${j}. Que los demás la manden (puede ser la misma), o que la retire para jugar todos con la de la liga.`,
        'error'
      )
      return
    }
  }

  // Los dos pasos de la R1 no van en una liga por jornadas: ahí jugar ES
  // mandar la lista de la jornada, y quien no la manda no se retira.
  if (n === 1 && !porJornadas) {
    const fuera = await retirarNoConfirmados()
    if (fuera.length) {
      showToast(
        `Fuera de la R1 por no completar los dos pasos (decklist + confirmación): ${fuera
          .map((i) => nombreDe(i.user_id))
          .join(', ')}.`,
        'info'
      )
    }
    const sentables = ctx.inscripciones.filter((i) => i.status === 'active').length
    if (sentables < 2) {
      showToast('No quedan suficientes jugadores confirmados para parear la primera ronda.', 'error')
      await ctx.recargarFicha()
      return
    }
  }

  // En una liga, cada jornada se empareja de cero (971): su primera ronda al
  // azar y las demás por lo jugado EN ELLA (`snapshotDeJornada`). Fuera de
  // una liga, el suizo de siempre con el historial de cruces del torneo.
  const deJornada = esLiga() ? snapshotDeJornada(ctx.torneo, montarSnapshot(n), n) : null
  const snapshot = deJornada ? deJornada.snapshot : montarSnapshot(n)
  const k = deJornada ? deJornada.ronda : n
  // El historial solo se pide aquí, y solo si de verdad se va a usar:
  // la ronda 1 no tiene cruces previos que respetar.
  if (!deJornada && n > 1) await cargarHistorial()
  let plan
  let sinParear = []
  try {
    plan = k === 1 ? pairRound1(snapshot) : pairSwissRound({ snapshot, roundNumber: k, history: deJornada ? deJornada.historial : historialSet() })
  } catch (e) {
    if (!(e instanceof ManualPairingRequired)) throw e
    // Se aplican los parciales y el resto se parea a mano (SPEC §6.2).
    plan = { pairings: e.partialPairings, byePlayerId: e.byePlayerId }
    sinParear = e.unpairedPlayerIds
  }

  const { data: ronda, error } = await supabase
    .from('rounds')
    .insert({ tournament_id: ctx.torneo.id, round_number: n, phase: 'swiss', status: 'pending' })
    .select('id')
    .single()
  if (error || !ronda) {
    showToast('No se ha podido crear la ronda: ' + (error?.message || 'inténtalo otra vez'), 'error')
    return
  }

  for (const p of plan.pairings) await crearMesa(ronda.id, p.tableNumber, p.playerAId, p.playerBId)
  if (plan.byePlayerId) await crearBye(ronda.id, plan.pairings.length + 1, plan.byePlayerId)
  // La lista de esta jornada pasa a ser «la» lista de cada uno: la que
  // ven el rival, los jueces y el meta, con la regla de visibilidad de
  // siempre (tanda 635). Antes no, para no enseñar una lista futura.
  if (porJornadas && juegan && abreJornada) {
    const error = await publicarListasJornada(ctx.torneo.id, j)
    if (error) showToast(`Pareos hechos, pero las listas de la jornada ${j} no se han podido publicar: ${error.message}`, 'error')
  }

  // Un cruce repetido que nadie sabe que se repite sí sería un problema:
  // se canta, y con los nombres, porque es lo que el juez tiene que poder
  // explicarle a la mesa si alguien pregunta (tanda 290).
  const repes = plan.repetidos || []
  showToast(
    sinParear.length
      ? `Pareo incompleto: quedan ${sinParear.length} jugadores por sentar a mano.`
      : repes.length
        ? `${conMayuscula(nombreDeRonda(n))} pareada, pero ${repes.length === 1 ? 'una mesa repite cruce' : `${repes.length} mesas repiten cruce`}: ${repes
            .map((m) => `mesa ${m.tableNumber} (${nombreDe(m.playerAId)} vs ${nombreDe(m.playerBId)})`)
            .join(', ')}. No había forma de evitarlo sin dejar a nadie sin sentar.`
        : juegan
          ? `Pareos de la ${nombreDeRonda(n)} generados: juegan ${juegan.size} con su lista.`
          : porJornadas
            ? `Pareos de la ${nombreDeRonda(n)} generados: nadie mandó lista para la jornada ${j}, así que juegan todos con su lista de la liga.`
            : `Pareos de la ronda ${n} generados.`,
    sinParear.length || repes.length ? 'error' : 'success'
  )
  // La R1 puede haber retirado inscritos (los dos pasos): ficha entera,
  // que la caja de Inscritos también les cambie la cara sin esperar al
  // refresco de los 10 s.
  // En una liga también: la chapa de arriba deja de decir «Entre jornadas»
  // en cuanto la jornada tiene pareos (850), y eso vive en la ficha.
  if (n === 1 || esLiga()) {
    await ctx.recargarFicha()
    return
  }
  await recargarCiclo()
  pintarCiclo()
}

// ── Iniciar la ronda (SPEC §6.3) ──

async function iniciarRonda(ronda) {
  // Solo en el suizo: en el cut los eliminados no tienen mesa a posta.
  if (ronda.phase === 'swiss' && sinMesa(ronda).length) {
    showToast('Aún quedan jugadores sin mesa: complétalo en el pareo manual.', 'error')
    return
  }
  const empieza = ahora()
  const cierra =
    ronda.phase === 'swiss' ? new Date(Date.now() + ctx.torneo.round_time_minutes * 60000).toISOString() : null
  await supabase
    .from('rounds')
    .update({ status: 'active', started_at: empieza, ends_at: cierra })
    .eq('id', ronda.id)
  await supabase.from('tournament_matches').update({ status: 'active' }).eq('round_id', ronda.id).eq('status', 'pending')
  await supabase
    .from('tournaments')
    .update({ status: 'in_progress', current_round_id: ronda.id })
    .eq('id', ctx.torneo.id)
  ctx.torneo.status = 'in_progress'
  ctx.torneo.current_round_id = ronda.id

  // La R1 sella TODAS las decklists del torneo (SPEC §6.3): a partir de
  // aquí solo entran las tardías, que se sellan solas al guardarse.
  if (ronda.round_number === 1) {
    const { data: sinSellar } = await supabase
      .from('tournament_decklists')
      .select('id')
      .eq('tournament_id', ctx.torneo.id)
      .is('locked_at', null)
    for (const d of sinSellar || []) {
      await supabase.from('tournament_decklists').update({ locked_at: empieza }).eq('id', d.id)
    }
  }

  showToast(`${conMayuscula(ronda.phase === 'swiss' ? nombreDeRonda(ronda.round_number) : `ronda ${ronda.round_number}`)} en marcha. ${ctx.torneo.round_time_minutes} minutos.`, 'success')
  // Al tablón (878): la web apunta sola lo que acaba de pasar.
  const mesasDeLaRonda = partidas.filter((m) => m.round_id === ronda.id && m.player_a_id && m.player_b_id && m.status !== 'bye').length
  await apuntarEnTablon(ctx.torneo.id, `${conMayuscula(ronda.phase === 'swiss' ? nombreDeRonda(ronda.round_number) : `top cut, ronda ${ronda.round_number}`)} en marcha · pareos publicados${mesasDeLaRonda ? ` · ${mesasDeLaRonda} ${mesasDeLaRonda === 1 ? 'mesa' : 'mesas'}` : ''}${ronda.phase === 'swiss' ? ` · ${ctx.torneo.round_time_minutes} min` : ''}`)
  await ctx.recargarFicha()
}

// ── Cerrar la ronda (SPEC §6.8) ──

async function cerrarRonda(ronda) {
  const mesas = partidas.filter((m) => m.round_id === ronda.id)
  const vivas = mesas.filter((m) => !TERMINALES.has(m.status))
  if (vivas.length) {
    showToast(`Quedan ${vivas.length} mesas sin resultado: resuélvelas antes de cerrar.`, 'error')
    return
  }
  // En el cut no existe el empate (SPEC §6.8): alguien tiene que pasar.
  if (ronda.phase === 'top_cut' && mesas.some((m) => outcomeDe(m) === 'draw')) {
    showToast('En el top cut no puede haber empates: resuelve esa mesa con un ganador.', 'error')
    return
  }
  await supabase.from('rounds').update({ status: 'finished', closed_at: ahora() }).eq('id', ronda.id)
  // Al tablón (878), antes de lo que venga: el cierre es un hecho ya.
  const jugadas = mesas.filter((m) => m.player_a_id && m.player_b_id && m.status !== 'bye').length
  await apuntarEnTablon(ctx.torneo.id, `${conMayuscula(ronda.phase === 'swiss' ? nombreDeRonda(ronda.round_number) : `top cut, ronda ${ronda.round_number}`)} cerrada${jugadas ? ` · ${jugadas} ${jugadas === 1 ? 'mesa' : 'mesas'}` : ''}`)

  if (ronda.phase === 'top_cut') {
    await avanzarBracket(ronda)
  } else if (ronda.round_number >= ctx.torneo.swiss_rounds) {
    if (ctx.torneo.top_cut_size === 0) {
      await terminarTorneo('¡Torneo terminado! La clasificación de abajo es la final.')
    } else {
      await sembrarTopCut()
    }
  } else {
    showToast(`${conMayuscula(ronda.phase === 'swiss' ? nombreDeRonda(ronda.round_number) : `ronda ${ronda.round_number}`)} cerrada.`, 'success')
  }
  await ctx.recargarFicha()
}

// ── El podio se congela AQUÍ (tanda 388) ──
//
// Antes lo sellaba `sellarResultado()` en torneo.js, y solo cuando
// alguien CON MANDO volvía a abrir la ficha del torneo. Pero el
// organizador acaba el torneo desde la vista de rondas: si no vuelve a
// entrar en la ficha —y no tiene por qué—, el podio se quedaba sin
// congelar para siempre. Y de ahí cuelga media sección:
//
//   · El palmarés de los perfiles lee `podium`.
//   · El anuncio del resultado en el hilo del foro (desde la 217).
//   · Y desde la 387, el XP de los torneos: el barredor solo reparte
//     cuando el podio está sellado, porque es la única fuente de quién
//     quedó dónde. Sin sellar no reparte NADA, y el registro dice que
//     todo va bien.
//
// El podio es un hecho en el momento en que se cierra la última mesa, y
// justo aquí está calculado: `podioDelTorneo()` vive en este mismo
// módulo. Sellarlo al terminar quita la dependencia de que alguien pase
// por la página.
//
// `sellarResultado()` se queda como red: si esto falló (se cayó la red
// entre el update y el sello), la siguiente visita del organizador lo
// arregla. Lo que ya no hace es ser el ÚNICO camino.
async function terminarTorneo(mensaje) {
  await supabase.from('tournaments').update({ status: 'finished' }).eq('id', ctx.torneo.id)
  // El orden importa: `podioDelTorneo()` devuelve vacío si el torneo no
  // está en `finished`, así que el estado se pone en ctx ANTES de
  // preguntar por el podio.
  ctx.torneo.status = 'finished'

  const podio = podioDelTorneo()
  if (podio.length) {
    const cambios = { champion_id: podio[0], podium: podio }
    const { error } = await supabase.from('tournaments').update(cambios).eq('id', ctx.torneo.id)
    // Si no se puede sellar, el torneo YA está terminado y eso es lo que
    // importa: no se deshace nada ni se molesta a nadie con un error. La
    // ficha lo volverá a intentar.
    if (!error) Object.assign(ctx.torneo, cambios)
  }
  await apuntarEnTablon(ctx.torneo.id, podio.length ? `Torneo terminado · campeón: ${nombreDe(podio[0])}` : 'Torneo terminado')
  showToast(mensaje, 'success')
}

// ── Deshacer la última ronda (pedido de Ibai, 2026-09-02) ──
//
// Para cuando se generó la siguiente ronda sin querer o hay que
// corregir algo de la actual: borra la ronda ENTERA. Es UN solo DELETE
// a `rounds` — mesas, reportes, resultados, historial de cruces y
// chats de mesa cuelgan con `on delete cascade`, y `current_round_id`
// es `on delete set null`: la base lo limpia todo o no toca nada.
//
// Solo la ÚLTIMA ronda a propósito: quitar una del medio dejaría los
// pareos de las siguientes apoyados en resultados que ya no existen.
// Lo que NO deshace: los avisos ya enviados (push/correo de «tu ronda
// ha empezado») y los retirados de la R1 por los dos pasos, que siguen
// retirados — no se distinguen de quien se retiró él solo.
async function deshacerRonda() {
  const ultima = rondas[rondas.length - 1]
  if (!ultima) return
  const mesas = partidas.filter((m) => m.round_id === ultima.id)
  const conResultado = mesas.filter((m) => TERMINALES.has(m.status)).length
  const saltada = rondaSaltada(ultima)
  // Una jornada saltada con varias rondas (849) se recupera ENTERA: todas
  // sus rondas saltadas del final, de una vez.
  const jSaltada = saltada ? jornadaDeRonda(ctx.torneo, ultima.round_number) : null
  const aBorrar = saltada
    ? rondas.filter((r) => r.phase === 'swiss' && rondaSaltada(r) && jornadaDeRonda(ctx.torneo, r.round_number) === jSaltada)
    : [ultima]
  const nombre = ultima.phase === 'swiss' ? nombreDeRonda(ultima.round_number) : `ronda ${ultima.round_number}`
  const aviso = saltada
    ? `Vas a recuperar la jornada ${jSaltada}: deja de contar como «no se jugó» y vuelve a poder emparejarse.`
    : ultima.status === 'pending'
      ? `Vas a deshacer los pareos de la ${nombre}. Podrás volver a generarlos cuando quieras.`
      : `Vas a borrar la ${nombre} ENTERA: sus ${mesas.length} mesas${
          conResultado ? ` (${conResultado} con resultado)` : ''
        } y sus reportes se pierden y no se pueden recuperar. ¿Seguro?`
  if (!window.confirm(aviso)) return

  // El .select() no es un adorno: un DELETE que la RLS rechaza NO da
  // error — vuelve sin filas y sin tocar nada (aviso de CLAUDE.md).
  // Así se distingue «deshecho» de «la base no ha borrado nada».
  const { data, error } = await supabase.from('rounds').delete().in('id', aBorrar.map((r) => r.id)).select('id')
  if (error || (data || []).length !== aBorrar.length) {
    showToast('No se ha podido deshacer la ronda: ' + (error?.message || 'la base no la ha borrado'), 'error')
    if ((data || []).length) await ctx.recargarFicha()
    return
  }

  // Deshacer la R1 devuelve el torneo a «inscripciones cerradas», y si
  // la ronda llegó a iniciarse, des-sella las decklists (las selló
  // iniciarRonda; sin R1 en marcha la gente debe poder retocarlas).
  if (rondas.length === aBorrar.length) {
    if (ultima.started_at) {
      await supabase.from('tournament_decklists').update({ locked_at: null }).eq('tournament_id', ctx.torneo.id)
    }
    // Una liga vuelve a «inscripciones abiertas», que es como se lleva antes
    // de su primera jornada (tanda 635); un torneo de un día, a cerradas.
    const antes = esLiga() ? 'registration_open' : 'registration_closed'
    await supabase.from('tournaments').update({ status: antes }).eq('id', ctx.torneo.id)
    ctx.torneo.status = antes
  }
  showToast(
    saltada
      ? `Jornada ${jSaltada} recuperada: ya se puede emparejar.`
      : ultima.status === 'pending'
        ? `Pareos de la ${nombre} deshechos.`
        : `${conMayuscula(nombre)} borrada.`,
    'success'
  )
  await ctx.recargarFicha()
}

// ── Top cut: siembra al cerrar la última suiza y avance «fold» (SPEC §7) ──

async function crearRondaDeCut(pareos) {
  const { data: ronda, error } = await supabase
    .from('rounds')
    .insert({ tournament_id: ctx.torneo.id, round_number: rondas.length + 1, phase: 'top_cut', status: 'pending' })
    .select('id')
    .single()
  if (error || !ronda) {
    showToast('No se ha podido crear la ronda del cut: ' + (error?.message || 'inténtalo otra vez'), 'error')
    return
  }
  for (const p of pareos) {
    if (p.isBye) await crearBye(ronda.id, p.bracketPosition, p.playerAId, { bracket: p.bracketPosition })
    else await crearMesa(ronda.id, p.bracketPosition, p.playerAId, p.playerBId, { bracket: p.bracketPosition, conHistorial: false })
  }
}

async function sembrarTopCut() {
  // Ranking final sin los retirados; tamaño efectivo = mayor potencia
  // de 2 que quepa. Con menos de 2 vivos, el torneo acaba aquí. Las bajas,
  // leídas ahora (1436): el que se retiró tras la última suiza no entra.
  if ((await refrescarBajas()) === null) {
    showToast('No he podido comprobar quién sigue en el torneo. Vuelve a darle en un momento.', 'error')
    return
  }
  const clasificacion = computeStandings(montarSnapshot(rondas.length))
  const vivos = clasificacion.filter(
    (e) => ctx.inscripciones.find((i) => i.user_id === e.playerId)?.status === 'active'
  )
  const siembra = seedTopCut(vivos.map((e) => e.playerId), ctx.torneo.top_cut_size)
  if (!siembra) {
    await terminarTorneo('Sin jugadores suficientes para el cut: el torneo termina con las suizas.')
    return
  }
  await crearRondaDeCut(siembra)
  await apuntarEnTablon(ctx.torneo.id, `Suizas completas · top ${siembra.length * 2} sembrado, los cruces ya están en Rondas`)
  showToast(`Suizas completas: top ${siembra.length * 2} sembrado. Inicia la ronda cuando estén listos.`, 'success')
}

async function avanzarBracket(rondaCerrada) {
  const cerradas = partidas
    .filter((m) => m.round_id === rondaCerrada.id)
    .map((m) => ({
      bracketPosition: m.bracket_position,
      playerAId: m.player_a_id,
      playerBId: m.player_b_id,
      outcome: outcomeDe(m),
    }))
  const paso = advanceTopCut(cerradas)
  if (paso.finished) {
    await terminarTorneo(
      paso.championId ? `¡Torneo terminado! El campeón es ${nombreDe(paso.championId)}.` : '¡Torneo terminado!'
    )
    return
  }
  await crearRondaDeCut(paso.pairings)
  showToast('Bracket avanzado: siguiente ronda del cut lista.', 'success')
}

// El campeón se deduce, no se guarda: con top cut es quien deja la
// final cerrada (misma cuenta que advanceTopCut con K=1); en un torneo
// solo de suizas, el primero de la clasificación que no se retiró.
function campeonDelTorneo() {
  if (ctx.torneo.status !== 'finished' || !rondas.length) return null
  const ultima = rondas[rondas.length - 1]
  if (ultima.phase !== 'top_cut') {
    const tabla = computeStandings(montarSnapshot(rondas.length))
    const primero = tabla.find(
      (e) => ctx.inscripciones.find((i) => i.user_id === e.playerId)?.status === 'active'
    )
    return primero?.playerId ?? null
  }
  const cerradas = partidas
    .filter((m) => m.round_id === ultima.id)
    .map((m) => ({ bracketPosition: m.bracket_position, playerAId: m.player_a_id, playerBId: m.player_b_id, outcome: outcomeDe(m) }))
  const paso = advanceTopCut(cerradas)
  return paso.finished ? paso.championId : null
}

// ── Check-in y reportes (SPEC §6.4 y §6.5) ──

async function marcarListo(partida) {
  const soyA = partida.player_a_id === miId()
  const columna = soyA ? 'check_in_a_at' : 'check_in_b_at'
  if (partida[columna]) return
  // Por la RPC: con la sección abierta, `tournament_matches` es de
  // escritura solo-admin y un update directo del jugador no tocaría
  // nada — sin dar error. La RPC además solo deja escribir TU columna
  // de check-in, no el resto de la fila.
  const res = await supabase.rpc('torneos_checkin', { p_partida: partida.id })
  if (faltaLaRpc(res.error)) {
    // Antes aquí se hacía el update a pelo. No escribía nada —la tabla es
    // de admins— y encima no daba error: el jugador se quedaba sin
    // check-in creyendo que lo tenía (tanda 293).
    showToast(avisoDeMigracion('supabase-migration-torneos-publico.sql'), 'error')
    return
  }
  if (res.error) {
    showToast('No se ha podido marcar listo: ' + res.error.message, 'error')
    return
  }
  await recargarCiclo()
  pintarCiclo()
}

// ── El mejor de tres, partida a partida (tanda 291) ──
//
// De los reportes en crudo salen dos cosas: lo que he dicho YO de cada
// partida (aunque el rival no haya contestado) y lo que ya está
// CONFIRMADO por los dos. El resultado de la serie no se guarda: se
// deduce de lo confirmado, que es lo que hace que no pueda
// desincronizarse.
function juegosDeMesa(partida) {
  const suyos = reportes.filter((r) => r.match_id === partida.id)
  const nDe = (r) => r.game_number ?? 0
  const mios = {}
  for (const r of suyos) if (r.reporter_id === miId()) mios[nDe(r)] = r.result

  const confirmados = {}
  for (const n of [1, 2, 3]) {
    const a = suyos.find((r) => nDe(r) === n && r.reporter_id === partida.player_a_id)
    const b = suyos.find((r) => nDe(r) === n && r.reporter_id === partida.player_b_id)
    if (!a || !b) continue
    const casan = reconcileReports(a.result, b.result)
    if (casan) confirmados[n] = casan.result
  }
  return { mios, confirmados }
}

// Un resultado de partida, contado desde MI lado.
// Cómo fue una partida desde mi lado, en una palabra que vale como
// clase de CSS. Va aparte del texto a propósito: pintar la casilla de
// verde o rojo mirando la FRASE («¿pone "ganaste"?») se rompe el día que
// alguien cambie el texto, y no se nota hasta que está en producción.
function comoFue(resultado, soyA) {
  if (resultado === 'draw') return 'tablas'
  return (resultado === 'a_wins') === soyA ? 'ganada' : 'perdida'
}

function comoMeFue(resultado, soyA) {
  return { ganada: 'La ganaste', perdida: 'La perdiste', tablas: 'Tablas' }[comoFue(resultado, soyA)]
}

const NOMBRE_DE_REPORTE = { win: 'Victoria', loss: 'Derrota', draw: 'Tablas' }

function filaDeJuego(partida, n, { mios, confirmados }, soyA) {
  const abierta = juegoAbierto(confirmados, n)
  const serie = serieBo3(confirmados)
  let cuerpo
  if (confirmados[n]) {
    cuerpo = `<span class="torneo-bo3-cerrada">${comoMeFue(confirmados[n], soyA)}</span>`
  } else if (mios[n]) {
    // Tu parte puesta y el rival sin contestar: se puede cambiar, que no
    // es deshacer nada — es enmendarlo antes de que valga.
    cuerpo = `<span class="torneo-bo3-esperando">Has dicho <strong>${NOMBRE_DE_REPORTE[mios[n]] || mios[n]}</strong> · falta tu rival</span>
      <button class="btn-outline torneo-bo3-quitar" data-quitar="${n}">Cambiar</button>`
  } else if (abierta) {
    cuerpo = `<div class="torneo-reportar">
        <button class="torneo-boton-resultado victoria" data-reporte="win" data-juego="${n}">Victoria</button>
        <button class="torneo-boton-resultado derrota" data-reporte="loss" data-juego="${n}">Derrota</button>
        <button class="torneo-boton-resultado empate" data-reporte="draw" data-juego="${n}">Tablas</button>
      </div>`
  } else if (serie.decidida) {
    // Lo que pidió PINGU: ganadas dos, la tercera no se juega y no se
    // puede votar.
    cuerpo = '<span class="torneo-bo3-nojuega">No se juega</span>'
  } else {
    cuerpo = '<span class="torneo-bo3-nojuega">Pendiente</span>'
  }
  // La casilla dice por el COLOR cómo fue, no solo por el texto: verde
  // la ganada, roja la perdida, con filo navy la que toca marcar. En un
  // BO3 eso es lo que se mira de reojo mientras se juega.
  const clase = confirmados[n] ? `cerrada ${comoFue(confirmados[n], soyA)}` : abierta ? 'activa' : ''
  return `<div class="torneo-bo3-juego ${clase}"><span class="torneo-bo3-n">${n}.ª partida</span>${cuerpo}</div>`
}

function panelBo3(partida, soyA) {
  const estado = juegosDeMesa(partida)
  const serie = serieBo3(estado.confirmados)
  const mias = soyA ? serie.ganadasA : serie.ganadasB
  const suyas = soyA ? serie.ganadasB : serie.ganadasA
  const marcador = serie.decidida
    ? `Serie terminada: ${mias}-${suyas}.`
    : `Vas ${mias}-${suyas}. Marca cada partida en cuanto acabe.`
  return `<div class="torneo-bo3-cab">
      <h4 class="torneo-mesas-titulo">Resultado, partida a partida</h4>
      <span class="torneo-chapa torneo-chapa-neutra">${escapeHtml(marcador.split('.')[0])}</span>
    </div>
    <div class="torneo-bo3">${[1, 2, 3].map((n) => filaDeJuego(partida, n, estado, soyA)).join('')}</div>`
}

async function desreportar(partida, juego) {
  const res = await supabase.rpc('torneos_desreportar', { p_partida: partida.id, p_juego: juego })
  if (faltaLaRpc(res.error)) {
    showToast('Falta ejecutar supabase-migration-torneos-bo3.sql en Supabase.', 'error')
    return
  }
  if (res.error) {
    const texto = String(res.error.message || '')
    showToast(texto.length < 120 ? texto : 'No se ha podido quitar el reporte.', 'error')
    return
  }
  await ctx.recargarFicha()
}

async function reportar(partida, resultado, juego = 0) {
  // Lectura fresca: el rival puede haber reportado desde su sesión.
  const { data: previos } = await supabase.from('match_reports').select('*').eq('match_id', partida.id)
  const lista = (previos || []).filter((r) => (r.game_number ?? 0) === juego)
  const mio = lista.find((r) => r.reporter_id === miId())
  // Con el rival ya pronunciado, un reporte distinto es una disputa y lo
  // dice la RPC. Sin él, cambiar el propio parte es legítimo: se deja
  // pasar a la RPC, que es quien sabe si el rival ha contestado.
  if (mio && (mio.result === resultado || lista.some((r) => r.reporter_id !== miId()))) {
    showToast(
      mio.result === resultado ? 'Ese resultado ya estaba reportado.' : 'Ya reportaste un resultado distinto: llama al organizador.',
      mio.result === resultado ? 'info' : 'error'
    )
    return false
  }
  // Por la RPC: reporta, concilia con lo del rival y cierra la mesa, todo
  // en el servidor y con la fila bajo candado. Desde el navegador eran
  // tres escrituras seguidas, y dos rivales reportando a la vez podían
  // pisarse. Además `match_reports` es de escritura solo por RPC con la
  // sección abierta.
  const res = await supabase.rpc('torneos_reportar', { p_partida: partida.id, p_resultado: resultado, p_juego: juego })
  if (faltaLaRpc(res.error)) {
    // `match_reports` solo se escribe por RPC desde la apertura (tanda
    // 252): el camino viejo de aquí abajo no apuntaba nada y lo hacía EN
    // SILENCIO, con un «Reportado» en verde. Se dice lo que falta.
    showToast(avisoDeMigracion('supabase-migration-torneos-bo3.sql'), 'error')
    return false
  }
  if (res.error) {
    const texto = String(res.error.message || '')
    showToast(texto.length < 120 ? texto : 'No se ha podido reportar.', 'error')
    return false
  }

  const AVISOS = {
    esperando: ['Reportado. Falta que tu rival lo confirme.', 'success'],
    conciliado: ['Resultado confirmado por los dos.', 'success'],
    juego: ['Partida confirmada por los dos. La serie sigue.', 'success'],
    corregido: ['Cambiado. Falta que tu rival lo confirme.', 'success'],
    disputa: ['Los reportes no coinciden: la mesa queda en disputa.', 'error'],
    repetido: ['Ese resultado ya estaba reportado.', 'info'],
    // 1470: el check-in venció sin el de alguno; la base cerró la mesa por
    // incomparecencia y el parte no se apuntó.
    sin_checkin: ['El check-in se acabó sin que estuvierais los dos: la mesa se decide por incomparecencia.', 'info'],
  }
  const [texto, tono] = AVISOS[res.data] || ['Reportado.', 'success']
  showToast(texto, tono)
  // Ficha entera: una disputa nueva tiene que asomar también en la cola
  // del juez, que pinta otro módulo.
  await ctx.recargarFicha()
  return true
}

// La conciliación del segundo reporte (SPEC §6.5): win+loss y draw+draw
// casan; lo demás deja la mesa en disputa para el organizador o un juez.
async function conciliar(partida, reporteA, reporteB) {
  const casan = reconcileReports(reporteA, reporteB)
  if (!casan) {
    await supabase.from('tournament_matches').update({ status: 'disputed' }).eq('id', partida.id)
    showToast('Los reportes no coinciden: la mesa queda en disputa.', 'error')
    return null
  }
  await supabase
    .from('tournament_matches')
    .update({ status: 'finished', finished_at: ahora() })
    .eq('id', partida.id)
  const resultado = {
    match_id: partida.id,
    result: casan.result,
    winner_id: casan.winnerSide === 'a' ? partida.player_a_id : casan.winnerSide === 'b' ? partida.player_b_id : null,
    resolved_by: null,
  }
  await supabase.from('match_results').insert(resultado)
  return resultado
}

// Si los dos reportes ya están (el rival reportó desde su sesión), la
// mesa se concilia aquí al refrescar: en el original lo hacía el
// servidor con el segundo reporte; sin servidor, lo hace el primer
// cliente que la ve completa (el UNIQUE de match_results corta el doble).
async function conciliarPendientes() {
  for (const m of partidas.filter((x) => x.status === 'awaiting_confirmation')) {
    const deA = reportes.find((r) => r.match_id === m.id && r.reporter_id === m.player_a_id)
    const deB = reportes.find((r) => r.match_id === m.id && r.reporter_id === m.player_b_id)
    if (deA && deB && !resultadoDe(m.id)) {
      const resultado = await conciliar(m, deA.result, deB.result)
      // El estado local se parchea a mano para no releerlo todo: lo que
      // se acaba de escribir es exactamente esto.
      if (resultado) {
        m.status = 'finished'
        m.finished_at = ahora()
        resultados.push(resultado)
      } else {
        m.status = 'disputed'
      }
    }
  }
}

// ── Resolución a mano del organizador (SPEC §6.7) ──

async function resolverPartida(partida, resultado) {
  // Un JUEZ que no lleva el torneo va por su función (tanda 394). Las
  // tablas solo las escribe quien manda (torneos_mando), así que su
  // update de abajo no tocaba nada SIN DAR ERROR y aquí salía «Mesa
  // resuelta» en verde: el resolutor lleva enseñándose a los jueces
  // desde la tanda 207 y no les ha funcionado nunca.
  if (!organiza() && !TERMINALES.has(partida.status)) {
    const { error } = await supabase.rpc('torneos_resolver_como_juez', { p_partida: partida.id, p_resultado: resultado })
    if (error) {
      showToast(
        faltaLaRpc(error) ? avisoDeMigracion('supabase-migration-torneos-jueces.sql') : error.message || 'No se ha podido resolver la mesa.',
        'error'
      )
      return false
    }
    showToast('Mesa resuelta.', 'success')
    await ctx.recargarFicha()
    return true
  }
  const lado = resolutionWinnerSide(resultado)
  const { error: errMesa } = await supabase
    .from('tournament_matches')
    .update({ status: resultado.startsWith('forfeit') ? resultado : 'finished', finished_at: ahora() })
    .eq('id', partida.id)
  // Antes se daba «Mesa resuelta» pasara lo que pasara (1610): con el Modo
  // juez corrigiendo desde el móvil, un fallo tiene que decirse.
  if (errMesa) {
    showToast('No se ha podido guardar el resultado: ' + errMesa.message, 'error')
    return false
  }
  // upsert y no insert: CORREGIR una mesa ya resuelta pisa su fila de
  // match_results (match_id es UNIQUE) en vez de chocar con ella. Para
  // una mesa nueva se comporta como el insert de siempre.
  const { error: errRes } = await supabase.from('match_results').upsert(
    {
      match_id: partida.id,
      result: resultado,
      winner_id: lado === 'a' ? partida.player_a_id : lado === 'b' ? partida.player_b_id : null,
      resolved_by: miId(),
    },
    { onConflict: 'match_id' }
  )
  if (errRes) {
    showToast('No se ha podido guardar el resultado: ' + errRes.message, 'error')
    await ctx.recargarFicha()
    return false
  }
  // Si el torneo ya estaba terminado, el podio congelado deja de valer
  // con el resultado nuevo: se descongela y sellarResultado lo vuelve a
  // escribir recalculado en la próxima carga. El anuncio del foro ya
  // publicado no se retira — eso queda en manos del organizador.
  if (ctx.torneo.status === 'finished' && TERMINALES.has(partida.status)) {
    await supabase.from('tournaments').update({ champion_id: null, podium: null }).eq('id', ctx.torneo.id)
    ctx.torneo.champion_id = null
    ctx.torneo.podium = null
  }
  showToast('Mesa resuelta.', 'success')
  await ctx.recargarFicha()
  return true
}

// El Modo juez (1610, Manso: «que pueda corregir el resultado de las mesas
// por si acaso, desde el modo juez»): la mesa abierta en la consola da o
// corrige su resultado con la MISMA resolución que el desplegable de Mesas.
export function resultadoDeMesa(partidaId) {
  return resultados.find((r) => r.match_id === partidaId)?.result || null
}
export async function resolverMesaDelJuez(partidaId, resultado) {
  const partida = partidas.find((m) => m.id === partidaId)
  if (!partida) {
    showToast('Esa mesa ya no está en la ronda: recarga la página.', 'error')
    return false
  }
  return resolverPartida(partida, resultado)
}

// ── Pareo manual (SPEC §6.2) ──

function sinMesa(ronda) {
  const sentados = new Set(
    partidas.filter((m) => m.round_id === ronda.id).flatMap((m) => [m.player_a_id, m.player_b_id]).filter(Boolean)
  )
  return activePlayersForRound(montarSnapshot(ronda.round_number).players, ronda.round_number)
    .map((p) => p.id)
    .filter((id) => !sentados.has(id))
}

function pintarPareoManual(ronda) {
  const caja = $('pareoManual')
  if (ronda.phase === 'top_cut') {
    caja.innerHTML = ''
    return
  }
  const sueltos = sinMesa(ronda)
  if (ronda.status !== 'pending' || !sueltos.length || !mando()) {
    caja.innerHTML = ''
    return
  }
  const opciones = sueltos.map((id) => `<option value="${escapeHtml(id)}">${escapeHtml(nombreDe(id))}</option>`).join('')
  caja.innerHTML = `
    <div class="torneo-pareo-manual">
      <p><strong>Pareo manual</strong> — el automático no pudo sentar a ${sueltos.length} jugadores sin repetir cruces. Elige tú las mesas:</p>
      <div class="torneo-pareo-manual-fila">
        <select id="manualA">${opciones}</select>
        <span>contra</span>
        <select id="manualB">${opciones}</select>
        <button class="btn-secondary" id="btnMesaManual">Crear mesa</button>
        <button class="btn-secondary" id="btnByeManual">Dar bye al primero</button>
      </div>
    </div>`
  $('btnMesaManual').addEventListener('click', async () => {
    const a = $('manualA').value
    const b = $('manualB').value
    if (a === b) {
      showToast('Elige dos jugadores distintos.', 'error')
      return
    }
    const mesas = partidas.filter((m) => m.round_id === ronda.id).length
    await crearMesa(ronda.id, mesas + 1, a, b)
    await recargarCiclo()
    pintarCiclo()
  })
  $('btnByeManual').addEventListener('click', async () => {
    const mesas = partidas.filter((m) => m.round_id === ronda.id).length
    await crearBye(ronda.id, mesas + 1, $('manualA').value)
    await recargarCiclo()
    pintarCiclo()
  })
}

// ── Pintar: rondas, mesas, tu partida y clasificación ──

function textoTerminal(m) {
  if (m.status === 'bye') return `Bye para ${nombreDe(m.player_a_id)}`
  if (m.status === 'forfeit_a') return `Incomparecencia: gana ${nombreDe(m.player_b_id)}`
  if (m.status === 'forfeit_b') return `Incomparecencia: gana ${nombreDe(m.player_a_id)}`
  if (m.status === 'forfeit_both') return 'Doble incomparecencia'
  const r = resultadoDe(m.id)
  if (!r) return 'Terminada'
  if (r.result === 'draw') return 'Empate'
  return `Gana ${nombreDe(r.winner_id)}`
}

const ESTADOS_MESA = {
  pending: 'Sin empezar',
  active: 'En juego',
  awaiting_confirmation: 'Esperando confirmación',
  disputed: 'En disputa',
}

const ETIQUETA_REPORTE = { win: 'victoria', loss: 'derrota', draw: 'empate' }

function hora(iso) {
  return iso ? new Date(iso).toLocaleTimeString('es-ES') : '—'
}

// ── El reloj de la ronda (SPEC §11, sin server_now) ──
// El reloj del navegador es ORIENTATIVO: las expiraciones de verdad las
// aplica el barredor por minuto en el servidor. Aquí solo se pinta.
function textoCuenta(ms) {
  const s = Math.max(0, Math.floor(ms / 1000))
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`
}

// ── La barra viva (tanda 298) ──
//
// Mientras se juega, lo único que importa es cuánto queda, contra quién
// juegas y qué falta por hacer. Eso estaba a media pantalla de scroll,
// dentro de «Tu partida», entre cajas del mismo color. Ahora va pegado
// arriba y no se pierde.
//
// Quien solo mira —sin cuenta, o inscrito pero sin mesa— también la ve:
// para él es el marcador de la ronda, sin la parte de «tu partida».
function pintarBarraViva(ronda) {
  const caja = $('torneoBarraViva')
  if (!caja) return
  const yo = miId()
  const mia = yo
    ? partidas.find((m) => m.round_id === ronda.id && (m.player_a_id === yo || m.player_b_id === yo))
    : null
  const fase = ronda.phase === 'top_cut' ? 'Top cut' : 'Ronda suiza'
  const total = ctx.torneo.swiss_rounds || 0
  // En una liga, por su jornada (849): «Jornada 2 · ronda 1 de 3».
  const enLiga = esLiga() && ronda.phase !== 'top_cut'
  const rotulo = enLiga
    ? rondasPorJornada(ctx.torneo) > 1
      ? `Jornada ${jornadaDeRonda(ctx.torneo, ronda.round_number)} de ${numJornadas(ctx.torneo)} · ronda ${rondaEnJornada(ctx.torneo, ronda.round_number)} de ${rondasPorJornada(ctx.torneo)}`
      : `Jornada ${ronda.round_number} de ${numJornadas(ctx.torneo)}`
    : `${fase} ${ronda.round_number}${ronda.phase === 'top_cut' || !total ? '' : ` de ${total}`}`

  const mesasRonda = partidas.filter((m) => m.round_id === ronda.id)
  const progreso = progresoDeMesas(mesasRonda)
  const faltan = mesasQueFaltan(mesasRonda)
  let titular = 'Ronda en marcha'
  let der = ''
  if (mia && mia.status === 'bye') {
    titular = 'Tienes bye esta ronda'
  } else if (mia && TERMINALES.has(mia.status)) {
    // HAS TERMINADO (877): la barra deja de hablar de tu partida —ya no hay
    // nada que hacer en ella— y dice a quién se espera. Es el momento en
    // que más gente pierde el hilo: «he acabado, ¿y ahora qué?».
    const quedan = faltan.pendientes.length + faltan.disputas.length
    titular = progreso.todas ? 'Has terminado · todas las mesas también' : `Has terminado · esperando a ${quedan} ${quedan === 1 ? 'mesa' : 'mesas'}`
    der = '<a class="btn-secondary torneo-viva-boton" href="#torneoMiPartida">Ver tu mesa</a>'
  } else if (!mia && yo && ronda.phase === 'top_cut' && ctx.inscripciones?.some((i) => i.user_id === yo)) {
    // FUERA DEL CORTE (877): inscrito, sin mesa en el top. Antes la barra
    // decía «Ronda en marcha», como a quien pasa por la calle.
    titular = `Te quedaste fuera del top ${ctx.torneo.top_cut_size || ''}${posicionMia() ? ` (${posicionMia()}.º)` : ''} · mira las mesas`.replace('  ', ' ')
  } else if (mia) {
    const soyA = mia.player_a_id === yo
    const rivalId = soyA ? mia.player_b_id : mia.player_a_id
    // Arena limpia: la barra de tu mesa dice cuál y contra quién.
    titular = `Tu mesa ${mia.table_number || ''} · contra ${nombreDe(rivalId)}`.replace('  ', ' ')
    const miListo = soyA ? mia.check_in_a_at : mia.check_in_b_at
    const rivalListo = soyA ? mia.check_in_b_at : mia.check_in_a_at
    // Lo que FALTA, y solo eso: si ya has hecho check-in y tu rival
    // también, la barra no tiene nada que pedirte. Sin check-in en el
    // torneo (1609), tampoco.
    if (!pideCheckin()) der = ''
    else if (!miListo) der = '<span class="torneo-viva-pide">Te falta el check-in</span>'
    else if (!rivalListo) der = `<span class="torneo-viva-espera">${escapeHtml(nombreDe(rivalId))} aún no ha hecho check-in</span>`
    else der = `<span class="torneo-viva-listos">${icons.checkCircle?.(14) || ''} Los dos listos</span>`
    der += '<a class="btn-primary torneo-viva-boton" href="#torneoMiPartida">Ir a tu mesa</a>'
  }

  // El contador de mesas (tanda 394): «4/7 mesas han terminado», para
  // todo el mundo — también para quien juega, que en cuanto acaba la
  // suya lo único que quiere saber es cuánto falta para la siguiente.
  // Se pone al día solo: la ficha se refresca con cada cambio de una
  // mesa (tiempo real, con el sondeo detrás) y esto se repinta con ella.
  if (!mia && titular === 'Ronda en marcha') titular = progreso.todas ? 'Todas las mesas han terminado' : 'Ronda en marcha'
  const mesasHtml = contadorDeMesasHtml(progreso)
  // QUÉ FALTA, con nombre (877): las mesas sin reportar y las disputas. Para
  // todo el mundo: es la respuesta a «¿por qué no se cierra la ronda?».
  const estadoHtml = estadoDeRondaHtml(faltan, progreso)

  const html = `${rotulo}|${titular}|${der}|${mesasHtml}|${estadoHtml}`
  caja.classList.remove('hidden')
  caja.classList.toggle('con-mia', Boolean(mia && mia.status !== 'bye' && !TERMINALES.has(mia.status)))
  // Con tu mesa en juego, que la pantalla no se apague (1505).
  import('./pantalla-encendida.js').then((m) => m.pantallaEncendida(caja.classList.contains('con-mia'))).catch(() => {})
  // MIENTRAS JUEGAS, LA RONDA PRIMERO (748, J2): la cabecera se queda en el
  // nombre y lo de inscribirse —formato, plazas, calendario— se aparta,
  // para que tu mesa salga en la primera pantalla y no dos más abajo.
  document.documentElement.classList.toggle('torneo-jugando', Boolean(mia && mia.status !== 'bye'))
  if (yaEstaPintado('barraViva', html)) return
  $('torneoVivaRotulo').textContent = rotulo
  $('torneoVivaTitular').textContent = titular
  $('torneoVivaDer').innerHTML = der
  const contador = $('torneoVivaMesas')
  if (contador) {
    contador.innerHTML = mesasHtml
    contador.classList.toggle('hidden', !mesasHtml)
  }
  const estado = $('torneoVivaEstado')
  if (estado) {
    estado.innerHTML = estadoHtml
    estado.classList.toggle('hidden', !estadoHtml)
  }
  // El anillo se monta una vez; el tictac solo le cambia la cifra y la
  // vuelta. Repintarlo cada segundo sería rehacer un SVG por segundo.
  const anillo = $('torneoVivaAnillo')
  if (anillo && !anillo.querySelector('b')) anillo.innerHTML = '<b>–:––</b>'
  anillo?.classList.remove('torneo-viva-anillo-quieto')
}

// Las chapas de «qué falta» (877): disputas en rojo, mesas sin reportar en
// gris; con pocas, por su número. Con todas cerradas, lo que viene.
function estadoDeRondaHtml(faltan, progreso) {
  const trozos = []
  if (faltan.disputas.length) {
    trozos.push(`<span class="torneo-viva-alerta">${faltan.disputas.length === 1 ? 'Disputa en la' : 'Disputas en las'} ${escapeHtml(fraseDeMesas(faltan.disputas))} · un juez está en ello</span>`)
  }
  if (faltan.pendientes.length) {
    const n = faltan.pendientes.length
    trozos.push(`<span class="torneo-viva-espera">${n === 1 ? 'Falta 1 mesa por reportar' : `Faltan ${n} mesas por reportar`}${n <= 4 ? ` · ${escapeHtml(fraseDeMesas(faltan.pendientes))}` : ''}</span>`)
  }
  if (!trozos.length && progreso.todas) trozos.push('<span class="torneo-viva-espera">Todas las mesas han reportado · la ronda se cierra en cuanto el organizador la cierre</span>')
  return trozos.join('')
}

// «7.º · 3 pts» para la cabecera de tu mesa (1401). Sin nada jugado aún, nada:
// un «7.º de 8» con todos a cero es el orden de inscripción, no un puesto.
function puestoCorto() {
  try {
    const yo = miId()
    if (!yo || !partidas.some((m) => TERMINALES.has(m.status))) return ''
    const tabla = computeStandings(montarSnapshot(rondas.length))
    const i = tabla.findIndex((e) => e.playerId === yo)
    return i >= 0 ? `${i + 1}.º · ${tabla[i].matchPoints} pts` : ''
  } catch {
    return ''
  }
}

// Tu puesto en la clasificación de ahora mismo, o null si no se sabe.
function posicionMia() {
  try {
    const yo = miId()
    const i = computeStandings(montarSnapshot(rondas.length)).findIndex((e) => e.playerId === yo)
    return i >= 0 ? i + 1 : null
  } catch {
    return null
  }
}

// ENTRE RONDAS (877): con el torneo en juego y ninguna ronda viva, la barra
// no se va —antes desaparecía y la ficha se quedaba muda justo cuando más
// se pregunta «¿y ahora?»—: dice qué ronda se cerró y qué viene.
function pintarBarraEntreRondas() {
  const caja = $('torneoBarraViva')
  if (!caja) return
  const cerradas = rondas.filter((r) => r.status === 'finished')
  const ultima = cerradas[cerradas.length - 1] || null
  const siguiente = rondas.find((r) => r.status === 'pending') || null
  const total = ctx.torneo.swiss_rounds || 0
  const nombre = (r) => (r.phase === 'top_cut' ? `top cut (ronda ${r.round_number})` : nombreDeRonda(r.round_number))
  let rotulo = ultima
    ? `${conMayuscula(nombre(ultima))}${ultima.phase === 'top_cut' || !total || esLiga() ? '' : ` de ${total}`} · cerrada`
    : 'Torneo en juego'
  let titular
  let der = '<span class="torneo-viva-espera">Los pareos salen aquí y te llega un aviso</span>'
  // ENTRE JORNADAS de una liga (879). PINGU: «ahora que son las 11 de la
  // mañana no dice nada de que está por empezar y por defecto dice que se
  // están generando los pareos, pero es incorrecto: los pareos no se harán
  // hasta la hora acordada a las 19:00». La jornada cerrada de rótulo y la
  // siguiente con su cita; «pareando» solo cuando ya es la hora.
  const esperandoJornada = esLiga() && entreJornadas(ctx.torneo, rondas) && !(siguiente && partidas.some((m) => m.round_id === siguiente.id))
  // Entre jornadas con fecha, el anillo vacío («—») pasa a ser el día (1347).
  let calendario = null
  if (esperandoJornada) {
    const { n, fecha } = proximaJornada(ctx.torneo, rondas)
    if (ultima) rotulo = `Jornada ${jornadaDeRonda(ctx.torneo, ultima.round_number)} de ${numJornadas(ctx.torneo)} · cerrada`
    const cita = fecha ? cuandoLaCita(fecha) : ''
    if (!fecha) titular = `Jornada ${n} · sin fecha todavía`
    else if (Date.parse(fecha) > Date.now()) titular = `Jornada ${n} ${cita}`
    else titular = `Pareando la jornada ${n}… (era ${cita})`
    if (fecha && Date.parse(fecha) > Date.now()) {
      // La cuenta atrás y, si juegas, el atajo a tu lista (1347): entre
      // jornadas, lo que se hace es mandarla.
      const juego = ctx.inscripciones.some((i) => i.user_id === miId() && i.status === 'active')
      der = `<span class="torneo-viva-cuenta">Faltan ${escapeHtml(faltaPara(fecha))}</span>${juego ? '<a class="btn-secondary torneo-viva-boton" href="#torneoDecklistCaja" data-ir-pestana="jugar">Tu lista</a>' : ''}`
      calendario = fecha
    }
  } else if (siguiente && partidas.some((m) => m.round_id === siguiente.id)) titular = `Pareos de la ${nombre(siguiente)} listos · a punto de empezar`
  else if (siguiente) titular = `Preparando la ${nombre(siguiente)}…`
  else if (ultima && ultima.phase === 'swiss' && total && ultima.round_number >= total && ctx.torneo.top_cut_size > 0) titular = `Preparando el top ${ctx.torneo.top_cut_size}…`
  else if (ultima) titular = `Pareando la ${esLiga() ? nombreDeRondaDeLiga(ctx.torneo, ultima.round_number + 1) : `ronda ${ultima.round_number + 1}`}…`
  else titular = 'Preparando la primera ronda…'
  const html = `${rotulo}|${titular}|${der}|${calendario}`
  caja.classList.remove('hidden')
  document.documentElement.classList.remove('torneo-jugando')
  if (yaEstaPintado('barraViva', html)) return
  $('torneoVivaRotulo').textContent = rotulo
  $('torneoVivaTitular').textContent = titular
  $('torneoVivaDer').innerHTML = der
  for (const id of ['torneoVivaMesas', 'torneoVivaEstado']) {
    const el = $(id)
    if (el) {
      el.innerHTML = ''
      el.classList.add('hidden')
    }
  }
  const anillo = $('torneoVivaAnillo')
  if (anillo) {
    const d = calendario ? new Date(calendario) : null
    anillo.innerHTML = d
      ? `<b class="torneo-viva-dia"><small>${escapeHtml(d.toLocaleDateString('es-ES', { month: 'short' }).replace('.', '').toUpperCase())}</small>${d.getDate()}</b>`
      : '<b>—</b>'
    anillo.style.setProperty('--vuelta', '0')
    anillo.classList.remove('agotandose')
    anillo.classList.add('torneo-viva-anillo-quieto')
    anillo.classList.toggle('torneo-viva-anillo-dia', Boolean(d))
  }
}

// El contador de mesas, el mismo en la barra viva y en la pestaña de
// rondas. La cifra va a la vista y la frase entera para el lector de
// pantalla: «4/7» leído en voz alta es «cuatro barra siete».
function contadorDeMesasHtml({ terminadas, total, todas }) {
  if (!total) return ''
  const parte = Math.round((terminadas / total) * 100)
  return `<span class="torneo-mesas-cuenta${todas ? ' completa' : ''}" aria-hidden="true">
      <span class="torneo-mesas-cifra"><b>${terminadas}</b>/${total}</span>
      <span class="torneo-mesas-rotulo">mesas terminadas</span>
      <span class="torneo-mesas-barra"><span style="--parte: ${parte}%"></span></span>
    </span>
    <span class="sr-only">${terminadas} de ${total} mesas han terminado</span>`
}

function arrancarReloj(ronda) {
  tictacYa = null
  if (reloj) {
    clearInterval(reloj)
    reloj = null
  }
  const marcador = $('torneoReloj')
  if (!marcador) return
  if (ronda?.status !== 'active' || !ronda.started_at) {
    // Sin ronda viva no hay reloj: si no, el último texto se queda
    // congelado en la cabecera con el torneo ya cerrado. Y la barra
    // viva (tanda 298) se va con él: una barra vacía pegada arriba
    // ocuparía sitio sin decir nada.
    marcador.classList.add('hidden')
    if (ctx.torneo.status === 'in_progress') pintarBarraEntreRondas()
    else {
      $('torneoBarraViva')?.classList.add('hidden')
      import('./pantalla-encendida.js').then((m) => m.pantallaEncendida(false)).catch(() => {})
      document.documentElement.classList.remove('torneo-jugando')
    }
    return
  }
  pintarBarraViva(ronda)
  const cierreCheckin = new Date(ronda.started_at).getTime() + (ctx.torneo.checkin_minutes || 0) * 60000
  const fin = ronda.ends_at ? new Date(ronda.ends_at).getTime() : null

  // El mismo tictac alimenta los tres marcadores: el discreto de la
  // cabecera, el GIGANTE de la pestaña Rondas (la pantalla «ronda
  // actual» del original) y el de «Tu partida».
  const pintarReloj = () => {
    const ya = Date.now()
    const trozos = []
    if (ya < cierreCheckin) trozos.push(`Check-in ${textoCuenta(cierreCheckin - ya)}`)
    if (fin) {
      trozos.push(ya < fin ? `Ronda ${textoCuenta(fin - ya)}` : 'Tiempo cumplido')
      marcador.classList.toggle('torneo-reloj-rojo', fin - ya < 120000)
    }
    marcador.textContent = trozos.join(' · ')
    marcador.classList.toggle('hidden', trozos.length === 0)

    const textoRonda = fin ? (ya < fin ? textoCuenta(fin - ya) : '0:00') : null
    const seAgota = fin !== null && fin - ya < 120000
    const grande = $('cuentaGrande')
    if (grande && textoRonda !== null) {
      grande.textContent = textoRonda
      grande.classList.toggle('agotandose', seAgota)
    }
    const chip = $('cuentaCheckin')
    if (chip) {
      chip.innerHTML = ya < cierreCheckin ? `Check-in: <strong>${textoCuenta(cierreCheckin - ya)}</strong>` : ''
      chip.classList.toggle('hidden', ya >= cierreCheckin)
    }
    // El anillo de la barra viva (tanda 298): el mismo tiempo, pero
    // dibujado. Se vacía según avanza la ronda, así que de un vistazo
    // se sabe si queda mucho sin leer los números.
    const anillo = $('torneoVivaAnillo')
    if (anillo && textoRonda !== null) {
      const total = ronda.started_at && fin ? fin - new Date(ronda.started_at).getTime() : 0
      const queda = total > 0 ? Math.max(0, Math.min(1, (fin - ya) / total)) : 0
      anillo.style.setProperty('--vuelta', String(queda))
      anillo.classList.toggle('agotandose', seAgota)
      const cifra = anillo.querySelector('b')
      if (cifra) cifra.textContent = textoRonda
    }
    // El reloj de tu mesa (1343): el mismo anillo, en grande, y debajo qué
    // toca, con su color: check-in en ámbar, la recta final en rojo.
    const anilloMesa = $('mesaAnillo')
    if (anilloMesa) {
      const total = ronda.started_at && fin ? fin - new Date(ronda.started_at).getTime() : 0
      const queda = total > 0 ? Math.max(0, Math.min(1, (fin - ya) / total)) : 0
      anilloMesa.style.setProperty('--vuelta', String(fin ? queda : 1))
      anilloMesa.classList.toggle('agotandose', seAgota)
      const cifraMesa = textoRonda ?? '∞'
      anilloMesa.querySelector('b').textContent = cifraMesa
      const grandeMesa = $('mesaRelojCifra')
      if (grandeMesa) grandeMesa.textContent = fin ? cifraMesa : 'Sin límite'
      const estadoMesa = $('mesaRelojEstado')
      const caja = $('mesaReloj')
      const fase = ya < cierreCheckin ? 'checkin' : fin && ya >= fin ? 'fuera' : seAgota ? 'final' : 'juego'
      if (caja) caja.dataset.fase = fase
      if (estadoMesa) {
        estadoMesa.textContent =
          fase === 'checkin'
            ? `Check-in abierto: ${textoCuenta(cierreCheckin - ya)}`
            : fase === 'fuera'
              ? 'Tiempo cumplido: termina la partida en curso'
              : fase === 'final'
                ? 'Últimos minutos'
                : 'En juego'
      }
    }
    // Sin check-in, la victoria al momento (1440, 1445): vencido el plazo, la
    // ficha de cualquiera de los dos jugadores —o la de quien lleva o arbitra,
    // para todas las mesas— pide cerrar las que tengan un check-in sin hacer.
    // La hora y la regla las pone la base; el barredor de cada minuto sigue de red.
    if (ya >= cierreCheckin && (ctx.torneo.checkin_minutes || 0) > 0) reclamarAusencia(ronda)
    // Sin check-in no hay resultado que dar (1470, Manso vía PINGU: «si no
    // haces el check-in y pasan esos 5 minutos, que no te deje dar a victoria o
    // derrota porque ya has perdido»). Vencido el plazo con un check-in sin
    // hacer, tu mesa esconde Victoria/Derrota y dice qué ha pasado mientras la
    // base la cierra (y si alguien llega a reportar, `torneos_reportar` la
    // cierra igual: la regla es de la base).
    const miMesa = $('miPartidaContenido')
    if (miMesa) miMesa.classList.toggle('checkin-vencido', ya >= cierreCheckin && (ctx.torneo.checkin_minutes || 0) > 0 && Boolean(miMesa.querySelector('[data-checkin-falta]')))
    // El aviso de «Tu partida»: la ventana de check-in con su cuenta.
    const aviso = $('avisoCheckin')
    if (aviso) {
      aviso.classList.toggle('hidden', ya >= cierreCheckin)
      const cuenta = $('cuentaCheckinPartida')
      if (cuenta && ya < cierreCheckin) cuenta.textContent = textoCuenta(cierreCheckin - ya)
    }
  }
  tictacYa = pintarReloj
  pintarReloj()
  reloj = setInterval(pintarReloj, 1000)
}

// La chapa de estado/resultado de una mesa, como los badges del original:
// verde para lo cerrado con ganador, ámbar para disputas y esperas,
// neutra para lo demás.
function chapaDeMesa(m) {
  if (TERMINALES.has(m.status)) {
    const clase = m.status === 'forfeit_both' || outcomeDe(m) === 'draw' ? 'torneo-chapa-neutra' : 'torneo-chapa-exito'
    return `<span class="torneo-chapa ${clase}">${escapeHtml(textoTerminal(m))}</span>`
  }
  const clase =
    m.status === 'disputed' || m.status === 'awaiting_confirmation'
      ? 'torneo-chapa-aviso'
      : m.status === 'active'
        ? 'torneo-chapa-marca'
        : 'torneo-chapa-neutra'
  return `<span class="torneo-chapa ${clase}">${ESTADOS_MESA[m.status]}</span>`
}

function pintarMesas(ronda) {
  const mesas = partidas.filter((m) => m.round_id === ronda.id).sort((a, b) => a.table_number - b.table_number)
  if (!mesas.length && rondaSaltada(ronda)) {
    return `<p class="subtext">La jornada ${jornadaDeRonda(ctx.torneo, ronda.round_number)} no se jugó en PokeDoc: se saltó, sin mesas ni puntos para nadie.</p>`
  }
  if (!mesas.length) return '<p class="subtext">Sin mesas todavía.</p>'
  const puedeResolver = (mando() || ctx.esJuez) && ronda.status === 'active'
  // Corregir (pedido de Ibai, 2026-09-02): el organizador puede CAMBIAR
  // el resultado de una mesa ya cerrada, pero solo en la ÚLTIMA ronda —
  // tocar una anterior dejaría los pareos posteriores apoyados en
  // resultados que ya no cuentan (para eso está deshacerRonda). Solo el
  // admin, no los jueces: pisar un resultado firme es del organizador.
  const esUltima = rondas.length > 0 && ronda.id === rondas[rondas.length - 1].id
  const puedeCorregir = Boolean(mando()) && esUltima && ctx.torneo.status !== 'cancelled'
  const yo = miId()
  const filas = mesas
    .map((m) => {
      const terminal = TERMINALES.has(m.status)
      const esMia = Boolean(yo && (m.player_a_id === yo || m.player_b_id === yo))
      const res = resultadoDe(m.id)
      // Quién ganó, para poner su nombre en negrita: es lo primero que
      // se busca al mirar una mesa cerrada.
      const ganaA = terminal && (res?.winner_id === m.player_a_id || m.status === 'bye' || m.status === 'forfeit_b')
      const ganaB = terminal && res?.winner_id === m.player_b_id
      // El que pierde, apagado (1350): en una mesa cerrada se ve de un golpe
      // quién se la llevó, sin leer la chapa.
      const pierdeA = terminal && ganaB
      const pierdeB = terminal && ganaA && m.status !== 'bye'
      // 1450: cada jugador en SU línea, como un marcador (PINGU: «visualmente
      // es horripilante»: con los dos en una fila, los nombres salían
      // cortados). A la derecha, la casilla: V al que gana, D al que pierde,
      // E en un empate y «–» si no se presentó nadie.
      const empate = terminal && outcomeDe(m) === 'draw'
      const casilla = (gana, pierde) => (gana ? 'V' : pierde ? 'D' : empate ? 'E' : m.status === 'forfeit_both' ? '–' : '')
      const lado = (id, gana, listo, derecha) =>
        id
          ? `<span class="torneo-mesa-lado ${gana ? 'gana' : ''} ${(derecha ? pierdeB : pierdeA) ? 'pierde' : ''} ${derecha ? 'der' : ''}">
              ${caraDe(id)}
              <span class="torneo-mesa-jugador">${escapeHtml(nombreDe(id))}${yo === id ? ' <em>(tú)</em>' : ''}</span>
              ${chapaDe(id)}
              ${listo && !terminal ? `<span class="torneo-mesa-listo" title="Check-in hecho">${icons.checkCircle?.(14) || ''}</span>` : ''}
              <span class="torneo-mesa-res" aria-hidden="${casilla(gana, derecha ? pierdeB : pierdeA) ? 'false' : 'true'}">${casilla(gana, derecha ? pierdeB : pierdeA)}</span>
            </span>`
          : '<span class="torneo-mesa-lado der"><span class="torneo-mesa-bye">BYE</span></span>'
      // El organizador (o un juez) puede resolver a mano cualquier mesa
      // viva; y el organizador, CORREGIR una ya cerrada de la última
      // ronda (un bye no: no hay resultado que cambiar, solo jugador).
      const resolver =
        (puedeResolver && !terminal) || (puedeCorregir && terminal && m.status !== 'bye')
          ? `<span class="torneo-mesa-resolver">
              <select data-resolver="${m.id}">
                <option value="">${terminal ? 'Corregir…' : 'Resolver…'}</option>
                <option value="a_wins">Gana ${escapeHtml(nombreDe(m.player_a_id))}</option>
                <option value="b_wins">Gana ${escapeHtml(nombreDe(m.player_b_id))}</option>
                ${ronda.phase === 'top_cut' ? '' : '<option value="draw">Empate</option>'}
                <option value="forfeit_a">No se presenta ${escapeHtml(nombreDe(m.player_a_id))}</option>
                <option value="forfeit_b">No se presenta ${escapeHtml(nombreDe(m.player_b_id))}</option>
                <option value="forfeit_both">No se presenta nadie</option>
              </select>
            </span>`
          : ''
      // En una disputa, quien resuelve ve los dos reportes con su hora
      // (la pantalla /juez/disputa del original, aquí bajo la mesa).
      const enfrentados =
        m.status === 'disputed'
          ? `<div class="torneo-disputa-reportes">${reportes
              .filter((r) => r.match_id === m.id)
              .map(
                (r) =>
                  `<span class="torneo-reporte-carta"><strong>${escapeHtml(nombreDe(r.reporter_id))}</strong> reportó ${ETIQUETA_REPORTE[r.result] || r.result} a las ${hora(r.reported_at || r.created_at)}</span>`
              )
              .join('')}</div>`
          : ''
      return `
      <div class="torneo-mesa ${esMia ? 'mia' : ''} ${TERMINALES.has(m.status) || m.status === 'bye' ? 'terminada' : 'falta'} torneo-mesa-${estadoDeMesa(m)}" data-nombres="${escapeHtml([m.player_a_id, m.player_b_id].filter(Boolean).map((id) => nombreDe(id).toLowerCase()).join(' '))}" data-estado="${estadoDeMesa(m)}">
        <div class="torneo-mesa-top">
          <span class="torneo-mesa-num" aria-label="Mesa ${m.table_number}">${m.table_number}</span>
          <span class="torneo-mesa-rotulo">Mesa ${m.table_number}${esMia ? ' · la tuya' : ''}</span>
          <span class="torneo-mesa-centro">${terminal && res && res.score_a != null && res.score_b != null && m.status !== 'bye' ? `<b class="torneo-mesa-marcador">${res.score_a}–${res.score_b}</b>` : ''}${chapaDeMesa(m)}</span>
          ${masDeMesa(terminal ? resolver : '', repeticionesDeMesaHtml(m, { enRondas: true }))}
        </div>
        ${lado(m.player_a_id, ganaA, m.check_in_a_at, false)}
        ${lado(m.player_b_id, ganaB, m.check_in_b_at, true)}
        ${terminal ? '' : resolver}
        ${enfrentados}
      </div>`
    })
    .join('')
  // Se cambia la tabla por una LISTA de enfrentamientos (tanda 298). Una
  // tabla de cuatro columnas obliga a leer las cabeceras para saber qué
  // es cada cosa; aquí la forma lo dice sola: número, uno, resultado,
  // otro. Y en el móvil ya no hace falta convertirla en tarjetas con
  // `data-etiqueta`, porque nunca fue una tabla.
  // El mapa (1392, modo juego): cada mesa con el color de su estado y, arriba,
  // la leyenda con cuántas hay de cada uno.
  return `${leyendaDeMesasHtml(mesas)}<div class="torneo-mesas torneo-mesas-mapa torneo-mesas-tarjetas">${filas}<p class="subtext torneo-mesas-nada hidden" id="torneoMesasNada">Ninguna mesa con ese nombre.</p></div>`
}

// El estado de una mesa en el mapa (1392): jugando (violeta y latiendo),
// disputa (rojo, la que pide a alguien), cerrada (verde) o sin empezar.
function estadoDeMesa(m) {
  if (TERMINALES.has(m.status)) return 'cerrada'
  if (m.status === 'disputed') return 'disputa'
  if (m.status === 'pending') return 'espera'
  return 'jugando'
}

function leyendaDeMesasHtml(mesas) {
  const cuenta = { jugando: 0, disputa: 0, cerrada: 0, espera: 0 }
  for (const m of mesas) cuenta[estadoDeMesa(m)]++
  const NOMBRE = { jugando: ['jugando', 'jugando'], disputa: ['en disputa', 'en disputa'], cerrada: ['terminada', 'terminadas'], espera: ['sin empezar', 'sin empezar'] }
  const partes = ['jugando', 'disputa', 'espera', 'cerrada'].filter((k) => cuenta[k])
  if (partes.length < 2 && !cuenta.disputa) return ''
  return `<p class="torneo-mesas-leyenda">${partes.map((k) => `<span class="torneo-leyenda-${k}"><i aria-hidden="true"></i>${cuenta[k]} ${NOMBRE[k][cuenta[k] === 1 ? 0 : 1]}</span>`).join('')}</p>`
}

// «⋯» de cada mesa (1377, la versión 2 de «El torneo, renovado»): «Corregir»
// una mesa ya cerrada y sus repeticiones se usan poco; plegados, la mesa es
// solo las dos caras y quién ganó. «Resolver» una mesa viva sigue a la vista.
function masDeMesa(...partes) {
  const dentro = partes.filter((x) => x && x.trim()).join('')
  return dentro ? `<details class="torneo-mesa-mas"><summary aria-label="Más de la mesa">${icons.moreHorizontal?.(18) || '⋯'}</summary><div class="torneo-mesa-mas-dentro">${dentro}</div></details>` : ''
}

// Las inscripciones de cada jornada, para quien lleva la liga (tanda
// 635): cuántos han mandado lista y el botón de cerrarla o reabrirla.
// Cada jornada se cierra por separado: la liga sigue admitiendo listas
// (y gente nueva) para las demás.
function jornadasAdminHtml() {
  if (ctx.torneo.format !== 'league' || !ctx.jornadas || !mando() || ['finished', 'cancelled'].includes(ctx.torneo.status)) return ''
  const activos = ctx.inscripciones.filter((i) => i.status === 'active')
  const fechas = Array.isArray(ctx.torneo.matchday_dates) ? ctx.torneo.matchday_dates : []
  const filas = []
  for (let n = 1; n <= numJornadas(ctx.torneo); n++) {
    if (jornadaEmpezada(ctx.jornadas, n)) continue
    const juegan = quienesJuegan(ctx.jornadas, n) || new Set()
    const con = activos.filter((i) => juegan.has(i.user_id))
    const cerrada = jornadaCerrada(ctx.jornadas, n)
    const fecha = fechas[n - 1] ? ` · ${escapeHtml(fechaCorta(fechas[n - 1]))}` : ''
    filas.push(`<li class="torneo-jornadas-admin-fila">
        <span><strong>Jornada ${n}</strong>${fecha}</span>
        <span class="torneo-chapa ${cerrada ? 'torneo-chapa-neutra' : 'torneo-chapa-exito'}">${cerrada ? 'Cerrada' : 'Abierta'}</span>
        <span class="subtext">${con.length} de ${activos.length} con lista</span>
        <button type="button" class="btn-secondary torneo-jornada-cerrar" data-jornada="${n}" data-cerrar="${cerrada ? 'no' : 'si'}">${cerrada ? 'Reabrir' : 'Cerrar inscripciones'}</button>
      </li>`)
  }
  if (!filas.length) return ''
  // 1377: la inscripción de la jornada que viene, a la vista; las demás,
  // plegadas (se cierran poco). La explicación larga se fue: cada fila dice
  // si está abierta y cuántos tienen lista.
  const [primera, ...resto] = filas
  return `<div class="torneo-jornadas-admin" id="torneoJornadasAdmin">
      <ul class="torneo-jornadas-admin-lista">${primera}</ul>
      ${resto.length ? `<details class="torneo-jornadas-mas"><summary>Las demás jornadas (${resto.length})</summary><ul class="torneo-jornadas-admin-lista">${resto.join('')}</ul></details>` : ''}
    </div>`
}

// La jornada que toca emparejar ya pasó de fecha (tanda 833): es justo
// el caso de la Liga FDN —J1 el 9 de octubre, sin pareos— y el aviso dice
// la salida en vez de dejar al organizador mirando un botón de la J1.
// «Pasó» = más de un día después de su hora: el mismo día todavía se está
// a tiempo de emparejarla.
function avisoDeFecha(n) {
  const fecha = (Array.isArray(ctx.torneo.matchday_dates) ? ctx.torneo.matchday_dates : [])[n - 1]
  if (!fecha || Date.now() - new Date(fecha).getTime() < 86400000) return ''
  const sigue = n < numJornadas(ctx.torneo) ? `pasa a la jornada ${n + 1}` : 'cierra la liga'
  return `<p class="subtext torneo-aviso-jornada">La jornada ${n} era el ${escapeHtml(fechaCorta(fecha))} y no tiene pareos. Si se jugó fuera de PokeDoc o no llegó a jugarse, «Saltar la jornada ${n}» la deja como no jugada (nadie suma puntos) y ${sigue}.</p>`
}

// Quién juega la jornada que toca, debajo del botón de emparejarla.
function avisoDeJornada(n) {
  const juegan = quienesJuegan(ctx.jornadas, n)
  if (!juegan) return ''
  // Sin ninguna lista para la jornada, juegan todos con la de la liga (801).
  if (!juegan.size) return `<p class="subtext torneo-aviso-jornada">Nadie ha mandado lista para la jornada ${n}: si sigue así, la juegan todos los activos con su lista de la liga.</p>`
  const activos = ctx.inscripciones.filter((i) => i.status === 'active')
  const con = activos.filter((i) => juegan.has(i.user_id)).map((i) => escapeHtml(nombreDe(i.user_id)))
  const sin = activos.filter((i) => !juegan.has(i.user_id)).map((i) => escapeHtml(nombreDe(i.user_id)))
  return `<p class="subtext torneo-aviso-jornada">Juegan la jornada ${n} (${con.length}): <strong>${con.join(', ') || 'nadie'}</strong>.${
    sin.length ? ` Sin lista, no la juegan: ${sin.join(', ')}.` : ''
  }</p>`
}

async function alternarJornada(boton) {
  const n = Number(boton.dataset.jornada)
  const cerrar = boton.dataset.cerrar === 'si'
  boton.disabled = true
  const error = await cerrarJornada(ctx.torneo.id, n, cerrar)
  if (error) {
    boton.disabled = false
    showToast(`No se ha podido ${cerrar ? 'cerrar' : 'reabrir'} la jornada ${n}: ${error.message}`, 'error')
    return
  }
  showToast(
    cerrar
      ? `Inscripciones de la jornada ${n} cerradas. Ya puedes emparejarla cuando toque.`
      : `Jornada ${n} reabierta: se pueden volver a mandar listas.`,
    'success'
  )
  await ctx.recargarFicha()
}

function pintarRondas() {
  const caja = $('torneoRondasCaja')
  // Una liga por jornadas se lleva desde aquí desde que abre inscripciones:
  // cada jornada se cierra por separado (tanda 635).
  const ligaPorJornadas = ctx.torneo.format === 'league' && Boolean(ctx.jornadas) && mando() && ctx.torneo.status === 'registration_open'
  // En persona con puerta no hay «Cerrar inscripciones» (1484): emparejar la R1
  // cierra la puerta (1453), así que el mando sale ya con el torneo abierto (1608).
  const conPuerta = mando() && ctx.torneo.status === 'registration_open' && ctx.torneo.modalidad === 'presencial' && (ctx.torneo.inscripcion || 'pedir') !== 'libre' && ctx.torneo.format !== 'league'
  const arrancado = ['registration_closed', 'in_progress', 'finished'].includes(ctx.torneo.status) || rondas.length > 0 || ligaPorJornadas || conPuerta
  if (!arrancado) {
    caja.classList.add('hidden')
    // Vacío también: en el Modo juez el mando vive fuera de la caja (1607).
    pintarSiCambia($('rondasAdmin'), '')
    return
  }
  caja.classList.remove('hidden')

  const actual = rondaActual()
  let admin = ''
  // Lo que va DEBAJO de los botones (tanda 635): quién juega la jornada
  // y las inscripciones de cada una. Fuera de la fila de botones, que es
  // flexible y no es sitio para un párrafo.
  let adminAvisos = ''
  if (mando() && ctx.torneo.status !== 'finished') {
    if (!actual && rondas.length < ctx.torneo.swiss_rounds) {
      const n = rondas.length + 1
      if (esLiga()) {
        // La ronda que toca dentro de su jornada (849). La PRIMERA es la que
        // empareja (y cierra) la jornada y la que se puede saltar; las demás
        // se generan con la misma gente y las mismas listas.
        const j = jornadaDeRonda(ctx.torneo, n)
        const k = rondaEnJornada(ctx.torneo, n)
        const varias = rondasPorJornada(ctx.torneo) > 1
        if (k === 1) {
          // El botón sale siempre (801): si la jornada sigue abierta, emparejarla
          // la cierra. Y al lado, saltarla (833): una jornada que no se jugó en
          // PokeDoc dejaba la liga clavada en ella para siempre.
          admin =
            `<button class="btn-primary" id="btnGenerarPareos">Generar pareos de la jornada ${j}${varias ? ` (ronda 1 de ${rondasPorJornada(ctx.torneo)})` : ''}</button>` +
            `<button class="btn-secondary" id="btnSaltarJornada">Saltar la jornada ${j}</button>`
          adminAvisos = avisoDeFecha(j)
          if (ctx.jornadas) {
            adminAvisos +=
              avisoDeJornada(j) +
              (jornadaCerrada(ctx.jornadas, j)
                ? ''
                : `<p class="subtext torneo-aviso-jornada">Al emparejar la jornada ${j} se cierran sus inscripciones: ya no se podrá mandar ni cambiar la lista de esa jornada.</p>`)
          }
        } else {
          admin = `<button class="btn-primary" id="btnGenerarPareos">Generar la ronda ${k} de la jornada ${j}</button>`
          adminAvisos = `<p class="subtext torneo-aviso-jornada">La jornada ${j} sigue: ronda ${k} de ${rondasPorJornada(ctx.torneo)}, con la misma gente y las mismas listas.</p>`
        }
      } else {
        // Con puerta y abierto, este botón ES el cierre de inscripciones (1608).
        admin = `<button class="btn-primary" id="btnGenerarPareos">${conPuerta && n === 1 ? 'Cerrar inscripciones y generar la ronda 1' : `Generar pareos de la ronda ${n}`}</button>`
      }
    } else if (actual?.status === 'pending') {
      admin = `<button class="btn-primary" id="btnIniciarRonda">Iniciar ${actual.phase === 'swiss' && esLiga() ? `la ${nombreDeRonda(actual.round_number)}` : `ronda ${actual.round_number}`}</button>`
    } else if (actual?.status === 'active') {
      admin = `<button class="btn-primary" id="btnCerrarRonda">Cerrar ${actual.phase === 'swiss' && esLiga() ? `la ${nombreDeRonda(actual.round_number)}` : `ronda ${actual.round_number}`}</button>`
    } else if (!actual && rondas.length && ctx.torneo.status === 'in_progress') {
      // Todas las rondas cerradas y sin camino adelante: el estado en
      // el que te deja DESHACER una ronda del cut (o la siembra) tras
      // corregir algo. El ciclo normal nunca pasa por aquí — cerrar la
      // última suiza siembra el cut en el mismo acto —, así que estos
      // botones son el «continuar» de esa vuelta atrás, con los mismos
      // pasos que dio cerrarRonda en su día.
      const ultima = rondas[rondas.length - 1]
      if (ultima.phase === 'top_cut') {
        admin = `<button class="btn-primary" id="btnContinuarBracket">Continuar el bracket</button>`
      } else if (ctx.torneo.top_cut_size > 0) {
        admin = `<button class="btn-primary" id="btnSembrarCut">Sembrar el top cut</button>`
      } else {
        admin = `<button class="btn-primary" id="btnTerminarTorneo">Terminar el torneo</button>`
      }
    }
    // Deshacer la última ronda (pedido de Ibai, 2026-09-02): al lado
    // del paso normal del ciclo, siempre que haya algo que deshacer.
    if (rondas.length) {
      const ultima = rondas[rondas.length - 1]
      // Desde la 1344 va en el «⋯» del mando: al lado del botón de siempre se
      // pulsaba sin querer, y deshacer una ronda no es lo de cada ronda.
      admin += `<details class="torneo-mas torneo-mando-mas"><summary class="torneo-mas-boton" aria-label="Más acciones de la ronda">⋯</summary><div class="torneo-mas-menu"><button class="btn-secondary torneo-deshacer" id="btnDeshacerRonda">${
        rondaSaltada(ultima)
          ? `Recuperar la jornada ${jornadaDeRonda(ctx.torneo, ultima.round_number)}`
          : `Deshacer ${ultima.status === 'pending' ? `los pareos (R${ultima.round_number})` : `la ronda ${ultima.round_number}`}`
      }</button></div></details>`
    }
  }
  // 1450: fuera la fila de cajas «Ronda N · Terminada» (PINGU: «visualmente
  // es horripilante»). Las rondas son las pastillas de encima de las mesas y
  // el reloj va al lado de su título; aquí solo queda el aviso del check-in.
  const linea = '<span class="torneo-cuenta-checkin hidden" id="cuentaCheckin"></span>'
  // Esta caja es la cabecera del panel de rondas: el reloj grande, el
  // aviso de check-in y los botones del organizador. Rehacerla en cada
  // refresco movía TODO lo que hay debajo — «Tu partida» incluida — y es
  // media explicación de los clics perdidos (tanda 259).
  // EL MANDO (1344): lo que lleva el torneo, en una tarjeta con UN botón que
  // cambia según el momento (generar, iniciar, cerrar, continuar) y el «⋯»
  // con lo de deshacer. «Actualizar» se fue: la ficha se refresca sola (en
  // vivo y cada 10 s) desde hace muchas tandas.
  // 1377: el mando es UNA tarjeta: el anillo de cuántos han mandado lista
  // (liga entre jornadas), qué toca, el botón grande, la inscripción de esa
  // jornada y, plegado, quién juega y qué pasa al emparejar.
  const anillo = anilloDeListas(actual)
  const htmlRondas = `
    ${linea}
    ${admin ? `<div class="torneo-mando${anillo ? ' con-anillo' : ''}">${anillo?.html || ''}<div class="torneo-mando-texto"><span class="torneo-mando-rotulo">Llevas el torneo</span><b>${escapeHtml(anillo?.titulo || textoDelMando(actual))}</b>${anillo ? `<span class="torneo-mando-sub">${escapeHtml(anillo.sub)}</span>` : ''}</div>
      <span class="torneo-rondas-botones">${admin}</span>
      ${adminAvisos ? `<details class="torneo-mando-detalle"><summary>Quién juega y qué pasa al emparejar</summary>${adminAvisos}</details>` : ''}
      ${jornadasAdminHtml()}
    </div>` : `${adminAvisos}${jornadasAdminHtml()}`}`
  if (!pintarSiCambia($('rondasAdmin'), htmlRondas)) return pintarRondasResto(actual)
  if ($('btnGenerarPareos')) $('btnGenerarPareos').addEventListener('click', generarPareos)
  if ($('btnSaltarJornada')) $('btnSaltarJornada').addEventListener('click', saltarJornada)
  $('torneoJornadasAdmin')?.addEventListener('click', (e) => {
    const boton = e.target.closest('.torneo-jornada-cerrar')
    if (boton) void alternarJornada(boton)
  })
  if ($('btnIniciarRonda')) $('btnIniciarRonda').addEventListener('click', () => iniciarRonda(actual))
  if ($('btnCerrarRonda')) $('btnCerrarRonda').addEventListener('click', () => cerrarRonda(actual))
  if ($('btnDeshacerRonda')) $('btnDeshacerRonda').addEventListener('click', deshacerRonda)
  // Los tres «continuar» de la vuelta atrás: repiten el paso que dio
  // cerrarRonda en su día, ahora con los resultados ya corregidos.
  if ($('btnContinuarBracket'))
    $('btnContinuarBracket').addEventListener('click', async () => {
      await avanzarBracket(rondas[rondas.length - 1])
      await ctx.recargarFicha()
    })
  if ($('btnSembrarCut'))
    $('btnSembrarCut').addEventListener('click', async () => {
      await sembrarTopCut()
      await ctx.recargarFicha()
    })
  if ($('btnTerminarTorneo'))
    $('btnTerminarTorneo').addEventListener('click', async () => {
      await terminarTorneo('¡Torneo terminado! La clasificación de abajo es la final.')
      await ctx.recargarFicha()
    })

  pintarRondasResto(actual)
}

// El selector de una liga (1350, PINGU: las dieciocho pastillas «J1·R1…J6·R3»
// eran un lío): arriba la tira de jornadas, con su color (jugada, en juego, no
// se jugó), y debajo las rondas de la jornada elegida. Null si no es una liga
// de varias rondas por jornada (entonces van las pastillas de siempre).
function selectorDeLigaHtml(vista) {
  if (!esLiga() || rondasPorJornada(ctx.torneo) <= 1 || !vista || vista.phase === 'top_cut') return null
  const t = ctx.torneo
  const jVista = jornadaDeRonda(t, vista.round_number)
  const suizas = rondas.filter((r) => r.phase !== 'top_cut')
  const tira = []
  for (let j = 1; j <= numJornadas(t); j++) {
    const delJ = suizas.filter((r) => jornadaDeRonda(t, r.round_number) === j).sort((a, b) => a.round_number - b.round_number)
    if (!delJ.length) {
      tira.push(`<span class="torneo-tj" aria-hidden="true">${j}</span>`)
      continue
    }
    // A medias (1 de 3 rondas cerradas) cuenta como en juego: pintarla como
    // acabada diría que esa jornada ya no tiene más rondas.
    const viva = delJ.some((r) => r.status !== 'finished') || delJ.length < rondasPorJornada(t)
    const saltada = delJ.every((r) => rondaSaltada(r))
    const destino = j === jVista ? vista : delJ.find((r) => r.status !== 'finished') || delJ[delJ.length - 1]
    tira.push(
      `<button type="button" class="torneo-tj ${viva ? 'viva' : saltada ? 'saltada' : 'fin'}${j === jVista ? ' activa' : ''}" data-ver-ronda="${destino.id}" aria-pressed="${j === jVista}" title="Jornada ${j}${saltada ? ' · no se jugó' : viva ? ' · en juego' : ''}">${j}</button>`
    )
  }
  const deJ = suizas.filter((r) => jornadaDeRonda(t, r.round_number) === jVista).sort((a, b) => a.round_number - b.round_number)
  const seg = deJ
    .map((r) => `<button type="button" class="seg-btn${r.id === vista.id ? ' activa' : ''}" data-ver-ronda="${r.id}">R${rondaEnJornada(t, r.round_number)}</button>`)
    .join('')
  const reloj = vista.status === 'active' && vista.ends_at ? '<span class="torneo-tj-reloj" id="cuentaGrande" role="timer" aria-label="Tiempo restante de la ronda">–:––</span>' : ''
  const cortes = rondas
    .filter((r) => r.phase === 'top_cut')
    .map((r) => `<button type="button" class="torneo-ronda-chip" data-ver-ronda="${r.id}">Cut R${r.round_number}</button>`)
    .join('')
  return `<div class="torneo-selector-liga">
    <div class="torneo-tira-j" role="group" aria-label="Jornada">${tira.join('')}</div>
    <div class="torneo-selector-rondas"><span class="torneo-selector-rot">Jornada ${jVista}</span><div class="seg" role="group" aria-label="Ronda de la jornada ${jVista}">${seg}</div>${reloj}${cortes}</div>
  </div>`
}

// Lo que dice el mando al lado de su botón (1344).
// El anillo del mando (1377): en una liga entre jornadas, cuántos activos han
// mandado lista para la jornada que toca emparejar. Solo quien ve las listas
// de todos (el que lleva la liga) lo sabe.
function anilloDeListas(actual) {
  if (!esLiga() || actual || !ctx.jornadas || rondas.length >= ctx.torneo.swiss_rounds) return null
  const n = rondas.length + 1
  if (rondaEnJornada(ctx.torneo, n) !== 1) return null
  const j = jornadaDeRonda(ctx.torneo, n)
  const juegan = quienesJuegan(ctx.jornadas, j)
  if (!juegan) return null
  const activos = ctx.inscripciones.filter((i) => i.status === 'active')
  const con = activos.filter((i) => juegan.has(i.user_id)).length
  const pct = activos.length ? Math.round((con / activos.length) * 100) : 0
  const fecha = (Array.isArray(ctx.torneo.matchday_dates) ? ctx.torneo.matchday_dates : [])[j - 1]
  return {
    titulo: `Jornada ${j}${fecha ? ` · ${fechaCorta(fecha)}` : ''}`,
    sub: `${con} de ${activos.length} han mandado lista`,
    html: `<span class="torneo-anillo" style="--p:${pct}" role="img" aria-label="${con} de ${activos.length} con lista"><b>${con}/${activos.length}<small>listas</small></b></span>`,
  }
}

function textoDelMando(actual) {
  if (ctx.torneo.status === 'finished') return 'Torneo terminado'
  if (!actual) return rondas.length ? 'Entre rondas' : 'Listo para empezar'
  const nombre = actual.phase === 'top_cut' ? `Top cut ${actual.round_number}` : esLiga() ? conMayuscula(nombreDeRonda(actual.round_number)) : `Ronda ${actual.round_number}`
  if (actual.status === 'pending') return `${nombre}: pareos hechos, falta iniciarla`
  const p = progresoDeMesas(partidas.filter((m) => m.round_id === actual.id))
  return p.todas ? `${nombre}: todas las mesas han terminado` : `${nombre} en juego`
}

// Las pastillas de las rondas (1450): las jugadas se tocan para ver sus mesas;
// las que faltan, apagadas, para saber cuántas quedan (lo único que contaba la
// fila de cajas «Ronda N · Terminada», que se fue). Una saltada lo dice.
function chipsDeRondasHtml(vista) {
  const t = ctx.torneo
  const corto = (n) => (esLiga() ? nombreDeRondaDeLiga(t, n, { corto: true }) : `R${n}`)
  const suizas = rondas.filter((r) => r.phase !== 'top_cut')
  const cortes = rondas.filter((r) => r.phase === 'top_cut')
  const partes = []
  for (let n = 1; n <= Math.max(t.swiss_rounds || 0, suizas.length); n++) {
    const r = suizas.find((x) => x.round_number === n)
    if (!r) {
      partes.push(`<span class="torneo-ronda-chip futura" title="Por jugar">${escapeHtml(corto(n))}</span>`)
      continue
    }
    const estado = r.status === 'active' ? ' viva' : rondaSaltada(r) ? ' saltada' : ''
    partes.push(`<button type="button" class="torneo-ronda-chip${estado}${vista?.id === r.id ? ' activa' : ''}" data-ver-ronda="${r.id}"${rondaSaltada(r) ? ' title="No se jugó"' : ''}>${escapeHtml(corto(r.round_number))}</button>`)
  }
  for (const r of cortes) partes.push(`<button type="button" class="torneo-ronda-chip${r.status === 'active' ? ' viva' : ''}${vista?.id === r.id ? ' activa' : ''}" data-ver-ronda="${r.id}">Cut R${r.round_number}</button>`)
  if (t.top_cut_size && !cortes.length) partes.push(`<span class="torneo-ronda-chip futura" title="Por jugar">Top ${t.top_cut_size}</span>`)
  return partes.length > 1 ? `<div class="torneo-rondas-chips" role="group" aria-label="Rondas">${partes.join('')}</div>` : ''
}

// Lo que va DEBAJO de la cabecera de rondas. Vive aparte para poder
// pintarlo aunque la cabecera no haya cambiado (ver pintarRondas).
function pintarRondasResto(actual) {
  const caja = $('torneoRondasCaja')
  if (actual) pintarPareoManual(actual)
  else $('pareoManual').innerHTML = ''

  // El historial: cualquier ronda pasada se puede repasar (los /pareos
  // /ronda/:n del original, aquí como pestañitas). Sin elegir, la viva.
  const elegida = rondas.find((r) => r.id === rondaVista) || null
  const paraMesas = elegida || actual || rondas[rondas.length - 1]
  const deLiga = selectorDeLigaHtml(paraMesas)
  const pestanas = deLiga ?? chipsDeRondasHtml(paraMesas)
  // Igual que «Tu partida»: la tabla de mesas se vuelve a montar con cada
  // evento en vivo del torneo, y ahí dentro están los botones del juez.
  // Si sale el mismo HTML, no se toca (y así los escuchas de abajo tampoco
  // hacen falta: sus botones siguen siendo los mismos nodos de antes).
  // Con la ronda en juego, el contador de mesas va al lado del título
  // (tanda 394): es la pestaña a la que mira el organizador para saber
  // si ya puede cerrar.
  const contador =
    paraMesas?.status === 'active' ? contadorDeMesasHtml(progresoDeMesas(partidas.filter((m) => m.round_id === paraMesas.id))) : ''
  // 1450: el reloj de la ronda va al lado del título (antes vivía en la fila
  // de cajas «Ronda N · Terminada», que se fue); en una liga lo lleva su tira.
  const relojMesas = !deLiga && paraMesas?.status === 'active' && paraMesas.ends_at ? '<span class="torneo-mesas-reloj" id="cuentaGrande" role="timer" aria-label="Tiempo restante de la ronda">–:––</span>' : ''
  const mandos = pestanas || filtroDeMesasHtml(paraMesas || {})
  const htmlMesas = paraMesas
    ? `<div class="torneo-mesas-cabecera"><h4 class="torneo-mesas-titulo">${paraMesas.phase === 'top_cut' ? 'Top cut — mesas' : `Mesas de la ${nombreDeRonda(paraMesas.round_number)}`}${paraMesas.status === 'finished' ? (rondaSaltada(paraMesas) ? '' : ' (cerrada)') : ''}</h4>${relojMesas}${contador ? `<div class="torneo-mesas-progreso">${contador}</div>` : ''}</div>${mandos ? `<div class="torneo-mesas-mandos${deLiga ? ' con-liga' : ''}">${pestanas}${filtroDeMesasHtml(paraMesas)}</div>` : ''}${pintarMesas(paraMesas)}`
    : ''
  // El reloj se rearma SIEMPRE, antes de la guarda: se apaga y se vuelve
  // a poner en cada pasada, y saltárselo lo dejaría parado.
  arrancarReloj(actual)
  if (yaEstaPintado('mesas', htmlMesas)) return
  $('mesasContenido').innerHTML = htmlMesas
  // Lo escrito en el buscador sobrevive a los repintados en vivo: se pone
  // DESPUÉS de pintar (dentro del HTML, cada tecla cambiaría el HTML y
  // repintaría la lista entera).
  const buscador = $('torneoMesasBuscar')
  if (buscador) {
    buscador.value = mesasBusca
    buscador.addEventListener('input', () => {
      mesasBusca = buscador.value
      filtrarMesas()
    })
  } else mesasBusca = ''
  if (!$('mesasContenido').querySelector(`[data-filtro-mesas="${filtroMesas}"]`)) filtroMesas = 'todas'
  $('mesasContenido').querySelectorAll('[data-filtro-mesas]').forEach((b) =>
    b.addEventListener('click', () => {
      filtroMesas = b.dataset.filtroMesas
      $('mesasContenido').querySelectorAll('[data-filtro-mesas]').forEach((o) => o.classList.toggle('activa', o === b))
      filtrarMesas()
    })
  )
  filtrarMesas()
  // El reloj de al lado del título nace en «–:––»: se rellena ya.
  tictacYa?.()
  document.querySelectorAll('[data-ver-ronda]').forEach((b) =>
    b.addEventListener('click', () => {
      rondaVista = b.dataset.verRonda
      pintarRondas()
    })
  )

  engancharRepeticiones($('mesasContenido'))
  document.querySelectorAll('[data-resolver]').forEach((sel) => {
    sel.addEventListener('change', () => {
      if (!sel.value) return
      const partida = partidas.find((m) => m.id === sel.dataset.resolver)
      // Corregir una mesa ya firme pide confirmación: un select se
      // cambia con un mal toque y esto pisa un resultado de verdad.
      if (
        TERMINALES.has(partida.status) &&
        !window.confirm(`Vas a CAMBIAR el resultado ya cerrado de la mesa ${partida.table_number}. ¿Seguro?`)
      ) {
        sel.value = ''
        return
      }
      // Si no se pudo (un juez sin la migración, o la base dijo que no),
      // el desplegable vuelve a «Resolver…»: dejarlo con la opción
      // elegida haría creer que la mesa está resuelta.
      void resolverPartida(partida, sel.value).then((ok) => {
        if (ok === false) sel.value = ''
      })
    })
  })
  void rellenarChapasArquetipo(caja)
}

// ── Quién se lleva cada premio (tanda 516) ──
//
// Los premios que apuntó quien organiza (tanda 352), cruzados con la
// clasificación FINAL —con corte, manda el corte—: cada premio con quién
// se lo lleva. Y quien lleva el torneo apunta a quién se lo ha dado ya, que
// es lo que pregunta el que ganó y lo que se olvida en un torneo de treinta.
async function cargarEntregas() {
  const { data, error } = await supabase.from('tournament_prize_deliveries').select('user_id,delivered_at').eq('tournament_id', ctx.torneo.id)
  entregasPremios = error ? null : new Map((data || []).map((f) => [f.user_id, f.delivered_at]))
}

const fechaCorta = (iso) => new Date(iso).toLocaleDateString('es-ES', { day: 'numeric', month: 'short' })

function repartoDePremiosHtml() {
  if (ctx.torneo.status !== 'finished') return ''
  const premios = premiosDeTorneo(ctx.torneo)
  if (!premios.length) return ''
  const reparto = quienSeLleva(premios, clasificacionFinal().map((e) => e.playerId))
  const lleva = mando()
  const persona = (id) => {
    const dado = entregasPremios?.get(id)
    let estado = ''
    if (entregasPremios && dado) {
      estado = `<span class="torneo-premio-dado">${icons.checkCircle(14)} Dado el ${fechaCorta(dado)}</span>${
        lleva ? ` <button type="button" class="link-btn" data-premio-dado="${escapeHtml(id)}" data-si="0">Deshacer</button>` : ''
      }`
    } else if (entregasPremios && lleva) {
      estado = `<button type="button" class="link-btn" data-premio-dado="${escapeHtml(id)}" data-si="1">Marcar como dado</button>`
    } else if (entregasPremios) {
      estado = '<span class="subtext">Pendiente</span>'
    }
    return `<li class="${id === miId() ? 'torneo-fila-yo' : ''}"><span>${escapeHtml(nombreDe(id))}</span> ${estado}</li>`
  }
  const filas = reparto
    .map((p) => {
      let quienes
      if (!p.jugadores) quienes = '<p class="subtext">Lo reparte quien organiza: no sale de la clasificación.</p>'
      else if (p.todos) quienes = `<p class="subtext">Para los ${p.jugadores.length} participantes.</p>`
      else if (!p.jugadores.length) quienes = '<p class="subtext">Nadie llegó a ese puesto.</p>'
      else quienes = `<ul class="torneo-reparto-quien">${p.jugadores.map(persona).join('')}</ul>`
      return `<li class="torneo-reparto-premio">
          <div><span class="torneo-premio-puesto">${escapeHtml(p.puesto)}</span> <span class="torneo-premio-que">${escapeHtml(p.premio)}</span></div>
          ${quienes}
        </li>`
    })
    .join('')
  const falta = entregasPremios === null && lleva ? `<p class="subtext">${escapeHtml(avisoDeMigracion('supabase-migration-torneos-premios-entrega.sql'))}</p>` : ''
  return `<section class="torneo-reparto" aria-labelledby="torneoRepartoTitulo">
      <h3 class="torneo-mesas-titulo" id="torneoRepartoTitulo">${icons.trophy(16)} Quién se lleva cada premio</h3>
      <ul class="torneo-reparto-lista">${filas}</ul>
      <p class="subtext">Los premios los da quien organiza el torneo. PokeDoc no cobra ni paga nada.</p>
      ${falta}
    </section>`
}

async function marcarPremioDado(boton) {
  boton.disabled = true
  const { error } = await supabase.rpc('torneos_premio_entregado', { p_torneo: ctx.torneo.id, p_usuario: boton.dataset.premioDado, p_entregado: boton.dataset.si === '1' })
  if (error) {
    showToast(faltaLaRpc(error) ? avisoDeMigracion('supabase-migration-torneos-premios-entrega.sql') : error.message || 'No se ha podido apuntar.', 'error')
    boton.disabled = false
    return
  }
  await cargarEntregas()
  pintarClasificacion()
}

// ── La repetición de una partida (tanda 496) ──
//
// Un jugador adjunta la repetición de SU partida, guardada antes en
// /repeticiones (hasta tres: un BO3). La ven los dos jugadores, quien lleva
// el torneo y sus jueces, y para ellos es lo que pasó de verdad cuando los
// reportes no casan. Quién la ve lo decide la base, no este `if`.
const sinMayusculas = (x) => String(x || '').trim().toLowerCase()

// `enRondas`: la tabla de «Rondas», que es donde un juez añade la de mesa
// (en «Tu partida» solo se enlaza: el mismo formulario dos veces en la
// página serían dos campos con el mismo id).
function repeticionesDeMesaHtml(m, { enRondas = false } = {}) {
  const yo = miId()
  const esMia = Boolean(yo && (m.player_a_id === yo || m.player_b_id === yo))
  const todas = repeticionesMesas.filter((r) => r.match_id === m.id)
  const reps = todas.filter((r) => !r.publica)
  // Una mesa pendiente o un bye no tienen partida que ver.
  const hayPartida = m.status !== 'pending' && m.status !== 'bye' && m.player_a_id && m.player_b_id
  const mias = reps.filter((r) => r.user_id === yo).length
  const puedeAdjuntar = esMia && hayPartida && mias < 3
  const deMesa = deMesaHtml(m, todas.filter((r) => r.publica), hayPartida && enRondas)
  if (!reps.length && !puedeAdjuntar) return deMesa
  const enlaces = reps.map((r) => {
    const delMismo = reps.filter((x) => x.user_id === r.user_id)
    const n = delMismo.length > 1 ? ` (${delMismo.indexOf(r) + 1})` : ''
    const texto = r.user_id === yo ? `Tu repetición${n}` : `Repetición de ${nombreDe(r.user_id)}${n}`
    return `<span class="torneo-rep"><a href="/repeticiones?r=${encodeURIComponent(r.replay_id)}">${ICONOS_REPETICION.reproducir(14)} ${escapeHtml(texto)}</a>${
      r.user_id === yo ? ` <button type="button" class="link-btn" data-quitar-rep="${m.id}" data-rep="${escapeHtml(r.replay_id)}">Quitar</button>` : ''
    }</span>`
  })
  const adjuntar = puedeAdjuntar
    ? `<button type="button" class="link-btn" data-adjuntar-rep="${m.id}">${mias ? 'Adjuntar otra repetición' : 'Adjuntar la repetición'}</button>`
    : ''
  return `${deMesa}<div class="torneo-mesa-reps">${enlaces.join('')}${adjuntar}</div>`
}

// ── La repetición DE MESA (tanda 555) ──
//
// La añade un juez —o quien lleva el torneo— con el registro que le pasa
// un jugador, y la ve todo el mundo en «Rondas». No es obligatoria: una
// mesa puede tener una, hasta tres (un BO3), o ninguna. El formulario vive
// fuera del DOM por lo mismo que el registro de «Tu partida»: la tabla de
// mesas se repinta con cada evento del torneo, y lo pegado no se pierde.
let formDeMesa = null // { matchId, texto, aviso }

function deMesaHtml(m, publicas, hayPartida) {
  const juez = Boolean(mando() || ctx.esJuez)
  const puedeAnadir = juez && hayPartida && publicas.length < 3 && !repeticionesMesas.sinDeMesa
  const enlaces = publicas.map(
    (r, k) =>
      `<span class="torneo-rep torneo-rep-mesa"><a href="/repeticiones?r=${encodeURIComponent(r.replay_id)}">${ICONOS_REPETICION.reproducir(14)} ${publicas.length > 1 ? `Repetición de la mesa (${k + 1})` : 'Repetición de la mesa'}</a>${
        juez ? ` <button type="button" class="link-btn" data-quitar-de-mesa="${m.id}" data-rep="${escapeHtml(r.replay_id)}">Quitar</button>` : ''
      }</span>`
  )
  let formulario = ''
  if (puedeAnadir && formDeMesa?.matchId === m.id) {
    formulario = `<div class="torneo-rep-form">
        <label class="sr-only" for="torneoDeMesaTexto">Registro de TCG Live de la mesa ${m.table_number}</label>
        <textarea id="torneoDeMesaTexto" class="torneo-registro-texto" rows="4" spellcheck="false" placeholder="Pega aquí el registro de TCG Live que te ha pasado un jugador de la mesa ${m.table_number}…"></textarea>
        ${formDeMesa.aviso ? `<p class="torneo-rep-aviso" role="alert">${escapeHtml(formDeMesa.aviso)}</p>` : ''}
        <div class="torneo-rep-form-botones">
          <button type="button" class="btn-primary" data-guardar-de-mesa="${m.id}">${formDeMesa.aviso ? 'Añadirla igual' : 'Añadir a la mesa'}</button>
          <button type="button" class="link-btn" data-cancelar-de-mesa>Cancelar</button>
        </div>
        <p class="subtext">La verá todo el mundo en «Rondas», con la mesa.</p>
      </div>`
  } else if (puedeAnadir) {
    formulario = `<button type="button" class="link-btn" data-anadir-de-mesa="${m.id}">${publicas.length ? 'Añadir otra repetición de la mesa' : 'Añadir la repetición de la mesa'}</button>`
  }
  if (!enlaces.length && !formulario) return ''
  return `<div class="torneo-mesa-reps torneo-mesa-reps-publicas">${enlaces.join('')}${formulario}</div>`
}

async function guardarDeMesa(boton) {
  const m = partidas.find((x) => x.id === boton.dataset.guardarDeMesa)
  const texto = document.getElementById('torneoDeMesaTexto')?.value || formDeMesa?.texto || ''
  if (!m || !texto.trim()) return showToast('Pega primero el registro de la partida.', 'error')
  formDeMesa = { ...formDeMesa, texto }
  boton.disabled = true
  try {
    const { leerRegistro } = await import('../repeticiones/registro.js')
    const lectura = leerRegistro(texto)
    if (lectura.error) throw new Error(lectura.error)
    // ¿Es la partida de ESTA mesa? Los nombres del registro contra los de
    // TCG Live de la inscripción. Si no casan, se avisa una vez: puede ser
    // que alguien se inscribiera sin poner su nombre de TCG Live.
    const deLaMesa = [m.player_a_id, m.player_b_id].map((id) => String(ctx.inscripciones.find((i) => i.user_id === id)?.tcg_live_username || '').trim())
    const casan = lectura.jugadores.slice(0, 2).every((j) => deLaMesa.some((x) => sinMayusculas(x) === sinMayusculas(j)))
    if (!casan && !formDeMesa.aviso) {
      formDeMesa = {
        ...formDeMesa,
        aviso: `Los jugadores del registro (${lectura.jugadores.slice(0, 2).join(' y ')}) no son los nombres de TCG Live de esta mesa (${deLaMesa.map((x) => x || 'sin nombre de TCG Live').join(' y ')}). ¿Es la partida de la mesa ${m.table_number}?`,
      }
      boton.disabled = false
      pintarRondas()
      return
    }
    const ronda = rondas.find((r) => r.id === m.round_id)
    const yaHay = repeticionesMesas.filter((r) => r.match_id === m.id && r.publica).length
    const titulo = [ctx.torneo.name, ronda ? `Ronda ${ronda.round_number}` : '', `Mesa ${m.table_number}`, yaHay ? `${yaHay + 1}.ª partida` : '']
      .filter(Boolean)
      .join(' · ')
      .slice(0, 120)
    const fin = finDelRegistro(lectura)
    const fila = await guardarRepeticion({
      registro: texto,
      titulo,
      jugadores: lectura.jugadores.slice(0, 2),
      ganador: fin?.ganador || null,
      turnos: lectura.eventos.filter((e) => e.tipo === 'turno').length,
      compartida: true,
    })
    await adjuntarDeMesa(m.id, fila.id)
    formDeMesa = null
    showToast(`Repetición añadida a la mesa ${m.table_number}: la ve todo el mundo en «Rondas».`, 'success')
    await ctx.recargarFicha()
  } catch (err) {
    showToast(err.message || 'No se ha podido añadir.', 'error')
    boton.disabled = false
  }
}

async function quitarDeLaMesa(boton) {
  boton.disabled = true
  try {
    await quitarDeMesa(boton.dataset.quitarDeMesa, boton.dataset.rep)
    showToast('Quitada de la mesa. La repetición sigue en tus repeticiones.', 'success')
    await ctx.recargarFicha()
  } catch (err) {
    showToast(err.message, 'error')
    boton.disabled = false
  }
}

function engancharRepeticiones(caja) {
  caja.querySelectorAll('[data-adjuntar-rep]').forEach((b) => b.addEventListener('click', () => elegirRepeticion(b)))
  caja.querySelectorAll('[data-quitar-rep]').forEach((b) => b.addEventListener('click', () => quitarRepeticion(b)))
  // Las de mesa (tanda 555).
  caja.querySelectorAll('[data-anadir-de-mesa]').forEach((b) =>
    b.addEventListener('click', () => {
      formDeMesa = { matchId: b.dataset.anadirDeMesa, texto: '', aviso: '' }
      pintarRondas()
      document.getElementById('torneoDeMesaTexto')?.focus()
    })
  )
  caja.querySelectorAll('[data-cancelar-de-mesa]').forEach((b) =>
    b.addEventListener('click', () => {
      formDeMesa = null
      pintarRondas()
    })
  )
  caja.querySelectorAll('[data-guardar-de-mesa]').forEach((b) => b.addEventListener('click', () => guardarDeMesa(b)))
  caja.querySelectorAll('[data-quitar-de-mesa]').forEach((b) => b.addEventListener('click', () => quitarDeLaMesa(b)))
  // Lo pegado se guarda fuera del DOM (y vuelve a su sitio si la tabla se
  // repinta: el HTML no lo lleva, para no repintar en cada tecla).
  const area = caja.querySelector('#torneoDeMesaTexto')
  if (area && formDeMesa) {
    area.value = formDeMesa.texto || ''
    area.addEventListener('input', () => {
      formDeMesa.texto = area.value
      // Otro registro: el aviso de antes ya no es de este.
      if (formDeMesa.aviso) {
        formDeMesa.aviso = ''
        caja.querySelector('.torneo-rep-aviso')?.remove()
        const b = caja.querySelector('[data-guardar-de-mesa]')
        if (b) b.textContent = 'Añadir a la mesa'
        // El DOM ya no es el HTML de la última pasada: sin olvidar su
        // firma, el mismo aviso otra vez se creería pintado y no saldría.
        olvidarPintado('mesas')
      }
    })
  }
}

// El botón se vuelve un desplegable con TUS repeticiones guardadas, las
// que se jugaron contra tu rival (por su nombre de TCG Live) primero.
async function elegirRepeticion(boton) {
  const matchId = boton.dataset.adjuntarRep
  const m = partidas.find((x) => x.id === matchId)
  if (!m) return
  boton.disabled = true
  let guardadas
  try {
    guardadas = await misRepeticiones(miId())
  } catch (err) {
    showToast(err.message, 'error')
    boton.disabled = false
    return
  }
  const yaPuestas = new Set(repeticionesMesas.filter((r) => r.match_id === matchId).map((r) => r.replay_id))
  const rivalId = m.player_a_id === miId() ? m.player_b_id : m.player_a_id
  const tcgRival = sinMayusculas(ctx.inscripciones.find((i) => i.user_id === rivalId)?.tcg_live_username)
  const contraRival = (r) => Boolean(tcgRival) && [r.jugador_a, r.jugador_b].some((j) => sinMayusculas(j) === tcgRival)
  // `sort` es estable: dentro de cada grupo sigue el orden de la base, de
  // la más nueva a la más vieja.
  const lista = guardadas.filter((r) => !yaPuestas.has(r.id)).sort((a, b) => contraRival(b) - contraRival(a))
  if (!lista.length) {
    const aviso = document.createElement('span')
    aviso.className = 'subtext'
    aviso.innerHTML = 'No tienes ninguna repetición guardada que adjuntar. <a href="/repeticiones">Guarda la de esta partida</a> y vuelve.'
    boton.replaceWith(aviso)
    return
  }
  const sel = document.createElement('select')
  sel.className = 'torneo-rep-elegir'
  sel.setAttribute('aria-label', 'Elige la repetición de esta partida')
  sel.innerHTML = `<option value="">Elige una de tus repeticiones…</option>${lista
    .map((r) => `<option value="${escapeHtml(r.id)}">${escapeHtml(r.titulo)}${contraRival(r) ? ' — contra tu rival' : ''}</option>`)
    .join('')}`
  boton.replaceWith(sel)
  sel.focus()
  sel.addEventListener('change', async () => {
    if (!sel.value) return
    sel.disabled = true
    try {
      await adjuntarATorneo(matchId, sel.value)
      showToast('Adjuntada. La ven tu rival y quien lleva o arbitra el torneo, y queda compartida: la abre cualquiera con su enlace.', 'success')
      await ctx.recargarFicha()
    } catch (err) {
      showToast(err.message, 'error')
      sel.disabled = false
    }
  })
}

async function quitarRepeticion(boton) {
  boton.disabled = true
  try {
    await quitarDeTorneo(boton.dataset.quitarRep, boton.dataset.rep)
    showToast('Quitada de la mesa. Sigue en «Tus repeticiones».', 'success')
    await ctx.recargarFicha()
  } catch (err) {
    showToast(err.message, 'error')
    boton.disabled = false
  }
}

// ── Reportar con el registro de TCG Live (tanda 512) ──
//
// Al acabar, TCG Live ya sabe quién ganó: lo dice la última línea del
// registro. Pegarlo aquí sirve para dos cosas a la vez: proponer el
// resultado (que confirmas TÚ: el botón no se pulsa solo) y dejar la
// repetición adjunta a la mesa, que es lo que mira un juez si los reportes
// no casan. Quién eras en el registro sale de tu nombre de TCG Live en la
// inscripción; si no casa, se pregunta.
//
// El estado vive fuera del DOM porque «Tu partida» se repinta entera cuando
// cambia algo (el rival hace check-in, reporta…), y perder el registro
// pegado a mitad de leerlo sería tirar el trabajo de alguien.
let registroMesa = null // { matchId, texto, abierto, lectura, yo, adjuntar }

// El ganador del «fin» es siempre uno de los dos: el lector solo reconoce
// la frase con uno de sus nombres dentro (registro.js).
const finDelRegistro = (lectura) => lectura?.eventos?.findLast((e) => e.tipo === 'fin') || null

// Qué partida se reportaría: la única abierta (en un BO3, la siguiente sin
// jugar) y solo si no la has reportado ya. null = nada que reportar.
function juegoPorReportar(mia, bo) {
  if (bo !== 3) {
    const ya = reportes.some((r) => r.match_id === mia.id && r.reporter_id === miId() && (r.game_number ?? 0) === 0)
    return ya ? null : 0
  }
  const { mios, confirmados } = juegosDeMesa(mia)
  const n = serieBo3(confirmados).siguiente
  return n && juegoAbierto(confirmados, n) && !mios[n] ? n : null
}

const puedoAdjuntarA = (m) => repeticionesMesas.filter((r) => r.match_id === m.id && r.user_id === miId()).length < 3

function registroHtml(juego, adjuntable) {
  if (juego === null && !adjuntable) return ''
  const titulo = juego === null ? 'Adjuntar el registro de TCG Live' : 'Reportar con el registro de TCG Live'
  return `<details class="torneo-registro" id="torneoRegistro">
      <summary>${titulo}</summary>
      <p class="subtext">Copia el registro de la partida en TCG Live y pégalo aquí. Lo leemos en tu navegador y te decimos quién ganó según el registro; el resultado lo confirmas tú.</p>
      <label class="sr-only" for="torneoRegistroTexto">Registro de la partida</label>
      <textarea id="torneoRegistroTexto" class="torneo-registro-texto" rows="4" spellcheck="false" placeholder="Pega aquí el registro de la partida…"></textarea>
      <button type="button" class="btn-secondary torneo-registro-leer" data-leer-registro>Leer el registro</button>
      <div class="torneo-registro-veredicto" id="torneoRegistroVeredicto" role="status"></div>
    </details>`
}

// Quién eras tú en el registro: tu nombre de TCG Live; si no está, el que
// NO es tu rival. Si no casa ninguno de los dos, null y se pregunta.
function quienEresEnElRegistro(lectura, mia) {
  if (registroMesa?.yo && lectura.jugadores.includes(registroMesa.yo)) return registroMesa.yo
  const tcgDe = (id) => sinMayusculas(ctx.inscripciones.find((i) => i.user_id === id)?.tcg_live_username)
  const rivalId = mia.player_a_id === miId() ? mia.player_b_id : mia.player_a_id
  const [mio, suyo] = [tcgDe(miId()), tcgDe(rivalId)]
  const yo = mio && lectura.jugadores.find((j) => sinMayusculas(j) === mio)
  if (yo) return yo
  const el = suyo && lectura.jugadores.find((j) => sinMayusculas(j) === suyo)
  return el ? lectura.jugadores.find((j) => j !== el) : null
}

function veredictoHtml(mia, juego, adjuntable, bo) {
  const lectura = registroMesa?.lectura
  if (!lectura) return ''
  if (lectura.error) return `<p class="torneo-registro-aviso">${escapeHtml(lectura.error)}</p>`
  const [a, b] = lectura.jugadores
  const yo = quienEresEnElRegistro(lectura, mia)
  if (!yo) {
    const mio = ctx.inscripciones.find((i) => i.user_id === miId())?.tcg_live_username
    const porque = mio
      ? `ninguno es «${escapeHtml(mio)}», el nombre de TCG Live de tu inscripción`
      : 'tu inscripción no tiene nombre de TCG Live para saberlo'
    return `<p>En el registro juegan <strong>${escapeHtml(a)}</strong> y <strong>${escapeHtml(b)}</strong>, y ${porque}. ¿Cuál de los dos eras tú?</p>
      <div class="torneo-registro-botones">
        <button type="button" class="btn-outline" data-registro-yo="${escapeHtml(a)}">${escapeHtml(a)}</button>
        <button type="button" class="btn-outline" data-registro-yo="${escapeHtml(b)}">${escapeHtml(b)}</button>
      </div>`
  }
  const rivalEnLog = yo === a ? b : a
  const rivalId = mia.player_a_id === miId() ? mia.player_b_id : mia.player_a_id
  const suTcg = ctx.inscripciones.find((i) => i.user_id === rivalId)?.tcg_live_username
  // No bloquea —puede haberse cambiado el nombre—, pero lo dice: es la
  // forma de pegar por error el registro de OTRA partida.
  const otraMesa =
    suTcg && sinMayusculas(suTcg) !== sinMayusculas(rivalEnLog)
      ? `<p class="torneo-registro-aviso">Ojo: tu rival en esta mesa es «${escapeHtml(suTcg)}» en TCG Live, y en el registro juegas contra «${escapeHtml(rivalEnLog)}». ¿Es el registro de esta partida?</p>`
      : ''
  const fin = finDelRegistro(lectura)
  const turnos = lectura.eventos.filter((e) => e.tipo === 'turno').length
  const enTurnos = turnos ? `, en ${turnos} ${turnos === 1 ? 'turno' : 'turnos'}` : ''
  const como = { premios: ' por premios', rendicion: ' por rendición' }[fin?.porque] || ''
  const gane = fin?.ganador === yo
  const frase = fin
    ? `<p>Según el registro, <strong>${gane ? 'ganaste tú' : 'ganó tu rival'}</strong>${como}${enTurnos}. En el registro eras <strong>${escapeHtml(yo)}</strong>${
        registroMesa.yo ? '' : ` <button type="button" class="link-btn" data-registro-yo="${escapeHtml(rivalEnLog)}">No, era ${escapeHtml(rivalEnLog)}</button>`
      }.</p>`
    : `<p class="torneo-registro-aviso">El registro no dice quién ganó: ¿está entero? ${juego === null ? '' : 'El resultado márcalo con los botones de arriba; '}la repetición sí se puede adjuntar.</p>`
  const reporta = fin && juego !== null
  if (!reporta && !adjuntable) return `${otraMesa}${frase}`
  const casilla =
    adjuntable && reporta
      ? `<label class="torneo-registro-casilla"><input type="checkbox" id="torneoRegistroAdjuntar"${registroMesa.adjuntar ? ' checked' : ''}> Guardar la repetición y adjuntarla a la mesa</label>`
      : ''
  const etiqueta = reporta
    ? `Reportar ${gane ? 'Victoria' : 'Derrota'}${bo === 3 ? ` en la ${juego}.ª partida` : ''}`
    : 'Guardar y adjuntar la repetición'
  const quienLaVe = adjuntable
    ? '<p class="subtext">Una vez adjunta, la ven tu rival y quien lleva o arbitra el torneo, y queda compartida: la abre cualquiera con su enlace.</p>'
    : ''
  return `${otraMesa}${frase}${casilla}${quienLaVe}
    <button type="button" class="btn-primary torneo-registro-confirmar" data-registro-confirmar>${etiqueta}</button>`
}

function engancharRegistro(caja, mia, juego, adjuntable, bo) {
  const det = caja.querySelector('#torneoRegistro')
  if (!det) return
  if (registroMesa?.matchId !== mia.id) registroMesa = { matchId: mia.id, texto: '', abierto: false, lectura: null, yo: null, adjuntar: true }
  const area = det.querySelector('#torneoRegistroTexto')
  const veredicto = det.querySelector('#torneoRegistroVeredicto')
  const repintar = () => {
    veredicto.innerHTML = veredictoHtml(mia, juego, adjuntable, bo)
  }
  det.open = registroMesa.abierto
  area.value = registroMesa.texto
  repintar()
  det.addEventListener('toggle', () => {
    registroMesa.abierto = det.open
  })
  area.addEventListener('input', () => {
    registroMesa.texto = area.value
    // Lo leído era de OTRO texto: proponer su resultado sería mentir.
    if (registroMesa.lectura) {
      registroMesa.lectura = null
      registroMesa.yo = null
      repintar()
    }
  })
  det.querySelector('[data-leer-registro]').addEventListener('click', async (ev) => {
    const boton = ev.currentTarget
    if (!area.value.trim()) {
      area.focus()
      return
    }
    boton.disabled = true
    try {
      // Bajo demanda: el lector de registros no lo necesita quien solo mira.
      const { leerRegistro } = await import('../repeticiones/registro.js')
      registroMesa.texto = area.value
      registroMesa.lectura = leerRegistro(area.value)
      registroMesa.yo = null
      repintar()
    } catch (err) {
      showToast(err.message || 'No se ha podido leer el registro.', 'error')
    } finally {
      boton.disabled = false
    }
  })
  veredicto.addEventListener('change', (ev) => {
    if (ev.target.id === 'torneoRegistroAdjuntar') registroMesa.adjuntar = ev.target.checked
  })
  veredicto.addEventListener('click', (ev) => {
    const yo = ev.target.closest('[data-registro-yo]')
    if (yo) {
      registroMesa.yo = yo.dataset.registroYo
      repintar()
      return
    }
    const ok = ev.target.closest('[data-registro-confirmar]')
    if (ok) void confirmarRegistro(mia, juego, adjuntable, ok)
  })
}

async function confirmarRegistro(mia, juego, adjuntable, boton) {
  const { lectura, texto } = registroMesa
  const yo = quienEresEnElRegistro(lectura, mia)
  const fin = finDelRegistro(lectura)
  const reporta = Boolean(fin && yo && juego !== null)
  const adjuntar = adjuntable && (!reporta || registroMesa.adjuntar)
  boton.disabled = true
  // Primero la repetición y luego el reporte: si los reportes no casan, la
  // mesa entra en disputa, y es justo entonces cuando el juez la necesita
  // puesta. Si adjuntar falla, el reporte sigue: es lo que se vino a hacer.
  let fallo = null
  if (adjuntar) {
    try {
      const actual = rondas.find((r) => r.id === mia.round_id)
      const titulo = [ctx.torneo.name, actual ? `Ronda ${actual.round_number}` : '', `Mesa ${mia.table_number}`, juego ? `${juego}.ª partida` : '']
        .filter(Boolean)
        .join(' · ')
        .slice(0, 120)
      const fila = await guardarRepeticion({
        registro: texto,
        titulo,
        jugadores: lectura.jugadores.slice(0, 2),
        ganador: fin?.ganador || null,
        turnos: lectura.eventos.filter((e) => e.tipo === 'turno').length,
      })
      await adjuntarATorneo(mia.id, fila.id)
    } catch (err) {
      fallo = err.message || 'No se ha podido adjuntar.'
    }
  }
  if (fallo && !reporta) {
    showToast(fallo, 'error')
    boton.disabled = false
    return
  }
  // Se suelta ANTES de reportar porque reportar repinta la ficha, y lo
  // repintado tiene que nacer vacío; si el reporte no entra, se recupera.
  const pegado = registroMesa
  registroMesa = null
  if (reporta) {
    if (!(await reportar(mia, fin.ganador === yo ? 'win' : 'loss', juego))) {
      registroMesa = pegado
      boton.disabled = false
    }
  } else {
    showToast('Adjuntada a la mesa.', 'success')
    await ctx.recargarFicha()
  }
  if (fallo) showToast(`El resultado va, pero la repetición no se ha adjuntado: ${fallo}`, 'error')
}

// CARA A CARA (Arena limpia, de la propuesta «Arena: siguientes mejoras»): lo
// que sabes de tu rival antes de sentarte, en una línea: su puesto, cómo va y
// qué hizo en la ronda anterior. Sale de lo que ya tiene la ficha.
function caraACaraHtml(rivalId, rivalNombre, actual) {
  if (!rivalId) return ''
  let e = null
  let puesto = 0
  try {
    const tabla = computeStandings(montarSnapshot(rondas.length))
    puesto = tabla.findIndex((x) => x.playerId === rivalId) + 1
    e = tabla[puesto - 1] || null
  } catch {}
  const previa = rondas.filter((r) => r.round_number < actual.round_number).sort((a, b) => b.round_number - a.round_number)[0]
  const mesa = previa ? partidas.find((m) => m.round_id === previa.id && (m.player_a_id === rivalId || m.player_b_id === rivalId)) : null
  let ultima = ''
  if (mesa) {
    const otro = mesa.player_a_id === rivalId ? mesa.player_b_id : mesa.player_a_id
    const r = resultadoDe(mesa.id)
    const gano = r && ((r.result === 'a_wins' && mesa.player_a_id === rivalId) || (r.result === 'b_wins' && mesa.player_b_id === rivalId))
    const perdio = r && ((r.result === 'b_wins' && mesa.player_a_id === rivalId) || (r.result === 'a_wins' && mesa.player_b_id === rivalId))
    ultima = !otro ? 'tuvo bye en la anterior' : gano ? `en la anterior ganó a ${nombreDe(otro)}` : perdio ? `en la anterior perdió con ${nombreDe(otro)}` : r?.result === 'draw' ? `en la anterior empató con ${nombreDe(otro)}` : ''
  }
  const partes = [puesto && e ? `va ${puesto}.º con ${e.wins}-${e.losses}-${e.draws}` : '', ultima].filter(Boolean)
  if (!partes.length) return ''
  return `<p class="torneo-cara-a-cara">${icons.users?.(14) || ''}<span><b>${escapeHtml(rivalNombre)}</b> ${escapeHtml(partes.join(' · '))}</span></p>`
}

function pintarMiPartida() {
  const caja = $('torneoMiPartida')
  const actual = rondaActual()
  // El `yo &&` NO es un adorno: sin sesión miId() es null, y una mesa
  // con bye tiene player_b_id a null — sin este guardia, «Tu partida»
  // le saldría a cualquier visitante con la mesa del bye dentro.
  const yo = miId()
  const mia = yo && actual
    ? partidas.find((m) => m.round_id === actual.id && (m.player_a_id === yo || m.player_b_id === yo))
    : null
  if (!mia) {
    caja.classList.add('hidden')
    olvidarPintado('miPartida')
    return
  }
  caja.classList.remove('hidden')

  const soyA = mia.player_a_id === miId()
  const rivalId = soyA ? mia.player_b_id : mia.player_a_id
  const rival = rivalId ? ctx.inscripciones.find((i) => i.user_id === rivalId) : null
  const miListo = soyA ? mia.check_in_a_at : mia.check_in_b_at
  const contenido = $('miPartidaContenido')

  if (mia.status === 'bye') {
    const html = '<p class="torneo-partida-nota">Tienes <strong>bye</strong> esta ronda: 3 puntos y a descansar.</p>'
    if (!yaEstaPintado('miPartida', html)) contenido.innerHTML = html
    return
  }
  if (TERMINALES.has(mia.status)) {
    // ENTRE RONDAS (1402, «El torneo, más sencillo», T3): antes, una línea
    // («Mesa 1 — ¡Ganaste esta ronda!») y a esperar sin saber a qué. Ahora tu
    // resultado en grande y, debajo, lo que viene y cuánto falta.
    const html = `${entreRondasHtml(mia, soyA, rival, actual)}${repeticionesDeMesaHtml(mia)}`
    if (!yaEstaPintado('miPartida', html)) {
      contenido.innerHTML = html
      engancharRepeticiones(contenido)
    }
    celebrarMiMesa(mia, soyA, rival, actual)
    return
  }
  if (mia.status === 'disputed') {
    // Con la repetición delante, el juez ve lo que pasó en vez de dos
    // palabras contra dos palabras: aquí es donde más sirve adjuntarla.
    const html = `<p class="torneo-partida-nota">Los reportes no coinciden: lo revisará el organizador o un juez. Si guardaste la repetición, adjúntala: la verán.</p>${repeticionesDeMesaHtml(mia)}`
    if (!yaEstaPintado('miPartida', html)) {
      contenido.innerHTML = html
      engancharRepeticiones(contenido)
    }
    return
  }
  // El TABLERO (tanda 298): tú a un lado, tu rival al otro y el marcador
  // en medio. Antes era una columna de párrafos —contexto, «vs rival»,
  // TCG Live, reloj, check-in, botones— todos del mismo peso, y en un
  // BO3 había que echar la cuenta de cabeza para saber por dónde ibas.
  const bo = actual.phase === 'top_cut' ? ctx.torneo.top_cut_bo : ctx.torneo.swiss_bo
  // TU MESA EN UNA PIEZA (1401, «El torneo, más sencillo», T1; PINGU: «dale
  // con todo lo recomendado»): la cabecera es la mesa y tu puesto. La ronda
  // va en el reloj, dentro del VS; «A una partida» sobraba (al mejor de 3
  // ya lo dice el marcador) y el TCG Live del rival va bajo su nombre, con
  // «Copiar». Antes la ronda salía tres veces en tu mesa.
  const rotuloRonda = actual.phase === 'top_cut' ? `Top cut ${actual.round_number}` : esLiga() ? conMayuscula(nombreDeRonda(actual.round_number)) : `Ronda ${actual.round_number}`
  const puesto = puestoCorto()
  const cabecera = `
    <div class="torneo-mesa-cab">
      <span class="torneo-mesa-cab-t">Mesa ${mia.table_number}</span>
      ${puesto ? `<span class="torneo-mesa-cab-puesto">${escapeHtml(puesto)}</span>` : ''}
      ${mesaMasHtml()}
    </div>`

  if (mia.status === 'pending') {
    const html = `${cabecera}<p class="subtext torneo-partida-nota">${escapeHtml(rotuloRonda)}: aún no ha empezado.</p>`
    if (yaEstaPintado('miPartida', html)) return
    contenido.innerHTML = html
    void rellenarChapasArquetipo(contenido)
    return
  }

  const rivalListo = soyA ? mia.check_in_b_at : mia.check_in_a_at
  // El reloj gigante se fue a la barra viva (tanda 298), que va pegada
  // arriba y no se pierde con el scroll. Aquí solo queda el aviso del
  // top cut, que no es un reloj sino lo contrario: que no lo hay.
  // Y desde la 1343 VUELVE, en grande, dentro de tu mesa (propuesta de
  // PINGU: «el cronómetro de ronda debería estar en la mesa»). En las demás
  // pestañas queda la pastilla de arriba. Lo pinta el tictac de arrancarReloj.
  // Desde la 1401 el reloj va DENTRO del VS, gordo y dorado (el anillo se
  // queda, pequeño, para el tictac de arrancarReloj, que lo busca por id).
  const reloj =
    actual.status === 'active'
      ? `<div class="torneo-duelo-reloj" id="mesaReloj">
           <span class="torneo-viva-anillo torneo-mesa-anillo" id="mesaAnillo" aria-hidden="true"><b>–:––</b></span>
           <b id="mesaRelojCifra">–:––</b>
           <small>${escapeHtml(rotuloRonda.toUpperCase())}</small>
           <span class="torneo-mesa-reloj-estado" id="mesaRelojEstado"></span>
         </div>`
      : actual.phase === 'top_cut'
        ? `<div class="torneo-duelo-reloj"><b>∞</b><small>${escapeHtml(rotuloRonda.toUpperCase())} · SIN LÍMITE</small></div>`
        : ''

  // El check-in va DENTRO del duelo, bajo cada jugador: es un estado de
  // esa persona, no una tabla aparte. El aviso de la ventana sigue
  // suelto, porque afecta a los dos.
  // Sin check-in en el torneo (1609): ni chapas, ni aviso, ni botón.
  const conCheckin = pideCheckin()
  const faltaCheckin = conCheckin && actual.status === 'active' && (!miListo || !rivalListo)
  const serie = bo === 3 ? serieBo3(juegosDeMesa(mia).confirmados) : null
  const mias = serie ? (soyA ? serie.ganadasA : serie.ganadasB) : 0
  const suyas = serie ? (soyA ? serie.ganadasB : serie.ganadasA) : 0
  // Con la FOTO de cada uno (1405, PINGU: «no cargan los avatares de la
  // gente ahí, en la mesa»); sin foto, la inicial con su color de siempre.
  const jugador = (nombre, sub, listo, inicial, color, perfil) => `
    <div class="torneo-duelo-jugador">
      <span class="torneo-duelo-cara" style="${perfil?.avatar_url ? avatarStyle(perfil) : `background:${color}`}">${perfil?.avatar_url ? '' : escapeHtml(inicial)}</span>
      <span class="torneo-duelo-nombre">${escapeHtml(nombre)}</span>
      <span class="torneo-duelo-sub">${sub}</span>
      ${conCheckin ? `<span class="torneo-duelo-checkin ${listo ? 'lista' : ''}">${listo ? '✓ Check-in hecho' : 'Check-in pendiente'}</span>` : ''}
    </div>`
  const miPerfil = ctx.inscripciones.find((i) => i.user_id === miId())?.perfil || null
  const miNombre = miPerfil?.username || 'Tú'
  const rivalNombre = rival?.perfil?.username || 'Rival'
  const checkin = `
    <div class="torneo-duelo">
      ${jugador('Tú', escapeHtml(miNombre), miListo, miNombre.slice(0, 1), colorDeNombre(miNombre), miPerfil)}
      <div class="torneo-duelo-medio">
        ${reloj}
        ${
          serie
            ? `<div class="torneo-duelo-marcador"><b class="${mias > suyas ? 'gana' : ''}">${mias}</b><i>—</i><b class="${suyas > mias ? 'gana' : ''}">${suyas}</b></div>
               <span class="torneo-duelo-vs">AL MEJOR DE 3</span>`
            : '<span class="torneo-duelo-vs">VS</span>'
        }
      </div>
      ${jugador(rivalNombre, `${chapaDe(rivalId) || ''}${rival?.tcg_live_username ? `<button type="button" class="torneo-duelo-tcg" data-copiar-tcg="${escapeHtml(rival.tcg_live_username)}" aria-label="Copiar ${escapeHtml(rival.tcg_live_username)}, su usuario de TCG Live">${escapeHtml(rival.tcg_live_username)} <i>Copiar</i></button>` : ''}`, rivalListo, rivalNombre.slice(0, 1), colorDeNombre(rivalNombre), rival?.perfil)}
    </div>
    ${
      faltaCheckin
        ? `<p class="torneo-checkin-aviso hidden" id="avisoCheckin">Quedan <strong id="cuentaCheckinPartida">–:––</strong> de check-in — quien no lo haga pierde la ronda.</p>
           <p class="torneo-checkin-perdido" data-checkin-falta role="status">${
             !miListo
               ? '<b>No hiciste check-in a tiempo.</b> Esta ronda la pierdes por no presentarte; ya no se puede dar resultado.'
               : `<b>${escapeHtml(rivalNombre)} no hizo check-in a tiempo.</b> La ronda es tuya: la mesa se cierra sola en unos segundos.`
           }</p>`
        : ''
    }
    ${caraACaraHtml(rivalId, rivalNombre, actual)}
    ${miListo || !conCheckin ? '' : '<button class="btn-primary torneo-boton-checkin" id="btnCheckin">Hacer check-in</button>'}`

  // Al mejor de tres, cada partida se marca por separado (tanda 291):
  // jugando un BO3 lo que la gente tiene delante es la partida que acaba
  // de terminar, no el resultado final echando la cuenta de cabeza.
  const miReporte = reportes.find((r) => r.match_id === mia.id && r.reporter_id === miId() && (r.game_number ?? 0) === 0)
  // ESPERANDO A TU RIVAL (1401, T2): antes, una línea gris. Ahora la tarjeta
  // con la mascota pensando, lo que has dicho y «Me he equivocado», que retira
  // tu parte (torneos_desreportar; la base no deja si el rival ya contestó).
  const botones =
    bo === 3
      ? panelBo3(mia, soyA)
      : miReporte
        ? `<div class="torneo-espera" role="status">
            <span class="torneo-espera-mascota mascota-3d" data-mascota="pensar" data-sin-globo aria-hidden="true"></span>
            <b>Has dicho ${escapeHtml(NOMBRE_DE_REPORTE[miReporte.result] || miReporte.result)}</b>
            <span>Esperando a que ${escapeHtml(rivalNombre)} lo confirme<i aria-hidden="true">…</i></span>
            <button type="button" class="link-btn torneo-espera-error" data-quitar="0">Me he equivocado</button>
          </div>`
        : `<h4 class="sr-only">Reportar resultado</h4>
      <div class="torneo-reportar">
        <button class="torneo-boton-resultado victoria" data-reporte="win">Victoria</button>
        <button class="torneo-boton-resultado derrota" data-reporte="loss">Derrota</button>
      </div>`
  // Aquí es donde más duele repintar de más: debajo están los botones de
  // Victoria y Derrota. Si el HTML es el mismo, no se toca nada.
  const juego = juegoPorReportar(mia, bo)
  const adjuntable = puedoAdjuntarA(mia)
  // «¿Algo raro?» (1401): el registro de TCG Live, la repetición y el juez en
  // UNA línea. Los de siempre siguen debajo (sus manejadores no cambian), pero
  // plegados hasta que se piden: esta línea solo los abre o los pulsa.
  const algoRaro = `<p class="torneo-algo-raro">¿Algo raro?
      ${juego != null || adjuntable ? '<button type="button" class="link-btn" data-raro="registro">Pegar el registro de TCG Live</button>' : ''}
      ${adjuntable ? '<button type="button" class="link-btn" data-raro="repeticion">Subir la repetición</button>' : ''}
      <button type="button" class="link-btn" data-raro="juez">Llamar al juez</button></p>`
  const html = `${cabecera}${checkin}${botones}${algoRaro}<div class="torneo-mesa-plegado">${registroHtml(juego, adjuntable)}${repeticionesDeMesaHtml(mia)}</div>`
  if (yaEstaPintado('miPartida', html)) return
  contenido.innerHTML = html
  tictacYa?.()
  // La entrada a la ronda (1402, T4): al empezar, una vez por mesa.
  const empezo = Date.parse(actual.started_at || '')
  if (actual.status === 'active' && mia.status === 'active' && !miReporte && Number.isFinite(empezo) && Date.now() - empezo < MINUTOS_DE_ENTRADA * 60e3) {
    const liga = esLiga() && actual.phase !== 'top_cut'
    entrarEnRonda({
      matchId: mia.id,
      ceja: liga ? `Jornada ${jornadaDeRonda(ctx.torneo, actual.round_number)} · ${ctx.torneo.name}` : ctx.torneo.name,
      titulo: actual.phase === 'top_cut' ? '¡TOP CUT!' : `¡RONDA ${liga ? rondaEnJornada(ctx.torneo, actual.round_number) : actual.round_number}!`,
      yo: { inicial: miNombre.slice(0, 1).toUpperCase(), color: colorDeNombre(miNombre), foto: miPerfil?.avatar_url ? avatarStyle(miPerfil) : '' },
      rival: { nombre: rivalNombre, inicial: rivalNombre.slice(0, 1).toUpperCase(), color: colorDeNombre(rivalNombre), foto: rival?.perfil?.avatar_url ? avatarStyle(rival.perfil) : '' },
      mesa: mia.table_number,
      minutos: actual.phase === 'top_cut' ? null : Number(ctx.torneo.round_time_minutes) || null,
      tcg: rival?.tcg_live_username || '',
    })
  }
  engancharRepeticiones(contenido)
  engancharRegistro(contenido, mia, juego, adjuntable, bo)
  void rellenarChapasArquetipo(contenido)
  if ($('btnCheckin')) $('btnCheckin').addEventListener('click', () => marcarListo(mia))
  contenido.querySelectorAll('[data-reporte]').forEach((b) => {
    b.addEventListener('click', () => reportar(mia, b.dataset.reporte, Number(b.dataset.juego || 0)))
  })
  contenido.querySelectorAll('[data-quitar]').forEach((b) => {
    b.addEventListener('click', () => desreportar(mia, Number(b.dataset.quitar)))
  })
  // «Copiar» el TCG Live del rival (1401): para mandarle la invitación.
  contenido.querySelector('[data-copiar-tcg]')?.addEventListener('click', async (e) => {
    const nombre = e.currentTarget.dataset.copiarTcg
    try {
      await navigator.clipboard.writeText(nombre)
      showToast(`Copiado: ${nombre}`, 'success')
    } catch {
      showToast(`Su usuario de TCG Live: ${nombre}`, 'info')
    }
  })
  // «¿Algo raro?» (1401): abre el registro, pulsa «Adjuntar la repetición» o
  // «Llamar al juez», que siguen siendo los de siempre.
  contenido.querySelectorAll('[data-raro]').forEach((b) =>
    b.addEventListener('click', () => {
      const que = b.dataset.raro
      if (que === 'registro') {
        const det = $('torneoRegistro')
        if (det) { det.open = true; det.closest('.torneo-mesa-plegado')?.classList.add('abierto'); det.scrollIntoView({ block: 'nearest', behavior: 'smooth' }); det.querySelector('textarea')?.focus({ preventScroll: true }) }
      } else if (que === 'repeticion') {
        contenido.querySelector('.torneo-mesa-plegado')?.classList.add('abierto')
        contenido.querySelector('[data-adjuntar-rep]')?.click()
      } else {
        document.dispatchEvent(new CustomEvent('torneo:llamar-juez'))
      }
    })
  )
}

// Tu mesa ya está y la ronda sigue (1402, T3): tu resultado en una tarjeta
// (el marcador y los puntos; sin mascota desde la 1404: acaba de salir en la
// celebración, justo antes) y «Siguiente»
// con las mesas que faltan en una barra. En una liga, además, las rondas de
// la jornada como casillas: es lo que se pregunta quien espera («¿cuántas
// me quedan hoy?»). En un suizo eso ya lo dice «Tu camino», al lado.
const ENTRE = {
  V: { clase: 'gana', titulo: (r) => `¡Ganaste a ${r}!`, pts: 3 },
  D: { clase: 'pierde', titulo: (r) => `Perdiste contra ${r}`, pts: 0 },
  E: { clase: 'empata', titulo: (r) => `Empate con ${r}`, pts: 1 },
}
function entreRondasHtml(mia, soyA, rival, actual) {
  const res = resultadoParaJugadorEn(mia, miId()).texto
  const t = ENTRE[res] || ENTRE.E
  const r = resultadoDe(mia.id)
  const marcador = r && (r.score_a != null || r.score_b != null) ? `${soyA ? r.score_a : r.score_b}-${soyA ? r.score_b : r.score_a}` : ''
  const liga = esLiga() && actual.phase !== 'top_cut'
  const porJornada = liga ? rondasPorJornada(ctx.torneo) : 0
  const jornada = liga ? jornadaDeRonda(ctx.torneo, actual.round_number) : 0
  const enJornada = liga ? rondaEnJornada(ctx.torneo, actual.round_number) : 0
  const rotulo = actual.phase === 'top_cut' ? `Top cut ${actual.round_number}` : liga && porJornada > 1 ? `Ronda ${enJornada} de la jornada ${jornada}` : liga ? `Jornada ${jornada}` : `Ronda ${actual.round_number}`
  const resultado = `<div class="torneo-entre-res torneo-entre-${t.clase}">
      <span class="torneo-entre-texto"><b>${escapeHtml(t.titulo(rival?.perfil?.username || 'tu rival'))}</b><small>${escapeHtml([rotulo, marcador, `mesa ${mia.table_number}`].filter(Boolean).join(' · '))}</small></span>
      <span class="torneo-entre-pts" aria-label="${t.pts} ${t.pts === 1 ? 'punto' : 'puntos'}">+${t.pts}</span>
    </div>`

  // Qué viene después de esta ronda.
  const totalSuizo = Number(ctx.torneo.swiss_rounds) || 0
  const corte = Number(ctx.torneo.top_cut_size) || 0
  let siguiente = ''
  if (actual.phase === 'top_cut') siguiente = res === 'V' ? 'Siguiente: la próxima ronda del top' : ''
  else if (liga) {
    if (enJornada < porJornada) siguiente = `Siguiente: ronda ${enJornada + 1} de la jornada ${jornada}`
    else if (jornada < numJornadas(ctx.torneo)) siguiente = `Hoy ya has terminado. Siguiente: jornada ${jornada + 1}`
    else siguiente = 'Era la última ronda de la liga'
  } else if (!totalSuizo || actual.round_number < totalSuizo) siguiente = `Siguiente: ronda ${actual.round_number + 1}${totalSuizo ? ` de ${totalSuizo}` : ''}`
  else siguiente = corte ? `Siguiente: el Top ${corte}` : 'Era la última ronda'

  const mesasRonda = partidas.filter((m) => m.round_id === actual.id)
  const progreso = progresoDeMesas(mesasRonda)
  const faltan = mesasQueFaltan(mesasRonda)
  const pct = progreso.total ? Math.round((progreso.terminadas / progreso.total) * 100) : 100
  // Si lo siguiente se juega hoy, espera a estas mesas; si no, solo cierran la ronda.
  const seguida = /^Siguiente: (ronda|el Top|la próxima)/.test(siguiente)
  const queFalta = progreso.todas
    ? 'Todas las mesas han terminado: en cuanto el organizador cierre la ronda, sale lo siguiente.'
    : `${seguida ? 'Empieza cuando acaben' : 'La ronda se cierra cuando acaben'} las mesas que quedan${faltan.pendientes.length && faltan.pendientes.length <= 4 ? ` (falta${faltan.pendientes.length > 1 ? 'n las' : ' la'} ${escapeHtml(fraseDeMesas(faltan.pendientes))})` : ''}${faltan.disputas.length ? `; ${faltan.disputas.length === 1 ? 'hay una disputa' : `hay ${faltan.disputas.length} disputas`} y un juez está en ello` : ''}.`
  let casillas = ''
  if (liga && porJornada > 1) {
    const primera = (jornada - 1) * porJornada + 1
    const pasos = []
    for (let k = 0; k < porJornada; k++) {
      const ronda = rondas.find((x) => x.phase !== 'top_cut' && x.round_number === primera + k)
      const mesa = ronda && partidas.find((m) => m.round_id === ronda.id && (m.player_a_id === miId() || m.player_b_id === miId()))
      const letra = mesa && TERMINALES.has(mesa.status) ? resultadoParaJugadorEn(mesa, miId()).texto : ''
      const clase = { V: 'gana', Bye: 'gana', D: 'pierde', E: 'empata' }[letra] || (k === enJornada ? 'ya' : '')
      pasos.push(`<li class="torneo-entre-casilla ${clase}"${letra ? ` aria-label="Ronda ${k + 1}: ${letra === 'V' || letra === 'Bye' ? 'ganada' : letra === 'D' ? 'perdida' : 'empate'}"` : ''}>R${k + 1}</li>`)
    }
    casillas = `<div class="torneo-entre-camino"><ol aria-label="Tus rondas de hoy">${pasos.join('')}</ol><em>Jornada ${jornada} de ${numJornadas(ctx.torneo)}</em></div>`
  }
  const sig = siguiente
    ? `<div class="torneo-entre-sig">
        <h4>${escapeHtml(siguiente)}</h4>
        <p>${queFalta} <b>${progreso.terminadas} de ${progreso.total}</b> terminadas</p>
        <div class="torneo-entre-barra" role="progressbar" aria-valuemin="0" aria-valuemax="${progreso.total}" aria-valuenow="${progreso.terminadas}" aria-label="Mesas terminadas"><i style="width:${pct}%"></i></div>
        ${casillas}
      </div>`
    : ''
  return `<div class="torneo-entre">${resultado}${sig}</div>`
}

// La pantalla de victoria o derrota de TU mesa (1391): una vez por mesa, y
// solo si se acaba de cerrar (con el torneo en juego, o hace menos de tres
// horas): abrir un torneo de hace meses no celebra su última ronda.
function celebrarMiMesa(mia, soyA, rival, ronda) {
  if (mia.status === 'bye' || yaCelebrada(mia.id)) return
  const r = resultadoDe(mia.id)
  const cuando = Date.parse(r?.created_at || r?.updated_at || '')
  const reciente = Number.isFinite(cuando) ? Date.now() - cuando < 3 * 3600e3 : ctx.torneo.status === 'in_progress'
  if (!reciente) return
  const res = resultadoParaJugadorEn(mia, miId()).texto
  if (!['V', 'D', 'E'].includes(res)) return
  const yo = miId()
  const tabla = computeStandings(montarSnapshot(rondas.length))
  const i = tabla.findIndex((e) => e.playerId === yo)
  const marcador = r && (r.score_a != null || r.score_b != null) ? `${soyA ? r.score_a : r.score_b}-${soyA ? r.score_b : r.score_a}` : ''
  celebrarRonda({
    matchId: mia.id,
    res,
    rival: rival?.perfil?.username || '',
    marcador,
    ronda: ronda.phase === 'top_cut' ? `Top cut ${ronda.round_number}` : esLiga() ? conMayuscula(nombreDeRonda(ronda.round_number)) : `Ronda ${ronda.round_number}`,
    puntos: res === 'V' ? 3 : res === 'E' ? 1 : 0,
    puesto: i >= 0 && ronda.phase !== 'top_cut' ? i + 1 : null,
    antes: puestosAntes()?.get(yo) ?? null,
    de: tabla.length || null,
  })
}

// Tu camino (1391): las rondas del torneo como niveles de un mapa — verde
// las ganadas, rojo las perdidas, la de ahora latiendo, las que faltan en
// gris y el Top al final con su trofeo. Solo en un torneo suizo: una liga de
// treinta rondas se queda con sus últimas cinco (formaHtml).
function caminoHtml(yo) {
  const total = Number(ctx.torneo.swiss_rounds) || 0
  if (!total || total > 12) return ''
  const actual = rondaActual()
  const pasos = []
  for (let n = 1; n <= total; n++) {
    const ronda = rondas.find((r) => r.phase !== 'top_cut' && r.round_number === n)
    const mia = ronda && partidas.find((m) => m.round_id === ronda.id && (m.player_a_id === yo || m.player_b_id === yo))
    let clase = ''
    let letra = ''
    if (mia && TERMINALES.has(mia.status)) {
      const t = resultadoParaJugadorEn(mia, yo).texto
      letra = t === 'Bye' ? 'B' : t
      clase = { V: 'gana', B: 'gana', D: 'pierde', E: 'empata' }[letra] || ''
    } else if (mia && actual && ronda.id === actual.id) {
      clase = 'vivo'
    }
    pasos.push(`<li class="torneo-camino-paso ${clase}"><span class="torneo-camino-bola">${letra || (clase === 'vivo' ? '<i></i>' : '')}</span><b>R${n}</b></li>`)
  }
  const corte = Number(ctx.torneo.top_cut_size) || 0
  if (corte) {
    const dentro = partidas.some((m) => rondas.find((r) => r.id === m.round_id)?.phase === 'top_cut' && (m.player_a_id === yo || m.player_b_id === yo))
    pasos.push(`<li class="torneo-camino-paso top${dentro ? ' dentro' : ''}"><span class="torneo-camino-bola">${icons.trophy?.(14) || ''}</span><b>Top ${corte}</b></li>`)
  }
  return `<ol class="torneo-camino" aria-label="Tu camino en el torneo">${pasos.join('')}</ol>`
}

// ── La clasificación por jornada y las listas de los rivales (tanda 219) ──
// En una LIGA, además de la general, cada jornada tiene su propia tabla:
// los mismos puntos y desempates, pero contando solo las mesas de esa
// ronda. Y si el organizador activó «listas a la vista», cada fila lleva
// un «Ver lista» que abre la decklist del rival — solo con el torneo ya
// en juego, que las listas se sellan al arrancar la R1.
// La clasificación corta (1448, «El torneo, de nuevo»; PINGU: «hay que
// scrollear un montonazo cuando hay muchísimos participantes»): el Top 8 (o el
// corte, si es mayor) y tu fila; la entera con «Ver los N», con buscador.
let clasifTodos = false
let clasifBusca = ''
const CLASIF_CORTA = 8
let vistaClasificacion = 'general' // 'general' o el número de una jornada
let listaRivalAbierta = null // user_id de la lista abierta en su ventana (tanda 394)
let historialAbierto = null // user_id del historial de partidas desplegado
const listasRivales = new Map() // user_id → fila de tournament_decklists (o null)

// ── El historial de un jugador (tandas 237-238, pedido por Ibai) ──
//
// Pulsar un nombre en la clasificación abre un MODAL centrado con SUS
// partidas del torneo: ronda a ronda, contra quién jugó y con qué mazo
// — la ficha del jugador que uno mira en Limitless al acabar un
// torneo. Los resultados son los mismos que ya enseña la pestaña de
// rondas; los MAZOS de los rivales salen solo cuando las listas pueden
// verse (chapaDe devuelve vacío si no), así que no se filtra nada.

// El resultado de una mesa DESDE el lado de un jugador.
function resultadoParaJugadorEn(m, userId) {
  if (m.status === 'bye') return { texto: 'Bye', clase: 'gana' }
  const o = outcomeDe(m)
  const soyA = m.player_a_id === userId
  if (o === 'draw') return { texto: 'E', clase: 'empata' }
  if (o === 'forfeit_both') return { texto: 'D', clase: 'pierde' }
  const gana = o === 'a_wins' || o === 'forfeit_b' ? soyA : !soyA
  return gana ? { texto: 'V', clase: 'gana' } : { texto: 'D', clase: 'pierde' }
}

// El modal, creado una sola vez y colgado del body: así el repintado de
// la clasificación (cada 10 s) no se lo lleva por delante mientras se
// está mirando. Es el patrón modal-overlay/modal-box de components.css,
// el mismo de los modales del perfil.
function modalHistorial() {
  let overlay = document.getElementById('torneoHistorialModal')
  if (overlay) return overlay
  overlay = document.createElement('div')
  overlay.id = 'torneoHistorialModal'
  overlay.className = 'modal-overlay hidden torneo-historial-modal'
  overlay.innerHTML = `<div class="modal-box" role="dialog" aria-modal="true" aria-label="Partidas del jugador">
    <div id="torneoHistorialContenido"></div>
  </div>`
  // Se cierra pulsando fuera de la caja o con Escape, como se espera de
  // cualquier modal.
  overlay.addEventListener('click', (e) => {
    if (e.target === overlay) cerrarHistorial()
  })
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && !overlay.classList.contains('hidden')) cerrarHistorial()
  })
  document.body.appendChild(overlay)
  return overlay
}

function cerrarHistorial() {
  historialAbierto = null
  document.getElementById('torneoHistorialModal')?.classList.add('hidden')
}

function abrirHistorialJugador(userId) {
  const mias = partidas
    .filter((m) => TERMINALES.has(m.status) && (m.player_a_id === userId || m.player_b_id === userId))
    .sort((a, b) => (numeroDeRonda(a.round_id) ?? 0) - (numeroDeRonda(b.round_id) ?? 0))
  if (!mias.length) {
    showToast('Ese jugador no tiene partidas cerradas todavía.', 'info')
    return
  }
  let v = 0
  let d = 0
  let e = 0
  const filas = mias
    .map((m) => {
      const r = resultadoParaJugadorEn(m, userId)
      if (r.clase === 'gana') v++
      else if (r.clase === 'pierde') d++
      else e++
      const n = numeroDeRonda(m.round_id)
      const esCut = rondas.find((x) => x.id === m.round_id)?.phase === 'top_cut'
      const rival = m.player_a_id === userId ? m.player_b_id : m.player_a_id
      const contra =
        m.status === 'bye' || !rival
          ? '<span class="torneo-historial-rival subtext">Bye — sin rival</span>'
          : `<span class="torneo-historial-rival">vs <strong>${escapeHtml(nombreDe(rival))}</strong>${chapaDe(rival)}</span>`
      return `<li>
        <span class="torneo-historial-ronda">${esCut ? `Cut·R${n ?? '?'}` : esLiga() && n ? nombreDeRondaDeLiga(ctx.torneo, n, { corto: true }) : `R${n ?? '?'}`}</span>
        <span class="torneo-historial-res torneo-historial-${r.clase}">${r.texto}</span>
        ${contra}
      </li>`
    })
    .join('')
  historialAbierto = userId
  const overlay = modalHistorial()
  overlay.querySelector('#torneoHistorialContenido').innerHTML = `
    <div class="torneo-historial-cabecera">
      <div class="torneo-historial-quien">
        <strong>${escapeHtml(nombreDe(userId))}</strong>${chapaDe(userId)}
        <span class="torneo-historial-record">${v}-${d}${e ? `-${e}` : ''}</span>
      </div>
      <button type="button" class="modal-close" id="btnCerrarHistorial" aria-label="Cerrar">×</button>
    </div>
    <p class="subtext torneo-historial-torneo">${escapeHtml(ctx.torneo.name)}</p>
    ${desempatesHtml(userId)}
    <ol class="torneo-historial-lista">${filas}</ol>`
  overlay.classList.remove('hidden')
  overlay.querySelector('#btnCerrarHistorial').addEventListener('click', cerrarHistorial)
  // Las chapas de los mazos llegan después, como en la tabla.
  void rellenarChapasArquetipo(overlay)
}

// Los desempates de un jugador (1351): salieron de la tabla y viven aquí.
function desempatesHtml(userId) {
  const e = computeStandings(montarSnapshot(rondas.length)).find((x) => x.playerId === userId)
  if (!e) return ''
  return `<p class="torneo-historial-desempates">${caraDe(userId, 'g')}<span><b>${e.matchPoints} pts</b> · OWP ${(e.owp * 100).toFixed(2)} % · OOWP ${(e.oowp * 100).toFixed(2)} %<br><span class="subtext">Con los mismos puntos, desempata quien ha tenido rivales más duros.</span></span></p>`
}

// Las jornadas (no las rondas, 849) que ya tienen algún resultado.
function jornadasConPuntos() {
  return [
    ...new Set(
      rondas
        .filter((r) => r.phase === 'swiss' && partidas.some((m) => m.round_id === r.id && TERMINALES.has(m.status)))
        .map((r) => jornadaDeRonda(ctx.torneo, r.round_number))
    ),
  ]
}

// Cuándo se ven las listas de los demás — y con ellas los arquetipos,
// que se deducen de ellas (tanda 230).
//
// Dos casos, y la diferencia importa:
//
//   · LISTA ABIERTA (casilla del organizador): desde que empieza a
//     jugarse. Es parte del formato — todo el mundo sabe a qué juega
//     todo el mundo y se prepara en consecuencia.
//   · LISTA CERRADA (lo normal): al TERMINAR el torneo, y ni un minuto
//     antes. Enseñar el mazo del rival a mitad de torneo le regala la
//     partida; enseñarlo cuando ya no se juega nada es lo que hace que
//     el histórico y el registro de enfrentamientos sirvan para algo.
//
// Esto decide lo que se PINTA. Lo que de verdad impide leer la lista de
// otro es la política de la base, que dice lo mismo.
function puedenVerseLasListas() {
  // TRES modos desde la tanda 241 (antes era un booleano): el modo
  // nuevo manda y el booleano viejo hace de respaldo para torneos de
  // antes de la migración.
  const modo = ctx.torneo.decklist_visibility || (ctx.torneo.show_opponent_decklists ? 'en_juego' : 'al_terminar')
  if (modo === 'nunca') return false
  if (ctx.torneo.status === 'finished') return true
  return modo === 'en_juego' && ctx.torneo.status === 'in_progress'
}

// ── La lista de un jugador, en una VENTANA (tanda 394) ──
//
// PINGU: «que las listas de los jugadores se abran en otra ventana y no
// abajo, porque si no, no se ven». Se desplegaban DEBAJO de la
// clasificación: con dieciséis filas, el «Ver lista» del primero la
// abría a una pantalla de distancia y parecía que el botón no hacía
// nada. Ahora sale encima de todo, como el historial de partidas: el
// mismo patrón modal-overlay/modal-box, colgado del body para que el
// repintado de la tabla cada diez segundos no se la lleve por delante.
let focoAntesDeLista = null

function modalLista() {
  let overlay = document.getElementById('torneoListaModal')
  if (overlay) return overlay
  overlay = document.createElement('div')
  overlay.id = 'torneoListaModal'
  overlay.className = 'modal-overlay hidden torneo-lista-modal'
  overlay.innerHTML = `<div class="modal-box modal-box-wide" role="dialog" aria-modal="true" aria-labelledby="torneoListaTitulo">
    <div id="torneoListaContenido"></div>
  </div>`
  overlay.addEventListener('click', (e) => {
    if (e.target === overlay) cerrarLista()
  })
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && !overlay.classList.contains('hidden')) cerrarLista()
  })
  document.body.appendChild(overlay)
  return overlay
}

function cerrarLista() {
  listaRivalAbierta = null
  document.getElementById('torneoListaModal')?.classList.add('hidden')
  // El foco vuelve al «Ver lista» que la abrió: si no, quien va con
  // teclado acaba al principio de la página.
  if (focoAntesDeLista?.isConnected) focoAntesDeLista.focus()
  focoAntesDeLista = null
}

async function abrirListaRival(userId) {
  if (!listasRivales.has(userId)) {
    const { data } = await supabase
      .from('tournament_decklists')
      .select('*')
      .eq('tournament_id', ctx.torneo.id)
      .eq('user_id', userId)
      .maybeSingle()
    listasRivales.set(userId, data || null)
  }
  // Mientras llegaba, se ha pedido OTRA (o se ha cerrado): esta ya no.
  if (listaRivalAbierta !== userId) return
  const lista = listasRivales.get(userId)
  if (!lista) {
    listaRivalAbierta = null
    showToast('Ese jugador no tiene lista entregada.', 'info')
    return
  }
  const p = lista.parsed_cards || {}
  // Dónde quedó, que es lo que se pregunta quien abre la lista de otro.
  const puesto = clasificacionFinal().findIndex((e) => e.playerId === userId)
  const overlay = modalLista()
  const contenido = overlay.querySelector('#torneoListaContenido')
  contenido.innerHTML = `
    <div class="torneo-lista-cabecera">
      <div class="torneo-lista-quien">
        <h3 id="torneoListaTitulo">Lista de ${escapeHtml(nombreDe(userId))}</h3>${chapaDe(userId)}
        <span class="subtext">${puesto >= 0 ? `${puesto + 1}.º · ` : ''}${p.total ?? '?'} cartas · ${escapeHtml(ctx.torneo.name)}</span>
      </div>
      <button type="button" class="modal-close" id="btnCerrarListaRival" aria-label="Cerrar">×</button>
    </div>
    <div class="torneo-lista-acciones">
      <button type="button" class="btn-primary" id="btnGuardarListaRival">Guardar en mis mazos</button>
      <a class="btn-secondary" href="${escapeHtml(enlaceConstructor(comoListaDeMeta(p), nombreDeLaCopia(userId)))}">Abrir en el constructor</a>
      ${botonesExportarHtml()}
    </div>
    <div class="torneo-decklist-visual" id="listaRivalCartas"></div>
    <details class="torneo-lista-texto">
      <summary>Ver como texto</summary>
      <pre class="torneo-decklist-cruda">${escapeHtml(lista.raw_text || '')}</pre>
    </details>`
  overlay.classList.remove('hidden')
  // Arriba del todo cada vez: la caja recuerda el scroll de la lista de
  // antes, y abrir la de otro a media altura parecería otra cosa.
  overlay.querySelector('.modal-box').scrollTop = 0
  overlay.querySelector('#btnCerrarListaRival').addEventListener('click', cerrarLista)
  overlay.querySelector('#btnCerrarListaRival').focus()
  engancharExportar(contenido, { nombre: nombreDe(userId), rawText: lista.raw_text, parsed: p })
  overlay.querySelector('#btnGuardarListaRival').addEventListener('click', (e) => guardarListaRival(e.currentTarget, p, userId))
  void rellenarChapasArquetipo(overlay)
  if (p.pokemon || p.trainer || p.energy) await pintarDecklistVisual(contenido.querySelector('#listaRivalCartas'), p)
}

// ── Guardarse la lista de otro (tanda 413) ──
//
// PINGU: «que tú siempre te puedas guardar el mazo que quieras». Desde la
// ventana de la lista, a «Mazos» de un toque —como mazo privado— o al
// constructor para tocarlo antes.
const nombreDeLaCopia = (userId) => {
  const arq = arquetipos.get(userId)
  return `${arq?.nombre ? `${arq.nombre} — ` : ''}${nombreDe(userId)}`.slice(0, 80)
}

// La decklist de torneo ({ quantity }) con la forma de una lista de /meta
// ({ count }), que es la que sabe convertir en enlace del constructor.
const comoListaDeMeta = (p) =>
  Object.fromEntries(['pokemon', 'trainer', 'energy'].map((s) => [s, (p?.[s] || []).map((l) => ({ ...l, count: l.quantity }))]))

async function guardarListaRival(boton, parsed, userId) {
  boton.disabled = true
  try {
    const r = await guardarListaEnMisMazos({ lista: parsed, nombre: nombreDeLaCopia(userId) })
    if (r.entrar) {
      location.href = enlaceParaEntrar()
      return
    }
    showToast(r.faltan ? `Guardado en tus mazos. Faltan ${r.faltan} cartas que no están en el catálogo: complétalo en el constructor.` : 'Guardado en tus mazos.', 'success')
    boton.outerHTML = `<a class="btn-primary" href="/constructor?mazo=${encodeURIComponent(r.mazo.id)}">Abrir mi copia</a>`
  } catch (err) {
    showToast(err.message || 'No se ha podido guardar.', 'error')
    boton.disabled = false
  }
}

// ── Cómo vas (721, J2) ──
//
// En la pestaña Jugar, debajo de tu mesa: tu fila de la clasificación,
// la del que va primero y las de al lado, con un «…» donde se salta. Lo
// que se viene a mirar entre ronda y ronda es «¿dónde estoy?», y eso
// estaba en otra pestaña, en una tabla de dieciséis filas iguales. Sale
// de la MISMA cuenta que la tabla (`computeStandings`): dos sitios que
// calcularan la posición podrían no estar de acuerdo.
export function filasAlrededor(tabla, yo) {
  const i = tabla.findIndex((e) => e.playerId === yo)
  if (i < 0) return []
  const quiero = [...new Set([0, i - 1, i, i + 1])].filter((k) => k >= 0 && k < tabla.length).sort((a, b) => a - b)
  return quiero.map((k, j) => ({ pos: k + 1, e: tabla[k], yo: k === i, salto: j > 0 && k - quiero[j - 1] > 1 }))
}

// «Tu puesto» (1376, la versión 2 de «El torneo, renovado»): en vez de cuatro
// filas de la tabla, tu puesto en grande con los puntos, el balance, la flecha
// y la forma. La tabla entera está a un toque, en Tabla. Sale de la MISMA
// cuenta que la tabla (`computeStandings`).
function pintarComoVas() {
  const caja = $('torneoComoVas')
  if (!caja) return
  const yo = miId()
  const titulo = caja.querySelector('h3')
  // Terminado, «Tu puesto» pasa a ser «Tu torneo» (1447): el puesto FINAL (el
  // del corte manda), tu camino entero y contra quién jugaste.
  if (ctx.torneo.status === 'finished' && !esLiga()) {
    const html = tuTorneoHtml(yo)
    caja.classList.toggle('hidden', !html)
    if (!html) return olvidarPintado('comoVas')
    if (titulo) titulo.textContent = 'Tu torneo'
    caja.classList.add('torneo-tu-torneo')
    if (yaEstaPintado('comoVas', html)) return
    $('comoVasContenido').innerHTML = html
    return
  }
  caja.classList.remove('torneo-tu-torneo')
  if (titulo) titulo.textContent = 'Tu puesto'
  const hayPuntos = partidas.some((m) => TERMINALES.has(m.status))
  const tabla = yo && hayPuntos ? computeStandings(montarSnapshot(rondas.length)) : []
  const i = tabla.findIndex((e) => e.playerId === yo)
  caja.classList.toggle('hidden', i < 0)
  if (i < 0) return olvidarPintado('comoVas')
  const e = tabla[i]
  const antes = puestosAntes()
  const plural = (n, uno, varios) => `${n} ${n === 1 ? uno : varios}`
  const html = `<div class="torneo-puesto">
      <span class="torneo-puesto-num">${i + 1}º</span>
      <span class="torneo-puesto-texto"><b>de ${tabla.length} · ${plural(e.matchPoints, 'punto', 'puntos')}</b><span>${plural(e.wins, 'ganada', 'ganadas')}, ${plural(e.losses, 'perdida', 'perdidas')}${e.draws ? `, ${plural(e.draws, 'empate', 'empates')}` : ''}</span></span>
      ${movimientoHtml(antes?.get(yo), i + 1)}
    </div>
    ${(!esLiga() && caminoHtml(yo)) || formaHtml(formaDe(yo))}
    <button type="button" class="link-btn" data-ir-pestana="clasificacion">Ver la tabla</button>`
  if (yaEstaPintado('comoVas', html)) return
  $('comoVasContenido').innerHTML = html
  $('comoVasContenido').querySelector('[data-ir-pestana]')?.addEventListener('click', () => {
    document.querySelector('#torneoPestanas [data-pestana="clasificacion"]')?.click()
    window.scrollTo({ top: 0, behavior: 'instant' })
  })
}

// «Tu torneo» (1447, «El torneo, de nuevo»): con el torneo terminado, lo tuyo
// en una tarjeta. El puesto es el del ORDEN FINAL (el corte manda, como en la
// clasificación), las rondas son tu camino y debajo, ronda a ronda, contra quién
// jugaste y cómo acabó (con su mazo si las listas se ven, regla 230).
function tuTorneoHtml(yo) {
  if (!yo) return ''
  const orden = clasificacionFinal()
  const i = orden.findIndex((e) => e.playerId === yo)
  if (i < 0) return ''
  const e = orden[i]
  const plural = (n, uno, varios) => `${n} ${n === 1 ? uno : varios}`
  const mias = partidas
    .filter((m) => (m.player_a_id === yo || m.player_b_id === yo) && TERMINALES.has(m.status))
    .map((m) => ({ m, r: rondas.find((x) => x.id === m.round_id) }))
    .filter((x) => x.r)
    .sort((a, b) => (a.r.phase === 'top_cut') - (b.r.phase === 'top_cut') || a.r.round_number - b.r.round_number)
  const filas = mias
    .map(({ m, r }) => {
      const rival = m.player_a_id === yo ? m.player_b_id : m.player_a_id
      const t = resultadoParaJugadorEn(m, yo).texto
      const clase = { V: 'gana', D: 'pierde', E: 'empata' }[t] || 'bye'
      const ronda = r.phase === 'top_cut' ? 'Top' : `R${r.round_number}`
      return `<li class="torneo-tt-rival">
        <span class="torneo-tt-ronda">${ronda}</span>
        <span class="torneo-tt-res ${clase}">${t === 'Bye' ? 'B' : escapeHtml(t)}</span>
        <span class="torneo-tt-nombre">${rival ? escapeHtml(nombreDe(rival)) : 'Bye'}</span>
        ${rival ? chapaDe(rival) || '' : ''}
      </li>`
    })
    .join('')
  return `<div class="torneo-tt-cabeza">
      <span class="torneo-tt-puesto">${i + 1}.º</span>
      <span class="torneo-tt-datos"><b>de ${orden.length}</b><span>${e.wins}-${e.losses}-${e.draws} · ${plural(e.matchPoints, 'punto', 'puntos')}</span></span>
    </div>
    ${caminoHtml(yo)}
    ${filas ? `<ol class="torneo-tt-rivales" aria-label="Contra quién jugaste">${filas}</ol>` : ''}
    <div class="torneo-tt-botones">
      <button type="button" class="btn-secondary" data-abrir-lista>Mi lista</button>
      <button type="button" class="btn-primary" data-compartir-mi-torneo="${i + 1}">${icons.share(16)} Compartir</button>
    </div>`
}

// «Compartir» de Tu torneo: la hoja común con tu puesto (como el del podio).
if (typeof document !== 'undefined') {
  document.addEventListener('click', (e) => {
    const b = e.target.closest?.('[data-compartir-mi-torneo]')
    if (!b || !ctx?.torneo) return
    const puesto = Number(b.dataset.compartirMiTorneo)
    import('../compartir-hoja.js')
      .then(({ abrirHojaCompartir }) =>
        abrirHojaCompartir({
          titulo: `${puesto}.º en ${ctx.torneo.name}`,
          texto: `Quedé ${puesto}.º en ${ctx.torneo.name} en PokeDoc\npokedoc.es/torneo?slug=${encodeURIComponent(ctx.torneo.slug || '')}`,
          nombre: `torneo-${String(ctx.torneo.slug || 'pokedoc').replace(/[^a-z0-9-]+/gi, '-')}`,
        })
      )
      .catch(() => {})
  })
}

// Tu próxima jornada (1349): entre jornadas de una liga en la que juegas, lo
// primero de Mi mesa es cuándo es, cuánto falta y qué te falta a ti (la lista).
// Desde la 1376 es LA tarjeta de Hoy: lo que te toca con UN botón grande
// («Mandar mi lista», que abre la ventana) y, si mandaste lista a una jornada
// anterior, «o usar la de la jornada N» de un toque. La cuenta atrás ya está en
// la cabecera (1375).
function pintarProximaJornada() {
  const caja = $('torneoProximaCaja')
  if (!caja) return
  const yo = miId()
  const juego = yo && ctx.inscripciones.some((i) => i.user_id === yo && i.status === 'active')
  const toca = esLiga() && juego && ctx.torneo.status === 'in_progress' && entreJornadas(ctx.torneo, rondas) ? proximaJornada(ctx.torneo, rondas) : null
  const fecha = toca?.fecha && Date.parse(toca.fecha) > Date.now() ? new Date(toca.fecha) : null
  caja.classList.toggle('hidden', !fecha)
  if (!fecha) return olvidarPintado('proxima')
  // Tu lista sale de TUS jornadas: «quién juega» (quienesJuegan) solo lo sabe
  // quien ve las listas de todos, y a un jugador le decía siempre «te falta».
  const mias = ctx.jornadas ? misJornadas(ctx.torneo, ctx.jornadas, yo) : []
  const conLista = Boolean(mias[toca.n - 1]?.lista)
  const tcg = ctx.inscripciones.find((i) => i.user_id === yo)?.tcg_live_username
  const anterior = !conLista && mias[toca.n - 1]?.abierta ? listaAnterior(mias, toca.n) : null
  const deDonde = anterior ? mias.find((x) => x.lista === anterior)?.n : null
  const cuando = `${fecha.toLocaleDateString('es-ES', { weekday: 'long', day: 'numeric', month: 'short' }).replace('.', '')} · ${fecha.toLocaleTimeString('es-ES', { hour: '2-digit', minute: '2-digit' })}`
  const html = `<span class="torneo-hoy-ceja">Jornada ${toca.n} · ${escapeHtml(cuando)}</span>
    <h3 class="torneo-hoy-titulo">${conLista ? `Listo: juegas la jornada ${toca.n}` : 'Te falta mandar tu lista'}</h3>
    <ul class="torneo-hoy-estado">
      <li class="ok">${icons.checkCircle(15)} Inscrito${tcg ? ` como <b>${escapeHtml(tcg)}</b>` : ''}</li>
      <li class="${conLista ? 'ok' : 'mal'}">${conLista ? `${icons.checkCircle(15)} Con lista` : `${icons.triangleAlert(15)} Sin lista: sin ella no la juegas`}</li>
      <li>${icons.clock(15)} Check-in ${ctx.torneo.checkin_minutes ?? 5} min antes de cada ronda</li>
    </ul>
    <button type="button" class="${conLista ? 'btn-secondary' : 'btn-primary'} torneo-hoy-boton" data-abrir-jornada="${toca.n}">${conLista ? 'Ver mi lista' : 'Mandar mi lista'}</button>
    ${deDonde ? `<button type="button" class="link-btn torneo-hoy-anterior" data-usar-anterior="${toca.n}">o usar la de la jornada ${deDonde} ›</button>` : ''}`
  if (yaEstaPintado('proxima', html)) return
  caja.innerHTML = html
  caja.querySelector('[data-abrir-jornada]')?.addEventListener('click', () => {
    document.dispatchEvent(new CustomEvent('torneo:abrir-lista', { detail: { jornada: toca.n } }))
  })
  caja.querySelector('[data-usar-anterior]')?.addEventListener('click', async (e) => {
    const boton = e.currentTarget
    boton.disabled = true
    const error = await enviarListaJornada(ctx.torneo.id, toca.n, anterior.raw_text, anterior.parsed_cards)
    if (error) {
      boton.disabled = false
      showToast(error.message || 'No se ha podido guardar la lista', 'error')
      return
    }
    showToast(`Lista de la jornada ${deDonde} puesta en la ${toca.n}: juegas esa jornada.`, 'success')
    await ctx.recargarFicha?.()
  })
}

// LA TABLA ARRANCA (1403, «El torneo, más sencillo», T5): con la primera
// ronda aún en juego, el podio salía con quien hubiera acabado antes, y al
// lado gente a cero puntos («¿por qué va tercero si no ha jugado?»). Hasta
// que se cierra una ronda, el aviso de lo que falta en vez del podio; la
// tabla de debajo sigue, que es la cuenta de verdad.
function tablaArrancaHtml() {
  const actual = rondaActual()
  if (!actual) return ''
  const { terminadas, total } = progresoDeMesas(partidas.filter((m) => m.round_id === actual.id))
  return `<p class="torneo-tabla-arranca" role="status">${icons.trophy?.(18) || ''}<span>La tabla arranca cuando acabe la <b>${escapeHtml(nombreDeRonda(actual.round_number))}</b>: van <b>${terminadas} de ${total}</b> mesas.</span></p>`
}

function pintarClasificacion() {
  const caja = $('torneoClasificacionCaja')
  const hayPuntos = partidas.some((m) => TERMINALES.has(m.status))
  // UN CANCELADO (1501) no tiene corte ni premios que repartir: la tabla es
  // «así iba» y arriba se dice hasta dónde se jugó. Si no se jugó nada, el
  // vacío lo dice en vez de «arranca cuando acabe la primera ronda».
  const cancelado = ctx.torneo.status === 'cancelled'
  const vacio = caja.parentElement?.querySelector('.torneo-panel-vacio')
  if (vacio) vacio.textContent = cancelado ? `${ctx.torneo.format === 'league' ? 'Esta liga se canceló' : 'Este torneo se canceló'} antes de empezar: no se jugó ninguna ronda.` : 'La clasificación arranca cuando acabe la primera ronda.'
  const titulo = caja.querySelector('h3')
  if (titulo) titulo.textContent = cancelado ? 'Así iba al cancelarse' : 'Clasificación'
  if (!hayPuntos) {
    caja.classList.add('hidden')
    return
  }
  caja.classList.remove('hidden')

  // Las pestañitas de una liga: General + una por jornada con puntos.
  const jornadas = ctx.torneo.format === 'league' ? jornadasConPuntos() : []
  if (vistaClasificacion !== 'general' && !jornadas.includes(vistaClasificacion)) vistaClasificacion = 'general'
  const chips = jornadas.length
    ? `<div class="torneo-rondas-chips torneo-clasif-chips">
        <button class="torneo-ronda-chip ${vistaClasificacion === 'general' ? 'activa' : ''}" data-ver-clasif="general">General</button>
        ${jornadas
          .map(
            (n) =>
              `<button class="torneo-ronda-chip ${vistaClasificacion === n ? 'activa' : ''}" data-ver-clasif="${n}">Jornada ${n}</button>`
          )
          .join('')}
      </div>`
    : ''

  // La tabla de una jornada nace del MISMO snapshot, quedándose solo con
  // las mesas de esa ronda; y solo lista a quien jugó en ella.
  const general = vistaClasificacion === 'general'
  const snapshot = montarSnapshot(rondas.length)
  if (!general) snapshot.matches = snapshot.matches.filter((m) => jornadaDeRonda(ctx.torneo, m.roundNumber) === vistaClasificacion)
  let tabla = computeStandings(snapshot)
  if (!general) tabla = tabla.filter((e) => e.gamesPlayed > 0)

  const verListas = puedenVerseLasListas()
  // El usuario de TCG Live solo para quien ha entrado. A un visitante
  // sin cuenta la base ni se lo manda (grant por columnas), así que la
  // columna se quita entera en vez de enseñar una fila de guiones.
  // Fuera la columna de TCG Live (1448): para quien juega está en su mesa, con
  // «Copiar», y en la tabla ensanchaba cada fila para nadie.
  const verTcgLive = false
  const corte = cancelado ? 0 : ctx.torneo.top_cut_size || 0
  const antes = general ? puestosAntes() : null
  const corto = Math.max(CLASIF_CORTA, corte)
  const recortar = general && !clasifTodos && tabla.length > corto + 2
  const miPuesto = tabla.findIndex((e) => e.playerId === miId())
  const columnas = 4 + (verListas ? 1 : 0)
  const lineaCorte = (n) => `<tr class="torneo-fila-corte" aria-hidden="true"><td colspan="${columnas + 1}"><span>Corte del Top ${n}</span></td></tr>`
  const filas = tabla
    .map((e, i) => {
      if (recortar && i >= corto && i !== miPuesto) return ''
      const antesDeEsta = (recortar && i === miPuesto && i >= corto) ? `<tr class="torneo-fila-hueco" aria-hidden="true"><td colspan="${columnas + 1}">···</td></tr>` : ''
      const trasEsta = general && corte > 0 && i === corte - 1 && (tabla.length > corte) ? lineaCorte(corte) : ''
      const insc = ctx.inscripciones.find((x) => x.user_id === e.playerId)
      const retirado = insc?.status === 'dropped' ? ' <span class="torneo-retirado">(retirado)</span>' : ''
      // Como en el original: mientras hay corte configurado, las plazas
      // que clasifican van marcadas (solo tiene sentido en la general).
      const dentro =
        general && corte > 0 && i + 1 <= corte && insc?.status !== 'dropped'
          ? ` <span class="torneo-marca-top">Top ${corte}</span>`
          : ''
      const verLista = verListas
        ? `<td class="col-lista"><button class="btn-secondary torneo-ver-lista" data-ver-lista="${escapeHtml(e.playerId)}">Ver lista</button></td>`
        : ''
      // El puesto como MEDALLA en los tres primeros, y tu fila marcada
      // (tanda 298): en una tabla de dieciséis filas iguales, lo primero
      // que busca cualquiera es dónde está él y quién va ganando.
      const medalla = i < 3 ? ` torneo-pos-${i + 1}` : ''
      // Con cara, forma y flecha (1351); los desempates (OWP y OOWP) salen de
      // la tabla y se ven al tocar a cada uno, en su historial (PINGU eligió
      // la recomendada).
      return `${antesDeEsta}
      <tr class="${e.playerId === miId() ? 'torneo-fila-yo' : ''}" data-nombre="${escapeHtml(nombreDe(e.playerId).toLowerCase())}">
        <td><span class="torneo-pos${medalla}">${i + 1}</span>${general ? movimientoHtml(antes?.get(e.playerId), i + 1) : ''}</td>
        <td><span class="torneo-clasif-quien">${caraDe(e.playerId)}<span><button type="button" class="torneo-jugador-historial" data-historial="${escapeHtml(e.playerId)}"
          title="Ver sus partidas y desempates">${escapeHtml(nombreDe(e.playerId))}</button>${chapaDe(e.playerId)}${retirado}${dentro}</span></span></td>
        ${verTcgLive ? `<td class="subtext col-tcg">${escapeHtml(insc?.tcg_live_username || '—')}</td>` : ''}
        <td><strong>${e.matchPoints}</strong></td>
        <td>${e.wins}-${e.losses}-${e.draws}${e.byesReceived ? ` (+${e.byesReceived} bye)` : ''}</td>
        <td class="col-forma">${formaHtml(formaDe(e.playerId))}</td>
        ${verLista}
      </tr>${trasEsta}`
    })
    .join('')
  // Debajo: «Ver los N» o, con la entera, el buscador y volver al Top.
  const pieTabla = !general || tabla.length <= corto + 2
    ? ''
    : clasifTodos
      ? `<div class="torneo-clasif-pie"><label class="torneo-buscar-gente"><span class="sr-only">Busca un jugador</span><input type="search" id="torneoClasifBuscar" placeholder="Busca un jugador" autocomplete="off" enterkeyhint="search" /></label><button type="button" class="btn-secondary" data-clasif-todos="no">Ver solo el Top ${corto}</button></div>`
      : `<div class="torneo-clasif-pie"><button type="button" class="btn-secondary" data-clasif-todos="si">Ver los ${tabla.length} jugadores</button></div>`
  const campeon = campeonDelTorneo()
  // El podio del final (tanda 217): el campeón grande en el centro y a
  // los lados quienes le acompañaron. Sustituye a la línea de texto de
  // antes — un torneo se acaba con una foto, no con un aviso. En la
  // vista de una jornada no pinta nada: esa foto es de la general.
  const podio = podioDelTorneo()
  const PUESTOS = ['Campeón', 'Finalista', 'Semifinalista', 'Semifinalista']
  // FUERA el top 4 de arriba (1471, Manso y PINGU: «la clasificación no me
  // gusta con el top 4 ahí arriba… la clasificación ya se ve bien y eso quita
  // un montón de espacio»). Ni el podio al final ni los «líderes» durante el
  // torneo: la tabla ya marca los tres primeros con su medalla y tu fila. Solo
  // queda, si TÚ estás en el podio, una línea con tu puesto y «Compartir».
  const miPodio = podio.indexOf(miId())
  const banner = !general
    ? ''
    : podio.length
    ? miPodio >= 0
      ? `<p class="torneo-podio-tuyo">${icons.trophy(16)} <span>Quedaste <b>${ctx.torneo.top_cut_size ? PUESTOS[miPodio].toLowerCase() : `${miPodio + 1}.º`}</b> de este torneo.</span>
          <button type="button" class="link-btn torneo-podio-compartir" data-podio-compartir="${miPodio}">${icons.share(14)} Compartir</button></p>`
      : ''
    : campeon
      ? `<div class="torneo-campeon">${icons.trophy(20)} Campeón del torneo: <strong>${escapeHtml(nombreDe(campeon))}</strong></div>`
      : ctx.torneo.status === 'in_progress' && tabla.length >= 3 && !rondas.some((r) => r.status === 'finished' && r.phase !== 'top_cut' && !rondaSaltada(r))
        ? tablaArrancaHtml()
        : ''
  const hasta = cancelado ? hastaDondeSeJugo(ctx.torneo, rondas) : null
  const avisoCancelado = hasta?.jugada
    ? `<div class="torneo-aviso-cancelado" role="note">${icons.info?.(18) || ''}<span><b>${ctx.torneo.format === 'league' ? 'Esta liga' : 'Este torneo'} se canceló ${hasta.corte ? textoDeCancelado(hasta, { corto: false, top: ctx.torneo.top_cut_size }) : textoDeCancelado(hasta, { corto: false }).replace(/^en /, 'después de ')}</b>La clasificación, los resultados y las listas se quedan como estaban. No hay campeón ni cuenta para el palmarés.</span></div>`
    : ''
  const htmlClasif = `
    ${avisoCancelado}
    ${banner}
    ${general && !cancelado ? repartoDePremiosHtml() : ''}
    ${general ? bracketHtml() : ''}
    ${chips}
    ${general ? '' : `<p class="subtext">Solo cuentan las mesas de la jornada ${vistaClasificacion}.</p>`}
    <div class="torneo-clasificacion-tabla">
      <table>
        <thead><tr><th>#</th><th>Jugador</th>${verTcgLive ? '<th class="col-tcg">TCG Live</th>' : ''}<th>Puntos</th><th>V-D-E</th><th class="col-forma">Últimos</th>${verListas ? '<th class="col-lista"></th>' : ''}</tr></thead>
        <tbody>${filas}</tbody>
      </table>
    </div>
    ${pieTabla}
    ${general && corte > 0 && !rondas.some((r) => r.phase === 'top_cut') ? `<p class="subtext torneo-nota-corte">Las plazas marcadas con «Top ${corte}» clasifican al corte.</p>` : ''}
    <details class="torneo-desempates">
      <summary>¿Cómo se desempata?</summary>
      <p>Con los mismos puntos, manda quién ha tenido rivales más duros —
      igual que en un torneo oficial:</p>
      <ol>
        <li><strong>Puntos</strong>: 3 por victoria, 1 por empate.</li>
        <li><strong>OWP</strong> — el porcentaje de victorias de TUS rivales.
        Si has ganado a gente que gana, subes.</li>
        <li><strong>OOWP</strong> — el de los rivales de tus rivales, para
        deshacer los empates que quedan.</li>
      </ol>
      <p class="subtext">Un jugador retirado sigue contando en el cálculo de
      quienes se enfrentaron a él, y los byes no cuentan como rival.</p>
    </details>`

  // La tabla entera se rehace en cada refresco. Si no ha cambiado nada,
  // no se toca: repintarla con la página desplazada da un salto y, si
  // alguien tenía abierta la lista de un rival, se le cerraba sola.
  if (yaEstaPintado('clasificacion', htmlClasif)) return
  $('clasificacionContenido').innerHTML = htmlClasif
  // El texto buscado se pone después: dentro del HTML, cada letra lo haría
  // «distinto» y la tabla se repintaría entera.
  const buscador = $('torneoClasifBuscar')
  if (buscador) buscador.value = clasifBusca
  filtrarClasificacion()
  vigilarMiFila(tabla)
  if (general) celebrarMiPodio(podio, tabla)

  // Las pestañitas y los «Ver lista», recién pintados: se enganchan aquí.
  document.querySelectorAll('[data-ver-clasif]').forEach((b) =>
    b.addEventListener('click', () => {
      const valor = b.dataset.verClasif
      vistaClasificacion = valor === 'general' ? 'general' : Number(valor)
      pintarClasificacion()
    })
  )
  document.querySelectorAll('[data-ver-lista]').forEach((b) =>
    b.addEventListener('click', () => {
      listaRivalAbierta = b.dataset.verLista
      focoAntesDeLista = b
      void abrirListaRival(listaRivalAbierta)
    })
  )
  // El historial de un jugador: pulsar su nombre abre el modal. Vive
  // colgado del body, así que el repintado de la tabla no lo toca.
  document.querySelectorAll('[data-historial]').forEach((b) =>
    b.addEventListener('click', () => abrirHistorialJugador(b.dataset.historial))
  )
  document.querySelectorAll('[data-premio-dado]').forEach((b) => b.addEventListener('click', () => marcarPremioDado(b)))
  // Las cartas de las chapas llegan después: el HTML se construye de una
  // vez y resolverlas es ir a la base.
  void rellenarChapasArquetipo(caja)
}

// El final (1394): si acabas en el podio de un torneo cerrado hace menos de
// tres días, la pantalla de campeón (una vez por torneo; `celebrarFinal`).
// Un torneo viejo no celebra nada aunque se abra por primera vez.
function celebrarMiPodio(podio, tabla) {
  const yo = miId()
  const puesto = podio.indexOf(yo) + 1
  if (!puesto || ctx.torneo.status !== 'finished') return
  const cerrado = Date.parse(ctx.torneo.updated_at || '')
  if (!Number.isFinite(cerrado) || Date.now() - cerrado > 3 * 86400e3) return
  const e = tabla.find((x) => x.playerId === yo)
  celebrarFinal({ torneoId: ctx.torneo.id, puesto, nombre: ctx.torneo.name, jugadores: tabla.length || null, record: e ? `${e.wins}-${e.losses}-${e.draws}` : '' })
}

// «Tú» a mano en la Tabla (1392, modo juego): en el móvil, con tu fila fuera
// de la pantalla, una pastilla abajo dice tu puesto y te lleva a ella. En el PC
// la tabla cabe y no sale (CSS).
let vigiaMiFila = null
// El buscador de la clasificación entera: esconde filas, no repinta (así no
// pierde el foco a cada letra).
function filtrarClasificacion() {
  const q = clasifBusca.trim().toLowerCase()
  document.querySelectorAll('#clasificacionContenido tbody tr').forEach((tr) => {
    if (!tr.dataset.nombre) {
      tr.hidden = Boolean(q)
      return
    }
    tr.hidden = Boolean(q) && !tr.dataset.nombre.includes(q)
  })
}
if (typeof document !== 'undefined') {
  document.addEventListener('click', (e) => {
    const b = e.target.closest?.('[data-clasif-todos]')
    if (!b || !ctx) return
    clasifTodos = b.dataset.clasifTodos === 'si'
    if (!clasifTodos) clasifBusca = ''
    pintarClasificacion()
    if (clasifTodos) document.getElementById('torneoClasifBuscar')?.focus({ preventScroll: true })
  })
  document.addEventListener('input', (e) => {
    if (e.target?.id !== 'torneoClasifBuscar') return
    clasifBusca = e.target.value
    filtrarClasificacion()
  })
}

function vigilarMiFila(tabla) {
  vigiaMiFila?.disconnect()
  vigiaMiFila = null
  const caja = $('clasificacionContenido')
  const fila = caja?.querySelector('tr.torneo-fila-yo')
  const i = tabla.findIndex((e) => e.playerId === miId())
  if (!fila || i < 0 || tabla.length < 8 || typeof IntersectionObserver !== 'function') return
  const e = tabla[i]
  const boton = document.createElement('button')
  boton.type = 'button'
  boton.className = 'torneo-tu-flota'
  boton.hidden = true
  boton.innerHTML = `${caraDe(miId())}<b>Tú · ${i + 1}º</b><span>${e.matchPoints} pts</span>${icons.arrowDown(16)}`
  boton.addEventListener('click', () => fila.scrollIntoView({ behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth', block: 'center' }))
  caja.appendChild(boton)
  vigiaMiFila = new IntersectionObserver(([v]) => { boton.hidden = v.isIntersecting })
  vigiaMiFila.observe(fila)
}

// El bracket del cut como en su clasificación: una columna por ronda
// (Final / Semifinales / Cuartos / Top N), cada mesa con el ganador en
// negrita y los byes a la vista.
function etiquetaFaseCut(mesas) {
  if (mesas === 1) return 'Final'
  if (mesas === 2) return 'Semifinales'
  if (mesas === 4) return 'Cuartos'
  return `Top ${mesas * 2}`
}

function bracketHtml() {
  const rondasCut = rondas.filter((r) => r.phase === 'top_cut')
  if (!rondasCut.length) return ''
  const columnas = rondasCut
    .map((r) => {
      const mesas = partidas.filter((m) => m.round_id === r.id).sort((a, b) => a.bracket_position - b.bracket_position)
      const cajas = mesas
        .map((m) => {
          const ganador = m.status === 'bye' ? m.player_a_id : resultadoDe(m.id)?.winner_id ?? null
          const linea = (id, esBye) => {
            const texto = esBye ? 'BYE' : id ? escapeHtml(nombreDe(id)) : '—'
            return `<p class="${ganador !== null && ganador === id ? 'torneo-bracket-gana' : ''}">${texto}</p>`
          }
          return `<div class="torneo-bracket-mesa">${linea(m.player_a_id, false)}${linea(m.player_b_id, m.is_bye || !m.player_b_id)}</div>`
        })
        .join('')
      return `<div class="torneo-bracket-col"><h5>${etiquetaFaseCut(mesas.length)} (R${r.round_number})</h5>${cajas}</div>`
    })
    .join('')
  return `<div class="torneo-bracket">${columnas}</div>`
}

// ── No repintar lo que no ha cambiado (tanda 258) ──
//
// La ficha se refresca sola cada 10 s, Y ADEMÁS con cada evento en vivo
// (mensajes de chat, reportes, resultados de CUALQUIER mesa). Con un
// torneo de verdad en marcha eso son varios repintados por segundo, y
// cada uno tira el HTML de «Tu partida» y lo vuelve a poner: la pantalla
// parpadea y, lo grave, los botones de Victoria/Derrota desaparecen y
// vuelven bajo el dedo — se pulsa uno y el clic se pierde, o cae en el
// que no era.
//
// La mayoría de esos repintados producen EXACTAMENTE el mismo HTML. Así
// que se guarda lo último que se pintó en cada caja y, si sale igual, no
// se toca el DOM: sin tocarlo no hay parpadeo, los botones no se mueven
// y los escuchas siguen enganchados donde estaban.
//
// Se compara el HTML que se va a PINTAR, no el que hay en la caja: hay
// piezas que se rellenan después (los sprites de los arquetipos), y
// leyendo el DOM de vuelta nunca coincidiría nada.
const ultimoPintado = new Map()

function yaEstaPintado(clave, html) {
  if (ultimoPintado.get(clave) === html) return true
  ultimoPintado.set(clave, html)
  return false
}

// Al salir de una caja por un camino que no pinta (mesa sin encontrar,
// panel escondido) hay que olvidar su firma: si no, al volver a ese
// mismo contenido se creería ya pintado y la caja se quedaría vacía.
function olvidarPintado(clave) {
  ultimoPintado.delete(clave)
}

// ── El meta del torneo (tanda 413) ──
//
// La pestaña «Meta»: qué mazos se jugaron, cuánto, y quién jugó cada uno
// en el orden en que quedó. Sale de los arquetipos que ya se deducen para
// las chapas, así que existe exactamente cuando las listas pueden verse.
let metaAbierto = null // la clave del arquetipo que se está mirando
let metaEnganchado = false

// Dónde quedó cada uno de verdad: con corte, manda el corte.
function clasificacionFinal() {
  const campeon = ctx.torneo.status === 'finished' ? podioDelTorneo()[0] ?? null : null
  return ordenFinal(computeStandings(montarSnapshot(rondas.length)), { rondas, partidas, campeon })
}

function pintarMeta() {
  const caja = $('torneoMetaCaja')
  if (!caja) return
  if (!puedenVerseLasListas() || !arquetipos.size) {
    caja.classList.add('hidden')
    olvidarPintado('meta')
    return
  }
  caja.classList.remove('hidden')
  const meta = agruparMeta(arquetipos, clasificacionFinal())
  // El arquetipo que se miraba puede desaparecer (llega una lista nueva
  // y lo recataloga): entonces se vuelve a la vista general.
  if (metaAbierto && !meta.arquetipos.some((g) => g.clave === metaAbierto)) metaAbierto = null
  const marcar = Boolean(mando() || ctx.esJuez)
  const orden = clasificacionFinal()
  const html = metaHtml(meta, metaAbierto, {
    chapa: (arq) => chapaArquetipoHtml(arq, { marcar }),
    nombreDe,
    enJuego: ctx.torneo.status !== 'finished',
    exportar: ctx.torneo.status === 'finished' && Boolean(mando()),
    // Cómo le fue a cada mazo (1444): con las mesas y resultados que ya hay.
    cifras: (clave) => cifrasDeArquetipo({ meta, clave, partidas, resultadoDe, orden, corte: ctx.torneo.top_cut_size || 0 }),
  })
  const contenido = $('metaContenido')
  if (!metaEnganchado) {
    metaEnganchado = true
    // UNA escucha en la caja, que no se repinta: los botones de dentro
    // sí, cada vez que cambia algo.
    contenido.addEventListener('click', (e) => {
      const fila = e.target.closest('[data-meta-arquetipo]')
      const volver = e.target.closest('[data-meta-volver]')
      const ver = e.target.closest('[data-meta-lista]')
      const imagen = e.target.closest('[data-meta-imagen]')
      const imagenArq = e.target.closest('[data-meta-imagen-arq]')
      if (imagen) {
        void descargarMetaComoImagen(imagen)
      } else if (imagenArq) {
        void descargarArquetipoComoImagen(imagenArq, imagenArq.dataset.metaImagenArq)
      } else if (fila) {
        metaAbierto = fila.dataset.metaArquetipo
        pintarMeta()
        contenido.querySelector('[data-meta-volver]')?.focus()
      } else if (volver) {
        const desde = metaAbierto
        metaAbierto = null
        pintarMeta()
        // El foco vuelve al mazo del que se venía, no al principio.
        ;[...contenido.querySelectorAll('[data-meta-arquetipo]')].find((b) => b.dataset.metaArquetipo === desde)?.focus()
      } else if (ver) {
        listaRivalAbierta = ver.dataset.metaLista
        focoAntesDeLista = ver
        void abrirListaRival(listaRivalAbierta)
      }
    })
  }
  if (yaEstaPintado('meta', html)) return
  contenido.innerHTML = html
  void rellenarChapasArquetipo(contenido)
}

// La imagen del meta para compartir (tanda 425). Su módulo dibuja a mano
// en un canvas y no lo necesita nadie más que quien la pide, así que se
// baja al pulsar. Los datos son los mismos que pinta la pestaña: el meta
// agrupado y la clasificación final, con el corte mandando.
// Apagado mientras se monta: tarda lo que tarden en llegar los sprites, y
// un segundo toque bajaría la imagen dos veces.
function topParaImagen(tabla) {
  const podio = ctx.torneo.status === 'finished' && rondas.some((r) => r.phase === 'top_cut') ? podioDelTorneo() : []
  return (podio.length ? podio : tabla.map((e) => e.playerId)).slice(0, 4)
}

async function descargarMetaComoImagen(boton) {
  boton.disabled = true
  try {
    const { descargarImagenMeta } = await import('./meta-imagen.js')
    const tabla = clasificacionFinal()
    await descargarImagenMeta({
      torneo: {
        nombre: ctx.torneo.name,
        fecha: ctx.torneo.start_at,
        rondas: rondas.filter((r) => r.phase !== 'top_cut').length,
        corte: ctx.torneo.top_cut_size || 0,
        liga: ctx.torneo.format === 'league',
      },
      meta: agruparMeta(arquetipos, tabla),
      jugadores: tabla.length,
      // El Top 4 es el del PODIO cuando hay corte y el torneo ha terminado
      // (1443, Ibai: «qué cojones el top 4»): campeón, finalista y los dos
      // semifinalistas, como en la ficha; sin corte, la clasificación.
      top: topParaImagen(tabla).map((id) => {
        const arq = arquetipos.get(id) || null
        return { nombre: nombreDe(id), mazo: arq?.nombre || null, arq }
      }),
    })
  } catch {
    showToast('No se ha podido montar la imagen.', 'error')
  } finally {
    boton.disabled = false
  }
}

// La imagen de UN mazo (1444), como las de poke_hive que pasó Ibai: lo mismo
// que la vista del arquetipo, en un 1080×1350 para compartir.
async function descargarArquetipoComoImagen(boton, clave) {
  boton.disabled = true
  try {
    const { descargarImagenArquetipo } = await import('./meta-imagen.js')
    const orden = clasificacionFinal()
    const meta = agruparMeta(arquetipos, orden)
    const cifras = cifrasDeArquetipo({ meta, clave, partidas, resultadoDe, orden, corte: ctx.torneo.top_cut_size || 0 })
    if (!cifras) return
    await descargarImagenArquetipo({
      torneo: { nombre: ctx.torneo.name, fecha: ctx.torneo.start_at, jugadores: orden.length },
      cifras,
    })
  } catch {
    showToast('No se ha podido montar la imagen.', 'error')
  } finally {
    boton.disabled = false
  }
}

function pintarCiclo() {
  pintarRondas()
  pintarMiPartida()
  pintarClasificacion()
  pintarComoVas()
  pintarProximaJornada()
  pintarMeta()
  ctx.alRepintar?.()

  // El sondeo ya no vive aquí: torneo.js refresca la ficha ENTERA cada
  // 10 s (inscripciones, mesas, chats y cola de jueces a la vez), que
  // era lo que faltaba para no depender del botón Actualizar.
}

export async function recargarCiclo() {
  await cargarCiclo()
}

// Lo que torneo.js pide al recibir un aviso que no trae los datos (un reporte):
// una consulta (`torneo_ciclo`) y repintar.
export async function recargarYPintar() {
  await cargarCiclo()
  pintarCiclo()
}

// ── Los avisos del canal del torneo (1439) ──
//
// Cada cambio llega UNA vez, con la fila dentro si es pública (rondas, mesas,
// resultados, bajas). Se aplica a lo que ya hay y se repinta, SIN preguntar a
// la base: es lo que hace que 2.000 mirando cuesten lo mismo que 64. Lo que
// no se puede aplicar sin preguntar se le devuelve a torneo.js como «qué
// hacer»: 'ciclo' (pedir torneo_ciclo), 'recargar' (la ficha entera), 'chat',
// 'jueces', 'tablon' o 'baja'. null = no va contigo.
let repintado = null
function repintarPronto() {
  if (repintado) return
  // Un emparejamiento son decenas de avisos seguidos: un repintado para todos.
  repintado = setTimeout(() => {
    repintado = null
    ctx.ciclo = { rondas, partidas, reportes }
    pintarCiclo()
  }, 150)
}
function ponerFila(lista, fila) {
  const i = lista.findIndex((x) => x.id === fila.id)
  if (i >= 0) lista[i] = { ...lista[i], ...fila }
  else lista.push(fila)
}

export function aplicarCambio({ t, op, fila } = {}) {
  if (!ctx || !fila) return null
  const yo = miId()
  switch (t) {
    case 'rounds':
      if (op === 'DELETE') return 'recargar'
      ponerFila(rondas, fila)
      rondas.sort((a, b) => a.round_number - b.round_number)
      repintarPronto()
      return 'cabecera'
    case 'tournament_matches':
      if (op === 'DELETE') return 'recargar'
      ponerFila(partidas, fila)
      repintarPronto()
      return 'pintado'
    case 'match_results': {
      if (op === 'DELETE') {
        const i = resultados.findIndex((x) => x.id === fila.id)
        if (i >= 0) resultados.splice(i, 1)
      } else ponerFila(resultados, fila)
      repintarPronto()
      return 'pintado'
    }
    case 'match_reports': {
      // Solo trae QUÉ mesa: lo piden quien la juega y quien lleva o arbitra.
      const m = partidas.find((x) => x.id === fila.match_id)
      const mia = m && yo && (m.player_a_id === yo || m.player_b_id === yo)
      return mia || mando() || ctx.esJuez ? 'ciclo' : null
    }
    case 'match_messages':
      return 'chat'
    case 'judge_calls':
    case 'judge_messages':
      return 'jueces'
    case 'tournament_updates':
      return 'tablon'
    case 'tournament_registrations': {
      if (op !== 'UPDATE') return 'recargar'
      const i = ctx.inscripciones.find((x) => x.id === fila.id)
      if (!i) return 'recargar'
      const antes = i.status
      i.status = fila.status
      i.dropped_at = fila.dropped_at
      i.dropped_after_round_id = fila.dropped_after_round_id
      repintarPronto()
      return antes !== 'dropped' && fila.status === 'dropped' ? 'baja' : 'pintado'
    }
    case 'tournaments':
      return 'torneo'
    default:
      return null
  }
}

// El PODIO (tanda 217): los cuatro primeros en orden, sacados del
// bracket del cut — campeón y finalista de la final, semifinalistas de
// la ronda anterior (los que perdieron). Sin cut (torneo solo de
// suizas) el podio son los cuatro primeros de la clasificación, que es
// exactamente como se reparten los premios de verdad.
// La ronda de ahora (la última creada), para el reloj y las rayitas de la
// cabecera (1375): la cabecera vive en torneo.js y las rondas, aquí.
// Todas las rondas, para decir hasta dónde se jugó un cancelado (1501); null
// hasta que se cargan, que una lista vacía diría «no llegó a empezar».
let rondasCargadas = false
export const rondasDelTorneo = () => (rondasCargadas ? rondas : null)

export function rondaDeAhora() {
  return rondas.length ? [...rondas].sort((a, b) => a.round_number - b.round_number).at(-1) : null
}

export function podioDelTorneo() {
  if (ctx?.torneo?.status !== 'finished') return []
  const rondasCut = rondas.filter((r) => r.phase === 'top_cut').sort((a, b) => a.round_number - b.round_number)
  if (!rondasCut.length) {
    return computeStandings(montarSnapshot(rondas.length))
      .slice(0, 4)
      .map((e) => e.playerId)
  }
  const final = rondasCut[rondasCut.length - 1]
  const mesaFinal = partidas.filter((m) => m.round_id === final.id)[0]
  if (!mesaFinal) return []
  const campeon = mesaFinal.status === 'bye' ? mesaFinal.player_a_id : resultadoDe(mesaFinal.id)?.winner_id ?? null
  if (!campeon) return []
  const finalista = [mesaFinal.player_a_id, mesaFinal.player_b_id].find((j) => j && j !== campeon) ?? null
  // Los semifinalistas: quienes jugaron la ronda anterior del cut y no
  // llegaron a la final. Empatan en el tercer puesto (no se juega).
  const semis = rondasCut.length > 1
    ? partidas
        .filter((m) => m.round_id === rondasCut[rondasCut.length - 2].id)
        .flatMap((m) => [m.player_a_id, m.player_b_id])
        .filter((j) => j && j !== campeon && j !== finalista)
    : []
  return [campeon, finalista, ...semis].filter(Boolean).slice(0, 4)
}

// Lo que hace falta para repartir la gloria (tanda 208): quién es el
// campeón y quiénes pisaron el top cut. Solo con el torneo terminado.
export function resumenDeGloria() {
  if (ctx?.torneo?.status !== 'finished') return null
  const rondasDeCut = new Set(rondas.filter((r) => r.phase === 'top_cut').map((r) => r.id))
  const pisaronElCut = new Set(
    partidas
      .filter((m) => rondasDeCut.has(m.round_id))
      .flatMap((m) => [m.player_a_id, m.player_b_id])
      .filter(Boolean)
  )
  return { campeonId: campeonDelTorneo(), pisaronElCut }
}

// torneo.js llama a esto en cada recarga de la ficha, con el contexto
// fresco (torneo, sesión, perfil e inscripciones con perfil resuelto).
export async function montarCiclo(contexto) {
  ctx = contexto
  await cargarCiclo()
  pintarCiclo()
}

// «Compartir» en TU puesto del podio (873): abre la hoja común con el
// nombre del torneo y el puesto. Delegado: la clasificación se repinta.
if (typeof document !== 'undefined') {
  document.addEventListener('click', (e) => {
    const b = e.target.closest('[data-podio-compartir]')
    if (!b || !ctx?.torneo) return
    import('./podio-compartir.js')
      .then((m) => m.compartirPodio({ nombre: ctx.torneo.name, slug: ctx.torneo.slug, puesto: Number(b.dataset.podioCompartir) }))
      .catch(() => {})
  })
}
