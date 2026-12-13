import { supabase } from './supabase.js'
import { escapeHtml, getSession } from './app.js'
import { showToast } from './toast.js'
import { arquetipoDeMazo, claveDeArquetipo, claveCanonicaDeMazo, dexesDeNombre } from './torneos/arquetipos.js'
import { urlDeSprite, spriteDeCarta, spriteDeObjeto, atributosDeRespaldo, idDeArte } from './torneos/sprites-pokemon.js'
import { porcentaje, miResultado, filtrarTorneos, pestaniaConAlgo, rotuloDeRonda, ordenDeRondas } from './matriz-partidas.js'
import { montarSelectorMazo, opcionDeArquetipo, especieDeArquetipo, arquetipoDePareja } from './torneos/selector-mazo.js'
import {
  arquetipoDeMazoGuardado,
  mazoDeJugador,
  leerPuesto,
  opcionesDeMazosGuardados,
  partidaDesdeRepeticion,
  repeticionesSinApuntar,
  resultadoDeRepeticion,
} from './partidas-mazos.js'
import {
  PERIODOS,
  filtrarPartidas,
  hoyLocal,
  ordenarPartidas,
  porGrupo,
  porPeriodo,
  rangoDePeriodo,
  seJugo,
  fechaCorta,
  porSemanas,
  diaCorto,
} from './estadisticas-partidas.js'
import { icons } from './icons.js'
import { graficoBarras } from './graficos-partidas.js'
import { losasHtml, mazosHtml, crucesHtml, cuandoDondeHtml } from './partidas-estadisticas.js'
import { ICONOS_COLECCION } from './mi-coleccion/iconos.js'
import { resultadoDeJuegos, filasVisibles, recortar, aColumnas, deColumnas, textoMarcador, decidida, cifrasDeJuegos } from './partidas-juegos.js'
import { vistaVigilada, claveDeVista } from './ultima-vista.js'
import { resumenHtml } from './partidas-resumen.js'
import { artePokemonHtml } from './arte-pokemon.js'
import { montarElegirMazo, filaDePredeterminado } from './partidas-elegir-mazo.js'
import { ponerHtml } from './pintar-sin-tirar.js'

const $ = (id) => document.getElementById(id)

let session = null
let todas = [] // el registro entero, ya normalizado
let byesDePokedoc = [] // los byes de los torneos de PokeDoc: solo para su tarjeta (1133)
let catalogo = []
// Los torneos apuntados a mano (tanda 236): cada uno agrupa sus rondas.
let torneosLog = []
let selectores = {}
let tipoElegido = 'normal'
let formatoElegido = 'bo1'
let juegosElegidos = []
let juegosEnBase = false
let rondaPara = null
let mazosGuardados = []
let repeticionesMias = []
let vinculoMazo = false
let torneoAlDia = false
let ajustesEnBase = false
let predeterminado = null
// «Tu mazo» de los dos formularios (partidas-elegir-mazo.js).
let elegirSuelta = null
let elegirTorneo = null

async function partidasDeTorneos() {
  const yo = session.user.id

  const { data: mesas } = await supabase
    .from('tournament_matches')
    .select('id, round_id, player_a_id, player_b_id, status')
    .or(`player_a_id.eq.${yo},player_b_id.eq.${yo}`)
  if (!mesas?.length) return []

  const jugadas = mesas.filter((m) => m.status !== 'bye' && m.player_a_id && m.player_b_id)
  const byes = mesas.filter((m) => !jugadas.includes(m))
  if (!jugadas.length) return []

  const [{ data: resultados }, { data: rondas }] = await Promise.all([
    supabase.from('match_results').select('match_id, result').in('match_id', jugadas.map((m) => m.id)),
    // El número y la fase ordenan y nombran la ronda en su tarjeta (1133).
    supabase.from('rounds').select('id, tournament_id, round_number, phase').in('id', [...new Set(mesas.map((m) => m.round_id))]),
  ])
  const resultadoDe = new Map((resultados || []).map((r) => [r.match_id, r.result]))
  const torneoDeRonda = new Map((rondas || []).map((r) => [r.id, r.tournament_id]))
  const rondaPorId = new Map((rondas || []).map((r) => [r.id, r]))
  const torneoIds = [...new Set([...torneoDeRonda.values()].filter(Boolean))]
  if (!torneoIds.length) return []

  const [{ data: torneos }, { data: listas }] = await Promise.all([
    supabase.from('tournaments').select('id, name, slug, start_at, podium, format, rounds_per_matchday').in('id', torneoIds),
    supabase.from('tournament_decklists').select('tournament_id, user_id, parsed_cards').in('tournament_id', torneoIds),
  ])
  const torneoPorId = new Map((torneos || []).map((t) => [t.id, t]))
  const mazoDe = new Map()
  for (const d of listas || []) {
    if (d?.parsed_cards) mazoDe.set(`${d.tournament_id}|${d.user_id}`, arquetipoDeMazo(d.parsed_cards, catalogo))
  }
  const ligaIds = (torneos || []).filter((t) => t.format === 'league').map((t) => t.id)
  if (ligaIds.length) {
    const { data: deJornada } = await supabase.from('tournament_matchday_decklists').select('tournament_id, user_id, matchday, parsed_cards').in('tournament_id', ligaIds)
    for (const d of deJornada || []) {
      if (d?.parsed_cards) mazoDe.set(`${d.tournament_id}|${d.user_id}|j${d.matchday}`, arquetipoDeMazo(d.parsed_cards, catalogo))
    }
  }
  const mazoEn = (torneoId, jugador, m) => {
    const t = torneoPorId.get(torneoId)
    const ronda = Number(rondaPorId.get(m.round_id)?.round_number) || 0
    const jornada = t?.format === 'league' && ronda ? Math.ceil(ronda / Math.max(1, Number(t.rounds_per_matchday) || 1)) : null
    return (jornada && mazoDe.get(`${torneoId}|${jugador}|j${jornada}`)) || mazoDe.get(`${torneoId}|${jugador}`)
  }

  const salida = []
  const deRonda = (m, t) => {
    const r = rondaPorId.get(m.round_id)
    const ronda = Number(r?.round_number) || null
    return { ronda, fase: r?.phase || null, rotuloRonda: rotuloDeRonda(t, ronda, r?.phase) }
  }
  for (const m of byes) {
    const torneoId = torneoDeRonda.get(m.round_id)
    if (!torneoId) continue
    salida.push({
      id: `t-${m.id}`,
      tipo: 'bye',
      resultado: 'win',
      rivalNombre: 'Bye',
      deTorneo: true,
      soloTarjeta: true,
      torneoId: `pd-${torneoId}`,
      ...deRonda(m, torneoPorId.get(torneoId)),
    })
  }
  for (const m of jugadas) {
    const resultado = miResultado(resultadoDe.get(m.id) ?? m.status, m.player_a_id === yo)
    if (!resultado) continue // mesa aún sin resolver
    const torneoId = torneoDeRonda.get(m.round_id)
    const rivalId = m.player_a_id === yo ? m.player_b_id : m.player_a_id
    const mio = mazoEn(torneoId, yo, m)
    const rival = mazoEn(torneoId, rivalId, m)
    if (!mio || !rival) continue
    const t = torneoPorId.get(torneoId)
    const enPodio = Array.isArray(t?.podium) ? t.podium.indexOf(yo) : -1
    salida.push({
      id: `t-${m.id}`,
      mio: claveCanonicaDeMazo(claveDeArquetipo(mio), mio.nombre, catalogo),
      mioNombre: mio.nombre,
      rival: claveCanonicaDeMazo(claveDeArquetipo(rival), rival.nombre, catalogo),
      rivalNombre: rival.nombre,
      resultado,
      fecha: t?.start_at ? String(t.start_at).slice(0, 10) : null,
      donde: t?.name || 'Torneo de PokeDoc',
      enlace: t?.slug ? `/torneo?slug=${encodeURIComponent(t.slug)}` : null,
      deTorneo: true,
      // Para agruparlas en su tarjeta de «Tus torneos».
      torneoId: `pd-${torneoId}`,
      // Tu puesto, si quedaste en el podio que guarda el torneo; si no, no se sabe.
      torneoPuesto: enPodio >= 0 ? enPodio + 1 : null,
      ...deRonda(m, t),
    })
  }
  return salida
}

// ── Las apuntadas a mano ──
async function partidasApuntadas() {
  const { data, error } = await supabase
    .from('match_log')
    .select('*')
    .order('jugada_el', { ascending: false })
  if (error) return []
  return (data || []).map(apuntadaDeFila)
}

function apuntadaDeFila(p) {
  return {
    id: p.id,
    mio: claveCanonicaDeMazo(p.mi_mazo, p.mi_mazo_nombre, catalogo),
    mioNombre: p.mi_mazo_nombre,
    rival: claveCanonicaDeMazo(p.rival_mazo, p.rival_mazo_nombre, catalogo),
    rivalNombre: p.rival_mazo_nombre,
    resultado: p.resultado,
    fecha: p.jugada_el,
    donde: p.donde || 'Fuera de PokeDoc',
    notas: p.notas,
    tipo: p.tipo || 'normal',
    deTorneo: false,
    torneoId: p.torneo_id || null,
    creada: p.created_at,
    repeticion: p.replay_id || null,
    // El mazo guardado con el que se jugó (tanda 627), si se dijo.
    mazoGuardado: p.user_deck_id || null,
    ...deColumnas(p),
    provisional: Boolean(p.provisional),
  }
}

async function torneosApuntados() {
  const { data, error } = await supabase
    .from('match_log_torneos')
    .select('*')
    .order('jugado_el', { ascending: false })
  if (error) return []
  return data || []
}

// ── Pintar ──

const TEXTO_RESULTADO = { win: 'Ganada', loss: 'Perdida', draw: 'Empate' }

const SUELTAS_DE_GOLPE = 30
let verTodasLasSueltas = false

