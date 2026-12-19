import { sinEmpezar, textoSinEmpezar } from './sin-empezar.js'
import { datosDeFicha, datosDeFichaHtml } from './arena-ficha.js'
import { inicialesDe, esImagenSinFondo } from './arena-lista.js'
import { tipoPrincipal } from '../chapa-tipo.js'
import { supabase } from '../supabase.js'
import { avisarExito } from '../exito.js'
import { escapeHtml, getSession, getProfile, burstConfetti, avatarStyle, getInitial } from '../app.js'
import { showToast } from '../toast.js'
import { icons } from '../icons.js'
import { svgQR } from '../qr.js'
import { parseDecklist, validateDecklist, canEditDecklist, decklistUnparsed, officialStructure } from './motor.js'
import {
  ESTADOS,
  estadoDeTorneo,
  fechaBonita,
  textoFormato,
  puedeBorrarTorneo,
  COLUMNAS_PUBLICAS_INSCRIPCION,
  faltaLaRpc,
  puedeLlevar,
  avisoDeMigracion,
  premiosDeTorneo,
  podioDePremios,
  premiosParaGuardar,
  PREMIOS_MAXIMO,
  PUESTO_MAXIMO,
  PREMIO_MAXIMO,
} from './comun.js'
import { montarJueces, pendientesDeJuez } from './jueces.js'
import { montarTablon } from './tablon.js'
import { ponerMasEnDescripcion, cuandoHtml, montarCompartir, ponerBotonCalendario, pintarApuntarse, engancharApuntarse, engancharBuscarGente, filtrarGente, engancharLoPegado } from './ficha-arriba.js'
import { cargarJornadas, misJornadas, misJornadasHtml, listaAnterior, enviarListaJornada, quitarListaJornada, primeraAbierta, quienesJuegan, numJornadas, rondasPorJornada } from './jornadas.js'
import { contarPalmares, hitosMerecidos } from './palmares.js'
import { getAllAchievements, addXP } from '../gamification.js'
import { urlTema } from '../foro-comun.js'
import { foroDeTorneos, opcionesDeForos, ordenarForos } from './anuncio-foro.js'
import { pintarDecklistVisual } from './cartas-decklist.js'
import { botonesExportarHtml, engancharExportar } from './decklist-export.js'
import { sanitizeRichText } from '../richtext-format.js'
import { borrarTorneo, anunciarBorrado, textoConfirmarBorrado } from './borrar.js'
import { pintarSiCambia, textoSiCambia } from './pintar.js'
import { montarPestanas, pintarPestanas, irAPestana } from './pestanas.js'
import { pintarCabecera, esDiaDelTorneo } from './cabecera.js'
import { montarVentanaLista, abrirVentanaLista, cerrarVentanaLista, pintarTuMazo, engancharAbrirLista } from './hoy-tarjetas.js'
import { textoDePrecio } from './torneo-tienda.js'
import { montarSala, misionesHtml } from './sala.js'
import { pintarPuerta, hayPuerta, entradaDeFilaHtml } from './puerta.js'
import { textoDeRepite, proximasDeSerie } from './agenda-puro.js'
import { atributosDeRango, COLUMNAS_RANGO } from '../rangos.js'
import { artePokemonHtml } from '../arte-pokemon.js'
import { dexesDeNombre } from './arquetipos.js'
import { idDeArte } from './sprites-pokemon.js'
import { apuntarVisto } from '../vistos.js'

// El módulo de las rondas, cuando llega (1011): antes, nada que leer de él.
let ronda = null
let session = null
let perfil = null
let torneo = null
let inscripciones = [] // todas las del torneo, con perfil resuelto
let miInscripcion = null
let miDecklist = null
let decklistsEntregadas = [] // {user_id, submitted_at, locked_at}: el admin ve quién ha entregado
let decklistsTorneo = null // las listas ENTERAS, solo si quien mira es juez u organizador
let solicitudesJuez = [] // todas las solicitudes de juez del torneo (las usa jueces.js)
let esJuez = false
let jornadas = null
let jornadaElegida = null
const esUnaLiga = () => torneo?.format === 'league'
const mando = () => puedeLlevar(perfil, torneo, session?.user?.id, esJuez)
let soloMirando = false
const enPersona = () => torneo?.modalidad === 'presencial'
const inscripcionPersona = () => torneo?.inscripcion || 'pedir'
// En persona y «Solo tú los apuntas»: no hay inscripciones que abrir (1484).
const soloLosApuntaQuienOrganiza = () => enPersona() && inscripcionPersona() === 'organizador' && torneo?.format !== 'league'

const $ = (id) => document.getElementById(id)

const contextoDelEditor = () => ({ session, perfil, torneo, inscripciones, jornadas, organizador, activos, avisarError, recargar })

function avisarError(error, quePaso) {
  showToast(
    /tournament/.test(error.message || '')
      ? 'Falta ejecutar supabase-migration-torneos.sql en el SQL Editor de Supabase.'
      : `${quePaso}: ${error.message}`,
    'error'
  )
}

// ── Carga ──

async function cargarTorneo(slug) {
  const { data } = await supabase.from('tournaments').select('*').eq('slug', slug).maybeSingle()
  return data || null
}

async function cargarInscripciones({ ligera = false } = {}) {
  const perfilesDeAntes = new Map(inscripciones.filter((i) => i.perfil).map((i) => [i.user_id, i.perfil]))
  const { data } = await supabase
    .from('tournament_registrations')
    .select(soloMirando ? COLUMNAS_PUBLICAS_INSCRIPCION.join(', ') : '*')
    .eq('tournament_id', torneo.id)
    .order('registered_at', { ascending: true })
  inscripciones = data || []
  miInscripcion = session ? inscripciones.find((i) => i.user_id === session.user.id) || null : null

  const ids = [...new Set([...inscripciones.map((i) => i.user_id), torneo.admin_id].filter(Boolean))]
  if (ligera && ids.every((id) => perfilesDeAntes.has(id) || id === torneo.admin_id)) {
    for (const i of inscripciones) i.perfil = perfilesDeAntes.get(i.user_id) || null
    return
  }
  if (ids.length) {
    const { data: perfiles } = await supabase.from('user_profiles').select(`id, username, avatar_url, ${COLUMNAS_RANGO}`).in('id', ids)
    const porId = Object.fromEntries((perfiles || []).map((p) => [p.id, p]))
    for (const i of inscripciones) i.perfil = porId[i.user_id] || null
    organizador = porId[torneo.admin_id] || null
  }
}

let organizador = null
function organizadorTexto() {
  // Una tienda (1331) lo dice, con lo que cuesta apuntarse (se paga allí).
  const deTienda = organizador?.tipo === 'tienda'
  const precio = textoDePrecio(torneo?.precio_entrada, { deTienda })
  const quien = organizador?.username ? (deTienda ? `Torneo de la tienda ${organizador.username}` : `Organiza ${organizador.username}`) : ''
  return [quien, precio].filter(Boolean).join(' · ')
}

async function cargarJueces() {
  if (soloMirando) {
    solicitudesJuez = []
    esJuez = false
    return
  }
  const { data } = await supabase.from('judge_applications').select('*').eq('tournament_id', torneo.id)
  solicitudesJuez = data || []
  esJuez = solicitudesJuez.some((s) => s.user_id === session.user.id && s.status === 'approved')
}

async function cargarDecklists() {
  if (soloMirando) {
    decklistsTorneo = null
    decklistsEntregadas = []
    miDecklist = null
    return
  }

  if (mando() || esJuez) {
    const { data } = await supabase
      .from('tournament_decklists')
      .select('*')
      .eq('tournament_id', torneo.id)
      .order('submitted_at', { ascending: true })
    decklistsTorneo = data || []
    decklistsEntregadas = decklistsTorneo
    miDecklist = decklistsTorneo.find((d) => d.user_id === session.user.id) || null
    return
  }

  decklistsTorneo = null // señal para jueces.js: aquí no se han traído

  if (!miInscripcion) {
    miDecklist = null
    decklistsEntregadas = []
    return
  }

  const { data: propia } = await supabase
    .from('tournament_decklists')
    .select('*')
    .eq('tournament_id', torneo.id)
    .eq('user_id', session.user.id)
    .maybeSingle()
  miDecklist = propia || null

  decklistsEntregadas = []
}

const ficha = {
  torneo: () => torneo,
  inscripciones: () => inscripciones,
  activos: () => activos(),
  soloMirando: () => soloMirando,
  irAPestana: (id) => irAPestana(id),
}

function activos() {
  return inscripciones.filter((i) => i.status === 'active').length
}

// La fecha corta de la próxima jornada, para la chapa: «vie 16 oct».
const diaCorto = (f) => new Date(f).toLocaleDateString('es-ES', { weekday: 'short', day: 'numeric', month: 'short' }).replace(/\./g, '')

function pintarArenaCabecera() {
  const avatar = $('torneoAvatar')
  if (avatar) {
    // Si la imagen no carga, sus iniciales: nunca el cuadro vacío.
    avatar.dataset.tipoTorneo = tipoPrincipal(torneo)
    // Un logo recortado, sin la caja (1485).
    avatar.classList.toggle('sin-fondo', esImagenSinFondo(torneo.image_url))
    pintarSiCambia(avatar, torneo.image_url ? `<img src="${escapeHtml(torneo.image_url)}" alt="" onerror="this.parentElement.textContent=${escapeHtml(JSON.stringify(inicialesDe(torneo.name)))}" />` : escapeHtml(inicialesDe(torneo.name)))
  }
  $('torneoCabecera')?.setAttribute('data-tipo-torneo', tipoPrincipal(torneo))
  const campeon = inscripciones.find((i) => i.user_id === torneo.champion_id)?.perfil?.username || ''
  pintarSiCambia($('torneoDatos'), datosDeFichaHtml(datosDeFicha(torneo, { ronda: ronda?.rondaDeAhora?.() || null, rondas: jornadas?.rondas || null, todas: ronda?.rondasDelTorneo?.() || null, activos: activos(), campeon })))
}

