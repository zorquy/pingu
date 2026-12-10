import { supabase } from '../supabase.js'
import { claveDeVista, pintarUltimaVista, guardarVista, tomarPartes, visiblesDe, vistaAlDia } from '../ultima-vista.js'
import { escapeHtml, getSession, getProfile } from '../app.js'
import { showToast } from '../toast.js'
import { icons } from '../icons.js'
import { ESTADOS, estadoDeTorneo, fechaBonita, puedeBorrarTorneo, colorDeNombre, hayPremios, resumenDePremios } from './comun.js'
import { borrarTorneo, anunciarBorrado, textoConfirmarBorrado } from './borrar.js'
import { numJornadas, rondasPorJornada, hastaDondeSeJugo, textoDeCancelado } from './rondas-jornada.js'
import { ligaCartelHtml, completarLiga, conJornadas } from './ligas-franja.js'
import { jornadasDeLiga, clasificacionDeLiga } from './liga-en-curso.js'
import { esTorneoDeTienda, textoDePrecio } from './torneo-tienda.js'
import { pintarAvisosDeTorneos } from './avisos-huerfanos.js'
import { chapaTipoHtml, tipoPrincipal } from '../chapa-tipo.js'
import { CARTELES, cartelHtml, cartelesHtml, campeonHtml, campeonesHtml } from './carteles.js'
import { ciudadDe, ciudadesDe, tramoDe, TRAMOS, ordenarProximos, terminadosPorMes, filtrarTorneos, borradoresDe, textoDeRepite } from './agenda-puro.js'
import { filaArenaHtml, destacadoHtml, elegirDestacado, porMeses } from './arena-lista.js'
import { sinEmpezar, textoSinEmpezar } from './sin-empezar.js'

const $ = (id) => document.getElementById(id)

let creadoresOficiales = new Set()

function esOficial(t) {
  if (t?.is_official !== undefined && t?.is_official !== null) return Boolean(t.is_official)
  return creadoresOficiales.has(t.admin_id)
}

const CHAPA_PRIVADO = () =>
  `<span class="torneo-privado" title="Para inscribirse hace falta el código que da quien organiza">${icons.lock(11)} Con código</span>`

function caraHtml(perfil) {
  const nombre = perfil?.username || '?'
  if (perfil?.avatar_url) {
    return `<span class="torneo-cara"><img src="${escapeHtml(perfil.avatar_url)}" alt="${escapeHtml(nombre)}" loading="lazy" onerror="this.remove()" /></span>`
  }
  return `<span class="torneo-cara" style="background:${colorDeNombre(nombre)}" title="${escapeHtml(nombre)}">${escapeHtml(nombre.slice(0, 1).toUpperCase())}</span>`
}

function accionDe(t, miEstado, pausa = false) {
  if (t.status === 'draft') return { texto: 'Seguir editando', corto: 'Editar', clase: 'btn-secondary' }
  if (t.status === 'registration_open') {
    return miEstado === 'active'
      ? { texto: 'Ver el torneo', corto: 'Ver', clase: 'btn-secondary' }
      : { texto: 'Apuntarme', clase: 'torneo-btn-apuntarse' }
  }
  // Entre jornadas no hay directo que ver (850): se va a la liga.
  if (t.status === 'in_progress' && pausa) return { texto: 'Ver la liga', corto: 'Ver', clase: 'btn-secondary' }
  if (t.status === 'in_progress') {
    return { texto: 'Ver el directo', clase: miEstado === 'active' ? 'btn-primary' : 'btn-secondary' }
  }
  if (t.status === 'finished') return { texto: 'Resultados y mazos', corto: 'Ver', clase: 'btn-secondary' }
  return { texto: 'Ver el torneo', corto: 'Ver', clase: 'btn-secondary' }
}

function estructuraCorta(t) {
  return t.format === 'league' ? `Liga de ${numJornadas(t)} jornadas${rondasPorJornada(t) > 1 ? ` × ${rondasPorJornada(t)} rondas` : ''}` : `${t.swiss_rounds} rondas suizas`
}

export function proximoHtml(t, ocupadas = 0, ahora = Date.now()) {
  const inicio = new Date(t.start_at)
  const dias = Math.max(0, Math.round((new Date(inicio.getFullYear(), inicio.getMonth(), inicio.getDate()) - new Date(new Date(ahora).getFullYear(), new Date(ahora).getMonth(), new Date(ahora).getDate())) / 864e5))
  const cuando = dias === 0 ? 'hoy' : dias === 1 ? 'mañana' : `en ${dias} días`
  const hora = (d) => d.toLocaleTimeString('es-ES', { hour: '2-digit', minute: '2-digit' })
  const enPersona = t.modalidad === 'presencial'
  const checkin = enPersona ? 'entrada en la puerta' : Number(t.checkin_minutes) > 0 ? `check-in desde las ${hora(new Date(inicio.getTime() - Number(t.checkin_minutes) * 6e4))}` : ''
  const plazas = t.max_players == null ? `${ocupadas} inscrito${ocupadas === 1 ? '' : 's'}` : `${ocupadas} de ${t.max_players} plazas`
  const url = `/torneo?slug=${encodeURIComponent(t.slug)}`
  // La losa lee «12 días» al lector de pantalla; «hoy» lleva la hora debajo.
  const losa = dias === 0 ? ['HOY', hora(inicio)] : [String(dias), dias === 1 ? 'DÍA' : 'DÍAS']
  return `<span class="t-proximo-dias" aria-label="${escapeHtml(dias === 0 ? `Hoy a las ${hora(inicio)}` : dias === 1 ? 'Mañana' : `Faltan ${dias} días`)}"><b>${losa[0]}</b><small>${escapeHtml(losa[1])}</small></span>
    <span class="t-proximo-ceja">Tu próximo torneo<span class="sr-only"> · ${escapeHtml(cuando)}</span></span>
    <a class="t-proximo-nombre" href="${url}">${escapeHtml(t.name)}</a>
    <span class="t-proximo-datos">${escapeHtml([`${inicio.getDate()} ${inicio.toLocaleString('es-ES', { month: 'short' }).replace('.', '')} · ${hora(inicio)}`, plazas, checkin].filter(Boolean).join(' · '))}</span>
    <span class="t-proximo-botones">${enPersona ? `<a class="btn-secondary" href="${url}&ver=torneo">Tu entrada</a>` : `<a class="btn-secondary" href="${url}&ver=jugar">Tu lista</a>`}<a class="btn-primary" href="${url}">Ver el torneo</a></span>`
}

