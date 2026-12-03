
const quitarPunto = (t) => t.replace(/[.!]+$/, '').trim()
const esc = (t) => t.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
const NUM = { una: 1, un: 1, uno: 1, a: 1, an: 1, one: 1, dos: 2, two: 2, tres: 3, three: 3 }
const num = (x) => (/^\d+$/.test(String(x)) ? Number(x) : NUM[String(x).toLowerCase()] ?? 1)

export function nombreDeCarta(t) {
  let n = String(t || '').replace(/[’‘]/g, "'").replace(/\s+/g, ' ').trim()
  n = n.replace(/^Energ[ií]a (.+?) B[aá]sica$/i, 'Energía $1')
  n = n.replace(/^Basic (.+?) Energy$/i, '$1 Energy')
  return n
}
export const esEnergia = (n) => /^energ[ií]a\b|\benergy$/i.test(String(n || ''))

export function jugadoresDe(lineas) {
  const vistos = []
  const pon = (j) => {
    if (j && !vistos.includes(j)) vistos.push(j)
  }
  for (const l of lineas) {
    let m
    if ((m = l.match(/^(\S+) ha (?:elegido|ganado|decidido|robado \d+ cartas de la mano inicial|puesto en juego a)/))) pon(m[1])
    else if ((m = l.match(/^(\S+) (?:chose|won|decided|drew \d+ cards for the opening hand|played .+ to the (?:Active Spot|Bench))/))) pon(m[1])
    else if ((m = l.match(/^Turno de (\S+)$/))) pon(m[1])
    else if ((m = l.match(/^Turn # \d+ - (\S+?)'s Turn$/))) pon(m[1])
    if (vistos.length >= 2) break
  }
  return vistos
}

// Todas las maneras de partir «carta del Pokémon» por un « del ».
export function partesPorDel(texto) {
  const t = String(texto || '')
  const fuera = []
  for (let i = t.indexOf(' del '); i > 0; i = t.indexOf(' del ', i + 1)) fuera.push({ carta: nombreDeCarta(t.slice(0, i)), pokemon: nombreDeCarta(t.slice(i + 5)) })
  return fuera
}

function koEnEspanol(linea, P) {
  const todos = [...linea.matchAll(new RegExp(`(?:^|\\s|¡)(?:El|el|al|del) (.+?) de ${P}(?=[\\s.,!]|$)`, 'g'))]
  const m = todos.at(-1)
  return m ? { tipo: 'ko', jugador: m[2], pokemon: nombreDeCarta(m[1]) } : null
}

function frases(J) {
  const P = `(${J})`
  return [
    // — Preparación —
    [new RegExp(`^${P} ha elegido (cara|cruz) para el lanzamiento de moneda inicial$`), (m) => ({ tipo: 'eleccion', jugador: m[1], lado: m[2] })],
    [new RegExp(`^${P} chose (heads|tails) for the opening coin flip$`), (m) => ({ tipo: 'eleccion', jugador: m[1], lado: m[2] === 'heads' ? 'cara' : 'cruz' })],
    [new RegExp(`^${P} ha ganado el lanzamiento de moneda$`), (m) => ({ tipo: 'ganaMoneda', jugador: m[1] })],
    [new RegExp(`^${P} won the coin toss$`), (m) => ({ tipo: 'ganaMoneda', jugador: m[1] })],
    [new RegExp(`^${P} ha decidido empezar en (primer|segundo) lugar$`), (m) => ({ tipo: 'decide', jugador: m[1], primero: m[2] === 'primer' })],
    [new RegExp(`^${P} decided to go (first|second)$`), (m) => ({ tipo: 'decide', jugador: m[1], primero: m[2] === 'first' })],
    [new RegExp(`^${P} ha robado (\\d+) cartas de la mano inicial$`), (m) => ({ tipo: 'manoInicial', jugador: m[1], n: +m[2] })],
    [new RegExp(`^${P} drew (\\d+) cards for the opening hand$`), (m) => ({ tipo: 'manoInicial', jugador: m[1], n: +m[2] })],
    [/^(\d+) cartas robadas$|^(\d+) drawn cards$/, () => ({ tipo: 'nada' })],
    [new RegExp(`^${P} (?:ha hecho|ha declarado) (?:(un|\\d+) )?mulligans?`, 'i'), (m) => ({ tipo: 'mulligan', jugador: m[1], n: num(m[2] || 1) })],
    [new RegExp(`^${P} took a mulligan`, 'i'), (m) => ({ tipo: 'mulligan', jugador: m[1] })],
    [/^Cartas mostradas por el mulligan|^Cards revealed from Mulligan/i, () => ({ tipo: 'mostrar' })],
    [new RegExp(`^${P} ha robado (una|\\d+) cartas? más porque`), (m) => ({ tipo: 'robar', jugador: m[1], n: num(m[2]), seNombraDespues: true })],
    [new RegExp(`^${P} drew (a|\\d+) (?:more |extra )?cards? because`), (m) => ({ tipo: 'robar', jugador: m[1], n: num(m[2]), seNombraDespues: true })],
    [new RegExp(`^${P} ha puesto en juego a (.+) en el Puesto Activo$`), (m) => ({ tipo: 'poner', jugador: m[1], carta: nombreDeCarta(m[2]), donde: 'activo' })],
    [new RegExp(`^${P} ha puesto en juego a (.+) en la Banca$`), (m) => ({ tipo: 'poner', jugador: m[1], carta: nombreDeCarta(m[2]), donde: 'banca' })],
    [new RegExp(`^${P} played (.+) to the Active Spot$`), (m) => ({ tipo: 'poner', jugador: m[1], carta: nombreDeCarta(m[2]), donde: 'activo' })],
    [new RegExp(`^${P} played (.+) to the Bench$`), (m) => ({ tipo: 'poner', jugador: m[1], carta: nombreDeCarta(m[2]), donde: 'banca' })],

    // — Turnos —
    [new RegExp(`^Turno(?: n\\.?º? ?(\\d+))?(?: -)? de ${P}$`), (m) => ({ tipo: 'turno', jugador: m[2] })],
    [new RegExp(`^Turn # \\d+ - ${P}'s Turn$`), (m) => ({ tipo: 'turno', jugador: m[1] })],
    [new RegExp(`^${P} ha terminado su turno$`), (m) => ({ tipo: 'finTurno', jugador: m[1] })],
    [new RegExp(`^${P} ended their turn$`), (m) => ({ tipo: 'finTurno', jugador: m[1] })],

    [new RegExp(`^${P} ha (?:cogido|tomado|robado|obtenido) (una|\\d+) cartas? de Premio`, 'i'), (m) => ({ tipo: 'premio', jugador: m[1], n: num(m[2]) })],
    [new RegExp(`^${P} took (a|\\d+) Prize cards?`), (m) => ({ tipo: 'premio', jugador: m[1], n: num(m[2]) })],
    [new RegExp(`^${P} ha robado (una|\\d+) cartas? y las? ha puesto en juego en la Banca$`), (m) => ({ tipo: 'aBanca', jugador: m[1], n: num(m[2]) })],
    [new RegExp(`^${P} drew (a|\\d+) cards? and played (?:it|them) to the Bench$`), (m) => ({ tipo: 'aBanca', jugador: m[1], n: num(m[2]) })],
    [new RegExp(`^${P} ha robado (.+) y lo ha puesto en juego en la Banca$`), (m) => ({ tipo: 'aBanca', jugador: m[1], n: 1, cartas: [nombreDeCarta(m[2])] })],
    [new RegExp(`^${P} drew (.+) and played it to the Bench$`), (m) => ({ tipo: 'aBanca', jugador: m[1], n: 1, cartas: [nombreDeCarta(m[2])] })],
    [new RegExp(`^${P} ha robado (una|\\d+) cartas?$`), (m) => ({ tipo: 'robar', jugador: m[1], n: num(m[2]) })],
    [new RegExp(`^${P} drew (a|\\d+) cards?$`), (m) => ({ tipo: 'robar', jugador: m[1], n: num(m[2]) })],
    [new RegExp(`^${P} ha robado (.+)$`), (m) => ({ tipo: 'robar', jugador: m[1], n: 1, cartas: [nombreDeCarta(m[2])] })],
    [new RegExp(`^${P} drew (.+)$`), (m) => ({ tipo: 'robar', jugador: m[1], n: 1, cartas: [nombreDeCarta(m[2])] })],

    // — Jugar cartas —
    [new RegExp(`^${P} ha puesto en juego la carta de Estadio (.+)$`), (m) => ({ tipo: 'estadio', jugador: m[1], carta: nombreDeCarta(m[2]) })],
    [new RegExp(`^${P} played (.+) to the Stadium spot$`), (m) => ({ tipo: 'estadio', jugador: m[1], carta: nombreDeCarta(m[2]) })],
    [new RegExp(`^${P} ha jugado (.+)$`), (m) => ({ tipo: 'jugar', jugador: m[1], carta: nombreDeCarta(m[2]) })],
    [new RegExp(`^${P} played (.+)$`), (m) => ({ tipo: 'jugar', jugador: m[1], carta: nombreDeCarta(m[2]) })],
    [new RegExp(`^${P} ha unido (.+?) al? (.+) (?:en la Banca|en el Puesto Activo)$`), (m, l) => ({ tipo: 'unir', jugador: m[1], carta: nombreDeCarta(m[2]), a: nombreDeCarta(m[3]), donde: /Puesto Activo$/.test(l) ? 'activo' : 'banca' })],
    [new RegExp(`^${P} attached (.+?) to (.+) (?:on the Bench|in the Active Spot)$`), (m, l) => ({ tipo: 'unir', jugador: m[1], carta: nombreDeCarta(m[2]), a: nombreDeCarta(m[3]), donde: /Active Spot$/.test(l) ? 'activo' : 'banca' })],
    [new RegExp(`^${P} ha hecho que el (.+) (del Puesto Activo|en Banca|de la Banca) evolucione a (.+)$`), (m) => ({ tipo: 'evolucionar', jugador: m[1], de: nombreDeCarta(m[2]), a: nombreDeCarta(m[4]), donde: /Activo/.test(m[3]) ? 'activo' : 'banca' })],
    [new RegExp(`^${P} evolved (.+) to (.+) (in the Active Spot|on the Bench)$`), (m) => ({ tipo: 'evolucionar', jugador: m[1], de: nombreDeCarta(m[2]), a: nombreDeCarta(m[3]), donde: /Active/.test(m[4]) ? 'activo' : 'banca' })],

    // — Pokémon —
    [new RegExp(`^El (.+) de ${P} ha infligido (\\d+) puntos? de daño usando (.+) contra el (.+) de ${P}$`), (m) => ({ tipo: 'ataque', jugador: m[2], pokemon: nombreDeCarta(m[1]), danio: +m[3], ataque: m[4], objetivo: nombreDeCarta(m[5]), deQuien: m[6] })],
    [new RegExp(`^${P}'s (.+) used (.+) on ${P}[’']s (.+) for (\\d+) damage`), (m) => ({ tipo: 'ataque', jugador: m[1], pokemon: nombreDeCarta(m[2]), ataque: m[3], deQuien: m[4], objetivo: nombreDeCarta(m[5]), danio: +m[6] })],
    [new RegExp(`^El (.+) de ${P} ha usado (.+)$`), (m) => ({ tipo: 'usar', jugador: m[2], pokemon: nombreDeCarta(m[1]), que: m[3] })],
    [new RegExp(`^${P}'s (.+) used (.+)$`), (m) => ({ tipo: 'usar', jugador: m[1], pokemon: nombreDeCarta(m[2]), que: m[3] })],
    [new RegExp(`^${P} ha retirado a (.+) a la Banca$`), (m) => ({ tipo: 'retirar', jugador: m[1], pokemon: nombreDeCarta(m[2]) })],
    [new RegExp(`^${P} retreated (.+) to the Bench$`), (m) => ({ tipo: 'retirar', jugador: m[1], pokemon: nombreDeCarta(m[2]) })],
    [new RegExp(`^El (.+) de ${P} pasa a estar en el Puesto Activo$`), (m) => ({ tipo: 'pasaActivo', jugador: m[2], pokemon: nombreDeCarta(m[1]) })],
    [new RegExp(`^${P}'s (.+) is now in the Active Spot$`), (m) => ({ tipo: 'pasaActivo', jugador: m[1], pokemon: nombreDeCarta(m[2]) })],
    [new RegExp(`^El (.+) de ${P} se ha intercambiado con el (.+) de ${P} y pasa a ser el Pokémon Activo$`), (m) => ({ tipo: 'intercambio', jugador: m[2], sube: nombreDeCarta(m[1]), baja: nombreDeCarta(m[3]) })],
    [new RegExp(`^${P}'s (.+) was switched with ${P}'s (.+) to become the Active Pokémon$`), (m) => ({ tipo: 'intercambio', jugador: m[1], sube: nombreDeCarta(m[2]), baja: nombreDeCarta(m[4]) })],
    [new RegExp(`fuera de combate|noquead|debilitad`, 'i'), (m, l) => koEnEspanol(l, P)],
    [new RegExp(`^${P}'s (.+) was Knocked Out`), (m) => ({ tipo: 'ko', jugador: m[1], pokemon: nombreDeCarta(m[2]) })],
    [new RegExp(`^${P} ha puesto (\\d+|un|una) contador(?:es)? de daño (?:en|a) el (.+) de ${P}$`), (m) => ({ tipo: 'contadores', jugador: m[1], n: num(m[2]), pokemon: nombreDeCarta(m[3]), deQuien: m[4] })],
    [new RegExp(`^${P} put (\\d+|a) damage counters? on ${P}'s (.+)$`), (m) => ({ tipo: 'contadores', jugador: m[1], n: num(m[2]), deQuien: m[3], pokemon: nombreDeCarta(m[4]) })],
    [new RegExp(`^El (.+) de ${P} ha recibido (\\d+|un|una) contador(?:es)? de daño de ${P}$`), (m) => ({ tipo: 'contadores', jugador: m[4], n: num(m[3]), pokemon: nombreDeCarta(m[1]), dice: m[2] })],
    [new RegExp(`^El (.+) de ${P} ha recibido (\\d+) puntos? de daño$`), (m) => ({ tipo: 'danio', jugador: m[2], pokemon: nombreDeCarta(m[1]), danio: +m[3] })],
    [new RegExp(`^El (.+) de ${P} se ha curado (\\d+) puntos? de daño$`), (m) => ({ tipo: 'curar', jugador: m[2], pokemon: nombreDeCarta(m[1]), danio: +m[3] })],
    [new RegExp(`^Se (?:ha|han) curado (\\d+) puntos? de daño al? (.+) de ${P}$`), (m) => ({ tipo: 'curar', jugador: m[3], pokemon: nombreDeCarta(m[2]), danio: +m[1] })],
    [new RegExp(`^${P} ha movido (un|una|\\d+) contador(?:es)? de daño del (.+) de ${P} al? (.+) de ${P}$`), (m) => ({ tipo: 'moverContadores', jugador: m[1], n: num(m[2]), de: nombreDeCarta(m[3]), deQuien: m[4], a: nombreDeCarta(m[5]), dice: m[6] })],
    [new RegExp(`^Se (?:ha|han) colocado (un|una|\\d+) contador(?:es)? de daño en el (.+) de ${P}(?: por .*)?$`), (m) => ({ tipo: 'contadores', jugador: m[3], n: num(m[1]), pokemon: nombreDeCarta(m[2]), deQuien: m[3] })],
    [new RegExp(`^El (.+) de ${P} pasa a estar (Confundid[oa]|Envenenad[oa]|Dormid[oa]|Paralizad[oa]|Quemad[oa])$`, 'i'), (m) => ({ tipo: 'estado', jugador: m[2], pokemon: nombreDeCarta(m[1]), estado: m[3].toLowerCase().replace(/a$/, 'o') })],
    [/^Se ha evitado el daño infligido a (.+)$/, (m) => ({ tipo: 'evitado', pokemon: nombreDeCarta(m[1]) })],
    // La cabecera del chequeo entre turnos (913).
    [/^Chequeo Pok[eé]mon$|^Pok[eé]mon Checkup$/i, () => ({ tipo: 'chequeo' })],

    // — Energía y cartas que se van —
    [/^Se ha activado (.+)$/, (m) => ({ tipo: 'activar', carta: nombreDeCarta(m[1]) })],
    [new RegExp(`^Se ha descartado (.+) del (.+) de ${P}$`), (m) => ({ tipo: 'descartarDe', jugador: m[3], carta: nombreDeCarta(m[1]), pokemon: nombreDeCarta(m[2]), partes: partesPorDel(`${m[1]} del ${m[2]}`) })],
    [new RegExp(`^(.+) was discarded from ${P}'s (.+)$`), (m) => ({ tipo: 'descartarDe', jugador: m[2], carta: nombreDeCarta(m[1]), pokemon: nombreDeCarta(m[3]) })],
    [/^Se ha descartado (.+)$/, (m) => ({ tipo: 'descartadoSuelto', carta: nombreDeCarta(m[1]) })],
    [/^(.+) was discarded$/, (m) => ({ tipo: 'descartadoSuelto', carta: nombreDeCarta(m[1]) })],
    [new RegExp(`^(?:A card|Una carta) (?:was added to|se ha añadido a la mano de) ${P}(?:'s hand)?$`), (m) => ({ tipo: 'llegaAMano', jugador: m[1] })],
    [new RegExp(`^(.+) was added to ${P}'s hand$`), (m) => ({ tipo: 'llegaAMano', jugador: m[2], cartas: [nombreDeCarta(m[1])] })],
    [new RegExp(`^(?:Se ha añadido )?(.+?) (?:se )?(?:ha añadido|ha pasado) a la mano de ${P}$`), (m) => ({ tipo: 'llegaAMano', jugador: m[2], cartas: [nombreDeCarta(m[1])] })],
    [new RegExp(`^Se ha añadido (.+) a la mano de ${P}$`), (m) => ({ tipo: 'llegaAMano', jugador: m[2], cartas: /^una carta$/i.test(m[1].trim()) ? [] : [nombreDeCarta(m[1])] })],
    [new RegExp(`^${P} ha movido (\\d+) cartas? de ${P} a su mano$`), (m) => ({ tipo: 'aMano', jugador: m[3], n: num(m[2]) })],
    [new RegExp(`^${P} ha movido (.+) de ${P} a su mano$`), (m) => ({ tipo: 'aMano', jugador: m[3], n: 1, cartas: [nombreDeCarta(m[2])] })],
    [new RegExp(`^${P} put (\\d+|a) cards? on the (?:bottom|top) of their deck$`), (m) => ({ tipo: 'alMazo', jugador: m[1], n: num(m[2]) })],
    [new RegExp(`^${P} put (.+) on (?:the )?(?:top|bottom) of their deck$`), (m) => ({ tipo: 'alMazo', jugador: m[1], n: 1, cartas: [nombreDeCarta(m[2])] })],
    [new RegExp(`^${P} ha puesto (una|\\d+) cartas? (?:en el fondo|debajo|encima|en la parte (?:inferior|superior)) de su baraja$`), (m) => ({ tipo: 'alMazo', jugador: m[1], n: num(m[2]) })],
    [new RegExp(`^${P} ha puesto (.+) en la parte (?:inferior|superior) de su baraja$`), (m) => ({ tipo: 'alMazo', jugador: m[1], n: 1, cartas: [nombreDeCarta(m[2])] })],
    [/^(.+) was activated$/, (m) => ({ tipo: 'activar', carta: nombreDeCarta(m[1]) })],
    [new RegExp(`^${P} chose (.+)$`), () => ({ tipo: 'nada' })],
    [new RegExp(`^${P} ha elegido (.+)$`), (m) => ({ tipo: 'elige', jugador: m[1], que: m[2] })],
    [/^Resumen del daño:?$|^Damage breakdown:?$/i, () => ({ tipo: 'resumen' })],
    [new RegExp(`^Se han descartado (\\d+) cartas del (.+) de ${P}$`), (m) => ({ tipo: 'descartarTodoDe', jugador: m[3], pokemon: nombreDeCarta(m[2]) })],
    [new RegExp(`^(\\d+) cards were discarded from ${P}'s (.+)$`), (m) => ({ tipo: 'descartarTodoDe', jugador: m[2], pokemon: nombreDeCarta(m[3]) })],
    [new RegExp(`^${P} ha descartado (una|\\d+) cartas?$`), (m) => ({ tipo: 'descartar', jugador: m[1], n: num(m[2]) })],
    [new RegExp(`^${P} discarded (a|\\d+) cards?$`), (m) => ({ tipo: 'descartar', jugador: m[1], n: num(m[2]) })],
    [new RegExp(`^${P} ha descartado (.+)$`), (m) => ({ tipo: 'descartar', jugador: m[1], n: 1, cartas: [nombreDeCarta(m[2])] })],
    [new RegExp(`^${P} discarded (.+)$`), (m) => ({ tipo: 'descartar', jugador: m[1], n: 1, cartas: [nombreDeCarta(m[2])] })],
    [new RegExp(`^${P} ha puesto (una|\\d+) cartas? en su baraja y ha barajado todas las cartas$`), (m) => ({ tipo: 'alMazo', jugador: m[1], n: num(m[2]) })],
    [new RegExp(`^${P} ha puesto (.+) en su baraja y ha barajado todas las cartas$`), (m) => ({ tipo: 'alMazo', jugador: m[1], n: 1, cartas: [nombreDeCarta(m[2])] })],
    [new RegExp(`^${P} shuffled (\\d+|a) cards? into their deck$`), (m) => ({ tipo: 'alMazo', jugador: m[1], n: num(m[2]) })],
    [new RegExp(`^${P} ha barajado su mano (?:en|con) su baraja`), (m) => ({ tipo: 'alMazo', jugador: m[1], n: null })],
    [new RegExp(`^${P} shuffled their hand into their deck`), (m) => ({ tipo: 'alMazo', jugador: m[1], n: null })],
    [new RegExp(`^${P} ha barajado su mano$`), (m) => ({ tipo: 'barajar', jugador: m[1] })],
    [new RegExp(`^${P} ha barajado (?:las cartas de su mano|sus cartas)$`), (m) => ({ tipo: 'barajar', jugador: m[1] })],
    [new RegExp(`^${P} shuffled their hand$`), (m) => ({ tipo: 'barajar', jugador: m[1] })],
    [new RegExp(`^${P} moved ${P}'s (\\d+) cards? to their deck$`), (m) => ({ tipo: 'alMazo', jugador: m[2], n: num(m[3]) })],
    [new RegExp(`^${P} ha movido (\\d+) cartas? de ${P} a su baraja$`), (m) => ({ tipo: 'alMazo', jugador: m[3], n: num(m[2]) })],
    [new RegExp(`^${P} ha barajado su baraja$`), (m) => ({ tipo: 'barajar', jugador: m[1] })],
    [new RegExp(`^${P} shuffled their deck$`), (m) => ({ tipo: 'barajar', jugador: m[1] })],
    [new RegExp(`^${P} ha lanzado una moneda y ha salido (cara|cruz)$`), (m) => ({ tipo: 'moneda', jugador: m[1], cara: m[2] === 'cara' })],
    [new RegExp(`^${P} flipped a coin and it landed on (heads|tails)$`), (m) => ({ tipo: 'moneda', jugador: m[1], cara: m[2] === 'heads' })],

    // — El final —
    [new RegExp(`^El rival se ha rendido\\.? ${P} ha ganado$`), (m) => ({ tipo: 'fin', ganador: m[1], porque: 'rendicion' })],
    [new RegExp(`^Todas las cartas de Premio (?:cogidas|tomadas)\\.? ${P} ha ganado$`), (m) => ({ tipo: 'fin', ganador: m[1], porque: 'premios' })],
    [new RegExp(`^All Prize cards taken\\.? ${P} wins$`), (m) => ({ tipo: 'fin', ganador: m[1], porque: 'premios' })],
    [new RegExp(`^${P} ha ganado`), (m) => ({ tipo: 'fin', ganador: m[1] })],
    [new RegExp(`^(?:Opponent conceded|.*conceded)\\.? ${P} wins`), (m) => ({ tipo: 'fin', ganador: m[1], porque: 'rendicion' })],
    [new RegExp(`${P} wins$`), (m) => ({ tipo: 'fin', ganador: m[1] })],
    [new RegExp(`\\. ${P} ha ganado(?: la partida)?$`), (m) => ({ tipo: 'fin', ganador: m[1] })],
  ]
}

// Leer el registro entero. Devuelve { jugadores, eventos, sinLeer }.
export function leerRegistro(texto) {
  const crudas = String(texto || '').replace(/\r/g, '').split('\n')
  const limpias = crudas.map((l) => l.replace(/ /g, ' ').trimEnd())
  const jugadores = jugadoresDe(limpias.map((l) => quitarPunto(l.trim())))
  if (jugadores.length < 2) return { jugadores, eventos: [], sinLeer: [], error: 'No encuentro a los dos jugadores: ¿es el registro de una partida de JCC Pokémon Live?' }
  const tabla = frases(jugadores.map(esc).join('|'))
  const eventos = []
  const sinLeer = []
  let ultimo = null
  let padre = null
  for (const [fila, cruda] of limpias.entries()) {
    const t = cruda.trim()
    if (!t) continue
    const pista = t.match(/^◦\s*(?:lugar\s+(\d+)|(de la baraja|del descarte))$/)
    if (pista) {
      if (ultimo && pista[1]) ultimo.lugar = Number(pista[1])
      if (ultimo && pista[2]) ultimo.desde = pista[2] === 'de la baraja' ? 'mazo' : 'descarte'
      continue
    }
    // «   • Erin, Dunsparce, …»: la lista de cartas de la línea de antes.
    if (/^[•·]/.test(t)) {
      if (ultimo?.tipo === 'resumen') {
        ultimo.linea += `${ultimo.linea.endsWith(':') ? ' ' : ' · '}${t.replace(/^[•·]\s*/, '')}`
        continue
      }
      const cartas = t.replace(/^[•·]\s*/, '').split(/,\s*/).map(nombreDeCarta).filter(Boolean)
      if (ultimo) ultimo.cartas = [...(ultimo.cartasLista ? ultimo.cartas || [] : []), ...cartas]
      if (ultimo) ultimo.cartasLista = true
      continue
    }
    const sub = /^-\s/.test(t)
    const frase = quitarPunto(t.replace(/^-\s*/, ''))
    if (/^Preparaci[oó]n$|^Setup$/i.test(frase)) continue
    let ev = null
    for (const intento of [frase, frase.split(/\.\s+/)[0]]) {
      for (const [re, hacer] of tabla) {
        const m = intento.match(re)
        if (m) {
          ev = hacer(m, intento)
          break
        }
      }
      if (ev) break
    }
    if (!ev) {
      ev = { tipo: 'texto' }
      sinLeer.push(t)
    }
    if (ev.tipo === 'nada') continue
    ev.linea = t.replace(/^-\s*/, '')
    ev.fila = fila
    ev.sub = sub
    if (sub && padre) ev.padre = { tipo: padre.tipo, jugador: padre.jugador || null, carta: padre.carta || padre.que || null }
    if (sub && ev.tipo === 'robar' && ultimo?.seNombraDespues && ultimo.jugador === ev.jugador && (ev.cartas?.length || ev.n === ultimo.n)) {
      ev.tipo = 'nombrar'
      ultimo.seNombraDespues = false
    }
    if (ev.tipo === 'mostrar' && padre?.tipo === 'mulligan') ev.jugador = padre.jugador
    if (!sub) padre = ev
    eventos.push(ev)
    ultimo = ev
  }
  for (const e of eventos) {
    delete e.cartasLista
    delete e.seNombraDespues
  }
  elegirPartes(eventos)
  return { jugadores, eventos, sinLeer }
}

const plana = (t) => String(t || '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').trim()
export function elegirPartes(eventos) {
  const pokemon = new Map()
  const unidas = new Map()
  const pon = (mapa, jugador, nombre) => {
    if (!jugador || !nombre) return
    if (!mapa.has(jugador)) mapa.set(jugador, new Set())
    mapa.get(jugador).add(plana(nombre))
  }
  for (const e of eventos) {
    const j = e.jugador
    if (e.tipo === 'poner') pon(pokemon, j, e.carta)
    if (e.tipo === 'aBanca') for (const c of e.cartas || []) pon(pokemon, j, c)
    if (e.tipo === 'evolucionar') {
      pon(pokemon, j, e.de)
      pon(pokemon, j, e.a)
    }
    if (e.tipo === 'unir') {
      pon(pokemon, j, e.a)
      pon(unidas, j, e.carta)
    }
    if (['pasaActivo', 'retirar', 'usar', 'ko'].includes(e.tipo)) pon(pokemon, j, e.pokemon)
    if (e.tipo === 'ataque') {
      pon(pokemon, j, e.pokemon)
      pon(pokemon, e.deQuien, e.objetivo)
    }
  }
  for (const e of eventos) {
    if (!e.partes || e.partes.length < 2) {
      delete e.partes
      continue
    }
    const suyos = pokemon.get(e.jugador) || new Set()
    const suyas = unidas.get(e.jugador) || new Set()
    const nota = (p) => (suyos.has(plana(p.pokemon)) ? 2 : 0) + (suyas.has(plana(p.carta)) ? 1 : 0)
    let mejor = null
    for (const p of e.partes) if (nota(p) > (mejor ? nota(mejor) : 0)) mejor = p
    if (mejor) {
      e.carta = mejor.carta
      e.pokemon = mejor.pokemon
    }
    delete e.partes
  }
  return eventos
}