function pintarFicha() {
  const estado = estadoDeTorneo(torneo, jornadas?.rondas || null)
  document.title = `${torneo.name} — PokeDoc`
  apuntarVisto({ tipo: 'torneo', id: torneo.id, titulo: torneo.name, href: `/torneo?slug=${encodeURIComponent(torneo.slug)}` })
  const banner = $('torneoBanner')
  if (banner) {
    banner.classList.toggle('hidden', !torneo.banner_url)
    const banda = banner.parentElement
    banda?.classList.toggle('con-banner', Boolean(torneo.banner_url))
    if (torneo.banner_url && banner.src !== torneo.banner_url) {
      banner.src = torneo.banner_url
      banda?.style.setProperty('--banner', `url("${torneo.banner_url.replace(/"/g, '%22')}")`)
      banner.onerror = () => { banner.classList.add('hidden'); banda?.classList.remove('con-banner') }
    }
  }
  textoSiCambia($('torneoNombre'), torneo.name)
  if ($('torneoMiga')) textoSiCambia($('torneoMiga'), torneo.name)
  const pill = $('torneoEstado')
  const proxima = estado.pausa && estado.proxima ? ` · jornada ${estado.proxima.n}${estado.proxima.fecha ? `, ${diaCorto(estado.proxima.fecha)}` : ''}` : ''
  pintarSiCambia(pill, `${torneo.status === 'in_progress' && !estado.pausa ? '<span class="torneo-punto"></span>' : ''}${escapeHtml(estado.texto + proxima)}`)
  pill.className = `torneo-estado ${estado.clase}`
  // El reloj y las rayitas de la cabecera (1375).
  pintarCabecera(torneo, { rondas: jornadas?.rondas || null, ronda: ronda?.rondaDeAhora?.() || null }, pintarSiCambia)
  pintarArenaCabecera()
  vigilarDiaDelTorneo()
  document.getElementById('torneoChapaOficial')?.remove()
  if (torneo.is_official) {
    pill.insertAdjacentHTML(
      'afterend',
      `<span class="torneo-oficial" id="torneoChapaOficial" title="Torneo oficial, organizado por el equipo de PokeDoc">${icons.star(11)} Oficial</span>`
    )
  }
  pintarSiCambia(
    $('torneoMeta'),
    torneo.is_official
      ? 'Organiza el equipo de PokeDoc'
      : organizador?.username
        ? `${caraDe(organizador, organizador.username)}<span>${escapeHtml(organizadorTexto())}</span>`
        : escapeHtml(organizadorTexto())
  )
  const desc = $('torneoDescripcion')
  desc.classList.toggle('hidden', !torneo.description)
  if (/<[a-z][\s\S]*>/i.test(torneo.description || '')) {
    pintarSiCambia(desc, sanitizeRichText(torneo.description))
    desc.classList.remove('torneo-descripcion-plana')
  } else {
    textoSiCambia(desc, torneo.description || '')
    desc.classList.add('torneo-descripcion-plana')
  }
  ponerMasEnDescripcion(desc)

  const esLiga = torneo.format === 'league'
  pintarSiCambia($('torneoCuando'), cuandoHtml(torneo.start_at))
  pintarSiCambia($('torneoFormato'), [
    [icons.layers(15), esLiga ? `Liga de ${numJornadas(torneo)} jornadas${rondasPorJornada(torneo) > 1 ? ` · ${rondasPorJornada(torneo)} rondas por jornada` : ''} · BO${torneo.swiss_bo ?? 1}` : `${torneo.swiss_rounds} rondas suizas · BO${torneo.swiss_bo ?? 1}`],
    ...(torneo.top_cut_size ? [[icons.trophy(15), `Top ${torneo.top_cut_size} · BO${torneo.top_cut_bo ?? 3}`]] : []),
    [icons.clock(15), `${torneo.round_time_minutes ?? 30} min por ronda`],
    [icons.checkCircle(15), `${torneo.checkin_minutes ?? 5} min de check-in`],
    ...(torneo.is_private ? [[icons.lock(15), 'Se entra con código']] : []),
  ]
    .map(([icono, texto]) => `<div class="torneo-dato">${icono}<span>${escapeHtml(texto)}</span></div>`)
    .join(''))
  // El calendario de la liga: una chapa por jornada con su fecha.
  document.getElementById('torneoJornadas')?.remove()
  const fechasLiga = Array.isArray(torneo.matchday_dates) ? torneo.matchday_dates : []
  if (esLiga && fechasLiga.length) {
    $('torneoFormato').insertAdjacentHTML(
      'afterend',
      `<div class="torneo-jornadas${$('torneoMisJornadas') ? ' con-mis-jornadas' : ''}" id="torneoJornadas">${fechasLiga
        .map((f, i) => `<span class="torneo-jornada-chip">${icons.calendar(14)} J${i + 1} · ${escapeHtml(fechaBonita(f))}</span>`)
        .join('')}</div>`
    )
  }

  pintarPremios()

  const ocupadas = activos()
  const aforoSinLimite = torneo.max_players == null
  textoSiCambia(
    $('torneoPlazasTexto'),
    aforoSinLimite
      ? `${ocupadas} inscrito${ocupadas === 1 ? '' : 's'} · sin límite de plazas`
      : `${ocupadas} de ${torneo.max_players} plazas`
  )
  document.querySelector('.torneo-plazas-barra')?.classList.toggle('hidden', aforoSinLimite)
  if (!aforoSinLimite) $('torneoPlazasRelleno').style.width = `${Math.min(100, (ocupadas / torneo.max_players) * 100)}%`
  montarSala($('torneoInfoCaja'), torneo, inscripciones.filter((i) => i.status === 'active'))
  colocarInfoMas()
  pintarSitio()
  pintarSerie()

  if (torneo.status !== 'registration_open') document.getElementById('torneoCerrarRondas')?.remove()

  const acciones = $('torneoAdminAcciones')
  if (!mando()) {
    pintarSiCambia(acciones, '')
  } else if (torneo.status === 'draft' && soloLosApuntaQuienOrganiza()) {
    if (pintarSiCambia(acciones, '<button class="btn-primary" id="btnAbrirInscripciones">Publicar el torneo</button>'))
      $('btnAbrirInscripciones').addEventListener('click', () => cambiarEstado('registration_open', 'Publicado. Nadie se apunta solo: el día del torneo das entrada a quien llegue.'))
  } else if (soloLosApuntaQuienOrganiza() && ['registration_open', 'registration_closed'].includes(torneo.status)) {
    pintarSiCambia(acciones, '')
  } else if (torneo.status === 'draft') {
    if (pintarSiCambia(acciones, '<button class="btn-primary" id="btnAbrirInscripciones">Abrir inscripciones</button>'))
      $('btnAbrirInscripciones').addEventListener('click', () => cambiarEstado('registration_open', 'Inscripciones abiertas. ¡A correr la voz!'))
  } else if (torneo.status === 'registration_open' && esUnaLiga()) {
    pintarSiCambia(acciones, '')
  } else if (torneo.status === 'registration_open') {
    // Pasada su hora (1554) también: sin este botón no había forma de cerrar
    // y, sin cerrar, tampoco de generar la ronda 1 (1608, el torneo de Tradito).
    if (pintarSiCambia(acciones, '<button class="btn-secondary" id="btnCerrarInscripciones">Cerrar inscripciones</button>'))
      $('btnCerrarInscripciones').addEventListener('click', cerrarInscripciones)
  } else if (torneo.status === 'registration_closed') {
    if (pintarSiCambia(acciones, '<button class="btn-secondary" id="btnReabrirInscripciones">Reabrir inscripciones</button>'))
      $('btnReabrirInscripciones').addEventListener('click', reabrirInscripciones)
  } else {
    pintarSiCambia(acciones, '')
  }
  pintarSinEmpezar(acciones)
  const mas = $('torneoMasMenu') || acciones
  if (mando() && torneo.status !== 'draft') pintarAnuncioForo(mas)
  ponerBotonCalendario(ficha, acciones)
  anadirAccion(mas, mando() && ['draft', 'registration_open', 'registration_closed'].includes(torneo.status),
    'btnEditarTorneo', '<button class="btn-secondary" id="btnEditarTorneo">Editar</button>',
    // El editor entra por `import()` al pulsar (895): solo lo abre quien lleva el torneo.
    () => $('btnEditarTorneo').addEventListener('click', () => import('./torneo-editor.js').then((m) => m.pintarEditor(contextoDelEditor())).catch((e) => avisarError(e, 'No se ha podido abrir el editor'))))
  anadirAccion(mas, mando() && !['finished', 'cancelled'].includes(torneo.status),
    'btnCancelarTorneo', '<button class="btn-secondary" id="btnCancelarTorneo">Cancelar torneo</button>',
    engancharCancelar)
  anadirAccion(mas, mando() && Boolean(torneo.repite) && !['finished', 'cancelled'].includes(torneo.status),
    'btnDejarDeRepetir', '<button class="btn-secondary" id="btnDejarDeRepetir">Dejar de repetir</button>',
    () => $('btnDejarDeRepetir').addEventListener('click', dejarDeRepetir))
  pintarTelegram(mas)
  anadirAccion(mas, puedeBorrarTorneo(perfil, torneo, session?.user?.id),
    'btnBorrarTorneo', '<button class="torneo-borrar" id="btnBorrarTorneo">Borrar torneo</button>',
    engancharBorrar)
  // El «⋯» solo sale si tiene algo dentro.
  $('torneoMas')?.classList.toggle('hidden', !$('torneoMasMenu')?.children.length)
}

// PASADA SU HORA SIN EMPEZAR (1554): a quien lo lleva, una caja encima de
// sus botones con lo que puede hacer (empezarlo si ya se puede generar la
// ronda, cambiar la fecha o cancelarlo); si no hace nada, al acabar el día se
// cancela solo (el barredor). Los botones pulsan los de siempre.
function pintarSinEmpezar(acciones) {
  let caja = $('torneoSinEmpezar')
  if (!mando() || !sinEmpezar(torneo)) { caja?.remove(); return }
  if (!caja) {
    caja = document.createElement('div')
    caja.id = 'torneoSinEmpezar'
    caja.className = 'torneo-sin-empezar'
    acciones.before(caja)
    caja.addEventListener('click', (e) => {
      const b = e.target.closest('[data-sin-empezar]')
      if (!b) return
      // Con las inscripciones aún abiertas, «Empezar ahora» las cierra (1608).
      const id = { empezar: ['btnGenerarPareos', 'btnIniciarRonda', 'btnCerrarInscripciones'].find((x) => $(x)), fecha: 'btnEditarTorneo', cancelar: 'btnCancelarTorneo' }[b.dataset.sinEmpezar]
      const destino = $(id)
      if (destino) destino.click()
      else if (b.dataset.sinEmpezar === 'empezar') showToast('Cierra las inscripciones y genera la ronda 1 en Rondas.', 'info')
    })
  }
  const empezar = $('btnGenerarPareos') || $('btnIniciarRonda') || $('btnCerrarInscripciones') ? '<button type="button" class="btn-primary" data-sin-empezar="empezar">Empezar ahora</button>' : ''
  pintarSiCambia(caja, `<b>Tu torneo ${escapeHtml(textoSinEmpezar(torneo).replace('Sin empezar · ', ''))}</b>
    <p>Aún no ha empezado. Si no lo empiezas ni le cambias la fecha, al acabar el día se cancela solo y avisamos a quien esté apuntado.</p>
    ${empezar}<span class="torneo-sin-empezar-dos"><button type="button" class="btn-secondary" data-sin-empezar="fecha">Cambiar la fecha</button><button type="button" class="btn-secondary torneo-sin-empezar-no" data-sin-empezar="cancelar">Cancelar</button></span>`)
}

async function dejarDeRepetir() {
  if (!confirm(`«${torneo.name}» no creará el siguiente al terminar. ¿Seguro?`)) return
  const { error } = await supabase.from('tournaments').update({ repite: null }).eq('id', torneo.id)
  if (error) {
    showToast('No se ha podido: ' + error.message, 'error')
    return
  }
  showToast('Hecho: este es el último de la serie.', 'success')
  await recargar()
}

function pintarTelegram(acciones) {
  const procede = Boolean(perfil?.is_admin) && torneo.status === 'registration_open'
  const yaConsta = Boolean(torneo.telegram_sent_at)
  const html = `<button class="btn-secondary" id="btnTelegramTorneo">${
    yaConsta ? 'Mandar al canal otra vez' : 'Mandar al canal'
  }</button>`
  for (const viejo of acciones.querySelectorAll('[id^="btnTelegramTorneo"]')) {
    if (!procede || viejo.id !== `btnTelegramTorneo${yaConsta ? '-otra' : ''}`) viejo.remove()
  }
  if (!procede) return
  if (acciones.querySelector(`#btnTelegramTorneo${yaConsta ? '-otra' : ''}`)) return
  acciones.insertAdjacentHTML('beforeend', html.replace('id="btnTelegramTorneo"', `id="btnTelegramTorneo${yaConsta ? '-otra' : ''}"`))
  const btn = acciones.querySelector(`#btnTelegramTorneo${yaConsta ? '-otra' : ''}`)
  btn.title = yaConsta
    ? `Ya consta como mandado el ${new Date(torneo.telegram_sent_at).toLocaleString('es-ES')}. Si nunca llegó a salir (pasó con los torneos que ya existían al poner el canal), mándalo otra vez.`
    : 'Todavía no se ha anunciado en el canal de Telegram.'
  btn.addEventListener('click', () => mandarTorneoATelegram(btn, yaConsta))
}

