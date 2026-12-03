import { plano } from '../constructor/nucleo.js'

export const SIN_VER = Object.freeze({ id: 'sin-ver', name: 'Unseen card', name_es: 'Carta sin ver', category: 'Sin ver' })

function cartaSuelta(nombre, tipo) {
  const category = tipo === 'pokemon' ? 'Pokemon' : tipo === 'energia' ? 'Energy' : 'Trainer'
  return { id: `suelta:${plano(nombre)}`, name: nombre, name_es: nombre, category }
}

export function mazosDeLaPosicion(vistas, cartaDe = () => null) {
  const porId = new Map()
  const idPorNombre = new Map()
  for (const v of vistas || []) {
    const carta = cartaDe(v.nombre) || cartaSuelta(v.nombre, v.tipo)
    idPorNombre.set(plano(v.nombre), carta.id)
    const ya = porId.get(carta.id)
    if (ya) ya.n += v.copias
    else porId.set(carta.id, { carta, n: v.copias })
  }
  const entradas = [...porId.values()]
  const vistas60 = entradas.reduce((k, e) => k + e.n, 0)
  if (vistas60 < 60) entradas.push({ carta: SIN_VER, n: 60 - vistas60 })
  return { entradas, idDe: (nombre) => idPorNombre.get(plano(nombre)) ?? null }
}

const esEnergiaPorNombre = (n) => /^energ[ií]a\b|\benergy$/i.test(String(n || ''))

export function gastadoEnElTurno(eventos, hasta, jugador, cartaDe = () => null) {
  const flags = { energia: false, partidario: false, estadio: false, retirada: false, atacado: false }
  let inicio = 0
  for (let k = Math.min(hasta, eventos.length) - 1; k >= 0; k--) {
    if (eventos[k].tipo === 'turno') {
      inicio = k
      break
    }
  }
  for (let k = inicio; k < Math.min(hasta, eventos.length); k++) {
    const e = eventos[k]
    if (e.jugador !== jugador || e.sub) continue
    const c = cartaDe(e.carta)
    const cat = plano(c?.category)
    if (e.tipo === 'unir' && (cat.startsWith('energ') || (!c && esEnergiaPorNombre(e.carta)))) flags.energia = true
    if (e.tipo === 'jugar' && ['supporter', 'partidario'].includes(plano(c?.trainer_type))) flags.partidario = true
    if (e.tipo === 'estadio') flags.estadio = true
    if (e.tipo === 'retirar') flags.retirada = true
    if (e.tipo === 'ataque') flags.atacado = true
  }
  return { flags, inicio }
}

export function turnosHasta(eventos, hasta) {
  const cuenta = {}
  let primero = null
  let deQuien = null
  let global = 0
  for (let k = 0; k < Math.min(hasta, eventos.length); k++) {
    const e = eventos[k]
    if (e.tipo !== 'turno') continue
    primero ??= e.jugador
    deQuien = e.jugador
    global += 1
    cuenta[e.jugador] = (cuenta[e.jugador] || 0) + 1
  }
  return deQuien ? { cuenta, primero, deQuien, global } : null
}

const PARA = new Set(['turno', 'ataque', 'ko', 'jugar', 'usar', 'unir', 'poner', 'evolucionar', 'retirar', 'estadio'])
export function premiosPendientes(eventos, desde) {
  const salida = []
  for (let k = desde; k < eventos.length && !PARA.has(eventos[k].tipo); k++) {
    if (eventos[k].tipo === 'premio' && eventos[k].n > 0) salida.push({ jugador: eventos[k].jugador, n: eventos[k].n })
  }
  return salida
}

// ¿Se puede jugar desde la foto `i`? Con la partida empezada y sin acabar.
export function sePuedeJugarDesde(lectura, fotos, i) {
  if (!lectura || !fotos?.[i] || fotos[i].fin) return false
  return Boolean(turnosHasta(lectura.eventos, i))
}