const DIA_SEMANA = ['dom', 'lun', 'mar', 'mié', 'jue', 'vie', 'sáb']
function filaHtml(t, datos) {
  const { ocupadas = 0, miEstado = null, organizador = null, organiza = '', campeonPerfil = null, soyCampeon = false, puedeBorrar = false, puedeDuplicar = false, rondas = null, deTienda = false, tramo = null, puesto = null } = datos || {}
  const estado = estadoDeTorneo(t, rondas)
  const viva = t.status === 'in_progress' && !estado.pausa
  const hecho = ['finished', 'cancelled'].includes(t.status)
  const fecha = new Date(t.start_at)
  const hora = fecha.toLocaleTimeString('es-ES', { hour: '2-digit', minute: '2-digit' })
  const mes = fecha.toLocaleString('es-ES', { month: 'short' }).replace('.', '')
  const url = `/torneo?slug=${encodeURIComponent(t.slug)}`
  const enPersona = t.modalidad === 'presencial'
  const ciudad = ciudadDe(t)
  const losa = tramo === 'hoy'
    ? { b: hora, s: viva ? 'ahora' : estado.pausa ? 'pausa' : 'hoy', clase: viva ? 'viva' : 'hoy' }
    : { b: String(fecha.getDate()), s: tramo === 'semana' ? DIA_SEMANA[fecha.getDay()] : mes, clase: '' }
  // Dónde, en su color (1462): verde con la ciudad, azul «Online».
  const donde = enPersona
    ? `<span class="torneo-fila-donde persona">${chapaTipoHtml('persona', { texto: ciudad || t.lugar || 'En persona' })}</span>`
    : `<span class="torneo-fila-donde">${chapaTipoHtml('online')}</span>`
  const precio = textoDePrecio(t.precio_entrada, { deTienda })
  const sub = [
    donde,
    tramo !== 'hoy' && !hecho ? `<span>${escapeHtml(hora)}</span>` : '',
    hecho ? `<span>${ocupadas} jugador${ocupadas === 1 ? '' : 'es'}</span>` : `<span class="torneo-fila-estructura">${escapeHtml(estructuraCorta(t))}${t.top_cut_size ? ` · top ${t.top_cut_size}` : ''}</span>`,
    !hecho && hayPremios(t) ? `<span class="torneo-fila-premio">${icons.trophy(12)} ${escapeHtml(resumenDePremios(t))}</span>` : '',
    !hecho && precio ? `<span class="torneo-fila-precio">${escapeHtml(precio)}</span>` : '',
  ].filter(Boolean).join('')
  const chapas = [
    viva ? chapaTipoHtml('vivo', { texto: estado.texto }) : '',
    t.status === 'registration_closed' ? `<span class="torneo-estado ${estado.clase}">${escapeHtml(estado.texto)}</span>` : '',
    t.status === 'cancelled' ? `<span class="torneo-estado ${estado.clase}">${escapeHtml(estado.texto)}</span>` : '',
    esOficial(t) ? chapaTipoHtml('oficial', { titulo: 'Torneo oficial, organizado por el equipo de PokeDoc' }) : '',
    t.format === 'league' ? chapaTipoHtml('liga') : '',
    // Se repite (1457): la chapa dice cuándo, que es lo que hace volver.
    !hecho && textoDeRepite(t) ? chapaTipoHtml('repite', { texto: textoDeRepite(t) }) : '',
    t.is_private ? CHAPA_PRIVADO() : '',
  ].filter(Boolean).join('')
  const quien = hecho
    ? campeonPerfil
      ? `<span class="torneo-campeon">${icons.trophy(13)}<span class="torneo-fila-mazo torneo-arte con-meta" data-torneo="${escapeHtml(String(t.id))}"></span>${caraHtml(campeonPerfil)}<span class="torneo-campeon-texto"><b>${escapeHtml(campeonPerfil.username)}</b><small data-mazo-de="${escapeHtml(String(t.id))}">Campeón</small></span></span>`
      : ''
    : organiza
      ? `<span class="torneo-fila-organiza">${organizador ? caraHtml(organizador) : ''}<span>${escapeHtml(organiza)}</span></span>`
      : ''
  // Las plazas: la barra se pone ámbar al 80 %, como siempre.
  const sinLimite = t.max_players == null
  const porcentaje = sinLimite ? 0 : Math.min(100, (ocupadas / t.max_players) * 100)
  const plazas = hecho
    ? soyCampeon
      ? `<span class="torneo-fila-puesto oro">${icons.trophy(12)} Campeón</span>`
      : puesto
        ? `<span class="torneo-fila-puesto">Tú: ${puesto}.º</span>`
        : miEstado
          ? '<span class="torneo-fila-puesto suave">Jugaste</span>'
          : ''
    : `<span class="torneo-ocupacion">${sinLimite ? '' : `<span class="torneo-ocupacion-barra ${porcentaje >= 80 ? 'apurada' : ''}"><span class="torneo-ocupacion-relleno" style="width:${porcentaje}%"></span></span>`}<span class="torneo-ocupacion-cifra">${sinLimite ? `${ocupadas} inscrito${ocupadas === 1 ? '' : 's'}` : `${ocupadas}/${t.max_players}`}</span></span>`
  const accion = t.status === 'registration_open' && !miEstado && enPersona && (t.inscripcion || 'pedir') === 'pedir'
    ? { texto: 'Pedir plaza', clase: 'torneo-btn-apuntarse' }
    : viva && miEstado === 'active'
      ? { texto: 'Ir a tu mesa', clase: 'btn-primary' }
      : accionDe(t, miEstado, estado.pausa)
  const inscrito = !hecho && t.status !== 'draft' && miEstado === 'active' && !viva
  const masMenu = (() => {
    const duplicar = puedeDuplicar ? `<button type="button" class="btn-secondary torneo-duplicar" data-duplicar="${escapeHtml(t.id)}">Duplicar</button>` : ''
    const borrar = puedeBorrar ? `<button type="button" class="torneo-borrar torneo-borrar-fila" data-borrar="${escapeHtml(t.id)}" data-nombre="${escapeHtml(t.name)}" data-dentro="${ocupadas}">Borrar</button>` : ''
    return duplicar || borrar
      ? `<details class="torneo-mas torneo-tarjeta-mas"><summary class="torneo-mas-boton" aria-label="Más opciones: ${escapeHtml(t.name)}">⋯</summary><div class="torneo-mas-menu">${duplicar}${borrar}</div></details>`
      : ''
  })()
  const clases = ['torneo-tarjeta', 'torneo-fila', viva ? 'torneo-fila-viva' : '', miEstado === 'active' ? 'torneo-tarjeta-mia' : '', hecho ? 'torneo-fila-hecha' : '', t.status === 'draft' ? 'torneo-fila-borrador' : ''].filter(Boolean).join(' ')
  return `
  <article class="${clases}" data-torneo-id="${escapeHtml(String(t.id))}"${hecho ? '' : ` data-tipo-torneo="${viva ? 'vivo' : tipoPrincipal(t)}"`}>
    <a class="torneo-tarjeta-enlace torneo-fila-enlace" href="${url}">
      <span class="torneo-fila-fecha ${losa.clase}" aria-hidden="true"><b>${escapeHtml(losa.b)}</b><small>${escapeHtml(losa.s)}</small></span>
      <span class="torneo-fila-texto">
        <span class="torneo-fila-titulo"><strong class="torneo-nombre">${escapeHtml(t.name)}</strong>${chapas}</span>
        <span class="torneo-fila-sub">${sub}</span>
      </span>
      <span class="torneo-fila-quien">${quien}</span>
      <span class="torneo-fila-plazas">${plazas}</span>
    </a>
    <span class="torneo-fila-der">
      ${masMenu}
      ${inscrito ? `<a class="torneo-fila-inscrito torneo-pie-accion" href="${url}" aria-label="Estás inscrito: ver ${escapeHtml(t.name)}">${icons.checkCircle(13)} Inscrito</a>` : `<a class="${accion.clase} torneo-pie-accion" href="${url}"${accion.corto ? ` aria-label="${escapeHtml(/^Ver /.test(accion.texto) ? accion.texto : `Ver ${accion.texto.toLowerCase()}`)}: ${escapeHtml(t.name)}"` : ''}>${accion.corto || accion.texto}</a>`}
    </span>
  </article>`
}

function cartelDe(t, { ocupadas = 0, miEstado = null, rondas = null, gente = {} } = {}) {
  const estado = estadoDeTorneo(t, rondas)
  const viva = t.status === 'in_progress' && !estado.pausa
  const enPersona = t.modalidad === 'presencial'
  const oficial = esOficial(t)
  const org = oficial ? null : gente[t.admin_id] || null
  const ciudad = ciudadDe(t)
  const accion = t.status === 'registration_open' && !miEstado && enPersona && (t.inscripcion || 'pedir') === 'pedir'
    ? { texto: 'Pedir plaza', clase: 'torneo-btn-apuntarse' }
    : viva && miEstado === 'active'
      ? { texto: 'Ir a tu mesa', clase: 'btn-primary' }
      : accionDe(t, miEstado, estado.pausa)
  return cartelHtml(t, {
    ocupadas,
    oficial,
    viva,
    estadoTexto: estado.texto,
    accion,
    inscrito: t.status !== 'draft' && miEstado === 'active' && !viva,
    organiza: oficial ? 'El equipo de PokeDoc' : org?.username || '',
    caraOrganiza: org ? caraHtml(org) : '',
    donde: enPersona
      ? `${icons.mapPin(13)} ${escapeHtml([t.lugar, ciudad].filter(Boolean).join(' · ') || 'En persona')}`
      : `${icons.globe(13)} TCG Live`,
    estructura: escapeHtml(`${estructuraCorta(t)}${t.top_cut_size ? ` · top ${t.top_cut_size}` : ''}`),
    precio: escapeHtml(textoDePrecio(t.precio_entrada, { deTienda: esTorneoDeTienda(t, gente) }) || ''),
    premio: hayPremios(t) ? resumenDePremios(t) : '',
    repite: textoDeRepite(t),
    privado: t.is_private ? CHAPA_PRIVADO() : '',
    // Tu torneo lleva su borde también en juego (la 1393), como su fila.
    mio: miEstado === 'active',
  })
}

let relojVivo = null
let relojLigas = null