async function mandarTorneoATelegram(btn, forzar) {
  if (forzar && !confirm('Este torneo ya consta como mandado. ¿Mandarlo otra vez al canal?')) return
  const texto = btn.textContent
  btn.disabled = true
  btn.textContent = 'Mandando…'
  try {
    const { data: s } = await supabase.auth.getSession()
    const res = await fetch('/.netlify/functions/telegram-mandar', {
      method: 'POST',
      headers: { 'content-type': 'application/json', authorization: `Bearer ${s?.session?.access_token || ''}` },
      body: JSON.stringify({ id: torneo.id, tipo: 'torneo', forzar }),
    })
    const cuerpo = await res.json().catch(() => ({}))
    if (!res.ok) {
      showToast(cuerpo.error || 'No se ha podido mandar.', 'error')
      return
    }
    torneo.telegram_sent_at = cuerpo.cuando || new Date().toISOString()
    showToast(cuerpo.aviso || (cuerpo.sinFoto ? `Mandado, pero sin la imagen (${cuerpo.motivo || 'no la ha aceptado'}).` : 'Mandado al canal.'), cuerpo.aviso ? 'error' : 'success')
    pintarFicha()
  } catch (e) {
    showToast(`No se ha podido mandar: ${e?.message || e}`, 'error')
  } finally {
    btn.disabled = false
    btn.textContent = texto
  }
}

function pintarPremios() {
  const caja = $('torneoPremios')
  if (!caja) return
  const premios = premiosDeTorneo(torneo)
  caja.classList.toggle('hidden', premios.length === 0)
  if (!premios.length) {
    caja.innerHTML = ''
    return
  }
  const podio = podioDePremios(premios)
  const lista = (ps, desde = 0) => '<ul class="torneo-premios-lista">' + ps.map((p, i) =>
    `<li class="torneo-premio${i + desde === 0 ? ' torneo-premio-primero' : ''}"><span class="torneo-premio-puesto">${escapeHtml(p.puesto)}</span><span class="torneo-premio-que">${escapeHtml(p.premio)}</span></li>`).join('') + '</ul>'
  const escalon = (p, n) => {
    const corte = p.premio.indexOf(' + ')
    const gordo = corte > 0 ? p.premio.slice(0, corte) : p.premio
    const resto = corte > 0 ? p.premio.slice(corte + 1) : ''
    return `<div class="torneo-escalon e${n}"><i class="torneo-escalon-medalla">${n}</i><b>${escapeHtml(gordo)}</b>${resto ? `<small>${escapeHtml(resto)}</small>` : ''}</div>`
  }
  pintarSiCambia(
    caja,
    `<h2 class="torneo-premios-titulo" id="torneoPremiosTitulo">${icons.trophy(18)} Premios</h2>` +
      (podio
        ? `<div class="torneo-podio-premios">${escalon(podio[1], 2)}${escalon(podio[0], 1)}${escalon(podio[2], 3)}</div>` +
          (premios.length > 3 ? lista(premios.slice(3), 3).replace('torneo-premios-lista', 'torneo-premios-lista torneo-premios-cintas') : '')
        : lista(premios))
  )
}

function anadirAccion(acciones, procede, id, html, enganchar) {
  const puesto = acciones.querySelector(`#${id}`)
  if (!procede) {
    puesto?.remove()
    return
  }
  if (puesto) return
  acciones.insertAdjacentHTML('beforeend', html)
  enganchar()
}

function engancharCancelar() {
  const btn = $('btnCancelarTorneo')
  btn.addEventListener('click', async () => {
    if (btn.dataset.confirmar !== '1') {
      btn.dataset.confirmar = '1'
      btn.textContent = '¿Seguro? Esto es definitivo'
      return
    }
    const { error } = await supabase.from('tournaments').update({ status: 'cancelled' }).eq('id', torneo.id)
    if (error) {
      avisarError(error, 'No se ha podido cancelar')
      return
    }
    torneo.status = 'cancelled'
    showToast('Torneo cancelado.', 'success')
    await recargar()
  })
}

function engancharBorrar() {
  const btn = $('btnBorrarTorneo')
  btn.addEventListener('click', async () => {
    const dentro = inscripciones.filter((i) => i.status !== 'waitlisted').length
    if (btn.dataset.confirmar !== '1') {
      btn.dataset.confirmar = '1'
      btn.textContent = textoConfirmarBorrado(dentro)
      return
    }
    btn.disabled = true
    const { error } = await borrarTorneo(torneo.id, dentro)
    if (error) {
      btn.disabled = false
      btn.dataset.confirmar = ''
      btn.textContent = 'Borrar torneo'
      avisarError(error, 'No se ha podido borrar')
      return
    }
    anunciarBorrado(torneo.name, dentro)
    location.href = '/torneos'
  })
}

let hiloForoId = null
let forosParaAnuncio = null

async function pintarAnuncioForo(acciones) {
  const titulo = `Torneo: ${torneo.name}`
  let zona = acciones.querySelector('.torneo-anuncio-foro')
  if (!zona) {
    zona = document.createElement('span')
    zona.className = 'torneo-anuncio-foro'
    acciones.appendChild(zona)
  }

  if (!hiloForoId) {
    const { data: hilo } = await supabase.from('forum_threads').select('id').eq('title', titulo).maybeSingle()
    hiloForoId = hilo?.id || null
  }
  if (hiloForoId) {
    zona.innerHTML = `<a class="btn-secondary" href="${urlTema(hiloForoId)}">Hilo en el foro</a>`
    return
  }
  if (['finished', 'cancelled'].includes(torneo.status)) return

  if (!forosParaAnuncio) forosParaAnuncio = await cargarForos()
  const foros = forosParaAnuncio
  if (!foros.length) return

  const porDefecto = foroDeTorneos(foros)
  zona.innerHTML = `
    <select id="anuncioForoDestino">${opcionesDeForos(foros, porDefecto)}</select>
    <button class="btn-secondary" id="btnAnunciarForo">Anunciar en el foro</button>`
  $('btnAnunciarForo').addEventListener('click', () => anunciarEnForo($('anuncioForoDestino').value, titulo))
}

async function cargarForos() {
  const [{ data: secciones }, { data: foros }] = await Promise.all([
    supabase.from('forum_sections').select('id, name, position').order('position', { ascending: true }),
    supabase.from('forum_boards').select('id, name, section_id, parent_id, position').eq('is_hidden', false).order('position', { ascending: true }),
  ])
  const nombreSeccion = new Map((secciones || []).map((s) => [s.id, s.name]))
  const conSeccion = (foros || []).map((f) => ({ ...f, seccion: nombreSeccion.get(f.section_id) || 'Foro' }))
  return ordenarForos(conSeccion, secciones)
}

async function anunciarEnForo(boardId, titulo) {
  const { data: hilo, error } = await supabase
    .from('forum_threads')
    .insert({ board_id: boardId, author_id: session.user.id, title: titulo, prefix: 'Torneo' })
    .select('id')
    .single()
  if (error || !hilo) {
    showToast('No se ha podido crear el hilo: ' + (error?.message || 'inténtalo otra vez'), 'error')
    return
  }
  const cuerpo = `<p>¡Torneo a la vista! <strong>${escapeHtml(torneo.name)}</strong></p><ul><li>Fecha: ${escapeHtml(fechaBonita(torneo.start_at))}</li><li>Formato: ${escapeHtml(textoFormato(torneo))}</li><li>Plazas: ${torneo.max_players ?? 'sin límite'}</li></ul><p>Te apuntas en <a href="https://pokedoc.es/torneo?slug=${encodeURIComponent(torneo.slug)}">la página del torneo</a> y se juega en TCG Live. Las dudas, en este hilo.</p>`
  const { error: errorMensaje } = await supabase.from('forum_posts').insert({
    thread_id: hilo.id,
    author_id: session.user.id,
    body_html: cuerpo,
  })
  if (errorMensaje) {
    // El mismo cuidado que foro.js: un hilo sin primer mensaje no sirve.
    await supabase.from('forum_threads').delete().eq('id', hilo.id)
    showToast('No se ha podido publicar el anuncio: ' + errorMensaje.message, 'error')
    return
  }
  hiloForoId = hilo.id
  showToast('Anunciado: el hilo del torneo ya está en el foro.', 'success')
  pintarFicha()
}

async function contarMiPalmares() {
  const { data: inscripciones } = await supabase
    .from('tournament_registrations')
    .select('tournament_id')
    .eq('user_id', session.user.id)
  const ids = [...new Set((inscripciones || []).map((i) => i.tournament_id))]
  if (!ids.length) return { jugados: 0, podios: 0, campeonatos: 0 }
  const { data: terminados } = await supabase
    .from('tournaments')
    .select('id, podium')
    .in('id', ids)
    .eq('status', 'finished')
  return contarPalmares(terminados || [], session.user.id)
}

async function otorgarGloria() {
  if (torneo.status !== 'finished' || !miInscripcion) return
  // Quien se borró antes de empezar no jugó: sin ronda no hay medalla.
  if (miInscripcion.status === 'dropped' && !miInscripcion.dropped_after_round_id) return
  const gloria = ronda?.resumenDeGloria()
  if (!gloria) return

  const palmares = await contarMiPalmares()
  const merecidos = hitosMerecidos({
    ...palmares,
    topCut: gloria.pisaronElCut.has(session.user.id),
  })
  if (gloria.campeonId === session.user.id && !merecidos.includes('torneo_campeon')) merecidos.push('torneo_campeon')

  const definiciones = await getAllAchievements()
  const tengo = new Set(perfil.achievements || [])
  const nuevos = definiciones.filter((d) => merecidos.includes(d.id) && !tengo.has(d.id))
  if (!nuevos.length) return

  const { error } = await supabase
    .from('user_profiles')
    .update({ achievements: [...tengo, ...nuevos.map((d) => d.id)] })
    .eq('id', session.user.id)
  if (error) return
  perfil.achievements = [...tengo, ...nuevos.map((d) => d.id)]
  const premio = nuevos.reduce((suma, d) => suma + (d.xp_reward || 0), 0)
  if (premio) await addXP(session.user.id, premio)
  showToast(`Logro${nuevos.length > 1 ? 's' : ''} de torneo: ${nuevos.map((d) => d.title).join(' y ')} (+${premio} XP).`, 'success')
}

async function sellarResultado() {
  if (torneo.status !== 'finished' || !mando()) return
  const podio = ronda ? ronda.podioDelTorneo() : []
  if (!podio.length) return

  if (!torneo.champion_id || !torneo.podium) {
    const cambios = { champion_id: podio[0], podium: podio }
    const { error } = await supabase.from('tournaments').update(cambios).eq('id', torneo.id)
    if (error) return
    Object.assign(torneo, cambios)
  }

  if (torneo.result_announced_at) return
  const { data: hilo } = await supabase.from('forum_threads').select('id').eq('title', `Torneo: ${torneo.name}`).maybeSingle()
  if (!hilo) return

  const PUESTOS = ['Campeón', 'Finalista', 'Semifinalista', 'Semifinalista']
  const linea = (id, i) => `<li><strong>${escapeHtml(nombreDeInscrito(id))}</strong> — ${PUESTOS[i]}</li>`
  const cuerpo = `<p>¡<strong>${escapeHtml(torneo.name)}</strong> ha terminado!</p><ul>${podio.map(linea).join('')}</ul><p>La clasificación completa, en <a href="https://pokedoc.es/torneo?slug=${encodeURIComponent(torneo.slug)}">la página del torneo</a>. ¡Enhorabuena a todos los que jugaron!</p>`
  const { error } = await supabase.from('forum_posts').insert({
    thread_id: hilo.id,
    author_id: session.user.id,
    body_html: cuerpo,
  })
  if (error) return
  await supabase.from('tournaments').update({ result_announced_at: new Date().toISOString() }).eq('id', torneo.id)
  torneo.result_announced_at = new Date().toISOString()
  showToast('Resultado anunciado en el hilo del foro.', 'success')
}

