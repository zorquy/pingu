import { arquetipoDeMazo, claveDeArquetipo } from './torneos/arquetipos.js'
import { normalizarNombre } from './normalizar.js'

export function seccionDeCategoria(categoria) {
  const c = String(categoria || '').toLowerCase()
  if (/pok/.test(c)) return 'pokemon'
  if (/energ/.test(c)) return 'energy'
  return 'trainer'
}

export function listaDeMazoGuardado(cartas, filaDe) {
  const lista = { pokemon: [], trainer: [], energy: [] }
  for (const e of Array.isArray(cartas) ? cartas : []) {
    const f = filaDe(e?.id)
    if (!f?.name) continue
    lista[seccionDeCategoria(f.category)].push({ quantity: Number(e.n) || 1, name: f.name })
  }
  return lista
}

export function arquetipoDeMazoGuardado(cartas, filaDe, catalogo) {
  const lista = listaDeMazoGuardado(cartas, filaDe)
  if (!lista.pokemon.length) return null
  return arquetipoDeMazo(lista, catalogo)
}

export function claveDeNombreDeMazo(nombre, catalogo) {
  const n = normalizarNombre(nombre || '')
  if (!n) return 'sin-mazo'
  const arq = (catalogo || []).find((a) => a?.activo !== false && normalizarNombre(a.nombre || '') === n)
  return arq ? `a:${arq.id}` : `d:${n}`
}

export function resultadoDeRepeticion(rep, yo) {
  if (!yo || !rep?.ganador) return null
  return rep.ganador === yo ? 'win' : 'loss'
}

// El otro jugador de una repetición.
export function rivalDeRepeticion(rep, yo) {
  if (!rep || !yo) return null
  return rep.jugador_a === yo ? rep.jugador_b : rep.jugador_b === yo ? rep.jugador_a : null
}

// El mazo que se le vio a un jugador en la repetición.
export function mazoDeJugador(rep, jugador) {
  if (!rep || !jugador) return ''
  return (rep.jugador_a === jugador ? rep.mazo_a : rep.jugador_b === jugador ? rep.mazo_b : '') || ''
}

export function partidaDesdeRepeticion({ rep, yo, resultado, userId, catalogo = [], mazoGuardado = null, arqGuardado = null, fecha = null, donde = 'TCG Live', conVinculo = false }) {
  const rival = rivalDeRepeticion(rep, yo)
  const nombreVisto = mazoDeJugador(rep, yo)
  const nombreRival = mazoDeJugador(rep, rival)
  const mio = arqGuardado
    ? { clave: claveDeArquetipo(arqGuardado), nombre: arqGuardado.nombre }
    : { clave: claveDeNombreDeMazo(nombreVisto, catalogo), nombre: nombreVisto || 'Sin identificar' }
  const fila = {
    user_id: userId,
    mi_mazo: mio.clave,
    rival_mazo: claveDeNombreDeMazo(nombreRival, catalogo),
    mi_mazo_nombre: mio.nombre,
    rival_mazo_nombre: nombreRival || 'Sin identificar',
    resultado,
    tipo: 'normal',
    donde: donde || 'TCG Live',
    replay_id: rep.id,
  }
  if (fecha) fila.jugada_el = fecha
  if (conVinculo && mazoGuardado) fila.user_deck_id = mazoGuardado
  return fila
}

// Las repeticiones que aún no están apuntadas, la más nueva primero.
export function repeticionesSinApuntar(repeticiones, partidas) {
  const ya = new Set((partidas || []).map((p) => p.repeticion || p.replay_id).filter(Boolean))
  return (repeticiones || [])
    .filter((r) => r?.id && !ya.has(r.id))
    .sort((a, b) => String(b.created_at || '').localeCompare(String(a.created_at || '')))
}

export function opcionesDeMazosGuardados(mazos, actual = null) {
  const ops = (mazos || []).map((m) => ({ id: m.id, nombre: m.name || 'Mazo sin nombre' }))
  if (actual && !ops.some((o) => o.id === actual)) ops.push({ id: actual, nombre: 'Un mazo que ya no está en tu lista' })
  return ops
}

export function leerPuesto(textoPuesto, textoJugadores) {
  const num = (t) => {
    const x = String(t ?? '').trim()
    if (!x) return null
    return /^\d+$/.test(x) ? Number(x) : NaN
  }
  const puesto = num(textoPuesto)
  const jugadores = num(textoJugadores)
  if (Number.isNaN(puesto) || (puesto !== null && (puesto < 1 || puesto > 9999))) return { error: 'El puesto es un número: 1 si ganaste, 2 si quedaste segundo…' }
  if (Number.isNaN(jugadores) || (jugadores !== null && (jugadores < 2 || jugadores > 99999))) return { error: 'Los jugadores son un número, de 2 en adelante.' }
  if (puesto !== null && jugadores !== null && puesto > jugadores) return { error: `No puedes quedar ${puesto}.º de ${jugadores}.` }
  return { puesto, jugadores }
}