function textoCuenta(ms) {
  const s = Math.max(0, Math.floor(ms / 1000))
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`
}

function despuesHtml(t) {
  const d = new Date(t.start_at)
  const hoy = new Date()
  const mismoDia = d.toDateString() === hoy.toDateString()
  const cuando = `${mismoDia ? 'hoy' : d.toLocaleDateString('es-ES', { weekday: 'long' })} ${d.toLocaleTimeString('es-ES', { hour: '2-digit', minute: '2-digit' })}`
  const url = `/torneo?slug=${encodeURIComponent(t.slug)}`
  const enPersona = t.modalidad === 'presencial'
  return `<span class="torneo-vivo-despues"><span>Después:</span> <a href="${url}">${escapeHtml(t.name)}</a> · ${escapeHtml(cuando)}${enPersona ? '<span class="torneo-vivo-despues-puerta"> · en persona, entrada en la puerta</span>' : ''}<a class="torneo-vivo-despues-ir" href="${url}${enPersona ? '&ver=torneo' : '&ver=jugar'}">${enPersona ? 'Tu entrada' : 'Tu lista'}</a></span>`
}

async function pintarVivo(torneo, despues = null) {
  const caja = $('torneoVivo')
  if (!caja) return
  if (relojVivo) {
    clearInterval(relojVivo)
    relojVivo = null
  }
  if (!torneo) {
    caja.classList.add('hidden')
    caja.innerHTML = ''
    return
  }
  const { data: rondas } = await supabase
    .from('rounds')
    .select('id, round_number, status, ends_at, phase')
    .eq('tournament_id', torneo.id)
    .eq('status', 'active')
    .limit(1)
  const ronda = (rondas || [])[0] || null
  const yo = quienMira.session?.user?.id || null
  let mesa = null
  if (ronda?.id && yo) {
    const { data: mesas } = await supabase.from('tournament_matches').select('table_number, player_a_id, player_b_id, is_bye').eq('round_id', ronda.id)
    const mia = (mesas || []).find((m) => m.player_a_id === yo || m.player_b_id === yo)
    if (mia) {
      const rival = mia.player_a_id === yo ? mia.player_b_id : mia.player_a_id
      const { data: perfilRival } = rival ? await supabase.from('user_profiles').select('username').eq('id', rival).maybeSingle() : { data: null }
      mesa = mia.is_bye || !rival ? 'Descansas esta ronda' : `Mesa ${mia.table_number}${perfilRival?.username ? ` · contra ${perfilRival.username}` : ''}`
    }
  }
  const total = torneo.swiss_rounds || 0
  const enCorte = ronda?.phase === 'top_cut'
  const rotuloRonda = !ronda
    ? 'Entre rondas'
    : enCorte
      ? `Top cut · ronda ${ronda.round_number}`
      : `Ronda ${ronda.round_number}${total ? ` de ${total}` : ''}${torneo.top_cut_size ? ` · luego, top ${torneo.top_cut_size}` : ''}`
  caja.classList.remove('hidden')
  caja.innerHTML = `
    <span class="torneo-vivo-texto">
      <span class="torneo-vivo-ceja">Tu combate</span>
      <span class="torneo-vivo-chapa"><span class="torneo-punto"></span>En juego</span>
      <strong>${escapeHtml(torneo.name)}</strong>
      ${total && total <= 12 ? `<span class="torneo-vivo-rondas" aria-hidden="true">${Array.from({ length: total }, (_, i) => `<i class="${enCorte || (ronda && i + 1 < ronda.round_number) ? 'hecha' : ronda && i + 1 === ronda.round_number ? 'ahora' : ''}"></i>`).join('')}${torneo.top_cut_size ? `<i class="corte${enCorte ? ' ahora' : ''}"></i>` : ''}</span>` : ''}
      <span class="torneo-vivo-sub">${escapeHtml(rotuloRonda)}${mesa ? ` · <b>${escapeHtml(mesa)}</b>` : ''}</span>
    </span>
    <span class="torneo-vivo-der">
      ${ronda?.ends_at ? '<span class="torneo-vivo-reloj"><span class="torneo-vivo-rotulo">Queda de ronda</span><b id="torneoVivoReloj">—</b></span>' : ''}
      <a class="btn-primary" href="/torneo?slug=${encodeURIComponent(torneo.slug)}">Ir a tu mesa</a>
    </span>
    ${despues ? despuesHtml(despues) : ''}`
  if (!ronda?.ends_at) return
  const fin = new Date(ronda.ends_at).getTime()
  const marcador = $('torneoVivoReloj')
  const tic = () => {
    marcador.textContent = textoCuenta(fin - Date.now())
  }
  tic()
  relojVivo = setInterval(tic, 1000)
}

const DIAS_CORTOS = ['dom', 'lun', 'mar', 'mié', 'jue', 'vie', 'sáb']
export function semanaDeTorneos(torneos, ahora = new Date()) {
  const dias = []
  for (let i = 0; i < 7; i++) {
    const d = new Date(ahora.getFullYear(), ahora.getMonth(), ahora.getDate() + i)
    const clave = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
    const delDia = (torneos || [])
      .filter((t) => t.start_at && !['draft', 'cancelled'].includes(t.status))
      .filter((t) => { const s = new Date(t.start_at); return s.getFullYear() === d.getFullYear() && s.getMonth() === d.getMonth() && s.getDate() === d.getDate() })
      .sort((a, b) => new Date(a.start_at) - new Date(b.start_at))
    dias.push({ clave, nombre: i === 0 ? 'hoy' : DIAS_CORTOS[d.getDay()], numero: d.getDate(), torneos: delDia, primera: delDia[0] ? new Date(delDia[0].start_at).toLocaleTimeString('es-ES', { hour: '2-digit', minute: '2-digit' }) : '' })
  }
  return dias
}

function mostrarSemana() {
  const caja = $('torneosSemana')
  if (caja) caja.classList.toggle('hidden', !(caja.dataset.hay === '1' && vistaTorneos === 'calendario'))
}

function pintarSemana(torneos) {
  const caja = $('torneosSemana')
  if (!caja) return
  const dias = semanaDeTorneos(torneos)
  caja.dataset.hay = dias.some((d) => d.torneos.length) ? '1' : '0'
  if (caja.dataset.hay !== '1') return mostrarSemana()
  caja.innerHTML = dias.map((d) => {
    const primero = d.torneos[0]
    const dentro = `<span class="tsem-nombre">${d.nombre}</span><b>${d.numero}</b><span class="tsem-puntos" aria-hidden="true">${'<i></i>'.repeat(Math.min(d.torneos.length, 4))}</span><small>${escapeHtml(d.primera)}</small>`
    const etiqueta = `${d.nombre} ${d.numero}: ${d.torneos.length ? `${d.torneos.length} ${d.torneos.length === 1 ? 'torneo' : 'torneos'}, el primero a las ${d.primera}` : 'sin torneos'}`
    return primero
      ? `<a class="tsem-dia con" href="/torneo?slug=${encodeURIComponent(primero.slug)}" aria-label="${escapeHtml(etiqueta)}">${dentro}</a>`
      : `<span class="tsem-dia" aria-label="${escapeHtml(etiqueta)}">${dentro}</span>`
  }).join('')
  mostrarSemana()
}

const telefono = typeof matchMedia === 'function' ? matchMedia('(max-width: 599px)') : { matches: false, addEventListener() {} }
function colocarMandosTorneos({ aCasa = false } = {}) {
  const acciones = document.querySelector('.torneos-heroe-acciones')
  const casa = document.querySelector('.torneos-heroe')
  if (!acciones || !casa) return
  const chips = $('listaTorneos')?.querySelector('.torneo-pestanas-chips')
  const listaALaVista = !aCasa && chips && !$('listaTorneos').classList.contains('hidden')
  const enLista = telefono.matches && listaALaVista
  const icono = $('torneosVistaIcono')
  if (icono && icono.parentElement !== acciones) acciones.prepend(icono)
  if (enLista) chips.prepend(acciones)
  else if (acciones.parentElement !== casa) casa.append(acciones)
  casa.classList.toggle('torneos-heroe-vacia', Boolean(enLista))
  if (icono && !telefono.matches && listaALaVista) chips.append(icono)
}
telefono.addEventListener?.('change', () => colocarMandosTorneos())

let agenda = null
let filtroLista = window.location.hash === '#mios' ? 'mios' : 'todos'
let vistaLista = window.location.hash === '#terminados' ? 'hechos' : window.location.hash === '#en-juego' ? 'vivo' : 'proximos'
let buscaLista = ''
let ciudadLista = (() => { try { return localStorage.getItem('pokedoc-torneos-ciudad') || null } catch { return null } })()
const ULTIMOS_RESULTADOS = 3

function chipsDeFiltroHtml() {
  const { proximos, hechos } = agenda
  const base = vistaLista === 'hechos' ? hechos : vistaLista === 'vivo' ? agenda.vivos : proximos
  const ciudades = ciudadesDe(base)
  const persona = filtroLista === 'persona'
  const nPersona = base.filter((t) => t.modalidad === 'presencial').length
  const cuenta = (n) => ` <span class="torneo-pestana-cuenta">${n}</span>`
  const chip = (id, texto, n, tipo = '') => `<button type="button" class="chip-filtro${filtroLista === id ? ' activa' : ''}"${tipo ? ` data-tipo-torneo="${tipo}"` : ''} data-filtro-lista="${id}" aria-pressed="${filtroLista === id}">${texto}${cuenta(n)}</button>`
  return `
    ${chip('todos', `${icons.layoutGrid(14)} Todos`, base.length)}
    ${chip('online', `${icons.globe(14)} Online`, base.length - nPersona, 'online')}
    <details class="torneos-ciudad">
      <summary class="chip-filtro${persona ? ' activa' : ''}" data-tipo-torneo="persona" data-filtro-lista="persona">${icons.mapPin(14)} En persona${persona && ciudadLista ? ` · ${escapeHtml(ciudadLista)}` : ''}${cuenta(nPersona)} <span class="torneos-ciudad-flecha" aria-hidden="true">▾</span></summary>
      <div class="torneos-ciudad-menu" role="menu">
        <button type="button" role="menuitem" data-ciudad=""${persona && !ciudadLista ? ' class="activa"' : ''}>Todas las ciudades <small>${nPersona}</small></button>
        ${ciudades.map((c) => `<button type="button" role="menuitem" data-ciudad="${escapeHtml(c.ciudad)}"${ciudadLista === c.ciudad ? ' class="activa"' : ''}>${escapeHtml(c.ciudad)} <small>${c.n}</small></button>`).join('')}
      </div>
    </details>
    <label class="torneos-buscar${buscaLista ? ' abierta' : ''}">${icons.search(16)}<input type="search" id="torneosBuscar" aria-label="Busca un torneo" placeholder="Busca un torneo o un sitio" autocomplete="off" enterkeyhint="search" value="${escapeHtml(buscaLista)}" /></label>`
}

function filtrados(lista) {
  const { mio, oficial, organiza } = agenda
  return filtrarTorneos(lista, { filtro: filtroLista, ciudad: ciudadLista, busca: buscaLista, mio, oficial, organiza })
}

const tramoHtml = (titulo, filas, { extra = '', clase = '' } = {}) =>
  `<section class="torneos-tramo ${clase}"><h2 class="torneos-tramo-cab">${titulo}${extra}</h2><div class="torneos-filas">${filas.join('')}</div></section>`

// ── Arena limpia: las pestañas y los tres cuerpos ──
function segHtml() {
  const n = { proximos: agenda.proximos.length, vivo: agenda.vivos.length, hechos: agenda.hechos.length }
  // Cada pestaña con su dibujo (1514, «Navegar más fácil»).
  const ICO = { proximos: 'calendar', vivo: 'zap', hechos: 'checkCircle' }
  const b = (id, texto) => `<button type="button" role="tab" class="tseg-btn${vistaLista === id ? ' activa' : ''}" aria-selected="${vistaLista === id}" data-vista-lista="${id}">${id === 'vivo' && n.vivo ? '<span class="tseg-punto" aria-hidden="true"></span>' : `<span class="seg-ico seg-ico-chico" aria-hidden="true">${icons[ICO[id]](16)}</span>`}<span>${texto}</span><span class="tseg-n">${n[id]}</span></button>`
  return `${b('proximos', 'Próximos')}${b('vivo', 'En juego')}${b('hechos', 'Terminados')}`
}

const mesHtml = (g, filas) => tramoHtml(escapeHtml(g.texto), filas, { extra: `<span>${g.torneos.length} torneo${g.torneos.length === 1 ? '' : 's'}</span>` })

function cuerpoArenaProximos() {
  const { proximos, borradores } = agenda
  const partes = []
  if (borradores.length && ['todos', 'mios'].includes(filtroLista)) {
    const suyos = buscaLista ? filtrarTorneos(borradores, { busca: buscaLista }) : borradores
    if (suyos.length) partes.push(tramoHtml('Tus borradores', suyos.map((t) => agenda.fila(t)), { extra: '<span>solo los ves tú</span>', clase: 'torneos-tramo-borradores' }))
  }
  const conFiltro = filtroLista !== 'todos' || Boolean(buscaLista)
  let lista = filtrados(proximos)
  const dest = conFiltro ? null : elegirDestacado(lista, { mio: (t) => agenda.inscrito(t), oficial: esOficial })
  if (dest) {
    partes.push(agenda.destacado(dest.t, dest.motivo))
    lista = lista.filter((t) => t !== dest.t)
  }
  for (const g of porMeses(lista, { cuando: agenda.cuando })) partes.push(mesHtml(g, g.torneos.map((t) => agenda.fila(t))))
  if (!lista.length && !dest) partes.push(vacioDeFiltrosHtml(conFiltro ? 'No hay torneos con estos filtros.' : 'No hay torneos a la vista. ¿Montas tú el primero?'))
  return partes.join('')
}

function cuerpoArenaVivo() {
  const lista = filtrados(agenda.vivos)
  if (!lista.length) {
    const sig = filtrados(agenda.proximos)[0]
    return `<div class="torneos-vacio-filtros"><p>Ahora mismo no se juega ningún torneo.${sig ? ` El siguiente: <a href="/torneo?slug=${encodeURIComponent(sig.slug)}">${escapeHtml(sig.name)}</a>, ${escapeHtml(new Date(agenda.cuando(sig)).toLocaleString('es-ES', { weekday: 'long', hour: '2-digit', minute: '2-digit' }))}.` : ''}</p></div>`
  }
  return tramoHtml('Ahora', lista.map((t) => agenda.fila(t)), { extra: `<span>${lista.length} en juego</span>` })
}

function cuerpoArenaHechos() {
  const lista = filtrados(agenda.hechos)
  let quedan = verTodosLosTerminados ? Infinity : TERMINADOS_DE_GOLPE
  const partes = []
  // Por `agenda.cuando`: un cancelado a medias, en el mes de su última ronda (1501).
  for (const g of porMeses(lista, { recientes: true, cuando: agenda.cuando })) {
    if (quedan <= 0) break
    const filas = g.torneos.slice(0, quedan)
    quedan -= filas.length
    partes.push(mesHtml(g, filas.map((t) => agenda.fila(t))))
  }
  if (!lista.length) partes.push(vacioDeFiltrosHtml(agenda.hechos.length ? 'Ningún terminado con estos filtros.' : 'Todavía no ha terminado ningún torneo.'))
  const ocultos = lista.length - Math.min(lista.length, verTodosLosTerminados ? lista.length : TERMINADOS_DE_GOLPE)
  if (ocultos > 0) partes.push(`<button type="button" class="btn-secondary torneo-ver-mas" id="btnVerMasTerminados">Ver ${ocultos} más</button>`)
  return partes.join('')
}

function cuerpoProximosHtml() {
  const { proximos, hechos, borradores, fila } = agenda
  const partes = []
  if (borradores.length && ['todos', 'mios'].includes(filtroLista)) {
    const suyos = buscaLista ? filtrarTorneos(borradores, { busca: buscaLista }) : borradores
    if (suyos.length) partes.push(tramoHtml('Tus borradores', suyos.map((t) => fila(t, null)), { extra: '<span>solo los ves tú</span>', clase: 'torneos-tramo-borradores' }))
  }
  const lista = filtrados(proximos)
  const hoy = new Date()
  const conFiltro = filtroLista !== 'todos' || Boolean(buscaLista)
  if (lista.length || !conFiltro) partes.push(cartelesHtml(lista.slice(0, CARTELES).map((t) => agenda.cartel(t)), { conSesion: agenda.conSesion, conFiltro }))
  const resto = lista.slice(CARTELES)
  for (const [id, texto] of TRAMOS) {
    const delTramo = resto.filter((t) => tramoDe(t, hoy) === id)
    if (!delTramo.length) continue
    const extra = id === 'hoy' ? `<span>${escapeHtml(hoy.toLocaleDateString('es-ES', { weekday: 'long', day: 'numeric' }))}</span>` : ''
    partes.push(tramoHtml(texto, delTramo.map((t) => fila(t, id)), { extra }))
  }
  if (!lista.length && conFiltro) partes.push(vacioDeFiltrosHtml('No hay torneos con estos filtros.'))
  const ultimos = filtrados(hechos).sort((a, b) => new Date(b.start_at) - new Date(a.start_at))
  if (ultimos.length) {
    const carteles = []
    for (const t of ultimos) {
      if (carteles.length >= ULTIMOS_RESULTADOS) break
      const c = agenda.campeon?.(t)
      if (c) carteles.push(c)
    }
    partes.push(campeonesHtml(carteles, carteles.length ? '' : ultimos.slice(0, ULTIMOS_RESULTADOS).map((t) => fila(t, null)).join('')) +
      `<button type="button" class="btn-secondary torneos-ver-hechos" data-ver-hechos>Ver ${ultimos.length === 1 ? 'el terminado' : `los ${ultimos.length} terminados`}</button>`)
  }
  return partes.join('')
}

function cuerpoHechosHtml() {
  const lista = filtrados(agenda.hechos)
  const grupos = terminadosPorMes(lista)
  let quedan = verTodosLosTerminados ? Infinity : TERMINADOS_DE_GOLPE
  const partes = [`<div class="torneos-hechos-cab"><button type="button" class="link-btn" data-volver-proximos>${icons.chevronLeft?.(15) || '←'} Próximos</button><h2>Terminados</h2><span>${lista.length}</span></div>`]
  for (const g of grupos) {
    if (quedan <= 0) break
    const filas = g.torneos.slice(0, quedan)
    quedan -= filas.length
    partes.push(tramoHtml(escapeHtml(g.texto), filas.map((t) => agenda.fila(t, null))))
  }
  if (!lista.length) partes.push(vacioDeFiltrosHtml(agenda.hechos.length ? 'Ningún terminado con estos filtros.' : 'Todavía no ha terminado ningún torneo.'))
  const ocultos = lista.length - Math.min(lista.length, verTodosLosTerminados ? lista.length : TERMINADOS_DE_GOLPE)
  if (ocultos > 0) partes.push(`<button type="button" class="btn-secondary torneo-ver-mas" id="btnVerMasTerminados">Ver ${ocultos} más</button>`)
  return partes.join('')
}

function vacioDeFiltrosHtml(texto) {
  const conFiltro = filtroLista !== 'todos' || buscaLista
  return `<div class="torneos-vacio-filtros"><p>${escapeHtml(texto)}</p>${conFiltro ? '<button type="button" class="btn-secondary" data-quitar-filtros>Quitar los filtros</button>' : ''}</div>`
}

function pintarCuerpoAgenda() {
  const caja = $('torneosAgenda')
  if (!caja || !agenda) return
  caja.innerHTML = vistaLista === 'hechos' ? cuerpoArenaHechos() : vistaLista === 'vivo' ? cuerpoArenaVivo() : cuerpoArenaProximos()
  caja.classList.toggle('torneos-agenda-hechos', vistaLista === 'hechos')
  const seg = $('torneosSeg')
  if (seg) seg.innerHTML = segHtml()
  // La franja de ligas en curso es de lo que viene: en Terminados, fuera.
  const franja = $('torneosLigas')
  if (franja) franja.classList.toggle('hidden', vistaLista === 'hechos')
  // Los Pokémon del mazo de cada campeón, en las filas que se acaban de pintar.
  if (caja.querySelector('.torneo-fila-mazo, .t-campeon-mazo, .tf-campeon-mazo')) import('./arte-meta.js').then((m) => m.ponerArteDeCampeones(caja, agenda.hechos)).catch(() => {})
  if (caja.querySelector('.t-cartel-arte')) import('./arte-meta.js').then((m) => m.ponerArteDelMeta(caja)).catch(() => {})
  completarLigasEnCarteles(caja)
  ponerRelojesDeLiga(caja)
}

function pintarFiltros() {
  const nav = $('listaTorneos')?.querySelector('.torneos-filtros')
  if (!nav) return
  colocarMandosTorneos({ aCasa: true })
  const foco = document.activeElement?.id === 'torneosBuscar'
  nav.innerHTML = chipsDeFiltroHtml()
  colocarMandosTorneos()
  if (foco) { const i = $('torneosBuscar'); i?.focus(); i?.setSelectionRange(i.value.length, i.value.length) }
}

function pintarAgenda(datos) {
  agenda = datos
  colocarMandosTorneos({ aCasa: true })
  const lista = $('listaTorneos')
  lista.innerHTML = `<nav class="tseg" id="torneosSeg" role="tablist" aria-label="Qué torneos ver"></nav><nav class="torneo-pestanas-chips torneos-filtros" aria-label="Filtrar los torneos">${chipsDeFiltroHtml()}</nav><div id="torneosAgenda" class="torneos-agenda en-cascada"></div>`
  colocarMandosTorneos()
  pintarCuerpoAgenda()
}

function cambiarVista(vista) {
  vistaLista = vista === true ? 'hechos' : vista === false ? 'proximos' : vista
  try { history.replaceState(null, '', vistaLista === 'hechos' ? '#terminados' : vistaLista === 'vivo' ? '#en-juego' : location.pathname + location.search) } catch {}
  pintarFiltros()
  pintarCuerpoAgenda()
}

function engancharAgenda() {
  const lista = $('listaTorneos')
  if (!lista || lista.dataset.agenda) return
  lista.dataset.agenda = '1'
  lista.addEventListener('click', (e) => {
    const filtro = e.target.closest('[data-filtro-lista]')
    if (filtro && filtro.dataset.filtroLista !== 'persona') {
      filtroLista = filtro.dataset.filtroLista
      pintarFiltros()
      return pintarCuerpoAgenda()
    }
    // El chip de la fila va y vuelve; el botón de abajo solo va.
    const pestana = e.target.closest('[data-vista-lista]')
    if (pestana) return cambiarVista(pestana.dataset.vistaLista)
    const verHechos = e.target.closest('[data-ver-hechos]')
    if (verHechos) return cambiarVista('hechos')
    if (e.target.closest('[data-volver-proximos]')) return cambiarVista(false)
    if (e.target.closest('[data-quitar-filtros]')) {
      filtroLista = 'todos'
      buscaLista = ''
      pintarFiltros()
      return pintarCuerpoAgenda()
    }
    if (e.target.closest('[data-crear-torneo]')) return $('btnNuevoTorneo')?.click()
    if (e.target.closest('#btnVerMasTerminados')) {
      verTodosLosTerminados = true
      return pintarCuerpoAgenda()
    }
  })
  const cerrarCiudades = () => {
    document.getElementById('torneosCiudadMenu')?.remove()
    const d = lista.querySelector('details.torneos-ciudad[open]')
    if (d) d.open = false
  }
  lista.addEventListener('toggle', (e) => {
    const d = e.target
    if (!d.matches?.('details.torneos-ciudad')) return
    document.getElementById('torneosCiudadMenu')?.remove()
    if (!d.open) return
    const r = d.querySelector('summary').getBoundingClientRect()
    const menu = d.querySelector('.torneos-ciudad-menu').cloneNode(true)
    menu.id = 'torneosCiudadMenu'
    menu.hidden = false
    menu.style.top = `${Math.round(r.bottom + 6)}px`
    menu.style.left = `${Math.max(8, Math.min(Math.round(r.left), window.innerWidth - 226))}px`
    menu.addEventListener('click', (ev) => {
      const b = ev.target.closest('[data-ciudad]')
      if (!b) return
      filtroLista = 'persona'
      ciudadLista = b.dataset.ciudad || null
      try { ciudadLista ? localStorage.setItem('pokedoc-torneos-ciudad', ciudadLista) : localStorage.removeItem('pokedoc-torneos-ciudad') } catch {}
      cerrarCiudades()
      pintarFiltros()
      pintarCuerpoAgenda()
    })
    document.body.append(menu)
  }, true)
  lista.addEventListener('toggle', (e) => {
    const d = e.target
    if (!d.matches?.('details.torneo-tarjeta-mas') || !d.open) return
    for (const otro of lista.querySelectorAll('details.torneo-tarjeta-mas[open]')) if (otro !== d) otro.open = false
    d.classList.remove('arriba')
    const menu = d.querySelector('.torneo-mas-menu')
    const r = menu?.getBoundingClientRect()
    if (r && r.bottom > window.innerHeight - 8 && r.top - r.height - 60 > 80) d.classList.add('arriba')
  }, true)
  document.addEventListener('click', (e) => {
    for (const mas of lista.querySelectorAll('details.torneo-tarjeta-mas[open]')) {
      if (!mas.contains(e.target)) mas.open = false
      else if (e.target.closest('.torneo-mas-menu [data-duplicar]')) setTimeout(() => (mas.open = false), 0)
    }
  })
  lista.addEventListener('keydown', (e) => {
    const mas = e.key === 'Escape' && e.target.closest?.('details.torneo-tarjeta-mas[open]')
    if (!mas) return
    mas.open = false
    mas.querySelector('summary')?.focus()
  })
  document.addEventListener('click', (e) => {
    if (!document.getElementById('torneosCiudadMenu')) return
    if (e.target.closest('#torneosCiudadMenu, details.torneos-ciudad > summary')) return
    cerrarCiudades()
  })
  window.addEventListener('scroll', cerrarCiudades, { passive: true })
  // Los puntos del carrusel de carteles (1463, móvil): el que se ve, encendido.
  lista.addEventListener('scroll', (e) => {
    const fila = e.target
    if (!fila.classList?.contains('t-carteles')) return
    const puntos = fila.parentElement?.querySelectorAll('.t-carteles-puntos i') || []
    const ancho = fila.firstElementChild?.getBoundingClientRect().width || 1
    const i = Math.round(fila.scrollLeft / (ancho + 12))
    puntos.forEach((p, k) => p.classList.toggle('on', k === i))
  }, true)
  lista.addEventListener('click', (e) => {
    const lupa = e.target.closest('.torneos-buscar')
    if (!lupa || lupa.classList.contains('abierta') || !telefono.matches) return
    lupa.classList.add('abierta')
    lupa.closest('.torneos-filtros')?.scrollTo?.({ left: 0 })
    $('torneosBuscar')?.focus()
  })
  lista.addEventListener('focusout', (e) => {
    if (e.target.id !== 'torneosBuscar' || e.target.value) return
    e.target.closest('.torneos-buscar')?.classList.remove('abierta')
  })
  lista.addEventListener('input', (e) => {
    if (e.target.id !== 'torneosBuscar') return
    buscaLista = e.target.value
    pintarCuerpoAgenda()
  })
}

const TERMINADOS_DE_GOLPE = 10
let verTodosLosTerminados = false
let quienMira = { session: null, perfil: null }
const recargarLista = () => cargarLista(quienMira.session, quienMira.perfil)

const ligaCompletada = new Map()
const HUECOS_DE_LIGA = ['[data-lc-podio]', '[data-lc-tu]', '[data-lc-listas]', '[data-lc-boton]']
function completarLigasEnCarteles(caja) {
  const ctx = agenda?.ligas
  if (!caja || !ctx) return null
  return Promise.all(
    [...caja.querySelectorAll('.t-cartel-liga[data-liga]')].map((tarjeta) => {
      const id = tarjeta.dataset.liga
      const t = ctx.porId.get(id)
      if (!t) return null
      const guardado = ligaCompletada.get(id)
      if (guardado) {
        HUECOS_DE_LIGA.forEach((sel, i) => {
          const el = tarjeta.querySelector(sel)
          if (el && guardado[i]) { el.outerHTML = guardado[i] }
        })
        return null
      }
      return completarLiga(supabase, tarjeta, t, ctx.rondasDe[id], { userId: ctx.userId, inscrito: ctx.miEstado[id] === 'active', inscritos: ctx.ocupadasDe[id] || 0, gente: ctx.gente })
        .then(() => ligaCompletada.set(id, HUECOS_DE_LIGA.map((sel) => tarjeta.querySelector(sel)?.outerHTML || '')))
        .catch(() => {})
    })
  )
}
function ponerRelojesDeLiga(caja) {
  if (relojLigas) clearInterval(relojLigas)
  relojLigas = null
  const relojes = [...(caja?.querySelectorAll('[data-lc-reloj]') || [])]
  if (!relojes.length) return
  const tic = () => relojes.forEach((r) => (r.textContent = textoCuenta(new Date(r.dataset.lcReloj).getTime() - Date.now())))
  tic()
  relojLigas = setInterval(tic, 1000)
}

async function cargarLista(session, perfil = null) {
  quienMira = { session, perfil }
  const vacio = $('torneosVacio')
  const clave = claveDeVista('torneos', session?.user?.id)
  pintarUltimaVista(clave)
  const guardar = () => {
    vistaAlDia()
    guardarVista(clave, tomarPartes(['torneoVivo', 'torneosLigas', 'torneosSemana', 'listaTorneos', 'torneosVacio']), { visibles: visiblesDe(['torneoVivo', 'torneosLigas', 'torneosSemana', 'torneosVacio']) })
  }
  const [{ data, error }, { data: inscripciones }] = await Promise.all([
    supabase
      .from('tournaments')
      .select('*')
      .order('start_at', { ascending: false })
      .limit(50),
    supabase
      .from('tournament_registrations')
      .select('tournament_id, user_id, status, dropped_after_round_id'),
  ])
  const torneos = data || []
  torneosCargados = torneos
  pintarCalendario()
  const ocupadasDe = {}
  const jugaronDe = {}
  const miEstado = {}
  for (const i of inscripciones || []) {
    if (i.status === 'active') {
      ocupadasDe[i.tournament_id] = (ocupadasDe[i.tournament_id] || 0) + 1
    }
    // Quien se borró ANTES de empezar no jugó (sin ronda, como en la gloria).
    if (i.status === 'active' || (i.status === 'dropped' && i.dropped_after_round_id)) jugaronDe[i.tournament_id] = (jugaronDe[i.tournament_id] || 0) + 1
    if (session?.user && i.user_id === session.user.id) miEstado[i.tournament_id] = i.status
  }

  const rondasDe = {}
  const ligasEnJuego = torneos.filter((t) => t.status === 'in_progress').map((t) => t.id)
  const cancelados = torneos.filter((t) => t.status === 'cancelled').map((t) => t.id)
  const conRondas = [...ligasEnJuego, ...cancelados]

  const quienes = new Set()
  for (const t of torneos) {
    if (t.admin_id) quienes.add(t.admin_id)
    if (t.champion_id) quienes.add(t.champion_id)
    // El 2.º y el 3.º del podio guardado, para los carteles de Campeones (1464).
    if (t.status === 'finished' && Array.isArray(t.podium)) t.podium.slice(1, 3).forEach((u) => u && quienes.add(u))
  }
  const primerosDe = {}
  for (const i of inscripciones || []) {
    if (i.status !== 'active') continue
    const l = (primerosDe[i.tournament_id] ||= [])
    if (l.length < 3) l.push(i.user_id)
  }
  for (const t of torneos) if (!['finished', 'cancelled'].includes(t.status)) (primerosDe[t.id] || []).forEach((u) => quienes.add(u))
  const [rondasRes, perfilesRes] = await Promise.all([
    conRondas.length
      ? supabase.from('rounds').select('id, tournament_id, round_number, status, phase, started_at, closed_at, ends_at').in('tournament_id', conRondas)
      : Promise.resolve(null),
    quienes.size
      ? supabase
          .from('user_profiles')
          .select('id, username, avatar_url, is_admin, tipo')
          .in('id', [...quienes])
      : Promise.resolve(null),
  ])
  if (rondasRes && !rondasRes.error) {
    for (const id of conRondas) rondasDe[id] = []
    for (const r of rondasRes.data || []) rondasDe[r.tournament_id].push(r)
  }
  const enPausa = (t) => Boolean(estadoDeTorneo(t, rondasDe[t.id] || null).pausa)
  const gente = {}
  if (perfilesRes) {
    const perfiles = perfilesRes.data || []
    for (const p of perfiles) gente[p.id] = p
    creadoresOficiales = new Set(perfiles.filter((p) => p.is_admin).map((p) => p.id))
  }

  vacio.classList.toggle('hidden', torneos.length > 0)
  if (!torneos.length) {
    vacio.textContent = error
      ? 'No se han podido cargar los torneos. Vuelve a intentarlo en un momento.'
      : session
        ? 'Todavía no hay ningún torneo. Crea el primero con el botón de arriba.'
        : 'Todavía no hay ningún torneo. Entra con tu cuenta para crear el primero.'
  }

  const yo = session?.user?.id || null
  const fila = (t, tramo) =>
    filaHtml(t, {
      tramo,
      ocupadas: ocupadasDe[t.id] || 0,
      miEstado: miEstado[t.id] || null,
      organiza: esOficial(t) ? 'Organiza el equipo' : gente[t.admin_id]?.username ? `Organiza ${gente[t.admin_id].username}` : '',
      organizador: esOficial(t) ? null : gente[t.admin_id] || null,
      campeonPerfil: t.status === 'finished' ? gente[t.champion_id] || null : null,
      soyCampeon: Boolean(yo && t.status === 'finished' && t.champion_id === yo),
      puesto: yo && Array.isArray(t.podium) && t.podium.indexOf(yo) > 0 ? t.podium.indexOf(yo) + 1 : null,
      puedeBorrar: puedeBorrarTorneo(perfil, t, yo),
      puedeDuplicar: Boolean(yo) && ['finished', 'cancelled'].includes(t.status),
      rondas: rondasDe[t.id] || null,
      deTienda: esTorneoDeTienda(t, gente),
    })

  const ligasEnCurso = torneos.filter((t) => t.format === 'league' && t.status === 'in_progress' && rondasDe[t.id])
  const enCartelDeLiga = new Set(ligasEnCurso.map((t) => String(t.id)))
  const siguienteDe = new Map(ligasEnCurso.map((t) => [String(t.id), jornadasDeLiga(t, rondasDe[t.id]).siguiente]))
  const abiertas = torneos.filter((t) => t.status === 'registration_open')
  const enJuego = torneos.filter((t) => !enCartelDeLiga.has(String(t.id)) && t.status === 'in_progress' && !enPausa(t))
  const proximos = ordenarProximos(torneos.filter((t) => ['registration_open', 'registration_closed', 'in_progress'].includes(t.status)), {
    cuando: (t) => siguienteDe.get(String(t.id))?.fecha || t.start_at,
    enJuego: (t) => t.status === 'in_progress' && (enCartelDeLiga.has(String(t.id)) ? siguienteDe.get(String(t.id))?.estado === 'en_juego' : !enPausa(t)),
  })
  const hastaDe = (t) => (t.status === 'cancelled' ? hastaDondeSeJugo(t, rondasDe[t.id] || null) : null)
  const esMio = (t) => Boolean(miEstado[t.id]) || (Boolean(yo) && t.admin_id === yo)
  const acabados = torneos.filter((t) => t.status === 'finished' || (t.status === 'cancelled' && (hastaDe(t)?.jugada !== false || esMio(t))))
  const liderDe = {}
  const franja = $('torneosLigas')
  if (franja) { franja.hidden = true; franja.innerHTML = '' }

  pintarSemana(conJornadas(torneos))
  const proximo = torneos
    .filter((t) => miEstado[t.id] && miEstado[t.id] !== 'dropped' && ['registration_open', 'registration_closed'].includes(t.status) && new Date(t.start_at) > Date.now() - 36e5)
    .sort((a, b) => new Date(a.start_at) - new Date(b.start_at))[0]
  const vivo = torneos
    .filter((t) => t.status === 'in_progress' && miEstado[t.id] === 'active' && !enPausa(t) && !(t.format === 'league' && rondasDe[t.id]))
    .sort((a, b) => new Date(a.start_at) - new Date(b.start_at))[0] || null
  const vivoListo = pintarVivo(vivo, proximo || null)
  const cajaProximo = $('torneosProximo')
  if (cajaProximo) {
    const enCartel = proximo && !vivo
    cajaProximo.innerHTML = enCartel ? proximoHtml(proximo, ocupadasDe[proximo.id] || 0) : ''
    cajaProximo.hidden = !enCartel
    document.querySelector('.torneos-heroe')?.classList.toggle('con-proximo', Boolean(enCartel))
  }
  for (const [id, n] of [['tNAbiertas', abiertas.length], ['tNEnJuego', enJuego.length + ligasEnCurso.length], ['tNTerminados', acabados.length]]) {
    const el = $(id)
    if (el) el.textContent = String(n)
  }
  const textoEnJuego = $('tNEnJuegoTexto')
  if (textoEnJuego) textoEnJuego.textContent = 'en juego'
  // ── Arena limpia: qué va en cada pestaña y cómo es cada fila ──
  const siguienteDeLiga = (t) => siguienteDe.get(String(t.id)) || null
  const ligaEnJuego = (t) => enCartelDeLiga.has(String(t.id)) && siguienteDeLiga(t)?.estado === 'en_juego'
  const vivos = torneos
    .filter((t) => t.status === 'in_progress' && (enCartelDeLiga.has(String(t.id)) ? ligaEnJuego(t) : !enPausa(t)))
    .sort((a, b) => (miEstado[b.id] === 'active') - (miEstado[a.id] === 'active') || new Date(a.start_at) - new Date(b.start_at))
  const proximosArena = ordenarProximos(
    torneos.filter((t) => ['registration_open', 'registration_closed'].includes(t.status) || (t.status === 'in_progress' && !vivos.includes(t))),
    { cuando: (t) => siguienteDeLiga(t)?.fecha || t.start_at, enJuego: () => false }
  )
  const cuandoDe = (t) => (t.status === 'cancelled' && hastaDe(t)?.cuando) || siguienteDeLiga(t)?.fecha || t.start_at
  const rondaViva = (t) => (rondasDe[t.id] || []).filter((r) => r.status === 'active').sort((a, b) => b.round_number - a.round_number)[0] || null
  const filaArena = (t) => {
    const hecho = ['finished', 'cancelled'].includes(t.status)
    const viva = vivos.includes(t)
    const mio = miEstado[t.id] === 'active'
    const enPersona = t.modalidad === 'presencial'
    const liga = t.format === 'league'
    const sig = liga ? siguienteDeLiga(t) : null
    const r = viva ? rondaViva(t) : null
    const rotuloVivo = liga ? `J${sig?.n || ''} jornada` : r ? (r.phase === 'top_cut' ? 'Top cut' : `R${r.round_number} de ${t.swiss_rounds}`) : 'R —'
    const ligaTuya = liga && !viva && mio && t.status === 'in_progress'
    // Pasada su hora sin empezar (1554): nadie pide plaza; quien lo lleva lo
    // empieza o lo cancela desde la ficha.
    const parado = !hecho && !viva && sinEmpezar(t)
    const llevo = Boolean(yo) && t.admin_id === yo
    const accion = parado
      ? (llevo ? { texto: 'Empezar o cancelar', corto: 'Decidir', clase: 'btn-primary', ver: 'torneo' } : { texto: 'Ver el torneo', corto: 'Ver', clase: 'btn-secondary' })
      : hecho
      ? { texto: 'Resultados y mazos', corto: 'Ver', clase: 'btn-secondary' }
      : ligaTuya
        ? { texto: 'Tu lista', clase: 'btn-primary', ver: 'jugar' }
        : viva && mio
        ? { texto: 'Ir a mi mesa', clase: 'btn-primary', ver: 'jugar' }
        : viva
          ? { texto: 'Ver el directo', corto: 'Ver', clase: 'btn-secondary' }
          : t.status === 'draft'
            ? { texto: 'Seguir editando', corto: 'Editar', clase: 'btn-secondary' }
            : t.status === 'registration_open' && !miEstado[t.id]
              ? { texto: enPersona && (t.inscripcion || 'pedir') === 'pedir' ? 'Pedir plaza' : 'Apuntarme', clase: 'torneo-btn-apuntarse' }
              : { texto: 'Ver el torneo', corto: 'Ver', clase: 'btn-secondary' }
    const masMenu = (() => {
      const duplicar = yo && hecho ? `<button type="button" class="btn-secondary torneo-duplicar" data-duplicar="${escapeHtml(t.id)}">Duplicar</button>` : ''
      const borrar = puedeBorrarTorneo(perfil, t, yo) ? `<button type="button" class="torneo-borrar torneo-borrar-fila" data-borrar="${escapeHtml(t.id)}" data-nombre="${escapeHtml(t.name)}" data-dentro="${ocupadasDe[t.id] || 0}">Borrar</button>` : ''
      return duplicar || borrar ? `<details class="torneo-mas torneo-tarjeta-mas"><summary class="torneo-mas-boton" aria-label="Más opciones: ${escapeHtml(t.name)}">⋯</summary><div class="torneo-mas-menu">${duplicar}${borrar}</div></details>` : ''
    })()
    const c = t.status === 'finished' ? gente[t.champion_id] : null
    return filaArenaHtml(t, {
      ocupadas: ocupadasDe[t.id] || 0,
      jugaron: jugaronDe[t.id] || 0,
      caras: hecho ? [] : (primerosDe[t.id] || []).map((u) => caraHtml(gente[u] || { username: '?' })),
      viva,
      rotuloVivo,
      accion,
      inscrito: !hecho && !viva && !ligaTuya && mio && t.status !== 'draft',
      mia: mio,
      oficial: esOficial(t),
      privado: t.is_private ? CHAPA_PRIVADO() : '',
      precio: textoDePrecio(t.precio_entrada, { deTienda: esTorneoDeTienda(t, gente) }) || '',
      premio: hayPremios(t) ? resumenDePremios(t, 28) : '',
      estructura: escapeHtml(liga ? `Jornada ${sig?.n || 1} de ${numJornadas(t)}` : `${t.swiss_rounds} rondas${t.top_cut_size ? ` · top ${t.top_cut_size}` : ''}`),
      ciudad: ciudadDe(t),
      repite: textoDeRepite(t),
      campeon: c ? { nombre: c.username, cara: caraHtml(c) } : null,
      soyCampeon: Boolean(yo) && t.champion_id === yo && t.status === 'finished',
      puesto: yo && Array.isArray(t.podium) && t.podium.indexOf(yo) > 0 ? t.podium.indexOf(yo) + 1 : null,
      jugaste: Boolean(miEstado[t.id]),
      masMenu,
      cuando: cuandoDe(t),
      nota: viva ? (mio ? '<b>Juegas</b>' : '') : '',
      organiza: esOficial(t) ? 'Organiza PokeDoc' : gente[t.admin_id]?.username ? `Organiza ${gente[t.admin_id].username}` : '',
      cancelado: t.status === 'cancelled' ? textoDeCancelado(hastaDe(t), { top: t.top_cut_size }) : '',
      aMedias: Boolean(hastaDe(t)?.jugada),
      lider: gente[liderDe[t.id]] ? { nombre: gente[liderDe[t.id]].username, cara: caraHtml(gente[liderDe[t.id]]) } : null,
      sinEmpezar: parado ? textoSinEmpezar(t) : '',
    })
  }
  const destacadoArena = (t, motivo) => {
    const org = esOficial(t) ? null : gente[t.admin_id] || null
    const mio = miEstado[t.id] === 'active'
    const enPersona = t.modalidad === 'presencial'
    return destacadoHtml(t, {
      ocupadas: ocupadasDe[t.id] || 0,
      caras: (primerosDe[t.id] || []).map((u) => caraHtml(gente[u] || { username: '?' })),
      inscrito: mio,
      accion: { texto: enPersona && (t.inscripcion || 'pedir') === 'pedir' ? 'Pedir plaza' : 'Apuntarme', clase: 'torneo-btn-apuntarse' },
      oficial: esOficial(t),
      organiza: esOficial(t) ? 'Organiza PokeDoc' : org ? `Organiza ${org.username}` : '',
      donde: enPersona ? [t.lugar, ciudadDe(t)].filter(Boolean).join(', ') : 'Online · TCG Live',
      estructura: `${t.swiss_rounds}R${t.top_cut_size ? ` + top ${t.top_cut_size}` : ''}`,
      motivo,
      cuando: cuandoDe(t),
      privado: t.is_private ? CHAPA_PRIVADO() : '',
      repite: textoDeRepite(t),
      tuyo: enPersona ? { texto: 'Tu entrada', ver: 'torneo' } : { texto: 'Tu lista', ver: 'jugar' },
    })
  }
  pintarAgenda({
    vivos,
    destacado: destacadoArena,
    inscrito: (t) => miEstado[t.id] === 'active',
    cuando: cuandoDe,
    proximos: proximosArena,
    hechos: acabados,
    borradores: borradoresDe(torneos, yo),
    fila: filaArena,
    // «Los míos»: donde estás apuntado (o jugaste) y los que organizas tú.
    mio: (t) => Boolean(miEstado[t.id]) || (Boolean(yo) && t.admin_id === yo),
    oficial: esOficial,
    organiza: (t) => gente[t.admin_id]?.username || '',
    cartel: (t) => (enCartelDeLiga.has(String(t.id))
      ? ligaCartelHtml(t, rondasDe[t.id], { inscrito: miEstado[t.id] === 'active' })
      : cartelDe(t, { ocupadas: ocupadasDe[t.id] || 0, miEstado: miEstado[t.id] || null, rondas: rondasDe[t.id] || null, gente })),
    ligas: { porId: new Map(ligasEnCurso.map((t) => [String(t.id), t])), rondasDe, miEstado, ocupadasDe, gente, userId: yo },
    campeon: (t) => {
      const c = t.status === 'finished' ? gente[t.champion_id] : null
      if (!c) return null
      const del = (i) => {
        const p = Array.isArray(t.podium) ? gente[t.podium[i]] : null
        return p ? { nombre: p.username, cara: caraHtml(p) } : null
      }
      return campeonHtml(t, {
        campeon: c,
        caraCampeon: caraHtml(c),
        segundo: del(1),
        tercero: del(2),
        ocupadas: jugaronDe[t.id] || 0,
        oficial: esOficial(t),
        soyCampeon: Boolean(yo) && t.champion_id === yo,
        puesto: yo && Array.isArray(t.podium) && t.podium.indexOf(yo) > 0 ? t.podium.indexOf(yo) + 1 : null,
        jugaste: Boolean(miEstado[t.id]),
      })
    },
    conSesion: Boolean(session),
  })
  const aMedias = torneos.filter((t) => hastaDe(t)?.jugada)
  const lideres = aMedias.length
    ? (async () => {
        const idsRondas = aMedias.flatMap((t) => rondasDe[t.id].map((r) => r.id))
        const { data: mesas, error: errMesas } = await supabase.from('tournament_matches').select('id, round_id, table_number, player_a_id, player_b_id, status, finished_at').in('round_id', idsRondas)
        if (errMesas || !mesas?.length) return
        const { data: resultados, error: errRes } = await supabase.from('match_results').select('match_id, result').in('match_id', mesas.map((m) => m.id))
        if (errRes) return
        const faltan = new Set()
        for (const t of aMedias) {
          const suyas = new Set(rondasDe[t.id].map((r) => r.id))
          const primero = clasificacionDeLiga(t, {
            inscripciones: (inscripciones || []).filter((i) => i.tournament_id === t.id),
            rondas: rondasDe[t.id],
            partidas: mesas.filter((m) => suyas.has(m.round_id)),
            resultados: resultados || [],
          })[0]
          if (!primero || primero.matchPoints <= 0) continue
          liderDe[t.id] = primero.playerId
          if (!gente[primero.playerId]) faltan.add(primero.playerId)
        }
        if (faltan.size) {
          const { data: mas } = await supabase.from('user_profiles').select('id, username, avatar_url, is_admin, tipo').in('id', [...faltan])
          for (const p of mas || []) gente[p.id] = p
        }
        if (Object.keys(liderDe).length && vistaLista === 'hechos') pintarCuerpoAgenda()
      })().catch(() => {})
    : null
  // Tu temporada (1468): después de pintar, que no retrase la lista.
  const misIds = Object.keys(miEstado)
  const temporada = yo && misIds.length
    ? import('./temporada.js').then(async (m) => {
        const c = await m.cargarTemporada(supabase, { yo, misIds })
        const caja = $('torneosTemporada')
        const html = m.temporadaHtml(c)
        if (!caja) return
        caja.innerHTML = html
        caja.hidden = !html
        document.querySelector('.torneos-heroe')?.classList.toggle('con-temporada', Boolean(html))
      }).catch(() => {})
    : null
  guardar()
  if (temporada) temporada.then(guardar)
  if (lideres) lideres.then(guardar)
  Promise.resolve(vivoListo).then(guardar, () => {})
  import('./arte-meta.js').then((m) => m.ponerArteDelMeta(document)).catch(() => {}).then(guardar)
}

let torneosCargados = []
let vistaTorneos = localStorage.getItem('pokedoc-torneos-vista') === 'calendario' ? 'calendario' : 'lista'
const hoyCal = new Date()
let inicioCalendario = { anio: hoyCal.getFullYear(), mes: hoyCal.getMonth() }

function claveDeDia(fecha) {
  const d = new Date(fecha)
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
}

function torneosPorDia() {
  const porDia = new Map()
  for (const t of conJornadas(torneosCargados)) {
    if (t.status === 'cancelled' || !t.start_at) continue
    const clave = claveDeDia(t.start_at)
    if (!porDia.has(clave)) porDia.set(clave, [])
    if (!porDia.get(clave).some((x) => x.id === t.id)) porDia.get(clave).push(t)
  }
  return porDia
}

function pintarCalendario(direccion = 0) {
  const caja = $('torneosCalendario')
  if (!caja || vistaTorneos !== 'calendario') return
  const porDia = torneosPorDia()
  const hoy = claveDeDia(new Date())
  const mesDeHoy = `${hoyCal.getFullYear()}-${hoyCal.getMonth()}`

  const meses = []
  for (let i = 0; i < 6; i++) {
    const primero = new Date(inicioCalendario.anio, inicioCalendario.mes + i, 1)
    const anio = primero.getFullYear()
    const mes = primero.getMonth()
    const nombreMes = primero.toLocaleString('es-ES', { month: 'long' })
    const diasEnMes = new Date(anio, mes + 1, 0).getDate()
    // La semana empieza en lunes, como los calendarios de aquí.
    const hueco = (primero.getDay() + 6) % 7
    const celdas = ['L', 'M', 'X', 'J', 'V', 'S', 'D']
      .map((d) => `<span class="torneo-cal-diasemana">${d}</span>`)
      .join('')
      .concat('<span></span>'.repeat(hueco))
    let dias = ''
    for (let dia = 1; dia <= diasEnMes; dia++) {
      const clave = `${anio}-${String(mes + 1).padStart(2, '0')}-${String(dia).padStart(2, '0')}`
      const deEsteDia = porDia.get(clave)
      const esHoy = clave === hoy ? ' hoy' : ''
      const conOficial = deEsteDia?.some(esOficial) ? ' oficial' : ''
      const conJornada = deEsteDia?.some((t) => t.jornadaDeLiga) ? ' con-jornada' : ''
      dias += deEsteDia
        ? `<button type="button" class="torneo-cal-dia con-torneo${conOficial}${conJornada}${esHoy}" data-cal-dia="${clave}"
            title="${escapeHtml(deEsteDia.map((t) => `${t.name}${t.jornadaDeLiga ? ` · J${t.jornadaDeLiga}` : ''}${esOficial(t) ? ' (oficial)' : ''}`).join(' · '))}">${dia}</button>`
        : `<span class="torneo-cal-dia${esHoy}">${dia}</span>`
    }
    const esMesActual = `${anio}-${mes}` === mesDeHoy
    // El --i escalona la entrada de las tarjetas (25 ms por mes).
    meses.push(`<div class="torneo-cal-mes ${esMesActual ? 'actual' : ''}" style="--i:${i}">
      <h5>${escapeHtml(nombreMes)} <span class="torneo-cal-anio">${anio}</span>${esMesActual ? '<span class="torneo-cal-chapa-hoy">hoy</span>' : ''}</h5>
      <div class="torneo-cal-dias">${celdas}${dias}</div></div>`)
  }

  const fin = new Date(inicioCalendario.anio, inicioCalendario.mes + 5, 1)
  const rango = `${new Date(inicioCalendario.anio, inicioCalendario.mes, 1).toLocaleString('es-ES', { month: 'long' })} ${inicioCalendario.anio} — ${fin.toLocaleString('es-ES', { month: 'long' })} ${fin.getFullYear()}`
  const claseEntrada = direccion > 0 ? 'cal-entra-der' : direccion < 0 ? 'cal-entra-izq' : 'cal-entra'
  caja.innerHTML = `
    <div class="torneo-cal-cabecera">
      <button type="button" class="btn-secondary" data-cal-mes="-6" aria-label="Página anterior">←</button>
      <strong class="torneo-cal-rango">${escapeHtml(rango)}</strong>
      <button type="button" class="btn-secondary" data-cal-mes="6" aria-label="Página siguiente">→</button>
    </div>
    <div class="torneo-cal-leyenda">
      <span><span class="torneo-cal-punto oficial"></span> Oficial PokeDoc</span>
      <span><span class="torneo-cal-punto comunidad"></span> Comunidad</span>
    </div>
    <div class="torneo-cal-meses ${claseEntrada}">${meses.join('')}</div>
    <div id="torneoCalDia"></div>`

  caja.querySelectorAll('[data-cal-mes]').forEach((b) =>
    b.addEventListener('click', () => {
      const paso = Number(b.dataset.calMes)
      const d = new Date(inicioCalendario.anio, inicioCalendario.mes + paso, 1)
      inicioCalendario = { anio: d.getFullYear(), mes: d.getMonth() }
      pintarCalendario(paso)
    })
  )
  caja.querySelectorAll('[data-cal-dia]').forEach((b) =>
    b.addEventListener('click', () => {
      const clave = b.dataset.calDia
      const lista = porDia.get(clave) || []
      const [a, m, d] = clave.split('-').map(Number)
      const titulo = new Date(a, m - 1, d).toLocaleDateString('es-ES', { weekday: 'long', day: 'numeric', month: 'long' })
      // El día elegido se marca en la rejilla y el panel entra animado.
      caja.querySelectorAll('.torneo-cal-dia.elegido').forEach((x) => x.classList.remove('elegido'))
      b.classList.add('elegido')
      $('torneoCalDia').innerHTML = `
        <div class="torneo-cal-dia-panel">
        <h4 class="torneo-cal-dia-titulo">${escapeHtml(titulo[0].toUpperCase() + titulo.slice(1))}</h4>
        ${lista
          .map(
            (t) => `
          <a class="torneo-cal-torneo" href="/torneo?slug=${encodeURIComponent(t.slug)}">
            ${
              t.image_url
                ? `<img class="torneo-tarjeta-imagen" src="${escapeHtml(t.image_url)}" alt="" loading="lazy" onerror="this.style.display='none'" />`
                : ''
            }
            <span class="torneo-cal-torneo-nombre"><strong>${escapeHtml(t.name)}${t.jornadaDeLiga ? ` · Jornada ${t.jornadaDeLiga}` : ''}</strong>
              <span class="subtext">${escapeHtml(fechaBonita(t.start_at))}</span></span>
            ${t.is_private ? CHAPA_PRIVADO() : ''}
            ${esOficial(t) ? chapaTipoHtml('oficial') : ''}
            <span class="torneo-estado ${(ESTADOS[t.status] || ESTADOS.draft).clase}">${(ESTADOS[t.status] || ESTADOS.draft).texto}</span>
          </a>`
          )
          .join('')}
        </div>`
      $('torneoCalDia').scrollIntoView({ behavior: 'smooth', block: 'nearest' })
    })
  )
}

function pintarMazoElegido() {
  const caja = document.getElementById('torneosMazoElegido')
  let nombre = null
  try { nombre = sessionStorage.getItem('pd-mazo-a-torneo') && sessionStorage.getItem('pd-mazo-a-torneo-nombre') } catch {}
  if (!caja || !nombre) return
  caja.innerHTML = `${icons.layers?.(16) || ''}<span>Elige torneo para <b>${escapeHtml(nombre)}</b>: al inscribirte, su lista va puesta.</span><button type="button" class="link-btn">Quitar</button>`
  caja.hidden = false
  caja.querySelector('button').addEventListener('click', () => {
    try { sessionStorage.removeItem('pd-mazo-a-torneo'); sessionStorage.removeItem('pd-mazo-a-torneo-nombre') } catch {}
    caja.hidden = true
  })
}

function engancharVistas() {
  const aplicar = () => {
    document.querySelectorAll('[data-vista-torneos]').forEach((b) =>
      b.classList.toggle('activa', b.dataset.vistaTorneos === vistaTorneos)
    )
    const calendario = vistaTorneos === 'calendario'
    $('torneosCalendario').classList.toggle('hidden', !calendario)
    $('listaTorneos').classList.toggle('hidden', calendario)
    if (calendario) $('torneosVacio').classList.add('hidden')
    mostrarSemana()
    // El icono de la cabecera (1021, móvil): enseña la OTRA vista.
    const icono = $('torneosVistaIcono')
    if (icono) {
      icono.hidden = false
      icono.innerHTML = calendario ? (icons.alignLeft?.(20) || '') : (icons.calendar?.(20) || '')
      icono.setAttribute('aria-label', calendario ? 'Ver como lista' : 'Ver como calendario')
    }
    pintarCalendario()
    colocarMandosTorneos()
  }
  $('torneosVistaIcono')?.addEventListener('click', () => {
    vistaTorneos = vistaTorneos === 'calendario' ? 'lista' : 'calendario'
    localStorage.setItem('pokedoc-torneos-vista', vistaTorneos)
    aplicar()
  })
  document.querySelectorAll('[data-vista-torneos]').forEach((b) =>
    b.addEventListener('click', () => {
      vistaTorneos = b.dataset.vistaTorneos
      localStorage.setItem('pokedoc-torneos-vista', vistaTorneos)
      aplicar()
    })
  )
  aplicar()
}

async function abrirCreador(session, perfil, plantilla = null) {
  const { abrirCrear } = await import('./crear.js')
  await abrirCrear({ session, perfil, plantilla, alCrear: () => cargarLista(session, perfil) })
}

function engancharFormulario(session, perfil) {
  $('btnNuevoTorneo').addEventListener('click', () => abrirCreador(session, perfil))
  document.addEventListener('click', (e) => {
    for (const mas of document.querySelectorAll('details.torneo-tarjeta-mas[open]')) if (!mas.contains(e.target)) mas.open = false
  })
  document.addEventListener('click', async (e) => {
    const boton = e.target.closest('[data-borrar]')
    if (!boton) return
    e.preventDefault()
    const dentro = Number(boton.dataset.dentro || 0)
    if (boton.dataset.confirmar !== '1') {
      boton.dataset.confirmar = '1'
      boton.textContent = textoConfirmarBorrado(dentro)
      return
    }
    boton.disabled = true
    const { error, diferido } = await borrarTorneo(boton.dataset.borrar, dentro)
    if (error) {
      boton.disabled = false
      boton.dataset.confirmar = ''
      boton.textContent = 'Borrar'
      showToast(`No se ha podido borrar: ${error.message}`, 'error')
      return
    }
    showToast(
      diferido
        ? `«${boton.dataset.nombre}» cancelado. Se avisa a ${dentro} inscrito${dentro === 1 ? '' : 's'} y desaparece en un minuto.`
        : `«${boton.dataset.nombre}» borrado.`,
      'success'
    )
    await recargarLista()
  })

  document.addEventListener('click', async (e) => {
    const boton = e.target.closest('[data-duplicar]')
    if (!boton) return
    e.preventDefault()
    const { data: viejo } = await supabase.from('tournaments').select('*').eq('id', boton.dataset.duplicar).maybeSingle()
    if (viejo) await abrirCreador(session, perfil, viejo)
  })
}

async function init() {
  const session = await getSession()
  const perfil = session ? await getProfile(session.user.id) : null
  if (session) pintarAvisosDeTorneos(supabase, session.user.id, $('torneosAvisos'), escapeHtml).catch(() => {})
  document.getElementById('btnNuevoTorneo')?.classList.toggle('hidden', !session)
  document.getElementById('torneosContenido').style.display = ''
  document.getElementById('torneosContenido').style.visibility = ''
  const borrado = sessionStorage.getItem('torneo-borrado')
  if (borrado) {
    const avisados = Number(sessionStorage.getItem('torneo-borrado-inscritos') || 0)
    sessionStorage.removeItem('torneo-borrado')
    sessionStorage.removeItem('torneo-borrado-inscritos')
    showToast(
      avisados
        ? `«${borrado}» cancelado. Se avisa a ${avisados} inscrito${avisados === 1 ? '' : 's'} y desaparece en un minuto.`
        : `«${borrado}» borrado.`,
      'success'
    )
  }
  engancharFormulario(session, perfil)
  engancharVistas()
  engancharAgenda()
  pintarMazoElegido()
  if (session && new URLSearchParams(location.search).get('crear') === '1') {
    void abrirCreador(session, perfil)
  }
  await cargarLista(session, perfil)
}

init()