function nombreDeInscrito(id) {
  const i = inscripciones.find((x) => x.user_id === id)
  return i?.perfil?.display_name || i?.perfil?.username || 'Jugador'
}

function celebrarSiGane() {
  if (torneo.status !== 'finished') return
  const podio = ronda ? ronda.podioDelTorneo() : []
  if (podio[0] !== session?.user?.id) return
  const marca = `pokedoc-torneo-campeon-${torneo.id}`
  try {
    if (sessionStorage.getItem(marca)) return
    sessionStorage.setItem(marca, '1')
  } catch {}
  burstConfetti(46)
}

async function cambiarEstado(nuevo, mensaje) {
  const { error } = await supabase.from('tournaments').update({ status: nuevo }).eq('id', torneo.id)
  if (error) {
    avisarError(error, 'No se ha podido cambiar el estado')
    return
  }
  torneo.status = nuevo
  showToast(mensaje, 'success')
  // Entera (1608): con solo pintarTodo, el mando de Rondas no se enteraba
  // del cierre hasta el siguiente refresco y «Generar pareos» no salía.
  await recargar()
}

async function reabrirInscripciones() {
  const { data, error } = await supabase.from('rounds').select('id').eq('tournament_id', torneo.id).limit(1)
  if (error) {
    avisarError(error, 'No se ha podido comprobar el torneo')
    return
  }
  if (data?.length) {
    showToast('La ronda 1 ya está pareada: con pareos hechos no se puede reabrir.', 'error')
    return
  }
  await cambiarEstado('registration_open', 'Inscripciones reabiertas. Puedes volver a cerrarlas cuando quieras.')
}

function cerrarInscripciones() {
  const sugeridas = officialStructure(activos()).swissRounds
  if (torneo.format === 'league' || sugeridas === torneo.swiss_rounds) {
    void cambiarEstado('registration_closed', 'Inscripciones cerradas.')
    return
  }
  const previo = $('torneoCerrarRondas')
  if (previo) {
    previo.remove()
    return
  }
  $('torneoAdminAcciones').insertAdjacentHTML(
    'afterend',
    `
    <div class="torneo-cerrar-rondas" id="torneoCerrarRondas">
      <p>Con <strong>${activos()} jugador${activos() === 1 ? '' : 'es'}</strong>, la tabla oficial sugiere
      <strong>${sugeridas} ronda${sugeridas === 1 ? '' : 's'} suiza${sugeridas === 1 ? '' : 's'}</strong>
      (ahora hay ${torneo.swiss_rounds}). Puedes cambiar el número antes de cerrar.</p>
      <label>Rondas suizas<input type="number" inputmode="numeric" id="cerrarRondasNumero" min="1" max="12" value="${sugeridas}" /></label>
      <button class="btn-primary" id="btnCerrarConRondas">Cerrar inscripciones</button>
      <button class="btn-secondary" id="btnCerrarRondasVolver">Volver</button>
    </div>`
  )
  $('btnCerrarRondasVolver').addEventListener('click', () => $('torneoCerrarRondas').remove())
  $('btnCerrarConRondas').addEventListener('click', async () => {
    const rondas = Number($('cerrarRondasNumero').value)
    if (!rondas || rondas < 1 || rondas > 12) {
      showToast('Las rondas suizas deben estar entre 1 y 12.', 'error')
      return
    }
    const cambios = { swiss_rounds: rondas, status: 'registration_closed' }
    const { error } = await supabase.from('tournaments').update(cambios).eq('id', torneo.id)
    if (error) {
      avisarError(error, 'No se ha podido cerrar')
      return
    }
    Object.assign(torneo, cambios)
    $('torneoCerrarRondas')?.remove()
    showToast(`Inscripciones cerradas: ${rondas} ronda${rondas === 1 ? '' : 's'} suiza${rondas === 1 ? '' : 's'}.`, 'success')
    await recargar()
  })
}

function hayColumnaConfirmacion() {
  return miInscripcion !== null && inscripciones.some((i) => 'participation_confirmed_at' in i)
}

function checklistDosPasos() {
  if (esUnaLiga() || !hayColumnaConfirmacion()) return ''
  // Con la R1 ya generada el tren pasó: o estás dentro o estás fuera.
  if (!['draft', 'registration_open', 'registration_closed'].includes(torneo.status)) return ''
  const listaHecha = !!miDecklist
  const confirmado = !!miInscripcion.participation_confirmed_at
  if (listaHecha && confirmado) {
    return `<p class="torneo-pasos-listo">${icons.checkCircle(16)} <strong>Todo listo:</strong> decklist entregada y participación confirmada. Entrarás en el pareo de la primera ronda.</p>`
  }
  const paso = (hecho, texto, extra = '') => `
    <li class="${hecho ? 'hecho' : ''}">
      <span class="torneo-paso-marca">${hecho ? icons.checkCircle(16) : ''}</span>
      <span>${texto}${extra}</span>
    </li>`
  return `
    <div class="torneo-pasos">
      <p class="torneo-pasos-aviso">${icons.triangleAlert(16)} <strong>Te ${listaHecha || confirmado ? 'queda 1 paso' : 'quedan 2 pasos'}:</strong>
      si no entregas tu decklist y confirmas tu participación antes de que se genere la
      primera ronda, <strong>no serás emparejado y no jugarás el torneo</strong>.</p>
      <ol class="torneo-pasos-lista">
        ${paso(listaHecha, '<strong>Entrega tu decklist</strong>', listaHecha ? '' : ' — en la pestaña «Mi mesa», caja «Tu decklist».')}
        ${paso(
          confirmado,
          '<strong>Confirma tu participación</strong>',
          confirmado
            ? ''
            : listaHecha
              ? ' <button class="btn-primary torneo-boton-confirmar" id="btnConfirmarParticipacion">Confirmar mi participación</button>'
              : ' — se desbloquea al entregar la lista.'
        )}
      </ol>
    </div>`
}

function engancharConfirmarParticipacion() {
  const btn = $('btnConfirmarParticipacion')
  if (!btn) return
  btn.addEventListener('click', async () => {
    // CAMBIA YA, CONFIRMA DESPUÉS, DESHAZ SI FALLA (896, R6).
    const antes = btn.textContent
    btn.disabled = true
    btn.textContent = 'Participación confirmada'
    const { error } = await supabase
      .from('tournament_registrations')
      .update({ participation_confirmed_at: new Date().toISOString() })
      .eq('id', miInscripcion.id)
    if (error) {
      btn.disabled = false
      btn.textContent = antes
      avisarError(error, 'No se ha podido confirmar')
      return
    }
    showToast('Participación confirmada: entrarás en el pareo de la primera ronda.', 'success')
    await recargar()
  })
}

function engancharJornadas() {
  $('torneoMisJornadas')?.addEventListener('click', async (e) => {
    const boton = e.target.closest('.torneo-jornada-cambiar')
    if (!boton) return
    const n = Number(boton.dataset.jornada)
    if (boton.dataset.accion === 'lista') {
      jornadaElegida = n
      pintarDecklist()
      irAPestana('jugar')
      const editor = document.querySelector('.torneo-decklist-editor')
      if (editor) editor.open = true
      // La lista se pega en su ventana (1376).
      abrirVentanaLista()
      return
    }
    boton.disabled = true
    const error = await quitarListaJornada(torneo.id, n)
    if (error) {
      boton.disabled = false
      avisarError(error, 'No se ha podido quitar tu lista')
      return
    }
    showToast(`No juegas la jornada ${n}: tu lista de esa jornada se ha retirado.`, 'success')
    await recargar()
  })
}

function colocarInfoMas() {
  const caja = $('torneoInfoCaja')
  const plaza = $('torneoMiPlaza')
  if (!caja || !plaza) return
  const antes = caja.classList.contains('con-sala')
  let mas = $('torneoInfoMas')
  if (antes && !mas) {
    mas = document.createElement('div')
    mas.id = 'torneoInfoMas'
    mas.className = 'simple-card torneo-info-mas'
    plaza.after(mas)
  }
  const destino = antes ? mas : caja
  for (const id of ['torneoPremios', 'torneoDescripcion']) {
    const el = $(id)
    if (el && el.parentElement !== destino) destino.append(el)
  }
  if (mas) mas.classList.toggle('hidden', !antes || ![...mas.children].some((h) => !h.classList.contains('hidden')))
}

// Dónde se juega (1452): el sitio, la dirección y «Cómo llegar», arriba de Info.
function pintarSitio() {
  const caja = $('torneoInfoCaja')
  if (!caja) return
  let linea = $('torneoSitio')
  if (!enPersona() || !torneo.lugar) {
    linea?.remove()
    return
  }
  if (!linea) {
    linea = document.createElement('p')
    linea.id = 'torneoSitio'
    linea.className = 'torneo-sitio'
    caja.prepend(linea)
  }
  const destino = [torneo.lugar, torneo.direccion].filter(Boolean).join(', ')
  pintarSiCambia(
    linea,
    `${icons.mapPin(18)}<span class="torneo-sitio-texto"><b>${escapeHtml(torneo.lugar)}</b>${torneo.direccion ? `<small>${escapeHtml(torneo.direccion)}</small>` : ''}</span>
    <a class="btn-secondary torneo-sitio-llegar" href="https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(destino)}" target="_blank" rel="noopener">Cómo llegar</a>`
  )
}

function pintarSerie() {
  const caja = $('torneoInfoCaja')
  if (!caja) return
  let linea = $('torneoSerie')
  const texto = ['finished', 'cancelled'].includes(torneo.status) ? '' : textoDeRepite(torneo)
  if (!texto) {
    linea?.remove()
    return
  }
  if (!linea) {
    linea = document.createElement('p')
    linea.id = 'torneoSerie'
    linea.className = 'torneo-serie'
    const sitio = $('torneoSitio')
    if (sitio) sitio.after(linea)
    else caja.prepend(linea)
  }
  const fechas = proximasDeSerie(torneo, 3).map((d) => d.toLocaleDateString('es-ES', { day: 'numeric', month: 'short' }).replace('.', ''))
  pintarSiCambia(
    linea,
    `${icons.refreshCw(18)}<span class="torneo-serie-texto"><b>${escapeHtml(texto)}</b><small>Próximos: ${fechas.map(escapeHtml).join(' · ')}. Se abren solos al acabar el anterior.</small></span>`
  )
}

function pintarMiPlaza() {
  const caja = $('miPlazaContenido')
  pintarMiPlazaDentro(caja)
  $('torneoMiPlaza')?.classList.toggle('torneo-entrada', miInscripcion?.status === 'active')
  pintarApuntarse(ficha)
  pintarBarraHoy()
}