export function colocarPosicion(mesa, { lectura, fotos, i, idDe, cartaDe = () => null }) {
  const s = fotos[i]
  const orden = fotos[0].orden
  const t = turnosHasta(lectura.eventos, i)
  if (!t) throw new Error('La partida aún no ha empezado en esa jugada.')
  const { flags, inicio } = gastadoEnElTurno(lectura.eventos, i, t.deQuien, cartaDe)
  const alEmpezar = fotos[inicio + 1] || fotos[0]
  const actual = orden.indexOf(t.deQuien)
  const primero = orden.indexOf(t.primero)
  let sinVer = 0
  let estadio = null

  mesa.jugadores.forEach((partida, k) => {
    const nombre = orden[k]
    const p = s.jugadores[nombre]
    const turno = t.cuenta[nombre] || 0
    const st = partida.estadoInicial({ semilla: partida.s.semilla, vaPrimero: k === primero, estricta: partida.s.estricta, rival: null })
    partida.s = st
    st.turno = turno
    st.fase = k === actual ? 'turno' : 'espera'
    if (k === actual) Object.assign(st.flags, flags)

    // Los uids de cada carta, para irlos gastando.
    const libres = new Map()
    for (const uid of partida.uidsPropios) {
      const id = partida.carta(uid)?.id
      if (!libres.has(id)) libres.set(id, [])
      libres.get(id).push(uid)
    }
    let extra = 0
    const tomar = (nombreCarta) => {
      const id = idDe[nombre](nombreCarta)
      const lista = libres.get(id)
      if (lista?.length) return lista.shift()
      const muestra = [...partida.cartas.entries()].find(([u, c]) => partida.uidsPropios.has(u) && c?.id === id)?.[1]
      const carta = muestra || cartaDe(nombreCarta) || cartaSuelta(nombreCarta, 'entrenador')
      const uid = `${partida.prefijo}x${++extra}`
      partida.cartas.set(uid, carta)
      partida.uidsPropios.add(uid)
      return uid
    }
    const antes = alEmpezar.jugadores[nombre]
    const antesPorId = new Map([antes?.activo, ...(antes?.banca || [])].filter(Boolean).map((x) => [x.id, x]))
    const slot = (x) => {
      if (!x) return null
      const viejo = antesPorId.get(x.id)
      return {
        id: `${partida.prefijo}p${++st.seq}`,
        cartas: x.cartas.map(tomar),
        energias: x.energias.map(tomar),
        herramienta: x.herramienta ? tomar(x.herramienta) : null,
        danio: x.danio || 0,
        estados: [...(x.estados || [])],
        entroTurno: k === actual && !viejo ? turno : 0,
        evolucionoTurno: k === actual && viejo && viejo.cartas.length < x.cartas.length ? turno : -1,
      }
    }
    st.activo = slot(p.activo)
    st.banca = p.banca.map(slot)
    st.descarte = p.descarte.map(tomar)
    const conocida = p.manoConocida.slice(0, p.mano).map(tomar)
    if (s.estadio?.dueno === nombre) estadio = tomar(s.estadio.carta)
    const ocultas = [...libres.values()].flat()
    for (let a = ocultas.length - 1; a > 0; a--) {
      const b = Math.floor(partida.azar() * (a + 1))
      ;[ocultas[a], ocultas[b]] = [ocultas[b], ocultas[a]]
    }
    st.premios = ocultas.splice(0, Math.max(0, p.premios))
    st.mano = [...conocida, ...ocultas.splice(0, Math.max(0, p.mano - conocida.length))]
    st.mazo = ocultas
    st.conocimiento = { arriba: 0, abajo: 0, confirmados: {} }
    sinVer += [...st.mano, ...st.premios, ...st.mazo].filter((u) => partida.carta(u)?.id === SIN_VER.id).length
  })
  for (const partida of mesa.jugadores) partida.s.estadio = estadio

  const pendientes = premiosPendientes(lectura.eventos, i).map((x) => ({ j: orden.indexOf(x.jugador), n: x.n })).filter((x) => x.j >= 0)
  Object.assign(mesa.m, {
    fase: 'juego',
    primero,
    turnoDe: actual,
    preparando: primero,
    listos: [true, true],
    turnoGlobal: t.global,
    pendientes,
    resultado: null,
    monedaInicial: false,
  })
  mesa.historia = []
  return { turno: t.global, deQuien: t.deQuien, sinVer, pendientes: pendientes.length }
}
