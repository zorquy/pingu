
const plano = (t) => String(t || '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[’‘]/g, "'").trim()
const igual = (a, b) => plano(a) === plano(b)

let semilla = 0
const nuevoSlot = (carta) => ({ id: `s${++semilla}`, cartas: [carta], energias: [], herramienta: null, danio: 0, ko: false, estados: [] })
export const arriba = (slot) => slot?.cartas[slot.cartas.length - 1] || ''

function jugadorVacio(nombre) {
  return { nombre, activo: null, banca: [], mano: 0, manoConocida: [], mazo: 60, descarte: [], premios: 0, empieza: null }
}

export function estadoInicial(jugadores, { protagonista = null } = {}) {
  semilla = 0
  const j = {}
  for (const n of jugadores) j[n] = jugadorVacio(n)
  return { jugadores: j, orden: [...jugadores], protagonista: protagonista || jugadores[0], estadio: null, turno: 0, deQuien: null, fin: null, foco: null, linea: '' }
}

export function protagonistaDe({ jugadores, eventos }) {
  const e = eventos.find((x) => x.tipo === 'manoInicial' && x.cartas?.length)
  return e?.jugador || jugadores[0]
}

// ── Piezas ──

const enJuego = (p) => [p.activo, ...p.banca].filter(Boolean)

function buscar(p, nombre, donde = null) {
  const casa = (s) => s && igual(arriba(s), nombre)
  if (donde === 'activo' && casa(p.activo)) return p.activo
  if (donde === 'banca') {
    const b = p.banca.find(casa)
    if (b) return b
  }
  return casa(p.activo) ? p.activo : p.banca.find(casa) || null
}
const todosLosQueSeLlaman = (p, nombre) => enJuego(p).filter((s) => igual(arriba(s), nombre))
const elDeLugar = (p, nombre, lugar) => (lugar ? todosLosQueSeLlaman(p, nombre)[lugar - 1] || null : null)

function elQueCae(p, nombre, psDe) {
  const todos = todosLosQueSeLlaman(p, nombre)
  if (todos.length < 2) return todos[0] || null
  const ps = psDe?.(nombre)
  const muertos = ps ? todos.filter((x) => x.danio >= ps) : []
  const pool = muertos.length ? muertos : todos
  if (pool.includes(p.activo)) return p.activo
  return [...pool].sort((a, b) => b.danio - a.danio)[0]
}

function aQuienLeCae(p, nombre, golpeados) {
  const todos = todosLosQueSeLlaman(p, nombre)
  if (todos.length < 2) return todos[0] || null
  const libres = todos.filter((x) => !golpeados.includes(x.id))
  const pool = libres.length ? libres : todos
  return [...pool].sort((a, b) => b.danio - a.danio)[0]
}

const GIRAN = ['dormido', 'paralizado', 'confundido']
function ponerEstado(slot, estado, turno) {
  const actuales = slot.estados || []
  slot.estados = [...(GIRAN.includes(estado) ? actuales.filter((x) => !GIRAN.includes(x)) : actuales.filter((x) => x !== estado)), estado]
  if (estado === 'paralizado') slot.paralizadoEn = turno
}
function sinEstados(slot) {
  if (!slot) return
  slot.estados = []
  delete slot.paralizadoEn
}

function duenoDeContadores(s, quienPone, dice, pokemon) {
  const rival = s.orden.find((n) => n !== quienPone)
  for (const n of [rival, dice, quienPone]) if (n && s.jugadores[n] && todosLosQueSeLlaman(s.jugadores[n], pokemon).length) return n
  return dice || rival
}

const numeroDeHueco = (slot) => Number(String(slot?.id || '').replace(/\D/g, '')) || 0
function masReciente(p, nombre, golpeados = []) {
  const libres = todosLosQueSeLlaman(p, nombre).filter((x) => !golpeados.includes(x.id))
  return libres.sort((a, b) => numeroDeHueco(b) - numeroDeHueco(a))[0] || null
}

function quitarDeMano(p, carta) {
  if (p.mano <= 0) {
    p.mazo = Math.max(0, p.mazo - 1)
    return
  }
  p.mano -= 1
  const i = p.manoConocida.findIndex((c) => igual(c, carta))
  if (i >= 0) p.manoConocida.splice(i, 1)
  else if (p.manoConocida.length > p.mano) p.manoConocida.pop()
}
function aMano(p, cartas, n = cartas.length) {
  p.mano += n
  p.manoConocida.push(...cartas)
}
function quitarEstadio(s) {
  if (!s.estadio) return
  s.jugadores[s.estadio.dueno]?.descarte.push(s.estadio.carta)
  s.estadio = null
  s.estadioFuera = s.turno
}
const sobraBanca = (s, p) => p.banca.length > 5 && (!s.estadio || s.estadioFuera === s.turno)
const deLaBancaQueSeLlama = (p, nombre) => [...p.banca].reverse().find((x) => igual(arriba(x), nombre)) || null

function quitarSlot(p, slot) {
  if (p.activo === slot) p.activo = null
  else p.banca = p.banca.filter((s) => s !== slot)
}
const cartasDe = (slot) => [...slot.cartas, ...slot.energias, ...(slot.herramienta ? [slot.herramienta] : [])]

function slotQueSonEstas(p, cartas) {
  if (!cartas?.length) return null
  const clave = (l) => l.map(plano).sort().join('|')
  return enJuego(p).find((s) => clave(cartasDe(s)) === clave(cartas)) || null
}

export function aplicar(estado, e, { psDe = null } = {}) {
  const s = structuredClone(estado)
  s.linea = e.linea || ''
  s.foco = null
  const p = e.jugador ? s.jugadores[e.jugador] : null
  switch (e.tipo) {
    case 'manoInicial':
      p.mano = e.n
      p.mazo = 60 - e.n
      p.manoConocida = [...(e.cartas || [])]
      s.foco = { tipo: 'robar', jugador: e.jugador }
      break
    case 'mulligan':
      p.mano = 7
      p.manoConocida = []
      p.mazo = 53
      s.foco = { tipo: 'robar', jugador: e.jugador }
      break
    case 'mostrar':
      s.foco = { tipo: 'mostrar', jugador: e.jugador, cartas: e.cartas || [] }
      break
    case 'elige':
      s.foco = { tipo: 'elige', jugador: e.jugador, que: e.que }
      break
    case 'resumen':
      s.foco = estado.foco
      break
    case 'nombrar':
      // La carta de más por un mulligan, con su nombre: ya está contada.
      p.manoConocida.push(...(e.cartas || []))
      s.foco = { tipo: 'robar', jugador: e.jugador, cartas: e.cartas }
      break
    case 'decide':
      p.empieza = e.primero
      break
    case 'poner': {
      const slot = nuevoSlot(e.carta)
      if (e.donde === 'activo' && !p.activo) p.activo = slot
      else p.banca.push(slot)
      quitarDeMano(p, e.carta)
      s.foco = { tipo: 'entra', jugador: e.jugador, slot: slot.id }
      break
    }
    case 'turno':
      // Los premios se ponen al empezar la partida (después de los activos).
      for (const j of Object.values(s.jugadores)) {
        if (!j.premios && !j.premiosPuestos) {
          j.premios = 6
          j.premiosPuestos = true
          j.mazo = Math.max(0, j.mazo - 6)
        }
      }
      s.turno += 1
      s.deQuien = e.jugador
      s.caido = null
      s.retirado = null
      s.subio = {}
      for (const j of Object.values(s.jugadores)) {
        for (const x of enJuego(j)) {
          if (x.estados?.includes('paralizado') && x.paralizadoEn != null && s.turno >= x.paralizadoEn + 2) {
            x.estados = x.estados.filter((y) => y !== 'paralizado')
            delete x.paralizadoEn
          }
        }
      }
      s.golpeados = []
      s.estadioQuitado = null
      s.foco = { tipo: 'turno', jugador: e.jugador }
      break
    case 'finTurno':
      s.foco = { tipo: 'turno', jugador: e.jugador }
      break
    case 'robar': {
      const n = e.cartas?.length || e.n || 1
      p.mazo = Math.max(0, p.mazo - n)
      aMano(p, e.cartas || [], n)
      s.foco = { tipo: 'robar', jugador: e.jugador, cartas: e.cartas }
      break
    }
    case 'aBanca': {
      const cartas = e.cartas || []
      const n = cartas.length || e.n || 1
      p.mazo = Math.max(0, p.mazo - n)
      const ids = []
      for (let i = 0; i < n; i++) {
        const slot = nuevoSlot(cartas[i] || '?')
        if (!p.activo) p.activo = slot
        else p.banca.push(slot)
        ids.push(slot.id)
      }
      s.foco = { tipo: 'entra', jugador: e.jugador, slots: ids }
      break
    }
    case 'jugar': {
      const enMesa = buscar(p, e.carta)
      if (enMesa) {
        s.foco = { tipo: 'habilidad', jugador: e.jugador, slot: enMesa.id, carta: e.carta }
        break
      }
      if (s.estadio && igual(s.estadio.carta, e.carta)) {
        s.foco = { tipo: 'jugar', jugador: e.jugador, carta: e.carta, estadio: true }
        break
      }
      quitarDeMano(p, e.carta)
      p.descarte.push(e.carta)
      s.foco = { tipo: 'jugar', jugador: e.jugador, carta: e.carta }
      break
    }
    case 'estadio':
      if (s.estadio) {
        s.jugadores[s.estadio.dueno]?.descarte.push(s.estadio.carta)
        s.estadioQuitado = { ...s.estadio }
        s.estadioFuera = s.turno
      }
      s.estadio = { carta: e.carta, dueno: e.jugador }
      quitarDeMano(p, e.carta)
      s.foco = { tipo: 'jugar', jugador: e.jugador, carta: e.carta, estadio: true }
      break
    case 'unir': {
      const energia = /^energ|energy$/i.test(e.carta)
      const libre = !energia && enJuego(p).find((x) => igual(arriba(x), e.a) && !x.herramienta && (e.donde !== 'activo' || x === p.activo) && (e.donde !== 'banca' || x !== p.activo))
      const slot = elDeLugar(p, e.a, e.lugar) || libre || buscar(p, e.a, e.donde)
      if (!slot) break
      const deEfecto = e.sub && e.padre && e.padre.tipo !== 'ataque' && e.padre.jugador === e.jugador
      let deOtro = null
      if (e.sub && !deEfecto) deOtro = [p.activo, ...p.banca].find((x) => x && x !== slot && x.energias.some((c) => igual(c, e.carta)))
      // Si la línea dice de dónde (los registros del laboratorio), eso.
      if (e.desde === 'mazo') deOtro = null
      const enDescarte = e.desde === 'mazo' ? -1 : deEfecto || e.desde === 'descarte' ? p.descarte.findIndex((c) => igual(c, e.carta)) : -1
      if (deOtro) deOtro.energias.splice(deOtro.energias.findIndex((c) => igual(c, e.carta)), 1)
      else if (enDescarte >= 0) p.descarte.splice(enDescarte, 1)
      else if (!e.sub || (!deEfecto && p.manoConocida.some((c) => igual(c, e.carta)))) quitarDeMano(p, e.carta)
      // Si no, la trae un efecto desde el mazo (Generador Eléctrico…).
      else p.mazo = Math.max(0, p.mazo - 1)
      if (energia || slot.herramienta) slot.energias.push(e.carta)
      else slot.herramienta = e.carta
      s.foco = { tipo: 'unir', jugador: e.jugador, slot: slot.id, carta: e.carta }
      break
    }
    case 'evolucionar': {
      const slot = elDeLugar(p, e.de, e.lugar) || buscar(p, e.de, e.donde)
      if (!slot) break
      slot.cartas.push(e.a)
      sinEstados(slot)
      quitarDeMano(p, e.a)
      s.foco = { tipo: 'evoluciona', jugador: e.jugador, slot: slot.id, carta: e.a }
      break
    }
    case 'usar': {
      const slot = buscar(p, e.pokemon)
      s.foco = { tipo: 'habilidad', jugador: e.jugador, slot: slot?.id, que: e.que, carta: e.pokemon }
      break
    }
    case 'ataque': {
      const at = buscar(p, e.pokemon, 'activo')
      const q = s.jugadores[e.deQuien]
      const obj = q ? buscar(q, e.objetivo, 'activo') : null
      if (obj) obj.danio += e.danio
      s.golpeados = obj ? [obj.id] : []
      s.foco = { tipo: 'ataque', jugador: e.jugador, slot: at?.id, objetivo: obj?.id, deQuien: e.deQuien, danio: e.danio, que: e.ataque }
      break
    }
    case 'contadores': {
      const dueno = e.deQuien || duenoDeContadores(s, e.jugador, e.dice, e.pokemon)
      const q = s.jugadores[dueno]
      const golpeados = s.golpeados || []
      const reciente = e.padre?.tipo === 'activar' && q ? masReciente(q, e.pokemon, golpeados) : null
      const obj = reciente || (q ? aQuienLeCae(q, e.pokemon, golpeados) : null)
      if (obj) {
        obj.danio += e.n * 10
        s.golpeados = [...golpeados, obj.id]
      }
      s.foco = { tipo: 'danio', jugador: dueno, slot: obj?.id, danio: e.n * 10 }
      break
    }
    case 'moverContadores': {
      const otro = (n) => s.orden.find((x) => x !== n)
      const duenoDe = [e.deQuien, otro(e.deQuien)].find((n) => n && s.jugadores[n] && todosLosQueSeLlaman(s.jugadores[n], e.de).length) || e.deQuien
      const origen = s.jugadores[duenoDe] ? [...todosLosQueSeLlaman(s.jugadores[duenoDe], e.de)].sort((a, b) => b.danio - a.danio)[0] || null : null
      const duenoA = duenoDeContadores(s, e.jugador, e.dice, e.a)
      const golpeados = s.golpeados || []
      const destino = s.jugadores[duenoA] ? aQuienLeCae(s.jugadores[duenoA], e.a, golpeados) : null
      const n = e.n * 10
      if (origen) origen.danio = Math.max(0, origen.danio - n)
      if (destino) {
        destino.danio += n
        s.golpeados = [...golpeados, destino.id]
      }
      s.foco = { tipo: 'danio', jugador: duenoA, slot: destino?.id, slots: [origen?.id, destino?.id].filter(Boolean), danio: n }
      break
    }
    case 'estado': {
      const slot = buscar(p, e.pokemon, 'activo')
      if (slot) ponerEstado(slot, e.estado, s.turno)
      s.foco = slot ? { tipo: 'estado', jugador: e.jugador, slot: slot.id, estado: e.estado } : null
      break
    }
    case 'danio': {
      const golpeados = s.golpeados || []
      const obj = elDeLugar(p, e.pokemon, e.lugar) || aQuienLeCae(p, e.pokemon, golpeados)
      if (obj) {
        obj.danio += e.danio
        s.golpeados = [...golpeados, obj.id]
      }
      s.foco = { tipo: 'danio', jugador: e.jugador, slot: obj?.id, danio: e.danio }
      break
    }
    case 'curar': {
      const obj = elDeLugar(p, e.pokemon, e.lugar) || [...todosLosQueSeLlaman(p, e.pokemon)].sort((a, b) => b.danio - a.danio)[0]
      if (obj) obj.danio = Math.max(0, obj.danio - e.danio)
      s.foco = { tipo: 'curar', jugador: e.jugador, slot: obj?.id, danio: e.danio }
      break
    }
    case 'retirar': {
      const slot = p.activo
      if (slot) {
        p.activo = null
        sinEstados(slot)
        p.banca.push(slot)
        s.retirado = slot.id
      }
      s.foco = { tipo: 'retirar', jugador: e.jugador, slot: slot?.id }
      break
    }
    case 'pasaActivo': {
      const casa = (x) => igual(arriba(x), e.pokemon)
      if (p.activo && s.subio?.[e.jugador] === p.activo.id && casa(p.activo)) {
        delete s.subio[e.jugador]
        s.foco = { tipo: 'sube', jugador: e.jugador, slot: p.activo.id }
        break
      }
      const marcado = elDeLugar(p, e.pokemon, e.lugar)
      const nuevo = (marcado && marcado !== p.activo ? marcado : null) || p.banca.find((x) => casa(x) && x.id !== s.retirado) || p.banca.find(casa)
      if (!nuevo) break
      const viejo = p.activo
      p.banca = p.banca.filter((x) => x !== nuevo)
      if (viejo) {
        const ps = psDe?.(arriba(viejo))
        if (!viejo.ko && ps && viejo.danio >= ps) viejo.ko = true
        if (viejo.ko) p.descarte.push(...cartasDe(viejo))
        else {
          sinEstados(viejo)
          p.banca.push(viejo)
        }
      }
      p.activo = nuevo
      s.foco = { tipo: 'sube', jugador: e.jugador, slot: nuevo.id }
      break
    }
    case 'intercambio': {
      const marcado = elDeLugar(p, e.sube, e.lugar)
      const sube = (marcado && marcado !== p.activo ? marcado : null) || p.banca.find((x) => igual(arriba(x), e.sube))
      if (!sube) break
      const baja = p.activo
      p.banca = p.banca.filter((x) => x !== sube)
      if (baja) {
        sinEstados(baja)
        p.banca.push(baja)
      }
      p.activo = sube
      s.subio = { ...(s.subio || {}), [e.jugador]: sube.id }
      s.foco = { tipo: 'sube', jugador: e.jugador, slot: sube.id }
      break
    }
    case 'ko': {
      const slot = elDeLugar(p, e.pokemon, e.lugar) || elQueCae(p, e.pokemon, psDe)
      if (!slot) break
      slot.ko = true
      // Fuera ya: el que sube lo dirá la línea siguiente.
      quitarSlot(p, slot)
      p.descarte.push(...cartasDe(slot))
      s.caido = { jugador: e.jugador, nombre: arriba(slot), cartas: cartasDe(slot) }
      s.foco = { tipo: 'ko', jugador: e.jugador, carta: arriba(slot), cartas: cartasDe(slot) }
      break
    }
    case 'descartarTodoDe': {
      if (s.caido && s.caido.jugador === e.jugador && igual(s.caido.nombre, e.pokemon)) {
        s.caido = null
        break
      }
      const slot = (sobraBanca(s, p) && !e.cartas?.length && deLaBancaQueSeLlama(p, e.pokemon)) || buscar(p, e.pokemon)
      if (!slot) break
      if (e.cartas?.length && e.cartas.length < cartasDe(slot).length) {
        for (const c of e.cartas) {
          const i = slot.energias.findIndex((x) => igual(x, c))
          if (i >= 0) slot.energias.splice(i, 1)
          else if (slot.herramienta && igual(slot.herramienta, c)) slot.herramienta = null
          else {
            const k = slot.cartas.findIndex((x, n) => n < slot.cartas.length - 1 && igual(x, c))
            if (k < 0) continue
            slot.cartas.splice(k, 1)
          }
          p.descarte.push(c)
        }
        s.foco = { tipo: 'descarta', jugador: e.jugador, slot: slot.id }
        break
      }
      quitarSlot(p, slot)
      p.descarte.push(...cartasDe(slot))
      break
    }
    case 'premio':
      p.premios = Math.max(0, p.premios - e.n)
      aMano(p, e.cartas || [], e.n)
      p.premiosPorNombrar = e.n
      s.foco = { tipo: 'premio', jugador: e.jugador, n: e.n }
      break
    case 'llegaAMano': {
      const cartas = e.cartas || []
      if (p.premiosPorNombrar > 0) {
        p.premiosPorNombrar -= 1
        p.manoConocida.push(...cartas)
        break
      }
      for (const c of cartas.length ? cartas : ['']) {
        const i = c ? p.descarte.findIndex((x) => igual(x, c)) : -1
        if (i >= 0) p.descarte.splice(i, 1)
        else p.mazo = Math.max(0, p.mazo - 1)
      }
      aMano(p, cartas, Math.max(1, cartas.length))
      s.foco = { tipo: 'robar', jugador: e.jugador, cartas }
      break
    }
    case 'aMano': {
      const cartas = e.cartas || []
      const delDescarte = cartas.length === 1 && p.descarte.some((x) => igual(x, cartas[0]))
      const slot = delDescarte ? null : slotQueSonEstas(p, cartas)
      if (slot) {
        quitarSlot(p, slot)
        aMano(p, cartas)
        s.foco = { tipo: 'robar', jugador: e.jugador, cartas }
        break
      }
      for (const c of cartas) {
        const i = p.descarte.findIndex((x) => igual(x, c))
        if (i >= 0) p.descarte.splice(i, 1)
        else p.mazo = Math.max(0, p.mazo - 1)
      }
      if (!cartas.length) p.mazo = Math.max(0, p.mazo - (e.n || 1))
      aMano(p, cartas, cartas.length || e.n || 1)
      s.foco = { tipo: 'robar', jugador: e.jugador, cartas }
      break
    }
    case 'descartarDe': {
      if (s.caido && s.caido.jugador === e.jugador && igual(s.caido.nombre, e.pokemon) && (s.caido.cartas || []).some((c) => igual(c, e.carta))) break
      const tiene = (x) => igual(arriba(x), e.pokemon) && (x.energias.some((c) => igual(c, e.carta)) || igual(x.herramienta, e.carta))
      const marcado = elDeLugar(p, e.pokemon, e.lugar)
      const slot = (marcado && tiene(marcado) ? marcado : null) || enJuego(p).find((x) => x.id === s.retirado && tiene(x)) || enJuego(p).find(tiene)
      if (!slot) break
      const i = slot.energias.findIndex((c) => igual(c, e.carta))
      if (i >= 0) slot.energias.splice(i, 1)
      else if (slot.herramienta && igual(slot.herramienta, e.carta)) slot.herramienta = null
      else break
      p.descarte.push(e.carta)
      s.foco = { tipo: 'descarta', jugador: e.jugador, slot: slot.id }
      break
    }
    case 'descartar': {
      const q = s.estadioQuitado
      if (e.sub && q && q.dueno === e.jugador && e.cartas?.length === 1 && igual(e.cartas[0], q.carta)) {
        s.estadioQuitado = null
        s.foco = { tipo: 'descarta', jugador: e.jugador }
        break
      }
      const delEstadio = s.estadio && e.cartas?.length === 1 && igual(e.cartas[0], s.estadio.carta) && !p.manoConocida.some((c) => igual(c, s.estadio.carta))
      if (delEstadio) {
        quitarEstadio(s)
        s.foco = { tipo: 'descarta', jugador: e.jugador }
        break
      }
      if (sobraBanca(s, p)) {
        const clave = (l) => l.map(plano).sort().join('|')
        const entero = e.cartas?.length ? [...p.banca].reverse().find((x) => clave(cartasDe(x)) === clave(e.cartas)) : null
        const slot = entero || (e.cartas?.length === 1 ? deLaBancaQueSeLlama(p, e.cartas[0]) : null)
        if (slot) {
          quitarSlot(p, slot)
          p.descarte.push(...cartasDe(slot))
          s.foco = { tipo: 'descarta', jugador: e.jugador }
          break
        }
      }
      const cartas = e.cartas || []
      const n = cartas.length || e.n || 1
      for (let i = 0; i < n; i++) quitarDeMano(p, cartas[i] || '')
      p.descarte.push(...cartas)
      s.foco = { tipo: 'descarta', jugador: e.jugador }
      break
    }
    case 'descartadoSuelto': {
      if (s.estadio && igual(e.carta, s.estadio.carta)) quitarEstadio(s)
      else {
        const dueno = Object.values(s.jugadores).find((j) => sobraBanca(s, j) && deLaBancaQueSeLlama(j, e.carta))
        const slot = dueno && deLaBancaQueSeLlama(dueno, e.carta)
        if (slot) {
          quitarSlot(dueno, slot)
          dueno.descarte.push(...cartasDe(slot))
        }
      }
      s.foco = { tipo: 'descarta', jugador: s.estadio?.dueno || s.deQuien }
      break
    }
    case 'alMazo': {
      // ¿Es un Pokémon en juego volviendo al mazo con lo suyo?
      const slot = slotQueSonEstas(p, e.cartas)
      if (slot) {
        quitarSlot(p, slot)
        p.mazo += cartasDe(slot).length
        s.foco = { tipo: 'alMazo', jugador: e.jugador }
        break
      }
      const n = e.n == null ? p.mano : e.n
      for (let i = 0; i < n; i++) quitarDeMano(p, (e.cartas || [])[i] || '')
      p.mazo += n
      s.foco = { tipo: 'alMazo', jugador: e.jugador }
      break
    }
    case 'barajar':
      s.foco = { tipo: 'barajar', jugador: e.jugador }
      break
    case 'moneda':
      s.foco = { tipo: 'moneda', jugador: e.jugador, cara: e.cara }
      break
    case 'activar':
      s.foco = { tipo: 'jugar', carta: e.carta, jugador: s.deQuien }
      break
    case 'fin':
      s.fin = { ganador: e.ganador, porque: e.porque || null }
      s.foco = { tipo: 'fin', jugador: e.ganador }
      break
    default:
      break
  }
  return s
}

// Todas las fotos: la de antes de empezar y una por evento.
export function fotos(lectura, ctx = {}) {
  const protagonista = protagonistaDe(lectura)
  let s = estadoInicial(lectura.jugadores, { protagonista })
  const out = [s]
  for (const e of lectura.eventos) {
    s = aplicar(s, e, ctx)
    out.push(s)
  }
  return out
}

// Los turnos, para saltar: en qué foto empieza cada uno.
export function indiceDeTurnos(lectura) {
  const out = []
  lectura.eventos.forEach((e, i) => {
    if (e.tipo === 'turno') out.push({ foto: i + 1, jugador: e.jugador, n: out.length + 1 })
  })
  return out
}