function pintarMiPlazaDentro(caja) {

  if (soloMirando) {
    const vuelta = encodeURIComponent(window.location.pathname + window.location.search)
    pintarSiCambia(
      caja,
      torneo.status === 'registration_open'
        ? `<p>${torneo.is_private ? 'Este torneo se entra con código, y las inscripciones están abiertas' : 'Las inscripciones están abiertas'}${
            torneo.max_players == null
              ? ' y no hay límite de plazas'
              : `: quedan ${Math.max(0, torneo.max_players - activos())} plazas`
          }.</p>
           <a class="btn-primary" href="/auth.html?registro=1&volver=${vuelta}">Crea tu cuenta para inscribirte</a>
           <p class="subtext">Es gratis${enPersona() ? '' : ' y se juega en Pokémon TCG Live'}. ¿Ya tienes cuenta? <a href="/auth.html?volver=${vuelta}">Entra</a>.</p>`
        : `<p class="subtext">Estás viendo este torneo sin haber entrado.</p>
           <a class="btn-secondary" href="/auth.html?volver=${vuelta}">Entrar en PokeDoc</a>`
    )
    return
  }

  if (miInscripcion?.status === 'active' && checklistDosPasos()) {
    if (!pintarSiCambia(caja, `
      ${enPersona() ? tuEntradaHtml() : ''}
      ${misionesHtml({ tcg: miInscripcion.tcg_live_username, listaHecha: !!miDecklist, confirmado: !!miInscripcion.participation_confirmed_at, enPersona: enPersona(), conPuerta: enPersona() && inscripcionPersona() !== 'libre', dentro: Boolean(miInscripcion.entrada_at) })}
      <div id="cajaEditarTcg"></div>
      <button type="button" class="link-btn sala-baja" id="btnBaja">Darme de baja</button>`)) return
    engancharConfirmarParticipacion()
    engancharEditarTcgLive()
    engancharBaja()
    return
  }
  if (miInscripcion?.status === 'active') {
    if (!pintarSiCambia(caja, `
      <p class="torneo-entrada-ok">${icons.checkCircle(18)} Estás dentro${torneo.max_players != null ? ` · ${activos()} de ${torneo.max_players} plazas` : ''}</p>
      ${enPersona()
        ? tuEntradaHtml()
        : `<p>Estás inscrito como <strong>${escapeHtml(miInscripcion.tcg_live_username || '—')}</strong> (tu usuario de TCG Live).
        <button type="button" class="link-btn" id="btnEditarTcg">${icons.edit(13)} Cambiarlo</button></p>
      <div id="cajaEditarTcg"></div>`}
      ${checklistDosPasos()}
      ${misJornadasHtml(misJornadas(torneo, ['finished', 'cancelled'].includes(torneo.status) ? null : jornadas, session.user.id), fechaBonita)}
      <button class="btn-secondary" id="btnBaja">Darme de baja</button>`)) return
    engancharConfirmarParticipacion()
    engancharJornadas()
    // Con «Tus jornadas» pintadas, los chips J1–J3 de la cabecera sobran (1015).
    $('torneoJornadas')?.classList.toggle('con-mis-jornadas', Boolean($('torneoMisJornadas')))
    engancharEditarTcgLive()
    engancharBaja()
    return
  }
  if (miInscripcion?.status === 'dropped') {
    pintarSiCambia(caja, '<p class="subtext">Te retiraste de este torneo. La plaza no se libera y no es posible reinscribirse.</p>')
    return
  }
  if (miInscripcion?.status === 'waitlisted') {
    if (!pintarSiCambia(caja, `
      <p>Estás en la <strong>lista de espera</strong>, en el puesto ${miPuestoEnCola()}.</p>
      ${enPersona() ? '' : `<p>Apuntado como <strong>${escapeHtml(miInscripcion.tcg_live_username || '—')}</strong> en TCG Live.
        <button type="button" class="link-btn" id="btnEditarTcg">${icons.edit(13)} Cambiarlo</button></p>
      <div id="cajaEditarTcg"></div>`}
      <p class="subtext">Si alguien deja su plaza, la primera de la cola entra sola y te avisamos.</p>
      <button class="btn-secondary" id="btnSalirCola">Salir de la lista</button>`)) return
    engancharEditarTcgLive()
    engancharSalirCola()
    return
  }
  // Pasada su hora sin empezar (1554), ya no se piden plazas.
  if (sinEmpezar(torneo)) {
    pintarSiCambia(caja, `<p class="torneo-sin-empezar-jugador">${icons.clock(16)} <span><b>${escapeHtml(textoSinEmpezar(torneo))}</b><br>Ya no se piden plazas. Si no empieza hoy, se cancela solo.</span></p>`)
    return
  }
  const ligaAbierta =
    esUnaLiga() && ['registration_closed', 'in_progress'].includes(torneo.status) ? primeraAbierta(torneo, jornadas) : null
  if (torneo.status !== 'registration_open' && !ligaAbierta) {
    pintarSiCambia(caja, `<p class="subtext">${torneo.status === 'draft' ? 'Las inscripciones aún no se han abierto.' : 'Las inscripciones no están abiertas.'}</p>`)
    return
  }
  if (enPersona() && inscripcionPersona() === 'organizador') {
    pintarSiCambia(caja, `<p>${icons.mapPin(16)} En este torneo te apunta quien lo organiza, cuando llegas a <strong>${escapeHtml(torneo.lugar || 'el sitio')}</strong>.</p>
      <p class="subtext">Si no tienes cuenta, te la haces allí mismo en un minuto.</p>`)
    return
  }
  // Sin límite (max_players NULL) nunca hay lleno ni lista de espera.
  const lleno = torneo.max_players != null && activos() >= torneo.max_players
  if (!pintarSiCambia(caja, `
    ${lleno ? `<p class="torneo-lleno-aviso">Torneo lleno — puedes ponerte en la lista de espera (hay ${enCola()} esperando).</p>` : ''}
    <form id="formInscripcion" class="torneo-form-inscripcion">
      ${
        torneo.is_private
          ? `<label>Código para entrar
               <input type="text" id="inscripcionCodigo" maxlength="40" autocomplete="off" placeholder="El que te haya dado quien organiza" />
             </label>`
          : ''
      }
      ${enPersona() ? '' : `<label>Tu usuario de Pokémon TCG Live
        <input type="text" id="inscripcionTcgLive" maxlength="60" placeholder="AshKetchum99" />
      </label>`}
      <button type="submit" class="btn-primary" id="btnInscribirme">${lleno ? 'Apuntarme a la lista de espera' : enPersona() && inscripcionPersona() === 'pedir' ? 'Pedir plaza' : 'Inscribirme'}</button>
    </form>
    <p class="subtext">${
      torneo.is_private
        ? 'Este torneo se juega con código: pídeselo a quien lo organiza. '
        : ''
    }${enPersona()
      ? inscripcionPersona() === 'pedir'
        ? 'Se juega en persona: al llegar, enseña tu entrada en la puerta y te dejan pasar. Juega quien ha entrado.'
        : 'Se juega en persona, en mesa y con tus cartas.'
      : 'Las partidas se juegan en TCG Live: tu rival te buscará por ese usuario.'}</p>${
      ligaAbierta
        ? `<p class="subtext torneo-liga-tarde">La liga ya ha empezado: entras con 0 puntos y juegas desde la jornada ${ligaAbierta} si envías tu lista antes de que se cierre.</p>`
        : ''
    }`)) return
  engancharInscripcion(lleno)
}

function tuEntradaHtml() {
  const plazas = torneo.max_players != null ? ` · ${activos()} de ${torneo.max_players} plazas` : ''
  if (inscripcionPersona() !== 'pedir') {
    return `<p>Tienes plaza${plazas}. Se juega en <strong>${escapeHtml(torneo.lugar || 'persona')}</strong>.</p>`
  }
  if (miInscripcion.entrada_at) {
    return `<p class="torneo-entrada-dentro">${icons.checkCircle(18)} <strong>Ya has entrado.</strong> ¡A jugar!</p>`
  }
  const codigo = `pokedoc-entrada:${torneo.id}:${session.user.id}`
  const hoy = new Date(torneo.start_at || 0).toDateString() === new Date().toDateString()
  return `<div class="torneo-billete${hoy ? ' abierto' : ''}">
      <div class="torneo-billete-qr" aria-hidden="true">${svgQR(codigo, { tam: 168 })}</div>
      <div class="torneo-billete-texto">
        <small class="torneo-billete-ceja">TU ENTRADA</small>
        <strong>${escapeHtml(perfil?.username || 'Tú')}</strong>
        <span>Enséñala en la puerta de ${escapeHtml(torneo.lugar || 'el sitio')}${plazas}.</span>
        <button type="button" class="link-btn torneo-billete-ver" onclick="this.closest('.torneo-billete').classList.toggle('abierto')">Ver mi entrada</button>
      </div>
    </div>`
}

function cola() {
  return inscripciones
    .filter((i) => i.status === 'waitlisted')
    .sort((a, b) => String(a.registered_at).localeCompare(String(b.registered_at)))
}

function enCola() {
  return cola().length
}

function miPuestoEnCola() {
  return cola().findIndex((i) => i.user_id === session.user.id) + 1
}

function engancharSalirCola() {
  $('btnSalirCola').addEventListener('click', async () => {
    const { error } = await supabase.from('tournament_registrations').delete().eq('id', miInscripcion.id)
    if (error) {
      avisarError(error, 'No se ha podido salir de la lista')
      return
    }
    showToast('Fuera de la lista de espera.', 'success')
    await recargar()
  })
}

function engancharInscripcion(aLaCola = false) {
  let enviando = false
  $('formInscripcion').addEventListener('submit', async (e) => {
    e.preventDefault()
    if (enviando) return
    // En persona no hay usuario de TCG Live (la base guarda '').
    const tcgLive = enPersona() ? '' : $('inscripcionTcgLive').value.trim()
    if (!tcgLive && !enPersona()) {
      showToast('Di tu usuario de TCG Live: sin él, tu rival no puede encontrarte.')
      return
    }
    const codigo = $('inscripcionCodigo')?.value.trim() || ''
    if (torneo.is_private && !codigo) {
      showToast('Escribe el código del torneo.')
      return
    }
    enviando = true
    const argumentos = {
      p_torneo: torneo.id,
      p_tcg_live: tcgLive,
      p_cola: Boolean(aLaCola),
      p_codigo: codigo || null,
    }
    const res = await supabase.rpc('torneos_inscribirse', argumentos)
    enviando = false
    if (faltaLaRpc(res.error)) {
      showToast(avisoDeMigracion('supabase-migration-torneos-cola.sql'), 'error')
      return
    }
    const error = res.error
    if (error) {
      const texto = String(error.message || '')
      if (/duplicate|unique/i.test(texto)) showToast('Ya estás inscrito en este torneo.', 'error')
      else if (/^[A-ZÁÉÍÓÚ¿¡]/.test(texto) && texto.length < 120) showToast(texto, 'error')
      else avisarError(error, 'No se ha podido inscribir')
      return
    }
    await recargar()
    showToast(
      miInscripcion?.status === 'waitlisted'
        ? 'Estás en la lista de espera: si se libera una plaza, te avisamos.'
        : '¡Inscrito! Ahora te quedan 2 pasos: entrega tu decklist y confirma tu participación (mira «Tu plaza»).',
      'success'
    )
    avisarExito('torneo')
  })
}

function seDejaCambiarElTcg() {
  return ['draft', 'registration_open', 'registration_closed'].includes(torneo?.status)
}

function engancharEditarTcgLive() {
  const boton = $('btnEditarTcg')
  const caja = $('cajaEditarTcg')
  if (!boton || !caja) return
  if (!seDejaCambiarElTcg()) {
    boton.remove()
    return
  }
  boton.addEventListener('click', () => {
    if (caja.innerHTML) return void (caja.innerHTML = '')
    caja.innerHTML = `
      <form class="torneo-form-inscripcion" id="formTcgLive">
        <label>Tu usuario de Pokémon TCG Live
          <input type="text" id="nuevoTcgLive" maxlength="60" placeholder="AshKetchum99"
            value="${escapeHtml(miInscripcion.tcg_live_username || '')}" />
        </label>
        <button type="submit" class="btn-primary">Guardar</button>
      </form>`
    $('nuevoTcgLive').focus()
    $('formTcgLive').addEventListener('submit', async (e) => {
      e.preventDefault()
      const nuevo = $('nuevoTcgLive').value.trim()
      if (!nuevo) return showToast('Escribe tu usuario de TCG Live.')
      if (!seDejaCambiarElTcg()) {
        showToast('El torneo ya ha empezado: pídeselo a un juez.')
        caja.innerHTML = ''
        return
      }
      const { data, error } = await supabase
        .from('tournament_registrations')
        .update({ tcg_live_username: nuevo })
        .eq('id', miInscripcion.id)
        .select('id')
      if (error || !data?.length) {
        showToast(error ? `No se ha podido guardar: ${error.message}` : 'No se ha podido guardar: la base no te deja cambiarlo.')
        return
      }
      miInscripcion.tcg_live_username = nuevo
      showToast('Usuario de TCG Live actualizado.', 'success')
      await recargar()
    })
  })
}