function pintarLista(partidas) {
  const caja = $('partidasLista')
  const ordenadas = ordenarPartidas(partidas, $('listaOrden').value)
  const visibles = verTodasLasSueltas ? ordenadas : ordenadas.slice(0, SUELTAS_DE_GOLPE)
  const ocultas = ordenadas.length - visibles.length
  if (!visibles.length) {
    const hay = todas.some((p) => !p.deTorneo && !p.torneoId)
    caja.innerHTML = hay
      ? `<p class="subtext">Ninguna partida suelta casa con estos filtros.</p>`
      : `<p class="subtext">Aquí saldrán tus partidas de escalera y amistosas. Las de un torneo van en su pestaña, cada una con el suyo.</p>`
    return
  }
  const salida = (p) => ({ 1: 'Empezaste tú', 2: 'Empezó el rival' })[p.juegos?.[0]?.s] || ''
  const fila = (p) => `
    <div class="partidas-fila ps-tarjeta partidas-${p.resultado}${p.provisional ? ' partidas-fila-provisional' : ''}"${p.provisional ? ' aria-busy="true"' : ''}${p.deTorneo ? '' : ` data-fila="${escapeHtml(p.id)}"`}>
      <span class="partidas-ronda-res partidas-ronda-${p.resultado}" title="${escapeHtml(TEXTO_RESULTADO[p.resultado] || 'Sin resultado')}">${LETRA_RESULTADO[p.resultado] || '?'}</span>
      ${p.fecha ? `<span class="ps-dia-carta">${escapeHtml(diaCorto(p.fecha, hoyLocal()))}</span>` : ''}
      <span class="ps-caras" aria-hidden="true"><span class="ps-yo">${spritesDeMazoHtml(p.mioNombre, p.mio)}</span><small>VS</small><span class="ps-el">${spritesDeMazoHtml(p.rivalNombre, p.rival)}</span></span>
      <div class="partidas-fila-centro">
        <span class="partidas-fila-mazos"><strong>${escapeHtml(p.mioNombre)}</strong><span class="partidas-fila-rival"><span class="sr-only">contra </span>${escapeHtml(p.rivalNombre)}</span></span>
        <span class="subtext partidas-fila-donde"><span class="partidas-fila-cuando">${cuandoYDondeHtml(p, true)}</span>${salida(p) ? `<span class="ps-salida">${salida(p)}</span>` : ''}${p.mazoGuardado ? mazoGuardadoHtml(p.mazoGuardado) : ''}</span>
        ${p.notas ? `<span class="subtext partidas-fila-notas">${escapeHtml(p.notas)}</span>` : ''}
      </div>
      ${juegosMiniHtml(p)}
      ${
        p.deTorneo
          ? ''
          : `<details class="partidas-mas">
              <summary class="partidas-mas-btn" aria-label="Acciones de la partida contra ${escapeHtml(p.rivalNombre)}" title="Más">${icons.moreHorizontal(20)}</summary>
              <div class="partidas-mas-menu">
                <button type="button" data-compartir="${escapeHtml(p.id)}">${icons.share?.(16) || ''}Compartir</button>
                ${p.repeticion ? `<a href="/repeticiones?r=${encodeURIComponent(p.repeticion)}">${icons.eye?.(16) || ''}Ver la repetición</a>` : ''}
                <button type="button" data-editar="${escapeHtml(p.id)}">${icons.edit?.(16) || ''}Editar</button>
                <button type="button" class="partidas-borrar" data-borrar="${escapeHtml(p.id)}">${icons.trash?.(16) || ''}<span>Borrar</span></button>
              </div>
            </details>`
      }
    </div>`
  // Las dos maneras de ordenar son por fecha: las semanas salen en ese orden.
  const grupos = porSemanas(visibles, hoyLocal())
  caja.innerHTML =
    grupos
      .map(
        (g) => `<section class="partidas-mes ps-semana" aria-label="${escapeHtml(g.titulo)}">
      <h3 class="partidas-mes-titulo">${escapeHtml(g.titulo)} <span class="partidas-mes-balance" title="Victorias y derrotas de esa semana">${escapeHtml(g.balance)}</span>
        <span class="ps-forma" aria-hidden="true">${g.partidas.slice(0, 12).map((x) => `<i class="partidas-ronda-${x.resultado}">${LETRA_RESULTADO[x.resultado] || '?'}</i>`).join('')}</span></h3>
      <div class="partidas-mes-lista ps-tarjetas en-cascada">${g.partidas.map(fila).join('')}</div>
    </section>`
      )
      .join('') +
    (ocultas > 0
      ? `<button type="button" class="btn-secondary torneo-ver-mas" id="btnVerMasSueltas">Ver ${ocultas} más</button>`
      : '')
  // El ⋯: abrir uno cierra los demás, y un clic fuera los cierra.
  if (!caja.dataset.masFuera) {
    caja.dataset.masFuera = '1'
    document.addEventListener('click', (e) => {
      if (e.target.closest('.partidas-mas')) return
      caja.querySelectorAll('.partidas-mas[open]').forEach((o) => (o.open = false))
    })
    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape') caja.querySelectorAll('.partidas-mas[open]').forEach((o) => (o.open = false))
    })
  }
  caja.querySelectorAll('.partidas-mas').forEach((d) =>
    d.addEventListener('toggle', () => {
      if (!d.open) return
      caja.querySelectorAll('.partidas-mas[open]').forEach((o) => o !== d && (o.open = false))
      // Abajo no cabe (o lo tapa la barra del móvil): se abre hacia arriba.
      const menu = d.querySelector('.partidas-mas-menu')
      const sitio = window.innerHeight - d.getBoundingClientRect().bottom
      d.classList.toggle('partidas-mas-arriba', sitio < (menu?.offsetHeight || 180) + 150)
    })
  )
  // Tocar la fila (fuera de sus enlaces y del ⋯) la abre para editarla.
  caja.querySelectorAll('[data-fila]').forEach((f) =>
    f.addEventListener('click', (e) => {
      if (e.target.closest('a, button, details, summary')) return
      const partida = todas.find((x) => x.id === f.dataset.fila)
      if (partida && !partida.provisional) abrirFormPartida(null, partida)
    })
  )
  caja.querySelectorAll('[data-compartir]').forEach((b) =>
    b.addEventListener('click', () => {
      const partida = todas.find((x) => x.id === b.dataset.compartir)
      if (partida) compartirUna(partida)
    })
  )
  caja.querySelectorAll('[data-borrar]').forEach((b) =>
    b.addEventListener('click', async () => {
      if (!b.dataset.armado) {
        b.dataset.armado = '1'
        const t = b.querySelector('span')
        if (t) t.textContent = '¿Seguro?'
        else b.textContent = '¿Seguro?'
        return
      }
      if (editando?.id === b.dataset.borrar) cerrarFormPartida()
      await borrarPartida(b.dataset.borrar)
    })
  )
  caja.querySelectorAll('[data-editar]').forEach((b) =>
    b.addEventListener('click', () => {
      const partida = todas.find((x) => x.id === b.dataset.editar)
      if (partida) abrirFormPartida(null, partida)
    })
  )
  caja.querySelector('#btnVerMasSueltas')?.addEventListener('click', () => {
    verTodasLasSueltas = true
    repintar()
  })
}

function cuandoYDondeHtml(p, fechaEscondida = false) {
  const partes = []
  if (p.fecha && fechaEscondida) return [`<time class="sr-only" datetime="${escapeHtml(p.fecha)}">${escapeHtml(fechaCorta(p.fecha))}</time>`, p.donde ? escapeHtml(p.donde === 'Fuera de PokeDoc' ? 'Fuera' : p.donde) : ''].join('')
  if (p.fecha) partes.push(`<time datetime="${escapeHtml(p.fecha)}">${escapeHtml(fechaCorta(p.fecha))}</time>`)
  const donde = p.donde === 'Fuera de PokeDoc' ? 'fuera' : p.donde
  if (donde) partes.push(p.enlace ? `<a href="${escapeHtml(p.enlace)}">${escapeHtml(donde)}</a>` : escapeHtml(donde))
  return partes.join(' · ')
}

function mazoGuardadoHtml(id) {
  const m = mazosGuardados.find((x) => x.id === id)
  return `<a class="partidas-fila-guardado partidas-chapa-mazo" href="/constructor?mazo=${encodeURIComponent(id)}" title="Con tu mazo guardado">${escapeHtml(m?.name || 'Mazo guardado')}</a>`
}

function urlsDeSpritesDeMazo(nombre, clave) {
  let urls = []
  if (String(clave || '').startsWith('a:')) {
    const arq = catalogo.find((a) => `a:${a.id}` === clave)
    urls = (arq?.iconos || []).map((i) => spriteDeCarta(i.nombre ?? i.name)).filter(Boolean)
  }
  if (!urls.length) urls = dexesDeNombre(nombre).slice(0, 2).map(urlDeSprite).filter(Boolean)
  if (!urls.length) {
    const objeto = spriteDeObjeto(nombre)
    if (objeto) urls = [objeto]
  }
  return urls
}

function spritesDeMazoHtml(nombre, clave) {
  const urls = urlsDeSpritesDeMazo(nombre, clave)
  return urls
    .map((u) => `<img class="partidas-sprite" src="${escapeHtml(u)}" alt="" loading="lazy"${atributosDeRespaldo(u)} />`)
    .join('')
}

function recordDe(rondas) {
  const r = { win: 0, loss: 0, draw: 0 }
  for (const p of rondas) r[p.resultado] = (r[p.resultado] || 0) + 1
  // Como trainingcourt: los empates solo salen si los hay.
  return `${r.win}-${r.loss}${r.draw ? `-${r.draw}` : ''}`
}

// El color del récord, de un vistazo: verde ganando, rojo perdiendo.
function claseDeRecord(rondas) {
  const r = porcentaje(
    rondas.reduce(
      (c, p) => {
        if (p.resultado === 'win') c.ganadas++
        else if (p.resultado === 'loss') c.perdidas++
        else c.empatadas++
        c.total++
        return c
      },
      { ganadas: 0, perdidas: 0, empatadas: 0, total: 0 }
    )
  )
  if (r === null) return ''
  return r >= 0.6 ? ' bien' : r <= 0.4 ? ' mal' : ''
}

const TEXTO_TIPO = { id: ' · ID', no_show: ' · no se presentó', bye: '' }
const LETRA_RESULTADO = { win: 'V', loss: 'D', draw: 'E' }

function juegosMiniHtml(p) {
  if (p.formato !== 'bo3' || !p.juegos?.length) return ''
  const quien = { 1: ', empezaste tú', 2: ', empezó el rival' }
  const palabra = { W: 'ganado', L: 'perdido', T: 'empate' }
  const texto = p.juegos.map((j, i) => `juego ${i + 1} ${palabra[j.r]}${quien[j.s] || ''}`).join('; ')
  return `<span class="partidas-mini" role="img" aria-label="${escapeHtml(`${textoMarcador(p.juegos)}: ${texto}`)}">${p.juegos
    .map((j) => `<span class="partidas-mini-juego partidas-ronda-${{ W: 'win', L: 'loss', T: 'draw' }[j.r]}${j.s === '1' ? ' partidas-mini-empiezas' : ''}" aria-hidden="true">${{ W: 'V', L: 'D', T: 'E' }[j.r]}</span>`)
    .join('')}<span class="partidas-mini-marcador" aria-hidden="true">${escapeHtml(textoMarcador(p.juegos))}</span></span>`
}

// Qué torneos están desplegados: sobrevive a los repintados.
const torneosAbiertos = new Set()

const TORNEOS_DE_GOLPE = 8
let verTodosLosTorneos = false

let editando = null

// Y lo mismo para el TORNEO apuntado: null = se está creando uno nuevo.
let editandoTorneo = null