function engancharBaja() {
  const btn = $('btnBaja')
  btn.addEventListener('click', () => void pedirBaja())
}

async function pedirBaja() {
  if (!miInscripcion || miInscripcion.status !== 'active') return
  const empezado = ['in_progress', 'paused'].includes(torneo.status)
  const mia = empezado ? ronda?.miMesaViva?.() : null
  const { preguntarRetirada, retirarme } = await import('./retirarse.js')
  if (!(await preguntarRetirada({ empezado, ronda: mia?.ronda || null, rival: mia?.rival || null }))) return
  const res = await retirarme(miInscripcion.id, torneo.current_round_id)
  if (!res.ok) {
    showToast(res.mensaje, 'error')
    return
  }
  showToast(empezado ? 'Te has retirado. Si tenías una partida en marcha, termínala: cuenta.' : 'Te has retirado del torneo.', 'success')
  await recargar()
}
document.addEventListener('torneo:retirarme', () => void pedirBaja())

// ── Tu decklist ──

function resumenDecklist(parsed) {
  return `${parsed.total} cartas · ${parsed.pokemon.length} Pokémon, ${parsed.trainer.length} Trainer, ${parsed.energy.length} Energía (líneas distintas)`
}

function pintarDecklist() {
  const caja = $('torneoDecklistCaja')
  // Sin inscripción no hay decklist que enseñar (la de otros, jamás).
  if (!miInscripcion) {
    caja.classList.add('hidden')
    pintarTuMazo(null, pintarSiCambia)
    return
  }
  caja.classList.remove('hidden')
  // En una liga, una lista por jornada (tanda 635).
  if (esUnaLiga() && jornadas && session) {
    pintarDecklistLiga()
    return
  }

  const editable = canEditDecklist(session.user.id, {
    tournament: { status: torneo.status },
    registration: { userId: miInscripcion.user_id, status: miInscripcion.status },
    decklist: miDecklist ? { userId: miDecklist.user_id, lockedAt: miDecklist.locked_at ?? null } : null,
  })

  const sellada = miDecklist?.locked_at
    ? `<span class="torneo-decklist-sellada">${icons.lock(14)} Sellada — ya no se puede cambiar</span>`
    : ''
  const estadoEntrega = miDecklist
    ? `<p class="subtext">Entregada el ${fechaBonita(miDecklist.submitted_at)} · ${resumenDecklist(miDecklist.parsed_cards)} ${sellada}</p>${botonesExportarHtml()}`
    : '<p class="subtext">Todavía no has entregado ninguna lista.</p>'

  pintarTuMazo({ visible: true, parsed: miDecklist?.parsed_cards, sub: miDecklist ? `Entregada el ${fechaBonita(miDecklist.submitted_at)}` : 'Aún no has mandado tu lista', boton: miDecklist ? (editable ? 'Cambiar' : 'Ver') : 'Mandar mi lista' }, pintarSiCambia)
  const editorAbierto = document.querySelector('.torneo-decklist-editor')?.open
  if (!pintarSiCambia($('decklistContenido'), `
    ${estadoEntrega}
    <div class="torneo-decklist-visual" id="decklistVisual"></div>
    <details class="torneo-decklist-editor" ${(editorAbierto ?? !miDecklist) ? 'open' : ''}>
      <summary>${miDecklist ? (editable ? 'Editar la lista (texto)' : 'Ver la lista en texto') : 'Pegar la lista'}</summary>
      ${editable ? `<div class="torneo-desde-mazo">
        <button type="button" class="btn-secondary" id="btnUsarMazo" aria-expanded="false" aria-controls="decklistMazos">${icons.cards(16)} Usar un mazo del constructor</button>
        <div class="torneo-mazos hidden" id="decklistMazos"></div>
      </div>` : ''}
      <textarea id="decklistTexto" rows="10" maxlength="20000" ${editable ? '' : 'readonly'} placeholder="Pokémon: 8&#10;4 Charizard ex OBF 125&#10;…">${escapeHtml(miDecklist?.raw_text || '')}</textarea>
      <p class="torneo-decklist-cuenta" id="decklistCuenta"></p>
      <ul class="torneo-decklist-errores hidden" id="decklistErrores"></ul>
      ${editable ? '<button class="btn-primary" id="btnGuardarDecklist">Guardar decklist</button>' : ''}
    </details>`)) return
  if (editable) engancharDecklist()
  if (miDecklist) {
    engancharExportar($('decklistContenido'), {
      nombre: perfil.username || 'Mi decklist',
      rawText: miDecklist.raw_text,
      parsed: miDecklist.parsed_cards,
    })
  }
  if (miDecklist?.parsed_cards) pintarDecklistVisual($('decklistVisual'), miDecklist.parsed_cards)
}

function pintarCuentaDecklist() {
  const caja = $('decklistCuenta')
  if (!caja) return
  const texto = $('decklistTexto').value
  if (!texto.trim()) {
    caja.textContent = ''
    return
  }
  const parsed = parseDecklist(texto)
  const ilegibles = decklistUnparsed(texto)
  caja.classList.toggle('torneo-cuenta-mal', parsed.total !== 60 || ilegibles.length > 0)
  caja.textContent =
    `${parsed.total} / 60 cartas` +
    (ilegibles.length ? ` · ${ilegibles.length} ${ilegibles.length === 1 ? 'línea que no se entiende' : 'líneas que no se entienden'}` : '')
}

async function abrirMazosGuardados() {
  const caja = $('decklistMazos')
  const boton = $('btnUsarMazo')
  const abrir = caja.classList.contains('hidden')
  caja.classList.toggle('hidden', !abrir)
  boton.setAttribute('aria-expanded', String(abrir))
  if (!abrir) return
  caja.innerHTML = '<p class="subtext">Cargando tus mazos…</p>'
  try {
    const { misMazos } = await import('../constructor/datos.js')
    const mazos = await misMazos(session.user.id)
    if (!mazos.length) {
      caja.innerHTML = '<p class="empty-state">Todavía no tienes mazos guardados. Monta uno, guárdalo y vuelve aquí.<br><a class="btn-primary" href="/constructor">Montar un mazo</a></p>'
      return
    }
    const formatos = { standard: 'Estándar', expanded: 'Expandido', libre: 'Libre' }
    caja.innerHTML = `<ul class="torneo-mazos-lista">${mazos
      .map((m) => {
        const n = (m.cards || []).reduce((t, c) => t + (c.n || 0), 0)
        const dex = dexesDeNombre(m.name || '')[0]
        return `<li><button type="button" class="torneo-mazo-opcion${dex ? ' con-arte' : ''}" data-mazo="${escapeHtml(m.id)}">
          ${dex ? artePokemonHtml(idDeArte(dex), 'torneo-mazo-arte') : ''}
          <strong>${escapeHtml(m.name)}</strong>
          <span class="subtext${n === 60 ? '' : ' torneo-cuenta-mal'}">${n}/60 cartas · ${formatos[m.format] || 'Estándar'} · ${fechaBonita(m.updated_at)}</span>
        </button></li>`
      })
      .join('')}</ul>`
    caja.onclick = (e) => {
      const b = e.target.closest('[data-mazo]')
      if (b) ponerMazoEnLista(mazos.find((m) => m.id === b.dataset.mazo))
    }
  } catch (err) {
    caja.innerHTML = `<p class="subtext">${escapeHtml(err.message || 'No se han podido cargar tus mazos.')}</p>`
  }
}

async function ponerMazoEnLista(mazo) {
  if (!mazo) return
  const texto = $('decklistTexto')
  if (texto.value.trim() && !window.confirm(`¿Cambiar la lista que hay escrita por la de «${mazo.name}»?`)) return
  try {
    const [{ cartasPorIds, cargarSets }, { textoParaTorneo }] = await Promise.all([
      import('../constructor/datos.js'),
      import('../constructor/nucleo.js'),
    ])
    const [mapa, sets] = await Promise.all([cartasPorIds((mazo.cards || []).map((c) => c.id)), cargarSets()])
    const entradas = (mazo.cards || []).filter((c) => mapa.get(c.id)).map((c) => ({ carta: mapa.get(c.id), n: c.n }))
    const perdidas = (mazo.cards || []).length - entradas.length
    texto.value = textoParaTorneo(entradas, (setId) => sets.codigoDeId.get(setId) || null)
    pintarCuentaDecklist()
    $('decklistMazos').classList.add('hidden')
    $('btnUsarMazo').setAttribute('aria-expanded', 'false')
    showToast(
      perdidas
        ? `Lista de «${mazo.name}» puesta, pero ${perdidas} ${perdidas === 1 ? 'carta ya no está' : 'cartas ya no están'} en el catálogo. Revísala antes de guardar.`
        : `Lista de «${mazo.name}» puesta. Revísala y pulsa «Guardar decklist».`,
      perdidas ? 'error' : 'success'
    )
  } catch (err) {
    avisarError(err, 'No se ha podido cargar el mazo')
  }
}

function pintarDecklistLiga() {
  const lista = misJornadas(torneo, jornadas, session.user.id)
  if (!lista.length) return
  const valida = (n) => Number.isInteger(n) && n >= 1 && n <= lista.length
  const n = valida(jornadaElegida) ? jornadaElegida : primeraAbierta(torneo, jornadas) ?? lista.length
  const fila = lista[n - 1]
  const editable = fila.abierta && miInscripcion.status === 'active' && !['finished', 'cancelled'].includes(torneo.status)
  const anterior = !fila.lista && editable ? listaAnterior(lista, n) : null
  const deDonde = anterior ? lista.find((x) => x.lista === anterior)?.n : null
  const opciones = lista
    .map((x) => `<option value="${x.n}"${x.n === n ? ' selected' : ''}>Jornada ${x.n}${x.fecha ? ` · ${escapeHtml(fechaBonita(x.fecha))}` : ''} — ${
      x.lista ? 'con lista' : x.abierta ? 'sin lista' : 'no la juegas'
    }</option>`)
    .join('')
  const estado = fila.lista
    ? `<p class="subtext">Lista de la jornada ${n} enviada el ${fechaBonita(fila.lista.submitted_at)} · ${resumenDecklist(fila.lista.parsed_cards)}${
        editable ? '' : ` <span class="torneo-decklist-sellada">${icons.lock(14)} Jornada cerrada — ya no se puede cambiar</span>`
      }</p>${botonesExportarHtml()}`
    : editable
      ? `<p class="subtext">Aún no has enviado lista para la jornada ${n}: <strong>sin ella no la juegas</strong>.${
          deDonde ? ` Abajo tienes la de la jornada ${deDonde}: si juegas con la misma, guárdala tal cual.` : ''
        }</p>`
      : `<p class="subtext">No enviaste lista para la jornada ${n}: no la juegas.</p>`
  const texto = fila.lista?.raw_text || anterior?.raw_text || ''
  pintarTuMazo({ visible: true, parsed: fila.lista?.parsed_cards, sub: fila.lista ? `Tu lista de la jornada ${n}` : editable ? `Sin lista para la jornada ${n}` : `No juegas la jornada ${n}`, boton: fila.lista ? (editable ? 'Cambiar' : 'Ver') : editable ? 'Mandar mi lista' : 'Ver' }, pintarSiCambia)
  const editorAbierto = document.querySelector('.torneo-decklist-editor')?.open
  if (!pintarSiCambia($('decklistContenido'), `
    <label class="torneo-decklist-jornada">Jornada
      <select id="decklistJornada">${opciones}</select>
    </label>
    ${estado}
    <div class="torneo-decklist-visual" id="decklistVisual"></div>
    ${editable || fila.lista ? `<details class="torneo-decklist-editor" ${(editorAbierto ?? !fila.lista) ? 'open' : ''}>
      <summary>${fila.lista ? (editable ? 'Editar la lista (texto)' : 'Ver la lista en texto') : 'Pegar la lista'}</summary>
      ${editable ? `<div class="torneo-desde-mazo">
        <button type="button" class="btn-secondary" id="btnUsarMazo" aria-expanded="false" aria-controls="decklistMazos">${icons.cards(16)} Usar un mazo del constructor</button>
        <div class="torneo-mazos hidden" id="decklistMazos"></div>
      </div>` : ''}
      <textarea id="decklistTexto" rows="10" maxlength="20000" ${editable ? '' : 'readonly'} placeholder="Pokémon: 8&#10;4 Charizard ex OBF 125&#10;…">${escapeHtml(texto)}</textarea>
      <p class="torneo-decklist-cuenta" id="decklistCuenta"></p>
      <ul class="torneo-decklist-errores hidden" id="decklistErrores"></ul>
      ${editable ? `<button class="btn-primary" id="btnGuardarDecklist">Guardar la lista de la jornada ${n}</button>` : ''}
    </details>` : ''}`)) return
  $('decklistJornada').addEventListener('change', (e) => {
    jornadaElegida = Number(e.target.value)
    pintarDecklist()
  })
  if (editable) engancharDecklist(n)
  if (fila.lista) {
    engancharExportar($('decklistContenido'), {
      nombre: perfil.username || 'Mi decklist',
      rawText: fila.lista.raw_text,
      parsed: fila.lista.parsed_cards,
    })
    pintarDecklistVisual($('decklistVisual'), fila.lista.parsed_cards)
  }
}

function engancharDecklist(jornada = null) {
  let guardando = false
  $('btnUsarMazo')?.addEventListener('click', abrirMazosGuardados)
  $('decklistTexto').addEventListener('input', pintarCuentaDecklist)
  pintarCuentaDecklist()
  // «A un torneo» desde Mazos (1358): la lista de ese mazo, puesta sola.
  let pedido = null
  try { pedido = sessionStorage.getItem('pd-mazo-a-torneo') } catch {}
  if (pedido && $('btnUsarMazo') && !$('decklistTexto').value.trim()) {
    try { sessionStorage.removeItem('pd-mazo-a-torneo') } catch {}
    import('../constructor/datos.js').then((m) => m.cargarMazo(pedido)).then(ponerMazoEnLista).catch(() => {})
  }
  $('btnGuardarDecklist').addEventListener('click', async () => {
    if (guardando) return
    const texto = $('decklistTexto').value
    const parsed = parseDecklist(texto)
    const errores = validateDecklist(parsed)
    for (const linea of decklistUnparsed(texto).slice(0, 6)) {
      errores.push(`No se entiende la línea: «${linea}» (formato: 4 Nombre SET 123).`)
    }
    const lista = $('decklistErrores')
    lista.classList.toggle('hidden', errores.length === 0)
    lista.innerHTML = errores.map((e) => `<li>${escapeHtml(e)}</li>`).join('')
    if (errores.length) return

    guardando = true
    if (jornada) {
      const error = await enviarListaJornada(torneo.id, jornada, texto, parsed)
      guardando = false
      if (error) {
        avisarError(error, 'No se ha podido guardar la lista')
        return
      }
      showToast(`Lista de la jornada ${jornada} guardada: juegas esa jornada.`, 'success')
      cerrarVentanaLista()
      await recargar()
      return
    }
    const { error } = await supabase.from('tournament_decklists').upsert(
      {
        tournament_id: torneo.id,
        user_id: session.user.id,
        raw_text: texto,
        parsed_cards: parsed,
        submitted_at: new Date().toISOString(),
        locked_at: torneo.status === 'in_progress' && !miDecklist ? new Date().toISOString() : miDecklist?.locked_at ?? null,
      },
      { onConflict: 'tournament_id,user_id' }
    )
    guardando = false
    if (error) {
      avisarError(error, 'No se ha podido guardar la decklist')
      return
    }
    const faltaConfirmar =
      hayColumnaConfirmacion() &&
      !miInscripcion.participation_confirmed_at &&
      ['draft', 'registration_open', 'registration_closed'].includes(torneo.status)
    showToast(
      faltaConfirmar
        ? 'Decklist guardada. Paso 2: confirma tu participación en «Tu plaza» o no entrarás en el pareo.'
        : 'Decklist guardada.',
      'success'
    )
    cerrarVentanaLista()
    await recargar()
  })
}

function tcgLiveDe(i) {
  if (soloMirando || !i.tcg_live_username) return ''
  return `<span class="subtext">TCG Live: ${escapeHtml(i.tcg_live_username)}</span>`
}

function caraDe(perfil, nombre) {
  return `<span class="mini-avatar" style="${avatarStyle(perfil || {})}" aria-hidden="true">${
    perfil?.avatar_url ? '' : escapeHtml(getInitial(nombre))
  }</span>`
}

let inscritosAbiertos = false
function pintarCarasInscritos() {
  const caja = $('torneoInscritosCaja')
  if (!caja) return
  const plegable = !['draft', 'registration_open', 'registration_closed'].includes(torneo.status) && inscripciones.length > 10
  caja.classList.toggle('torneo-inscritos-plegable', plegable)
  caja.classList.toggle('abierta', plegable && inscritosAbiertos)
  let fila = $('inscritosCaras')
  if (!plegable) {
    fila?.remove()
    return
  }
  if (!fila) {
    fila = document.createElement('div')
    fila.id = 'inscritosCaras'
    fila.className = 'torneo-inscritos-caras'
    caja.querySelector('h3')?.after(fila)
    fila.addEventListener('click', (e) => {
      if (!e.target.closest('[data-inscritos-todos]')) return
      inscritosAbiertos = !inscritosAbiertos
      pintarCarasInscritos()
    })
  }
  const jugando = inscripciones.filter((i) => i.status !== 'waitlisted')
  const caras = jugando.slice(0, 10).map((i) => caraDe(i.perfil, i.perfil?.username || 'Alguien')).join('')
  const resto = jugando.length - 10
  pintarSiCambia(
    fila,
    `<span class="torneo-caras-fila">${caras}${resto > 0 ? `<span class="torneo-caras-mas">+${resto}</span>` : ''}</span>
     <button type="button" class="link-btn" data-inscritos-todos aria-expanded="${inscritosAbiertos}">${inscritosAbiertos ? 'Ocultar' : `Ver los ${jugando.length}`}</button>`
  )
}

function pintarInscritos() {
  textoSiCambia($('inscritosNumero'), String(activos()))
  $('inscritosVacio').classList.toggle('hidden', inscripciones.length > 0)
  const entregadaPor = new Set(decklistsEntregadas.map((d) => d.user_id))
  const proxima = esUnaLiga() ? primeraAbierta(torneo, jornadas) : null
  const htmlInscritos = inscripciones
    .filter((i) => i.status !== 'waitlisted')
    .map((i) => {
      const nombre = i.perfil?.username || 'Alguien'
      const retirado = i.status === 'dropped' ? ' <span class="torneo-retirado">(retirado)</span>' : ''
      const juegan = esUnaLiga() && proxima ? quienesJuegan(jornadas, proxima) : null
      const decklist = !mando()
        ? ''
        : juegan
          ? `<span class="torneo-decklist-marca ${juegan.has(i.user_id) ? 'entregada' : ''}">${juegan.has(i.user_id) ? `lista J${proxima}` : `sin lista J${proxima}`}</span>`
          : `<span class="torneo-decklist-marca ${entregadaPor.has(i.user_id) ? 'entregada' : ''}">${entregadaPor.has(i.user_id) ? 'decklist entregada' : 'sin decklist'}</span>`
      const confirmado =
        mando() && !esUnaLiga() && i.status === 'active' && 'participation_confirmed_at' in i && !['in_progress', 'finished', 'cancelled'].includes(torneo.status)
          ? `<span class="torneo-decklist-marca ${i.participation_confirmed_at ? 'entregada' : ''}">${i.participation_confirmed_at ? 'confirmado' : 'sin confirmar'}</span>`
          : ''
      const expulsar =
        mando() && i.status === 'active' && i.user_id !== session.user.id && !['finished', 'cancelled'].includes(torneo.status)
          ? `<button class="btn-secondary torneo-expulsar" data-expulsar="${escapeHtml(i.id)}">Expulsar</button>`
          : ''
      // La puerta (1453): en persona, quien organiza da la entrada fila a fila.
      const entrada = mando() && hayPuerta(torneo) ? entradaDeFilaHtml(i) : ''
      return `
      <div class="torneo-inscrito${i.user_id === session?.user?.id ? ' yo' : ''}${entrada ? ' con-puerta' : ''}${entrada && i.entrada_at ? ' dentro' : ''}">
        <span class="torneo-inscrito-nombre">${caraDe(i.perfil, nombre)}<a href="/usuario/${encodeURIComponent(i.perfil?.username || '')}"${atributosDeRango(i.perfil)}>${escapeHtml(nombre)}</a>${retirado}</span>
        ${tcgLiveDe(i)}
        ${decklist}${confirmado}${entrada}${expulsar}
      </div>`
    })
    .join('')
  const esperando = cola()
  const htmlCola = esperando.length
    ? `<h5 class="torneo-cola-titulo">Lista de espera (${esperando.length})</h5>` +
        esperando
          .map(
            (i, n) => `
      <div class="torneo-inscrito torneo-inscrito-cola">
        <span class="torneo-inscrito-nombre"><span class="torneo-cola-puesto">${n + 1}.</span>${caraDe(i.perfil, i.perfil?.username || 'Alguien')}<a href="/usuario/${encodeURIComponent(i.perfil?.username || '')}"${atributosDeRango(i.perfil)}>${escapeHtml(i.perfil?.username || 'Alguien')}</a></span>
        ${tcgLiveDe(i)}
      </div>`
          )
          .join('')
    : ''
  $('torneoBuscarGente')?.closest('label')?.classList.toggle('hidden', inscripciones.length < 8)
  $('listaInscritos').classList.toggle('torneo-inscritos-mosaico', !mando())
  const libres = !mando() && ['registration_open'].includes(torneo.status) && torneo.max_players != null ? Math.max(0, torneo.max_players - activos()) : 0
  const htmlLibres = libres
    ? Array.from({ length: Math.min(libres, 7) }, () => '<div class="torneo-inscrito sala-libre" aria-hidden="true"><span class="torneo-inscrito-nombre"><span class="sala-libre-cara">+</span>libre</span></div>').join('') +
      (libres > 7 ? `<div class="torneo-inscrito sala-libre" aria-hidden="true"><span class="torneo-inscrito-nombre"><span class="sala-libre-cara">+${libres - 7}</span>libres</span></div>` : '')
    : ''
  pintarCarasInscritos()
  // La puerta (1453), encima de la lista: solo para quien lleva el torneo.
  pintarPuerta({ supabase, torneo: mando() ? torneo : null, inscripciones, recargar: () => recargar() })
  if (!pintarSiCambia($('listaInscritos'), htmlInscritos + htmlLibres + htmlCola)) return
  filtrarGente()
  document.querySelectorAll('[data-expulsar]').forEach((b) =>
    b.addEventListener('click', async () => {
      if (b.dataset.confirmar !== '1') {
        b.dataset.confirmar = '1'
        b.textContent = '¿Seguro?'
        return
      }
      const { data, error } = await supabase
        .from('tournament_registrations')
        .update({
          status: 'dropped',
          dropped_at: new Date().toISOString(),
          dropped_after_round_id: torneo.current_round_id || null,
        })
        .eq('id', b.dataset.expulsar)
        .select('id')
      if (error || !data?.length) {
        if (error) avisarError(error, 'No se ha podido expulsar')
        else showToast(avisoDeMigracion('supabase-migration-torneos-dueno.sql'), 'error')
        return
      }
      showToast('Jugador retirado del torneo. Su plaza no se libera.', 'success')
      await recargar()
    })
  )
}

function pintarTodo() {
  pintarFicha()
  pintarMiPlaza()
  pintarDecklist()
  pintarInscritos()
}