const MESES_CORTOS = ['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'sep', 'oct', 'nov', 'dic']
function fechaDeTarjetaHtml(fecha) {
  const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(String(fecha || ''))
  if (!m) return '<span class="partidas-torneo-fecha" aria-hidden="true"></span>'
  return `<span class="partidas-torneo-fecha" aria-hidden="true"><b>${Number(m[3])}</b><small>${MESES_CORTOS[Number(m[2]) - 1]}</small></span>`
}

function puestoHtml(t) {
  const p = Number(t.puesto)
  if (!Number.isInteger(p) || p < 1) return ''
  const medalla = p === 1 ? ' oro' : p === 2 ? ' plata' : p === 3 ? ' bronce' : ''
  const largo = `${p}.º${t.jugadores ? ` de ${t.jugadores}` : ''}`
  return `<span class="partidas-puesto${medalla}" title="Quedaste ${escapeHtml(largo)}" aria-label="Quedaste ${escapeHtml(largo)}">${p}.º</span>`
}

function tarjetaTorneoHtml(t) {
  const rondas = t.rondas.slice().sort(ordenDeRondas)
  const editable = t.aMano && !t.cerrado
  const filas = rondas
    .map((p, i) => {
      const res = `<span class="partidas-ronda-res partidas-ronda-${p.resultado}">${LETRA_RESULTADO[p.resultado] || '?'}</span>`
      const rival =
        p.tipo === 'bye'
          ? '<span class="partidas-ronda-rival">Bye</span>'
          : `<span class="partidas-ronda-rival">${spritesDeMazoHtml(p.rivalNombre, p.rival)}<span>${escapeHtml(p.rivalNombre)}${TEXTO_TIPO[p.tipo] || ''}</span></span>`
      const acciones = editable
        ? `<span class="partidas-ronda-acciones">
             <button type="button" class="link-btn" data-editar-ronda="${escapeHtml(p.id)}" title="Editar esta ronda">Editar</button>
             <button type="button" class="link-btn" data-borrar-ronda="${escapeHtml(p.id)}" title="Borrar esta ronda">Borrar</button>
           </span>`
        : ''
      return `<li><span class="partidas-ronda-num">${escapeHtml(p.rotuloRonda || `R${i + 1}`)}</span>${rival}${res}${juegosMiniHtml(p)}${acciones}</li>`
    })
    .join('')
  const abierto = torneosAbiertos.has(t.id)
  return `
    <div class="partidas-torneo${t.cerrado ? ' cerrado' : ''}${abierto ? ' pt-abierto' : ''}">
      <button type="button" class="partidas-torneo-cab" data-abrir-torneo="${escapeHtml(t.id)}" aria-expanded="${abierto}">
        ${fechaDeTarjetaHtml(t.fecha)}
        <span class="partidas-torneo-sprites">${spritesDeMazoHtml(t.mazo, t.mazoClave) || '<span class="partidas-sprite-hueco"></span>'}</span>
        <span class="partidas-torneo-titulo">
          <strong>${escapeHtml(t.nombre)}</strong>
          <span class="partidas-torneo-sub"><span class="partidas-origen${t.aMano ? '' : ' pokedoc'}">${t.aMano ? 'Apuntado por ti' : 'PokeDoc'}</span>${t.aMano && t.donde ? `<span class="subtext">${escapeHtml(t.donde)}</span>` : ''}</span>
        </span>
        ${t.cerrado ? '<span class="partidas-chapa-cerrado">Cerrado</span>' : ''}
        ${puestoHtml(t)}
        ${rondas.length
          ? `<span class="partidas-torneo-record${claseDeRecord(t.rondas)}">${recordDe(t.rondas)}</span>`
          : `<span class="partidas-torneo-record pt-sin">${editable ? 'Apuntar rondas' : 'Sin rondas'}</span>`}
        ${rondas.length ? `<span class="pt-forma" aria-hidden="true">${rondas.slice(0, 12).map((r) => `<i class="partidas-ronda-${r.resultado}">${LETRA_RESULTADO[r.resultado] || '?'}</i>`).join('')}</span>` : ''}
        ${arteDeTorneoHtml(t, 'pt-arte')}
      </button>
      <div class="partidas-torneo-detalle ${abierto ? '' : 'hidden'}">
        ${t.mazo ? `<p class="subtext">Jugaste <strong>${escapeHtml(t.mazo)}</strong>${t.mazoGuardado ? ` con tu mazo <a href="/constructor?mazo=${encodeURIComponent(t.mazoGuardado)}">${escapeHtml(mazosGuardados.find((m) => m.id === t.mazoGuardado)?.name || 'guardado')}</a>` : ''}${t.puesto ? ` · quedaste <strong>${escapeHtml(`${t.puesto}.º${t.jugadores ? ` de ${t.jugadores}` : ''}`)}</strong>` : ''}</p>` : ''}
        ${rondas.length ? `<ol class="partidas-torneo-rondas">${filas}</ol>` : '<p class="subtext">Sin rondas todavía.</p>'}
        ${editable ? `<div data-hueco-form="${escapeHtml(t.id)}"></div>` : ''}
        <div class="partidas-torneo-acciones">
          ${accionesDeTorneoHtml(t)}
        </div>
      </div>
    </div>`
}

function arteDeTorneoHtml(t, clase) {
  const dex = dexesDeNombre(t.mazo || '')[0]
  return dex ? artePokemonHtml(idDeArte(dex), clase) : ''
}

function tuTorneoHtml(t) {
  const rondas = t.rondas.slice().sort(ordenDeRondas)
  const p = Number(t.puesto) || 0
  const medalla = p === 1 ? 'oro' : p === 2 ? 'plata' : p === 3 ? 'bronce' : ''
  const titulo = p === 1 ? '¡Campeón!' : p ? `${p}.º puesto` : recordDe(t.rondas)
  return `
    <section class="pr-caja pr-juego tu-torneo" aria-label="Tu último torneo">
      <span class="pr-brillo" aria-hidden="true"></span>
      ${arteDeTorneoHtml(t, 'tu-torneo-arte') || `<span class="tu-torneo-mazo">${spritesDeMazoHtml(t.mazo, t.mazoClave)}</span>`}
      <small class="pr-kick">TU ÚLTIMO TORNEO</small>
      <h3>${escapeHtml(t.nombre)}</h3>
      <div class="tu-torneo-fila">
        <span class="tu-torneo-puesto${medalla ? ` ${medalla}` : ''}">${p === 1 ? icons.trophy(22) : ''}${escapeHtml(titulo)}</span>
        <span class="tu-torneo-record">${recordDe(t.rondas)}${t.mazo ? ` · ${escapeHtml(t.mazo)}` : ''}</span>
      </div>
      <ol class="tu-torneo-rondas" aria-label="Ronda a ronda">${rondas.map((r, i) => `<li class="pr-${r.resultado}" title="${escapeHtml(`${r.rotuloRonda || `R${i + 1}`}: ${r.tipo === 'bye' ? 'bye' : r.rivalNombre || ''}`)}">${LETRA_RESULTADO[r.resultado] || '?'}</li>`).join('')}</ol>
      <div class="tu-torneo-acciones">
        <button type="button" class="btn-primary" data-compartir-torneo="${escapeHtml(t.id)}">Compartir</button>
        ${t.enlace ? `<a class="btn-secondary" href="${escapeHtml(t.enlace)}">Ver el torneo</a>` : ''}
      </div>
    </section>`
}

function accionesDeTorneoHtml(t) {
  // Compartir (997): en todos, con alguna ronda que enseñar.
  const compartir = t.rondas.length ? `<button class="btn-secondary" data-compartir-torneo="${escapeHtml(t.id)}">Compartir</button>` : ''
  if (!t.aMano) return `${compartir}<a class="btn-secondary" href="${escapeHtml(t.enlace || '/torneos.html')}">Ver el torneo</a>`
  const id = escapeHtml(t.id)
  if (t.cerrado) {
    return `<span class="subtext partidas-cerrado-nota">Cerrado. Reábrelo si tienes que arreglar algo.</span>
      ${compartir}
      <button class="btn-secondary" data-reabrir-torneo="${id}">Reabrir</button>
      <button class="btn-outline" data-borrar-torneo="${id}">Borrar</button>`
  }
  if (cerrandoTorneo === t.id) {
    return `<div class="partidas-cerrar-puesto" role="group" aria-label="Cerrar el torneo">
        <p class="subtext">¿En qué puesto quedaste? Es opcional.</p>
        <div class="partidas-form-fila partidas-puesto-fila">
          <label>Tu puesto <input type="number" inputmode="numeric" min="1" max="9999" step="1" data-cierre-puesto value="${escapeHtml(t.puesto ?? '')}" placeholder="3" /></label>
          <label>De cuántos jugadores <input type="number" inputmode="numeric" min="2" max="99999" step="1" data-cierre-jugadores value="${escapeHtml(t.jugadores ?? '')}" placeholder="24" /></label>
        </div>
        <div class="partidas-form-fila">
          <button class="btn-primary" data-confirmar-cierre="${id}">Cerrar torneo</button>
          <button class="btn-secondary" data-cancelar-cierre>Cancelar</button>
        </div>
      </div>`
  }
  return `${compartir}<button class="btn-secondary" data-anadir-ronda="${id}">+ Añadir ronda</button>
      <button class="btn-secondary" data-editar-torneo="${id}">Editar torneo</button>
      <button class="btn-secondary" data-cerrar-torneo="${id}">Cerrar torneo</button>
      <button class="btn-outline" data-borrar-torneo="${id}">Borrar</button>`
}

// El torneo al que se le está preguntando el puesto antes de cerrarlo, o null.
let cerrandoTorneo = null

let tarjetasPintadas = new Map()
const mazoParaCompartir = (nombre, clave) => (nombre ? { nombre, urls: urlsDeSpritesDeMazo(nombre, clave) } : null)
const rondaParaCompartir = (p) => ({
  mio: mazoParaCompartir(p.mioNombre, p.mio),
  rival: mazoParaCompartir(p.rivalNombre, p.rival),
  resultado: p.resultado,
  tipo: p.tipo,
  formato: p.formato,
  juegos: p.juegos,
  donde: p.donde,
  fecha: p.fecha,
})
function compartirUna(p) {
  import('./partida-imagen.js')
    .then((m) => m.compartirPartida(rondaParaCompartir(p)))
    .catch(() => showToast('No se ha podido abrir la imagen para compartir', 'error'))
}
function compartirElTorneo(t) {
  const rondas = t.rondas
    .slice()
    .sort(ordenDeRondas)
    .map((p, i) => ({ ...rondaParaCompartir(p), ronda: i + 1, rotulo: p.rotuloRonda || null }))
  import('./partida-imagen.js')
    .then((m) => m.compartirTorneo({ nombre: t.nombre, donde: t.aMano ? t.donde : 'Torneo de PokeDoc', fecha: t.fecha, mazo: mazoParaCompartir(t.mazo, t.mazoClave), puesto: t.puesto ?? null, jugadores: t.jugadores ?? null, rondas }))
    .catch(() => showToast('No se ha podido abrir la imagen para compartir', 'error'))
}

function pintarTorneos() {
  const caja = $('partidasTorneos')
  const form = $('partidaForm')
  if (caja.contains(form)) $('vista-sueltas').insertBefore(form, $('partidasLista'))

  const tarjetas = []

  // Los de PokeDoc, agrupados por torneo a partir de sus partidas.
  const dePokedoc = new Map()
  for (const p of todas) {
    if (!p.deTorneo) continue
    if (!dePokedoc.has(p.torneoId)) {
      dePokedoc.set(p.torneoId, {
        id: p.torneoId,
        nombre: p.donde,
        enlace: p.enlace,
        fecha: p.fecha,
        donde: 'Torneo de PokeDoc',
        mazo: p.mioNombre,
        mazoClave: p.mio,
        puesto: p.torneoPuesto ?? null,
        rondas: [],
        aMano: false,
      })
    }
    dePokedoc.get(p.torneoId).rondas.push(p)
  }
  for (const b of byesDePokedoc) dePokedoc.get(b.torneoId)?.rondas.push(b)
  tarjetas.push(...dePokedoc.values())

  for (const t of torneosLog) {
    tarjetas.push({
      id: t.id,
      nombre: t.nombre,
      enlace: null,
      fecha: t.jugado_el,
      donde: t.donde,
      mazo: t.mi_mazo_nombre,
      mazoClave: t.mi_mazo,
      // Lo de la 1070 (sin la migración, `undefined`: no se pinta).
      mazoGuardado: t.user_deck_id || null,
      puesto: t.puesto ?? null,
      jugadores: t.jugadores ?? null,
      rondas: todas.filter((p) => p.torneoId === t.id),
      aMano: true,
      cerrado: Boolean(t.cerrado_el),
    })
  }

  if (!tarjetas.length) {
    caja.innerHTML = `<p class="subtext">Aquí saldrán tus torneos: los de PokeDoc entran solos y los de fuera se apuntan con «+ Apuntar un torneo».</p>`
    return
  }
  // El orden que se pida (tanda 628); por defecto, el más reciente arriba.
  const signo = $('torneoOrden')?.value === 'antiguas' ? 1 : -1
  tarjetas.sort((a, b) => signo * String(a.fecha || '').localeCompare(String(b.fecha || '')))

  const casan = filtrarTorneos(tarjetas, $('torneoBuscar')?.value, $('torneoEstado')?.value)
  if (!casan.length) {
    caja.innerHTML = `<p class="subtext">Ningún torneo casa con lo que buscas. Prueba a vaciar el buscador o a cambiar el estado.</p>`
    return
  }
  const forzados = rondaPara ? casan.filter((t) => t.id === rondaPara.id) : []
  const visibles = verTodosLosTorneos ? casan : casan.slice(0, TORNEOS_DE_GOLPE)
  for (const t of forzados) if (!visibles.includes(t)) visibles.push(t)
  const ocultos = casan.length - visibles.length

  tarjetasPintadas = new Map(visibles.map((t) => [t.id, t]))
  const sinFiltro = !$('torneoBuscar')?.value && !$('torneoEstado')?.value && signo < 0
  // Desde la 1479 cuenta también uno apuntado a mano, si tiene rondas.
  const ultimo = sinFiltro ? tarjetas.find((t) => t.rondas.length) : null
  if (ultimo) tarjetasPintadas.set(ultimo.id, ultimo)
  caja.innerHTML =
    (ultimo ? tuTorneoHtml(ultimo) : '') +
    // En tarjetas, dos por fila en el PC (1479); la abierta va a lo ancho.
    `<div class="pt-rejilla">${visibles.map(tarjetaTorneoHtml).join('')}</div>` +
    (ocultos > 0
      ? `<button type="button" class="btn-secondary torneo-ver-mas" id="btnVerMasTorneosLog">Ver ${ocultos} más</button>`
      : '')
  caja.querySelector('#btnVerMasTorneosLog')?.addEventListener('click', () => {
    verTodosLosTorneos = true
    pintarTorneos()
  })

  caja.querySelectorAll('[data-abrir-torneo]').forEach((b) =>
    b.addEventListener('click', () => {
      const id = b.dataset.abrirTorneo
      if (torneosAbiertos.has(id)) torneosAbiertos.delete(id)
      else torneosAbiertos.add(id)
      pintarTorneos()
    })
  )
  caja.querySelectorAll('[data-compartir-torneo]').forEach((b) =>
    b.addEventListener('click', () => {
      const t = tarjetasPintadas.get(b.dataset.compartirTorneo)
      if (t) compartirElTorneo(t)
    })
  )
  caja.querySelectorAll('[data-anadir-ronda]').forEach((b) =>
    b.addEventListener('click', () => {
      const t = torneosLog.find((x) => x.id === b.dataset.anadirRonda)
      if (t) abrirFormPartida(t)
    })
  )
  caja.querySelectorAll('[data-borrar-torneo]').forEach((b) =>
    b.addEventListener('click', async () => {
      if (!b.dataset.armado) {
        b.dataset.armado = '1'
        b.textContent = '¿Seguro? Borra sus rondas'
        return
      }
      const { error } = await supabase.from('match_log_torneos').delete().eq('id', b.dataset.borrarTorneo)
      if (error) {
        showToast('No se ha podido borrar: ' + error.message, 'error')
        return
      }
      if (rondaPara?.id === b.dataset.borrarTorneo) cerrarFormPartida()
      await cargar()
    })
  )

  caja.querySelectorAll('[data-editar-torneo]').forEach((b) =>
    b.addEventListener('click', () => {
      const t = torneosLog.find((x) => x.id === b.dataset.editarTorneo)
      if (t) abrirFormTorneo(t)
    })
  )
  caja.querySelectorAll('[data-cerrar-torneo]').forEach((b) =>
    b.addEventListener('click', () => {
      // Con la base al día, primero el puesto; sin ella, se cierra como antes.
      if (!torneoAlDia) return cambiarCierre(b.dataset.cerrarTorneo, true)
      cerrandoTorneo = b.dataset.cerrarTorneo
      pintarTorneos()
      caja.querySelector('[data-cierre-puesto]')?.focus()
    })
  )
  caja.querySelectorAll('[data-confirmar-cierre]').forEach((b) =>
    b.addEventListener('click', () => {
      const zona = b.closest('.partidas-cerrar-puesto')
      const puesto = leerPuesto(zona.querySelector('[data-cierre-puesto]').value, zona.querySelector('[data-cierre-jugadores]').value)
      if (puesto.error) return showToast(puesto.error, 'error')
      cambiarCierre(b.dataset.confirmarCierre, true, puesto)
    })
  )
  caja.querySelectorAll('[data-cancelar-cierre]').forEach((b) =>
    b.addEventListener('click', () => {
      cerrandoTorneo = null
      pintarTorneos()
    })
  )
  caja.querySelectorAll('[data-reabrir-torneo]').forEach((b) =>
    b.addEventListener('click', () => cambiarCierre(b.dataset.reabrirTorneo, false))
  )
  caja.querySelectorAll('[data-editar-ronda]').forEach((b) =>
    b.addEventListener('click', () => {
      const ronda = todas.find((p) => p.id === b.dataset.editarRonda)
      const torneo = torneosLog.find((x) => x.id === ronda?.torneoId)
      if (ronda && torneo) abrirFormPartida(torneo, ronda)
    })
  )
  // Borrar UNA ronda, en dos toques como todo lo que no tiene vuelta.
  caja.querySelectorAll('[data-borrar-ronda]').forEach((b) =>
    b.addEventListener('click', async () => {
      if (!b.dataset.armado) {
        b.dataset.armado = '1'
        b.textContent = '¿Seguro?'
        return
      }
      if (editando?.id === b.dataset.borrarRonda) cerrarFormPartida()
      await borrarPartida(b.dataset.borrarRonda)
    })
  )

  if (rondaPara) {
    const hueco = caja.querySelector(`[data-hueco-form="${rondaPara.id}"]`)
    if (hueco) hueco.appendChild(form)
    else cerrarFormPartida()
  }
}

function filtrosDeStats() {
  return {
    periodo: $('filtroPeriodo').value,
    desde: $('filtroFechaDesde').value,
    hasta: $('filtroFechaHasta').value,
    resultado: $('filtroResultado').value,
    mazo: $('filtroMazo').value,
    guardado: $('filtroGuardado').value,
    rival: $('filtroRival').value,
    origen: $('filtroOrigen').value,
  }
}

function filtrosDeLista() {
  return {
    periodo: $('listaPeriodo').value,
    desde: $('listaFechaDesde').value,
    hasta: $('listaFechaHasta').value,
    resultado: $('listaResultado').value,
  }
}

function mostrarRango(prefijo) {
  const rango = $(`${prefijo}Periodo`).value === 'rango'
  $(`${prefijo}DesdeCampo`).classList.toggle('hidden', !rango)
  $(`${prefijo}HastaCampo`).classList.toggle('hidden', !rango)
}

const hayFiltro = (f) => Object.entries(f).some(([k, v]) => v && !(k === 'periodo' && v === 'siempre') && !(['desde', 'hasta'].includes(k) && f.periodo !== 'rango'))

function repintar() {
  const filtros = filtrosDeStats()
  const partidas = filtrarPartidas(todas, filtros)
  const jugadas = partidas.filter(seJugo)
  const filtrado = hayFiltro(filtros)
  $('filtroLimpiar').classList.toggle('hidden', !filtrado)
  const n = jugadas.length
  $('filtroCuenta').textContent = filtrado ? `${n} de ${todas.filter(seJugo).length} partidas con estos filtros.` : ''
  pintarEstadisticas(jugadas, filtrado)
  // La franja de arriba (838) se va: lo suyo está en la pestaña Resumen (1390).
  pintarResumenJuego(todas.filter(seJugo))
  ultimasJugadas = jugadas
  pintarGraficos()
  pintarTorneos()
  pintarLista(filtrarPartidas(todas.filter((p) => !p.deTorneo && !p.torneoId), filtrosDeLista()))
}

function rellenarFiltroYSugerencias() {
  const rellenar = (id, primera, pares) => {
    const sel = $(id)
    const elegido = sel.value
    sel.innerHTML = `<option value="">${escapeHtml(primera)}</option>` + pares.map(([c, n]) => `<option value="${escapeHtml(c)}">${escapeHtml(n)}</option>`).join('')
    sel.value = pares.some(([c]) => c === elegido) ? elegido : ''
  }
  const por = (clave, nombre) => {
    const mapa = new Map()
    for (const p of todas) if (p[clave] && !mapa.has(p[clave])) mapa.set(p[clave], p[nombre])
    return [...mapa.entries()].sort((a, b) => String(a[1]).localeCompare(String(b[1])))
  }
  rellenar('filtroMazo', 'Todos tus mazos', por('mio', 'mioNombre'))
  rellenar('filtroRival', 'Todos', por('rival', 'rivalNombre').filter(([c]) => c !== 'sin-mazo'))
  // El de los mazos guardados, solo si alguna partida lleva uno.
  const guardados = [...new Set(todas.map((p) => p.mazoGuardado).filter(Boolean))].map((id) => [id, mazosGuardados.find((m) => m.id === id)?.name || 'Un mazo que ya no está en tu lista'])
  rellenar('filtroGuardado', 'Todos', guardados)
  $('filtroGuardadoCampo').classList.toggle('hidden', !guardados.length)
}

// La pestaña Resumen (1390): de TODO lo jugado, como la franja que sustituye.
function pintarResumenJuego(jugadas) {
  const caja = $('partidasResumenJuego')
  if (!caja) return
  // Sin tirar (1526): al volver, lo guardado ya está y sus sprites no vuelven a entrar.
  ponerHtml(caja, resumenHtml(jugadas, { sprites: spritesDeMazoHtml }) || `<p class="empty-state">Aquí saldrá tu resumen en cuanto apuntes partidas: tu % de victorias, tu mazo estrella y contra qué ganas y pierdes.</p>`)
}

let crucesTodos = false
function pintarEstadisticas(jugadas, filtrado) {
  const f = filtrosDeStats()
  const vacio = !jugadas.length
  $('partidasResumen').innerHTML = losasHtml(jugadas, { hoy: hoyLocal() })
  $('partidasExtra').innerHTML = mazosHtml(jugadas, { sprites: spritesDeMazoHtml, elegido: f.mazo })
  const nombreMazo = f.mazo ? jugadas.find((p) => p.mio === f.mazo)?.mioNombre || '' : ''
  $('partidasMatriz').innerHTML = vacio
    ? filtrado
      ? `<div class="simple-card"><p>Ninguna partida con estos filtros.</p><button type="button" class="btn-secondary" data-pe-limpiar>Quitar filtros</button></div>`
      : `<div class="simple-card"><p>Todavía no hay partidas que contar.</p>
      <p class="subtext">Las de los torneos de PokeDoc entran solas cuando el torneo termina (en una liga, cada jornada al jugarse). Las de fuera, con «Apuntar una partida».</p></div>`
    : crucesHtml(jugadas, { sprites: spritesDeMazoHtml, rival: f.rival, todos: crucesTodos, mazo: nombreMazo })
  $('partidasCuando').innerHTML = cuandoDondeHtml(jugadas)
  $('partidasGraficos').classList.toggle('hidden', vacio)
  const chips = [...document.querySelectorAll('#statsPeriodo [data-periodo]')]
  for (const b of chips) b.setAttribute('aria-pressed', String(b.dataset.periodo === (f.periodo || 'siempre')))
  const n = ['resultado', 'guardado', 'rival', 'origen'].filter((k) => f[k]).length + (chips.some((b) => b.dataset.periodo === (f.periodo || 'siempre')) ? 0 : 1)
  $('statsFiltrosN').textContent = n ? String(n) : ''
  $('statsFiltrosN').classList.toggle('hidden', !n)
}

let ultimasJugadas = []
let anchoPintado = 0

function pintarGraficos() {
  const caja = $('partidasGraficos')
  const ancho = caja.clientWidth
  if (!ancho) return // escondida: se pinta al abrir la pestaña
  anchoPintado = ancho
  const jugadas = ultimasJugadas
  if (!jugadas.length) {
    caja.innerHTML = ''
    return
  }
  const f = filtrosDeStats()
  const { desde, hasta } = rangoDePeriodo(f.periodo, hoyLocal(), f.desde, f.hasta)
  const serie = porPeriodo(jugadas, { desde, hasta })
  const unidadTexto = { dia: 'Día a día', semana: 'Semana a semana', mes: 'Mes a mes' }[serie.unidad]
  const barras = graficoBarras(serie.cubos, { ancho: Math.max(240, ancho - 2 * 16 - 2) })
  caja.innerHTML = `<div class="pe-cab"><h3>${unidadTexto}</h3><small>${serie.cubos.length} ${{ dia: 'días', semana: 'semanas', mes: 'meses' }[serie.unidad]}</small></div>
    ${barras.svg ? `<div class="partidas-graf">${barras.svg}</div><p class="partidas-graf-leyenda"><span class="graf-muestra graf-v"></span>Victorias <span class="graf-muestra graf-e"></span>Empates <span class="graf-muestra graf-d"></span>Derrotas</p>` : `<p class="subtext">${escapeHtml(barras.vacio)}</p>`}`
}

// El cartel de los gráficos: uno para todos, siguiendo al dedo o al ratón.
function montarCartel() {
  const caja = $('partidasGraficos')
  const cartel = document.createElement('div')
  cartel.className = 'partidas-cartel hidden'
  cartel.setAttribute('role', 'status')
  document.body.appendChild(cartel)
  const ensenar = (e) => {
    const marca = e.target.closest?.('[data-tip]')
    if (!marca || !caja.contains(marca)) return cartel.classList.add('hidden')
    cartel.textContent = marca.dataset.tip
    cartel.classList.remove('hidden')
    const r = cartel.getBoundingClientRect()
    const x = Math.min(window.innerWidth - r.width - 8, Math.max(8, e.clientX - r.width / 2))
    const y = e.clientY - r.height - 12 < 8 ? e.clientY + 16 : e.clientY - r.height - 12
    cartel.style.left = `${x + window.scrollX}px`
    cartel.style.top = `${y + window.scrollY}px`
  }
  caja.addEventListener('pointermove', ensenar)
  caja.addEventListener('pointerdown', ensenar)
  caja.addEventListener('pointerleave', () => cartel.classList.add('hidden'))
  window.addEventListener('scroll', () => cartel.classList.add('hidden'), { passive: true })
  if ('ResizeObserver' in window) {
    let t = null
    new ResizeObserver(() => {
      clearTimeout(t)
      t = setTimeout(() => {
        if (anchoPintado && caja.clientWidth && caja.clientWidth !== anchoPintado) pintarGraficos()
      }, 150)
    }).observe(caja)
  }
}

function mazoDe(sel1, sel2) {
  const a = selectores[sel1]?.valor()
  const b = selectores[sel2]?.valor()
  const partes = [a, b].filter(Boolean)
  if (!partes.length) return null
  const catalogado = partes.find((p) => p.valor.startsWith('a:'))
  // Dos Pokémon que son un mazo del catálogo se guardan como ese mazo (1571).
  const pareja = catalogado ? null : arquetipoDePareja(partes.map((p) => p.nombre), catalogo)
  if (pareja) return { clave: `a:${pareja.id}`, nombre: pareja.nombre }
  return {
    clave: catalogado ? catalogado.valor : `d:${partes.map((p) => p.nombre).join(' ').toLowerCase()}`,
    nombre: catalogado ? catalogado.nombre : partes.map((p) => p.nombre).join(' '),
  }
}

// El sitio elegido, contando la casilla de «Otro…».
function dondeElegido() {
  const sel = $('partidaDonde').value
  if (sel !== '__otro') return sel
  return $('partidaDondeOtro').value.trim() || null
}

async function guardarPartida() {
  const elegidoMio = rondaPara ? null : await elegirSuelta.valor()
  if (elegidoMio?.error) {
    showToast(elegidoMio.error, 'error')
    return
  }
  const mio = rondaPara
    ? { clave: rondaPara.mi_mazo, nombre: rondaPara.mi_mazo_nombre }
    : elegidoMio
  const rival = mazoDe('rival1', 'rival2')

  // Un bye no tiene rival: exigirlo sería no dejar apuntarlo nunca.
  const necesitaRival = tipoElegido !== 'bye'
  if (tipoElegido === 'normal' && !$('partidaResultado').value) {
    showToast(formatoElegido === 'bo3' ? 'Marca al menos el primer juego.' : 'Marca si la ganaste, la perdiste o empataste.', 'error')
    return
  }
  if (!mio?.clave || (necesitaRival && !rival)) {
    showToast(
      necesitaRival ? 'Elige los dos mazos: el tuyo y el del rival.' : 'Elige al menos tu mazo.',
      'error'
    )
    return
  }

  const fila = {
    user_id: session.user.id,
    mi_mazo: mio.clave,
    rival_mazo: rival?.clave || 'sin-mazo',
    mi_mazo_nombre: mio.nombre,
    rival_mazo_nombre: rival?.nombre || (tipoElegido === 'bye' ? 'Bye' : 'Sin rival'),
    resultado: tipoElegido === 'id' ? 'draw' : tipoElegido === 'normal' ? $('partidaResultado').value : 'win',
    ...(juegosEnBase ? (tipoElegido === 'normal' ? aColumnas(formatoElegido, juegosElegidos) : { formato: null, juegos: null, salida: null }) : {}),
    tipo: tipoElegido,
    donde: rondaPara ? rondaPara.nombre : dondeElegido(),
    notas: $('partidaNotas').value.trim() || null,
  }
  if (vinculoMazo && !rondaPara) fila.user_deck_id = mio.guardado || null
  if (vinculoMazo && rondaPara && torneoAlDia) fila.user_deck_id = rondaPara.user_deck_id || null
  const cambioPredet = rondaPara ? null : elegirSuelta.cambioDePredeterminado()
  if (rondaPara) {
    fila.torneo_id = rondaPara.id
    fila.jugada_el = rondaPara.jugado_el
  } else if (editando) {
    const fecha = $('partidaFecha').value || editando.fecha
    if (fecha) fila.jugada_el = fecha
  } else {
    const fecha = $('partidaFecha').value
    if (fecha) fila.jugada_el = fecha
  }

  const { user_id, ...cambios } = fila
  let provisional = null
  if (!editando) {
    provisional = apuntadaDeFila({ ...fila, id: `provisional-${Date.now()}`, created_at: new Date().toISOString(), provisional: true })
    todas = [provisional, ...todas]
    repintar()
  }
  const { error } = editando
    ? await supabase.from('match_log').update(cambios).eq('id', editando.id)
    : await supabase.from('match_log').insert(fila)
  if (error) {
    if (provisional) {
      todas = todas.filter((p) => p !== provisional)
      repintar()
    }
    showToast('No se ha podido guardar: ' + error.message, 'error')
    return
  }

  await aplicarPredeterminado(cambioPredet, mio)

  if (editando) {
    showToast('Cambios guardados.', 'success')
    cerrarFormPartida()
    await cargar()
    return
  }

  showToast(rondaPara ? 'Ronda apuntada.' : 'Partida apuntada.', 'success')
  selectores.rival1?.limpiar()
  selectores.rival2?.limpiar()
  $('partidaNotas').value = ''
  ponerJuegos(formatoElegido, [])
  await cargar()
}

function abrirFormPartida(torneo = null, partida = null) {
  rondaPara = torneo
  editando = partida
  const esRonda = Boolean(torneo)
  $('partidaFormTitulo').textContent = partida
    ? esRonda
      ? 'Editar ronda'
      : 'Editar partida'
    : esRonda
      ? 'Añadir ronda'
      : 'Apuntar una partida suelta'
  $('partidaFormPista').classList.toggle('hidden', esRonda)
  $('partidaDesdeRep')?.classList.toggle('hidden', esRonda || Boolean(partida))
  $('partidaCamposMios').classList.toggle('hidden', esRonda)
  $('partidaCampoFecha').classList.toggle('hidden', esRonda)
  $('partidaCampoDonde').classList.toggle('hidden', esRonda)
  $('partidaDondeOtroCampo').classList.toggle('hidden', esRonda || $('partidaDonde').value !== '__otro')
  $('torneoLogForm').classList.add('hidden')
  $('partidaForm').classList.remove('hidden')
  if (esRonda) {
    torneosAbiertos.add(torneo.id)
    pintarTorneos()
  }
  $('btnGuardarPartida').textContent = partida ? 'Guardar cambios' : 'Guardar'
  if (partida) rellenarFormConPartida(partida, esRonda)
  else limpiarFormPartida(esRonda)

  $('partidaForm').scrollIntoView({ behavior: 'smooth', block: 'nearest' })
  // Con tu mazo ya elegido (un guardado, el predeterminado), al rival.
  ;$(esRonda || elegirSuelta.origen() === 'guardado' || selectores.mio1?.valor() ? 'selRival1' : 'selMio1').querySelector('input')?.focus()
}

function pintarSelectMazoGuardado(sel, actual = null) {
  const ops = opcionesDeMazosGuardados(mazosGuardados, actual)
  sel.innerHTML = '<option value="">Ninguno</option>' + ops.map((o) => `<option value="${escapeHtml(o.id)}">${escapeHtml(o.nombre)}</option>`).join('')
  sel.value = actual || ''
  sel.disabled = !ops.length
  const pista = sel.closest('label')?.querySelector('.partidas-sin-mazos')
  if (pista) pista.classList.toggle('hidden', ops.length > 0)
}

const filasDeCartas = new Map()
async function arquetipoDeGuardado(id) {
  const m = mazosGuardados.find((x) => x.id === id)
  if (!m) return null
  const faltan = [...new Set((m.cards || []).map((c) => c?.id).filter((x) => x && !filasDeCartas.has(x)))]
  if (faltan.length) {
    const { data, error } = await supabase.from('tcg_cards').select('id,name,category').in('id', faltan)
    if (error) return null
    for (const f of data || []) filasDeCartas.set(f.id, f)
  }
  return arquetipoDeMazoGuardado(m.cards, (x) => filasDeCartas.get(x), catalogo)
}

async function cargarCartasDeMazos(mazos) {
  const faltan = [...new Set((mazos || []).flatMap((m) => (m.cards || []).map((c) => c?.id)).filter((x) => x && !filasDeCartas.has(x)))]
  for (let i = 0; i < faltan.length; i += 150) {
    const { data, error } = await supabase.from('tcg_cards').select('id,name,category').in('id', faltan.slice(i, i + 150))
    if (error) return
    for (const f of data || []) filasDeCartas.set(f.id, f)
  }
}

const arquetiposGuardados = new Map()
function deducirGuardado(id) {
  if (!arquetiposGuardados.has(id)) {
    arquetiposGuardados.set(
      id,
      arquetipoDeGuardado(id)
        .then((arq) => (arq ? { clave: claveDeArquetipo(arq), nombre: arq.nombre } : null))
        .catch(() => null)
    )
  }
  return arquetiposGuardados.get(id)
}

function ponerMazoEnSelector(sel1, sel2, clave, nombre) {
  const primero = selectores[sel1]
  const segundo = selectores[sel2]
  segundo?.limpiar()
  if (!primero) return
  if (!nombre) {
    primero.limpiar()
    return
  }
  const delCatalogo = String(clave || '').startsWith('a:')
    ? opcionDeArquetipo(catalogo.find((a) => `a:${a.id}` === clave))
    : null
  if (delCatalogo) {
    primero.poner({ ...delCatalogo, nombre })
    return
  }
  const dex = dexesDeNombre(nombre)[0]
  primero.poner({
    valor: clave,
    nombre,
    sprite: dex ? urlDeSprite(dex) : spriteDeCarta(nombre) || spriteDeObjeto(nombre) || null,
  })
}

function rellenarFormConPartida(p, esRonda) {
  if (!esRonda) {
    elegirSuelta.abrir({ guardado: vinculoMazo ? p.mazoGuardado : null, clave: p.mio, nombre: p.mioNombre })
    $('partidaFecha').value = p.fecha || ''
    const sel = $('partidaDonde')
    const hay = [...sel.options].some((o) => o.value === p.donde)
    sel.value = hay ? p.donde : '__otro'
    $('partidaDondeOtro').value = hay ? '' : p.donde || ''
    $('partidaDondeOtroCampo').classList.toggle('hidden', hay)
  }
  ponerMazoEnSelector('rival1', 'rival2', p.rival, p.tipo === 'bye' ? '' : p.rivalNombre)
  const letra = { win: 'W', loss: 'L', draw: 'T' }[p.resultado]
  ponerJuegos(p.juegos?.length ? p.formato : 'bo1', p.juegos?.length ? p.juegos : letra ? [{ r: letra, s: null }] : [])
  $('partidaNotas').value = p.notas || ''
  marcarTipo(p.tipo || 'normal')
}

const CLAVE_FORMATO = 'pokedoc-partidas-formato'
// La llave cambia con la 1390: todo el mundo abre una vez en el Resumen.
const CLAVE_VISTA = 'pokedoc-partidas-vista-1390'
// Hasta que llegan los datos no se sabe qué pestaña tiene algo (1013, L1).
let pestaniaInicialPendiente = false
const PALABRA_JUEGO = { W: 'Ganado', L: 'Perdido', T: 'Empate' }
const PALABRA_PARTIDA = { W: 'Ganada', L: 'Perdida', T: 'Empate' }
const LETRA_JUEGO = { W: 'V', L: 'D', T: 'E' }
const CLASE_JUEGO = { W: 'win', L: 'loss', T: 'draw' }

function formatoRecordado(esRonda) {
  try {
    const f = localStorage.getItem(`${CLAVE_FORMATO}-${esRonda ? 'ronda' : 'suelta'}`)
    if (f === 'bo1' || f === 'bo3') return f
  } catch {}
  return esRonda ? 'bo3' : 'bo1'
}

function recordarFormato(f) {
  try {
    localStorage.setItem(`${CLAVE_FORMATO}-${rondaPara ? 'ronda' : 'suelta'}`, f)
  } catch {}
}

function ponerJuegos(formato, juegos) {
  formatoElegido = formato === 'bo3' && juegosEnBase ? 'bo3' : 'bo1'
  juegosElegidos = recortar(formatoElegido, juegos)
  pintarJuegos()
}

function pintarJuegos() {
  const bo3 = formatoElegido === 'bo3'
  $('partidaFormato').classList.toggle('hidden', !juegosEnBase)
  document.querySelectorAll('#partidaFormato [data-formato]').forEach((b) => b.setAttribute('aria-checked', String(b.dataset.formato === formatoElegido)))
  const filas = filasVisibles(formatoElegido, juegosElegidos)
  const botones = (i, j) =>
    ['W', 'L', 'T']
      .map((r) => {
        const texto = bo3 ? LETRA_JUEGO[r] : PALABRA_PARTIDA[r]
        const etiqueta = bo3 ? `Juego ${i + 1}: ${PALABRA_JUEGO[r].toLowerCase()}` : PALABRA_PARTIDA[r]
        return `<button type="button" class="partidas-juego-r partidas-juego-${CLASE_JUEGO[r]}" data-juego="${i}" data-r="${r}" aria-pressed="${j?.r === r}" aria-label="${etiqueta}"${bo3 ? ` title="${PALABRA_JUEGO[r]}"` : ''}>${texto}</button>`
      })
      .join('')
  // Quién empezó: solo con la base al día (se guarda en `salida`).
  const salida = (i, j) =>
    juegosEnBase
      ? `<span class="partidas-juego-salida" role="group" aria-label="${bo3 ? `Juego ${i + 1}: quién empezó` : 'Quién empezó'}">
           <span class="subtext">Empieza</span>
           <button type="button" data-juego="${i}" data-s="1" aria-pressed="${j?.s === '1'}">Tú</button>
           <button type="button" data-juego="${i}" data-s="2" aria-pressed="${j?.s === '2'}">Rival</button>
         </span>`
      : ''
  $('partidaJuegos').innerHTML = Array.from({ length: filas }, (_, i) => {
    const j = juegosElegidos[i] || null
    return `<div class="partidas-juego${bo3 ? '' : ' partidas-juego-unico'}">
        ${bo3 ? `<span class="partidas-juego-num">Juego ${i + 1}</span>` : ''}
        <span class="partidas-juego-botones">${botones(i, j)}</span>
        ${salida(i, j)}
      </div>`
  }).join('')
  const res = resultadoDeJuegos(formatoElegido, juegosElegidos)
  $('partidaResultado').value = res || ''
  const palabra = { win: 'Ganada', loss: 'Perdida', draw: 'Empate' }[res]
  $('partidaMarcador').innerHTML = bo3 && juegosElegidos.length
    ? `<strong class="partidas-ronda-res partidas-ronda-${res}">${LETRA_RESULTADO[res]}</strong> ${escapeHtml(textoMarcador(juegosElegidos))} · ${palabra}${decidida('bo3', juegosElegidos) ? '' : ' <span class="subtext">(si se acabó el tiempo, guárdala así)</span>'}`
    : ''
}

function marcarJuego(boton) {
  const i = Number(boton.dataset.juego)
  const js = juegosElegidos.map((j) => ({ ...j }))
  while (js.length <= i) js.push({ r: null, s: null })
  if (boton.dataset.r) {
    // Volver a tocar el marcado lo quita (y con él los de detrás).
    if (js[i].r === boton.dataset.r) js.splice(i)
    else js[i].r = boton.dataset.r
  } else js[i].s = js[i].s === boton.dataset.s ? null : boton.dataset.s
  const antes = recortar(formatoElegido, juegosElegidos).length
  const hechos = recortar(formatoElegido, js)
  const siguiente = js[hechos.length]
  juegosElegidos = siguiente && !siguiente.r && siguiente.s && hechos.length < filasVisibles(formatoElegido, hechos) ? [...hechos, { r: null, s: siguiente.s }] : hechos
  pintarJuegos()
  const sig = boton.dataset.r && hechos.length > antes ? document.querySelector(`#partidaJuegos [data-juego="${hechos.length}"][data-r="W"]`) : null
  ;(sig || document.querySelector(`#partidaJuegos [data-juego="${i}"][data-${boton.dataset.r ? 'r' : 's'}="${boton.dataset.r || boton.dataset.s}"]`))?.focus()
}

const NOTA_TIPO = {
  id: 'Cuenta como empate en la matriz: se llegó a jugar lo justo para pactarlo.',
  no_show: 'Cuenta como victoria, pero NO entra en la matriz: no llegaste a jugar contra ese mazo.',
  bye: 'No entra en la matriz ni hace falta decir el mazo rival: no hubo enfrentamiento.',
}

function marcarTipo(tipo) {
  tipoElegido = tipo || 'normal'
  document.querySelectorAll('.partidas-tipo').forEach((x) => x.classList.toggle('activo', x.dataset.tipo === tipoElegido))
  $('partidaCampoResultado').classList.toggle('hidden', tipoElegido !== 'normal')
  const nota = $('partidaTipoNota')
  nota.textContent = NOTA_TIPO[tipoElegido] || ''
  nota.classList.toggle('hidden', !NOTA_TIPO[tipoElegido])
}

function limpiarFormPartida(esRonda) {
  selectores.rival1?.limpiar()
  selectores.rival2?.limpiar()
  // Una suelta nueva se abre con tu mazo predeterminado, si lo tienes (1070).
  if (!esRonda) elegirSuelta.abrir({ nuevo: true })
  $('partidaNotas').value = ''
  marcarTipo('normal')
  ponerJuegos(juegosEnBase ? formatoRecordado(esRonda) : 'bo1', [])
}

function cerrarFormPartida() {
  rondaPara = null
  editando = null
  const form = $('partidaForm')
  form.classList.add('hidden')
  // De vuelta a su sitio de la pestaña de sueltas si estaba de mudanza.
  if (!$('vista-sueltas').contains(form)) $('vista-sueltas').insertBefore(form, $('partidasLista'))
}

const CLAVE_YO = 'pokedoc-repeticion-yo'
function yoRecordado() {
  try {
    return localStorage.getItem(CLAVE_YO) || null
  } catch {
    return null
  }
}

const fechaDe = (iso) => (iso ? String(iso).slice(0, 10) : '')

function pintarDesdeRepeticion(elegida = null) {
  const caja = $('desdeRepForm')
  const libres = repeticionesSinApuntar(repeticionesMias, todas)
  const cerrar = '<button type="button" class="btn-secondary" data-cerrar-desde-rep>Cancelar</button>'
  if (!libres.length) {
    caja.innerHTML = `<h3>Apuntar desde una repetición</h3>
      <p class="subtext">${repeticionesMias.length ? 'Todas tus repeticiones guardadas ya están apuntadas.' : 'Todavía no tienes repeticiones guardadas.'} En Repeticiones pegas el registro de una partida de TCG Live y la guardas; al guardarla también se puede apuntar aquí.</p>
      <div class="partidas-form-fila"><a class="btn-primary" href="/repeticiones">Ir a Repeticiones</a>${cerrar}</div>`
    return
  }
  const rep = libres.find((r) => r.id === elegida) || libres[0]
  const recordado = yoRecordado()
  const yo = [rep.jugador_a, rep.jugador_b].includes(recordado) ? recordado : ''
  const jugador = (j) =>
    j
      ? `<label class="partidas-quien-opcion"><input type="radio" name="desdeRepYo" value="${escapeHtml(j)}"${j === yo ? ' checked' : ''} />
          <strong>${escapeHtml(j)}</strong> <span class="subtext">${escapeHtml(mazoDeJugador(rep, j) || 'mazo sin identificar')}${rep.ganador === j ? ' · ganó' : ''}</span></label>`
      : ''
  const sinGanador = rep.ganador
    ? ''
    : `<fieldset class="partidas-quien" id="desdeRepResultado">
        <legend>La repetición no dice quién ganó. ¿Cómo acabó para ti?</legend>
        ${[['win', 'La gané'], ['loss', 'La perdí'], ['draw', 'Empate']].map(([v, t]) => `<label class="partidas-quien-opcion"><input type="radio" name="desdeRepRes" value="${v}" /> ${t}</label>`).join('')}
      </fieldset>`
  caja.innerHTML = `<h3>Apuntar desde una repetición</h3>
    <p class="subtext">Se apunta como partida suelta de TCG Live, con el enlace a su repetición.</p>
    <div class="partidas-form-fila">
      <label>Repetición
        <select id="desdeRepSel">${libres.map((r) => `<option value="${escapeHtml(r.id)}"${r.id === rep.id ? ' selected' : ''}>${escapeHtml(r.titulo || 'Repetición')}${r.created_at ? ` · ${escapeHtml(fechaDe(r.created_at))}` : ''}</option>`).join('')}</select>
      </label>
      <label>Fecha <input type="date" id="desdeRepFecha" value="${escapeHtml(fechaDe(rep.created_at))}" /></label>
    </div>
    <fieldset class="partidas-quien">
      <legend>¿Cuál de los dos eras?</legend>
      ${jugador(rep.jugador_a)}${jugador(rep.jugador_b)}
    </fieldset>
    ${sinGanador}
    <div class="partidas-form-fila">
      <label>Con tu mazo guardado
        <select id="desdeRepMazo"></select>
        <span class="subtext partidas-sin-mazos hidden">Aún no tienes ninguno: se guardan en el <a href="/constructor">constructor</a>.</span>
      </label>
    </div>
    <div class="partidas-form-fila">
      <button type="button" class="btn-primary" id="btnGuardarDesdeRep">Apuntar</button>
      ${cerrar}
    </div>`
  // Con tu mazo predeterminado ya puesto, si es uno guardado (1070).
  const predet = predeterminado?.user_deck_id
  pintarSelectMazoGuardado(caja.querySelector('#desdeRepMazo'), predet && mazosGuardados.some((m) => m.id === predet) ? predet : null)
}

function abrirDesdeRepeticion() {
  cerrarFormPartida()
  const caja = $('desdeRepForm')
  caja.classList.remove('hidden')
  pintarDesdeRepeticion()
  caja.scrollIntoView({ behavior: 'smooth', block: 'nearest' })
}

function cerrarDesdeRepeticion() {
  $('desdeRepForm').classList.add('hidden')
  $('desdeRepForm').innerHTML = ''
}

async function guardarDesdeRepeticion(boton) {
  const caja = $('desdeRepForm')
  const rep = repeticionesMias.find((r) => r.id === caja.querySelector('#desdeRepSel')?.value)
  const yo = caja.querySelector('[name=desdeRepYo]:checked')?.value || ''
  const resultado = resultadoDeRepeticion(rep, yo) || caja.querySelector('[name=desdeRepRes]:checked')?.value || null
  if (!rep) return
  if (!yo) return showToast('Dinos cuál de los dos eras.', 'error')
  if (!resultado) return showToast('Dinos cómo acabó.', 'error')
  const mazo = caja.querySelector('#desdeRepMazo')?.value || null
  boton.disabled = true
  try {
    const arq = mazo ? await arquetipoDeGuardado(mazo) : null
    const fila = partidaDesdeRepeticion({
      rep, yo, resultado, catalogo,
      userId: session.user.id,
      mazoGuardado: mazo,
      arqGuardado: arq,
      fecha: caja.querySelector('#desdeRepFecha')?.value || null,
      conVinculo: vinculoMazo,
    })
    const { error } = await supabase.from('match_log').insert(fila)
    if (error) {
      showToast(error.code === '23505' ? 'Esa repetición ya está apuntada.' : 'No se ha podido apuntar: ' + error.message, 'error')
      return
    }
    try {
      localStorage.setItem(CLAVE_YO, yo)
    } catch {
      /* sin almacenamiento, la próxima vez se vuelve a preguntar */
    }
    showToast('Partida apuntada.', 'success')
    cerrarDesdeRepeticion()
    await cargar()
  } finally {
    boton.disabled = false
  }
}

// ── Apuntar un torneo ──

function dondeTorneoElegido() {
  const sel = $('torneoLogDonde').value
  if (sel !== '__otro') return sel
  return $('torneoLogDondeOtro').value.trim() || null
}

function abrirFormTorneo(torneo = null) {
  editandoTorneo = torneo
  cerrarFormPartida()
  const caja = $('torneoLogForm')
  caja.classList.remove('hidden')
  $('torneoLogTitulo').textContent = torneo ? 'Editar el torneo' : 'Apuntar un torneo de fuera'
  $('torneoLogPista').classList.toggle('hidden', Boolean(torneo))
  $('torneoLogAviso').classList.toggle('hidden', !torneo)
  $('btnGuardarTorneoLog').textContent = torneo ? 'Guardar cambios' : 'Crear torneo'

  $('torneoLogNombre').value = torneo?.nombre || ''
  $('torneoLogFecha').value = torneo?.jugado_el || new Date().toISOString().slice(0, 10)
  // El «dónde» guardado puede no estar en la lista (se escribió a mano).
  const sel = $('torneoLogDonde')
  const hay = [...sel.options].some((o) => o.value === torneo?.donde)
  sel.value = torneo ? (hay ? torneo.donde : '__otro') : sel.options[0].value
  $('torneoLogDondeOtro').value = torneo && !hay ? torneo.donde || '' : ''
  $('torneoLogDondeOtroCampo').classList.toggle('hidden', sel.value !== '__otro')
  // Tu mazo (1070): el que el torneo ya tiene o, si es nuevo, tu predeterminado.
  elegirTorneo.abrir(torneo ? { guardado: torneoAlDia ? torneo.user_deck_id : null, clave: torneo.mi_mazo, nombre: torneo.mi_mazo_nombre } : { nuevo: true })
  // Y tu puesto, opcional, si la base tiene dónde guardarlo.
  $('torneoLogPuestoCampo').classList.toggle('hidden', !torneoAlDia)
  $('torneoLogPuesto').value = torneo?.puesto ?? ''
  $('torneoLogJugadores').value = torneo?.jugadores ?? ''

  caja.scrollIntoView({ behavior: 'smooth', block: 'nearest' })
  $('torneoLogNombre').focus()
}

async function guardarTorneoLog() {
  const nombre = $('torneoLogNombre').value.trim()
  if (!nombre) return showToast('Ponle nombre al torneo.', 'error')
  const mazo = await elegirTorneo.valor()
  if (mazo.error) return showToast(mazo.error, 'error')
  if (!mazo.clave) return showToast('Elige el mazo que jugaste.', 'error')
  const puesto = torneoAlDia ? leerPuesto($('torneoLogPuesto').value, $('torneoLogJugadores').value) : null
  if (puesto?.error) return showToast(puesto.error, 'error')
  const campos = {
    nombre,
    donde: dondeTorneoElegido(),
    mi_mazo: mazo.clave,
    mi_mazo_nombre: mazo.nombre,
  }
  if (torneoAlDia) Object.assign(campos, { user_deck_id: mazo.guardado || null, puesto: puesto.puesto, jugadores: puesto.jugadores })
  const cambioPredet = elegirTorneo.cambioDePredeterminado()
  const fecha = $('torneoLogFecha').value
  if (fecha) campos.jugado_el = fecha

  if (editandoTorneo) {
    const { error } = await supabase.from('match_log_torneos').update(campos).eq('id', editandoTorneo.id)
    if (error) {
      showToast('No se ha podido guardar: ' + error.message, 'error')
      return
    }
    await aplicarPredeterminado(cambioPredet, mazo)
    showToast('Torneo actualizado. Sus rondas se han puesto al día solas.', 'success')
    cerrarFormTorneo()
    await cargar()
    return
  }

  const { data, error } = await supabase
    .from('match_log_torneos')
    .insert({ user_id: session.user.id, ...campos })
    .select()
    .single()
  if (error) {
    showToast('No se ha podido crear: ' + error.message, 'error')
    return
  }
  await aplicarPredeterminado(cambioPredet, mazo)
  showToast('Torneo creado: ahora sus rondas.', 'success')
  cerrarFormTorneo()
  await cargar()
  abrirFormPartida(data)
}

function cerrarFormTorneo() {
  editandoTorneo = null
  $('torneoLogForm').classList.add('hidden')
  $('torneoLogNombre').value = ''
  $('torneoLogPuesto').value = ''
  $('torneoLogJugadores').value = ''
  selectores.tmio1?.limpiar()
  selectores.tmio2?.limpiar()
}

async function aplicarPredeterminado(cambio, valor) {
  if (!cambio || !ajustesEnBase) return
  if (cambio === 'quitar') {
    const { error } = await supabase.from('match_log_ajustes').delete().eq('user_id', session.user.id)
    if (error) return showToast('No se ha podido quitar tu mazo predeterminado: ' + error.message, 'error')
    predeterminado = null
    return
  }
  const fila = { user_id: session.user.id, ...filaDePredeterminado(valor), updated_at: new Date().toISOString() }
  const { data, error } = await supabase.from('match_log_ajustes').upsert(fila, { onConflict: 'user_id' }).select().maybeSingle()
  if (error) return showToast('No se ha podido guardar tu mazo predeterminado: ' + error.message, 'error')
  predeterminado = data || fila
}

async function cambiarCierre(id, cerrar, puesto = null) {
  // El puesto va en la MISMA escritura que el cierre (1070): o las dos o ninguna.
  const cambios = { cerrado_el: cerrar ? new Date().toISOString() : null }
  if (puesto && torneoAlDia) Object.assign(cambios, { puesto: puesto.puesto, jugadores: puesto.jugadores })
  const { error } = await supabase
    .from('match_log_torneos')
    .update(cambios)
    .eq('id', id)
  if (error) {
    showToast('No se ha podido: ' + error.message, 'error')
    return
  }
  cerrandoTorneo = null
  if (cerrar && (rondaPara?.id === id || editando?.torneoId === id)) cerrarFormPartida()
  if (cerrar) torneosAbiertos.delete(id)
  else torneosAbiertos.add(id)
  showToast(cerrar ? 'Torneo cerrado.' : 'Torneo reabierto: ya puedes arreglar lo que haga falta.', 'success')
  await cargar()
}

async function borrarPartida(id) {
  const { error } = await supabase.from('match_log').delete().eq('id', id)
  if (error) {
    showToast('No se ha podido borrar: ' + error.message, 'error')
    return
  }
  await cargar()
}

async function cargarMazosYRepeticiones() {
  const yo = session.user.id
  const [mazos, reps, sonda, sondaJuegos, sondaTorneo, ajustes] = await Promise.all([
    supabase.from('user_decks').select('id,name,cards,updated_at').eq('user_id', yo).order('updated_at', { ascending: false }),
    supabase.from('replays').select('id,titulo,jugador_a,jugador_b,ganador,mazo_a,mazo_b,turnos,created_at').eq('user_id', yo).order('created_at', { ascending: false }).limit(500),
    supabase.from('match_log').select('user_deck_id').limit(1),
    // Y lo mismo para los juegos (tanda 632).
    supabase.from('match_log').select('formato').limit(1),
    supabase.from('match_log_torneos').select('user_deck_id,puesto,jugadores').limit(1),
    supabase.from('match_log_ajustes').select('user_deck_id,mi_mazo,mi_mazo_nombre').eq('user_id', yo).maybeSingle(),
  ])
  mazosGuardados = mazos.error ? [] : mazos.data || []
  repeticionesMias = reps.error ? [] : reps.data || []
  vinculoMazo = !sonda.error
  juegosEnBase = !sondaJuegos.error
  torneoAlDia = !sondaTorneo.error && vinculoMazo
  ajustesEnBase = !ajustes.error
  predeterminado = ajustes.error ? null : ajustes.data || null
}

async function cargar() {
  const [deTorneos, apuntadas, torneos] = await Promise.all([
    partidasDeTorneos(),
    partidasApuntadas(),
    torneosApuntados(),
  ])
  todas = [...deTorneos.filter((p) => !p.soloTarjeta), ...apuntadas]
  byesDePokedoc = deTorneos.filter((p) => p.soloTarjeta)
  torneosLog = torneos
  rellenarFiltroYSugerencias()
  repintar()
  if (pestaniaInicialPendiente) {
    pestaniaInicialPendiente = false
    // Con partidas, el Resumen (1390); sin ninguna, la que tenga algo.
    const inicial = todas.some(seJugo) ? 'resumen' : pestaniaConAlgo({ torneos: (torneosLog || []).length + todas.filter((p) => p.deTorneo).length, sueltas: apuntadas.length })
    if (inicial !== 'torneos') document.querySelector(`#partidasTabs .seg-btn[data-vista="${inicial}"]`)?.click()
  }
}

async function init() {
  // «Filtrar» (838): abre y cierra los filtros de su pestaña.
  for (const [boton, caja] of [['torneoFiltrar', 'torneoFiltros'], ['listaFiltrar', 'listaFiltros'], ['statsFiltrar', 'statsFiltros']]) {
    $(boton).addEventListener('click', () => {
      const abrir = $(caja).classList.contains('hidden')
      $(caja).classList.toggle('hidden', !abrir)
      $(boton).setAttribute('aria-expanded', String(abrir))
    })
  }
  session = await getSession()
  if (!session) {
    $('partidasContenido').classList.add('hidden')
    $('partidasSinCuenta').classList.remove('hidden')
    return
  }
  vistaVigilada(claveDeVista('mis-partidas-1390', session.user.id), ['partidasResumenJuego', 'partidasTorneos'])

  const [{ data }] = await Promise.all([
    supabase.from('tcg_archetypes').select('*').eq('activo', true),
    cargarMazosYRepeticiones(),
  ])
  catalogo = data || []

  $('partidaFecha').value = new Date().toISOString().slice(0, 10)

  for (const [clave, caja, marcador, hermano] of [
    ['mio1', 'selMio1', 'Tu mazo o su Pokémon principal…', 'mio2'],
    ['mio2', 'selMio2', 'Y el segundo (opcional)…', 'mio1'],
    ['rival1', 'selRival1', 'Su mazo o su Pokémon principal…', 'rival2'],
    ['rival2', 'selRival2', 'Y el segundo (opcional)…', 'rival1'],
    ['tmio1', 'selTorneoMio1', 'Tu mazo o su Pokémon principal…', 'tmio2'],
    ['tmio2', 'selTorneoMio2', 'Y el segundo (opcional)…', 'tmio1'],
  ]) {
    const avisar = clave.startsWith('mio') ? () => elegirSuelta?.alCambiarMano() : clave.startsWith('tmio') ? () => elegirTorneo?.alCambiarMano() : null
    // Un mazo del catálogo va en el PRIMER campo y es el mazo entero; un
    // Pokémon al lado de un mazo no lo borra: el mazo se queda en su Pokémon
    // principal y se le suma el segundo (1571, que corrige la 1461).
    const esPrimero = clave.endsWith('1')
    const alElegir = (o) => {
      const otro = selectores[hermano]
      const este = selectores[clave]
      const delOtro = otro?.valor()
      if (o?.tipo === 'arquetipo') {
        if (esPrimero) otro?.limpiar()
        else {
          otro?.poner(o)
          este?.poner(null)
        }
      } else if (o && delOtro?.valor?.startsWith('a:')) {
        const especie = especieDeArquetipo(catalogo.find((a) => `a:${a.id}` === delOtro.valor))
        if (especie && especie.nombre.toLowerCase() !== o.nombre.toLowerCase()) otro.poner(especie)
        else otro.limpiar()
      }
      avisar?.()
    }
    selectores[clave] = montarSelectorMazo($(caja), { catalogo, marcador, alElegir })
  }

  // «Tu mazo» de los dos formularios (1070): de tus mazos guardados o a mano.
  const comun = {
    mazos: () => mazosGuardados,
    deducir: deducirGuardado,
    preparar: () => cargarCartasDeMazos(mazosGuardados),
    spritesHtml: spritesDeMazoHtml,
    predet: () => predeterminado,
    conPredet: () => ajustesEnBase,
  }
  elegirSuelta = montarElegirMazo($('partidaTuMazo'), {
    ...comun,
    nombre: 'suelta',
    enlazar: () => vinculoMazo,
    mano: () => mazoDe('mio1', 'mio2'),
    ponerMano: (clave, nombre) => ponerMazoEnSelector('mio1', 'mio2', clave, nombre),
  })
  elegirTorneo = montarElegirMazo($('torneoTuMazo'), {
    ...comun,
    nombre: 'torneo',
    enlazar: () => torneoAlDia,
    mano: () => mazoDe('tmio1', 'tmio2'),
    ponerMano: (clave, nombre) => ponerMazoEnSelector('tmio1', 'tmio2', clave, nombre),
  })

  // «Otro…» abre su campo de texto; el resto lo esconde.
  $('partidaDonde').addEventListener('change', () => {
    $('partidaDondeOtroCampo').classList.toggle('hidden', $('partidaDonde').value !== '__otro')
    if ($('partidaDonde').value === '__otro') $('partidaDondeOtro').focus()
  })

  document.querySelectorAll('.partidas-tipo').forEach((b) =>
    b.addEventListener('click', () => marcarTipo(b.dataset.tipo))
  )

  const telefono = window.matchMedia?.('(max-width: 599px)')
  const colocarMandos = (vista) => {
    if (!$('partidasAcciones') || !$('partidasMandosExtra')) return
    const sitioDelBoton = telefono?.matches && $('partidasMandosMas') ? $('partidasMandosMas') : $('partidasAcciones')
    for (const v of ['torneos', 'sueltas']) {
      const barra = $(`vista-${v}`).querySelector('.partidas-barra')
      const boton = $(v === 'torneos' ? 'btnApuntarTorneo' : 'btnApuntarPartida')
      const filtrar = $(v === 'torneos' ? 'torneoFiltrar' : 'listaFiltrar')
      if (!barra || !boton || !filtrar) continue
      if (v === vista) {
        sitioDelBoton.appendChild(boton)
        $('partidasMandosExtra').appendChild(filtrar)
      } else {
        barra.prepend(filtrar)
        barra.prepend(boton)
      }
    }
  }
  // El icono de «Filtrar» (893): en el móvil el botón es solo el icono.
  for (const el of document.querySelectorAll('.partidas-filtrar [data-icono]')) el.innerHTML = ICONOS_COLECCION[el.dataset.icono]?.(16) || ''
  colocarMandos('torneos')
  telefono?.addEventListener?.('change', () => colocarMandos(document.querySelector('#partidasTabs .seg-btn[aria-pressed="true"]')?.dataset.vista || 'torneos'))
  document.querySelectorAll('#partidasTabs .seg-btn[data-vista]').forEach((btn) =>
    btn.addEventListener('click', () => {
      document.querySelectorAll('#partidasTabs .seg-btn[data-vista]').forEach((b) => b.setAttribute('aria-pressed', String(b === btn)))
      for (const v of ['resumen', 'torneos', 'sueltas', 'stats']) {
        $(`vista-${v}`).classList.toggle('active', v === btn.dataset.vista)
      }
      colocarMandos(btn.dataset.vista)
      const url = new URL(location.href)
      if (btn.dataset.vista === 'torneos') url.searchParams.delete('ver')
      else url.searchParams.set('ver', btn.dataset.vista)
      history.replaceState(null, '', url)
      // Los gráficos se miden al verse (escondidos, su caja mide 0).
      if (btn.dataset.vista === 'stats') pintarGraficos()
    })
  )
  const verPedida = new URLSearchParams(location.search).get('ver')
  const botonPedido = verPedida && document.querySelector(`#partidasTabs .seg-btn[data-vista="${CSS.escape(verPedida)}"]`)
  if (botonPedido) botonPedido.click()
  else {
    let recordada = null
    try { recordada = localStorage.getItem(CLAVE_VISTA) } catch {}
    const boton = recordada && document.querySelector(`#partidasTabs .seg-btn[data-vista="${CSS.escape(recordada)}"]`)
    if (boton && boton.dataset.vista !== 'torneos') boton.click()
    else pestaniaInicialPendiente = !boton
  }
  document.querySelectorAll('#partidasTabs .seg-btn[data-vista]').forEach((btn) => btn.addEventListener('click', () => { try { localStorage.setItem(CLAVE_VISTA, btn.dataset.vista) } catch {} }))
  // «Ver las N» del Resumen lleva a sus partidas.
  $('partidasResumenJuego')?.addEventListener('click', (e) => {
    const b = e.target.closest('[data-pr-ver]')
    if (b) document.querySelector(`#partidasTabs .seg-btn[data-vista="${CSS.escape(b.dataset.prVer)}"]`)?.click()
  })

  $('btnApuntarPartida').addEventListener('click', () => {
    if (!$('partidaForm').classList.contains('hidden') && !rondaPara) cerrarFormPartida()
    else abrirFormPartida(null)
  })
  $('btnCancelarPartida').addEventListener('click', cerrarFormPartida)
  $('btnDesdeRepeticion').addEventListener('click', () => {
    if (!$('desdeRepForm').classList.contains('hidden')) cerrarDesdeRepeticion()
    else abrirDesdeRepeticion()
  })
  $('desdeRepForm').addEventListener('change', (e) => {
    if (e.target.id === 'desdeRepSel') pintarDesdeRepeticion(e.target.value)
  })
  $('desdeRepForm').addEventListener('click', (e) => {
    if (e.target.closest('[data-cerrar-desde-rep]')) cerrarDesdeRepeticion()
    const b = e.target.closest('#btnGuardarDesdeRep')
    if (b) guardarDesdeRepeticion(b)
  })
  for (const id of ['torneoBuscar', 'torneoEstado']) {
    $(id)?.addEventListener('input', () => {
      verTodosLosTorneos = false
      pintarTorneos()
    })
  }

  $('btnGuardarPartida').addEventListener('click', guardarPartida)
  $('partidaJuegos').addEventListener('click', (e) => {
    const b = e.target.closest('[data-juego]')
    if (b) marcarJuego(b)
  })
  $('partidaFormato').addEventListener('click', (e) => {
    const b = e.target.closest('[data-formato]')
    if (!b || b.dataset.formato === formatoElegido) return
    recordarFormato(b.dataset.formato)
    // Lo marcado se conserva: el juego 1 de un Bo1 es el juego 1 del Bo3.
    ponerJuegos(b.dataset.formato, juegosElegidos)
  })

  // El formulario de torneo.
  $('torneoLogFecha').value = new Date().toISOString().slice(0, 10)
  $('btnApuntarTorneo').addEventListener('click', () => {
    if (!$('torneoLogForm').classList.contains('hidden') && !editandoTorneo) cerrarFormTorneo()
    else abrirFormTorneo(null)
  })
  $('btnCancelarTorneoLog').addEventListener('click', cerrarFormTorneo)
  $('btnGuardarTorneoLog').addEventListener('click', guardarTorneoLog)
  $('torneoLogDonde').addEventListener('change', () => {
    $('torneoLogDondeOtroCampo').classList.toggle('hidden', $('torneoLogDonde').value !== '__otro')
    if ($('torneoLogDonde').value === '__otro') $('torneoLogDondeOtro').focus()
  })
  // Los filtros (tanda 628).
  const periodos = PERIODOS.map(([v, t]) => `<option value="${v}">${escapeHtml(t)}</option>`).join('')
  $('filtroPeriodo').innerHTML = periodos
  $('listaPeriodo').innerHTML = periodos
  for (const id of ['filtroPeriodo', 'filtroFechaDesde', 'filtroFechaHasta', 'filtroResultado', 'filtroMazo', 'filtroGuardado', 'filtroRival', 'filtroOrigen']) {
    $(id).addEventListener('change', () => {
      mostrarRango('filtro')
      repintar()
    })
  }
  $('filtroLimpiar').addEventListener('click', () => {
    for (const id of ['filtroResultado', 'filtroMazo', 'filtroGuardado', 'filtroRival', 'filtroOrigen', 'filtroFechaDesde', 'filtroFechaHasta']) $(id).value = ''
    $('filtroPeriodo').value = 'siempre'
    mostrarRango('filtro')
    repintar()
  })
  const ponerFiltro = (id, valor) => {
    $(id).value = valor
    mostrarRango('filtro')
    repintar()
  }
  for (const b of document.querySelectorAll('#statsPeriodo [data-periodo]')) b.addEventListener('click', () => ponerFiltro('filtroPeriodo', b.dataset.periodo))
  $('vista-stats').addEventListener('click', (e) => {
    const mazo = e.target.closest('[data-pe-mazo]')
    const rival = e.target.closest('[data-pe-rival]')
    if (mazo) ponerFiltro('filtroMazo', $('filtroMazo').value === mazo.dataset.peMazo ? '' : mazo.dataset.peMazo)
    else if (rival) ponerFiltro('filtroRival', $('filtroRival').value === rival.dataset.peRival ? '' : rival.dataset.peRival)
    else if (e.target.closest('[data-pe-cruces]')) {
      crucesTodos = true
      repintar()
    } else if (e.target.closest('[data-pe-limpiar]')) $('filtroLimpiar').click()
  })
  for (const id of ['listaOrden', 'listaPeriodo', 'listaFechaDesde', 'listaFechaHasta', 'listaResultado']) {
    $(id).addEventListener('change', () => {
      mostrarRango('lista')
      verTodasLasSueltas = false
      repintar()
    })
  }
  $('torneoOrden').addEventListener('change', () => pintarTorneos())
  montarCartel()

  await cargar()
}

init()