const alAzar = (min, max) => min + Math.random() * (max - min)
const unaVez = (fn) => {
  let t = null
  return (min, max) => {
    if (t) return
    t = setTimeout(() => {
      t = null
      void fn()
    }, alAzar(min, max))
  }
}
const cicloPronto = unaVez(() => ronda?.recargarYPintar?.())
const tablonPronto = unaVez(() => (ultimoContexto ? montarTablon(ultimoContexto) : null))
let ultimoContexto = null

let relojHoy = null
function vigilarDiaDelTorneo() {
  const hoy = esDiaDelTorneo(torneo)
  document.documentElement.toggleAttribute('data-torneo-hoy', hoy)
  if (hoy && !relojHoy) {
    relojHoy = setInterval(() => {
      pintarCabecera(torneo, { rondas: jornadas?.rondas || null, ronda: ronda?.rondaDeAhora?.() || null }, pintarSiCambia)
      pintarArenaCabecera()
      if (!esDiaDelTorneo(torneo)) vigilarDiaDelTorneo()
    }, 1000)
  } else if (!hoy && relojHoy) {
    clearInterval(relojHoy)
    relojHoy = null
  }
  pintarBarraHoy()
}

function pintarBarraHoy() {
  let barra = $('torneoHoyBarra')
  const plaza = $('miPlazaContenido')
  const real = document.documentElement.hasAttribute('data-torneo-hoy') && plaza
    ? plaza.querySelector('.sala-mision.toca .sala-mision-boton') || plaza.querySelector('#btnConfirmarParticipacion')
    : null
  if (!real) {
    barra?.remove()
    return
  }
  const faltan = plaza.querySelectorAll('.sala-mision.toca, .sala-mision.cerrada').length
  const texto = real.id === 'btnConfirmarParticipacion' ? '¡Estoy!' : 'Manda tu lista'
  const html = `<span class="torneo-hoy-barra-texto"><b>Te ${faltan === 1 ? 'falta 1 cosa' : `faltan ${faltan} cosas`}</b><small>antes de la ronda 1</small></span><button type="button" class="btn-primary">${texto}</button>`
  if (!barra) {
    barra = document.createElement('div')
    barra.id = 'torneoHoyBarra'
    barra.className = 'torneo-hoy-barra'
    barra.setAttribute('role', 'region')
    barra.setAttribute('aria-label', 'Lo que te falta hoy')
    barra.addEventListener('click', (e) => {
      if (!e.target.closest('button')) return
      const boton = $('miPlazaContenido')?.querySelector('.sala-mision.toca .sala-mision-boton') || $('btnConfirmarParticipacion')
      boton?.click()
    })
    document.body.append(barra)
  }
  pintarSiCambia(barra, html)
}

function repintarCabecera() {
  if (!ronda) return
  pintarCabecera(torneo, { rondas: jornadas?.rondas || null, ronda: ronda.rondaDeAhora() }, pintarSiCambia)
  pintarArenaCabecera()
}

function alAviso(aviso, recargaEntera) {
  // null: la página vuelve de la caché de ir y volver y no sabe qué se perdió.
  if (!aviso) return recargaEntera()
  const accion = ronda?.aplicarCambio?.(aviso)
  const fila = aviso.fila || {}
  const yo = session?.user?.id
  switch (accion) {
    case 'pintado':
    case 'cabecera':
      repintarCabecera()
      break
    case 'baja':
      repintarCabecera()
      if (session && mando() && fila.user_id !== yo) {
        const quien = inscripciones.find((i) => i.id === fila.id)?.perfil?.username || 'Un jugador'
        showToast(`${quien} se ha retirado del torneo: no entra en el próximo emparejamiento.`, 'info')
      }
      break
    case 'ciclo':
      cicloPronto(300, 2500)
      break
    case 'chat':
      refrescarChats()
      break
    case 'jueces':
      refrescarChats()
      // La cola del juez y tu llamada: solo a quien le toca.
      if (session && (mando() || esJuez || fila.created_by === yo)) recargaEntera()
      break
    case 'tablon':
      tablonPronto(500, 4000)
      break
    case 'torneo': {
      const cambiaEstado = fila.status && fila.status !== torneo.status
      if (fila.current_round_id !== undefined) torneo.current_round_id = fila.current_round_id
      if (cambiaEstado) {
        torneo.status = fila.status
        void recargar({ conTorneo: true })
      } else repintarCabecera()
      break
    }
    case 'recargar':
      recargaEntera()
      break
    default:
      break
  }
}

function avisarBaja(cambio) {
  if (cambio?.table !== 'tournament_registrations' || !session || !mando()) return
  const nueva = cambio.new || {}
  const antes = inscripciones.find((i) => i.id === nueva.id)
  if (nueva.status !== 'dropped' || !antes || antes.status === 'dropped' || nueva.user_id === session.user.id) return
  antes.status = 'dropped'
  antes.dropped_at = nueva.dropped_at
  antes.dropped_after_round_id = nueva.dropped_after_round_id
  showToast(`${antes.perfil?.username || 'Un jugador'} se ha retirado del torneo: no entra en el próximo emparejamiento.`, 'info')
}

let recargasSolas = 0

async function refrescarTorneo() {
  if (!torneo?.id) return false
  const { data } = await supabase.from('tournaments').select('*').eq('id', torneo.id).maybeSingle()
  if (!data) return false
  const cambio = data.status !== torneo.status
  Object.assign(torneo, data)
  return cambio
}

async function recargar({ ligera = false, conTorneo = !ligera } = {}) {
  if (conTorneo) await refrescarTorneo()
  await cargarInscripciones({ ligera })
  if (!ligera) await cargarJueces()
  // Las jornadas solo existen en una liga; fuera de ella no se piden de más.
  if (!ligera || torneo.format === 'league') jornadas = await cargarJornadas(torneo, { userId: session?.user?.id || null, todas: Boolean(session && mando()) })
  if (!ligera) await cargarDecklists()
  pintarTodo()
  const contexto = {
    torneo,
    session,
    perfil,
    inscripciones,
    esJuez,
    solicitudes: solicitudesJuez,
    decklistsTorneo,
    jornadas,
    recargarFicha: recargar,
    alRepintar: pintarPestanas,
  }
  ultimoContexto = contexto
  ronda = await import('./ronda.js')
  await ronda.montarCiclo(contexto)
  // Con las rondas ya cargadas, la cabecera sabe en qué ronda va (1375).
  pintarCabecera(torneo, { rondas: jornadas?.rondas || null, ronda: ronda.rondaDeAhora() }, pintarSiCambia)
  pintarArenaCabecera()
  await montarJueces(contexto)
  await montarTablon(contexto)
  if (!soloMirando) {
    await otorgarGloria()
    await sellarResultado()
    celebrarSiGane()
  }
  pintarPestanas()
}

async function init() {
  montarPestanas({
    torneo: () => torneo,
    pendientesDeJuez,
    activos,
    pintarSiCambia,
    alAbrirInfo: () => $('torneoDescripcion') && ponerMasEnDescripcion($('torneoDescripcion')),
  })
  session = await getSession()
  perfil = session ? await getProfile(session.user.id) : null
  soloMirando = !session

  const slug = new URLSearchParams(window.location.search).get('slug')
  torneo = slug ? await cargarTorneo(slug) : null
  if (!torneo) {
    pintarNoDisponible()
    return
  }

  document.getElementById('torneoContenido').style.display = ''
  document.getElementById('torneoContenido').style.visibility = ''
  montarCompartir(ficha)
  montarVentanaLista()
  engancharAbrirLista()
  document.addEventListener('torneo:abrir-lista', (e) => {
    if (e.detail?.jornada) {
      jornadaElegida = e.detail.jornada
      pintarDecklist()
    }
    abrirVentanaLista()
  })
  engancharLoPegado(ficha)
  engancharApuntarse(ficha)
  engancharBuscarGente()
  await recargar({ conTorneo: false }) // el torneo se acaba de leer
  arrancarSondeoFicha()
}

function pintarNoDisponible() {
  const caja = document.getElementById('torneoNoDisponible')
  if (!caja) {
    window.location.href = '/torneos.html'
    return
  }
  caja.classList.remove('hidden')
  document.getElementById('torneoEntrar')?.classList.toggle('hidden', Boolean(session))
}

let sondeoFicha = null
let ticDesdeVivo = () => {}
let refrescando = false
let refrescoPendiente = false
let refrescoAplazado = false

function refrescarChats() {
  for (const id of ['chatDeMesa', 'chatDeLlamada']) void document.getElementById(id)?.refrescarMensajes?.()
  for (const marcador of document.querySelectorAll('[data-chat-llamada]')) void marcador.refrescarMensajes?.()
}

const escribiendoEnUnaCaja = () => {
  const activo = document.activeElement
  return Boolean(activo && ['INPUT', 'TEXTAREA', 'SELECT'].includes(activo.tagName))
}

function arrancarSondeoFicha() {
  if (sondeoFicha) return
  const tic = async () => {
    if (document.hidden) return
    if (escribiendoEnUnaCaja()) {
      refrescarChats()
      refrescoAplazado = true
      return
    }
    refrescoAplazado = false
    if (refrescando) {
      refrescoPendiente = true
      return
    }
    refrescando = true
    try {
      await recargar({ ligera: ++recargasSolas % 3 !== 0 })
    } finally {
      refrescando = false
    }
    // Lo que llegó mientras se refrescaba, en una sola pasada más.
    if (refrescoPendiente) {
      refrescoPendiente = false
      await tic()
    }
  }
  sondeoFicha = setInterval(tic, 15000)

  const HUECO_VIVO = 10000
  const ESPERA_VIVO = 2000
  const AZAR_VIVO = 5000
  let temporizadorVivo = null
  let ultimaDesdeVivo = 0
  ticDesdeVivo = () => {
    if (temporizadorVivo) return
    const falta = Math.max(0, HUECO_VIVO - (Date.now() - ultimaDesdeVivo))
    temporizadorVivo = setTimeout(() => {
      temporizadorVivo = null
      ultimaDesdeVivo = Date.now()
      void tic()
    }, falta + ESPERA_VIVO + Math.random() * AZAR_VIVO)
  }
  document.addEventListener('focusout', () => {
    setTimeout(() => {
      if (refrescoAplazado && !escribiendoEnUnaCaja()) void tic()
    }, 0)
  })

  import('../vivo.js')
    .then(({ escuchar, escucharCanal, sondeoEscalonado }) => {
      const sondeo = sondeoEscalonado(tic)
      clearInterval(sondeoFicha)
      sondeoFicha = 'delegado'
      if (ronda?.hayCanal?.() && escucharCanal) {
        escucharCanal({
          tema: `torneo:${torneo.id}`,
          evento: 'cambio',
          alRecibir: (aviso) => alAviso(aviso, ticDesdeVivo),
          alEstado: (vivo) => sondeo.conVivo(vivo),
        })
        return
      }
      escuchar({
        nombre: `torneo-${torneo.id}`,
        tablas: [
          { tabla: 'rounds', filtro: `tournament_id=eq.${torneo.id}` },
          { tabla: 'judge_calls', filtro: `tournament_id=eq.${torneo.id}` },
          { tabla: 'tournament_updates', filtro: `tournament_id=eq.${torneo.id}` },
          { tabla: 'tournament_registrations', filtro: `tournament_id=eq.${torneo.id}` },
          { tabla: 'tournament_matches' },
          { tabla: 'match_messages' },
          { tabla: 'judge_messages' },
          { tabla: 'match_reports' },
          { tabla: 'match_results' },
        ],
        alCambiar: (cambio) => {
          if (cambio?.table === 'match_messages' || cambio?.table === 'judge_messages') refrescarChats()
          avisarBaja(cambio)
          ticDesdeVivo()
        },
        alEstado: (vivo) => sondeo.conVivo(vivo),
      })
    })
    .catch(() => {
    })
}

init()
