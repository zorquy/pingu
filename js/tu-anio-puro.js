// «TU 2026 EN POKEDOC» — LO PURO (tanda 1517, PINGU eligió lo recomendado de la
// propuesta «Tu 2026 en PokeDoc», que es el «Wrapped» de las cartas). De tus
// líneas, sus cartas, sus precios y la foto diaria del valor salen las cifras
// del año; de las cifras, las historias. Sin DOM ni red: lo prueba Node y lo
// pinta js/tu-anio.js. Lo que no se sabe (sin precios, sin foto) no se
// inventa: esa historia no sale.
import { rangoDeRareza } from './rareza-escala.js'
import { especiePorDex } from './pokedex-especies.js'
import { LETRA_DE_TIPO, NOMBRE_DE_LETRA } from './mi-coleccion/energias.js'
import { hoyEnEspana } from './adviento-puro.js'

export { ANIO, VENTANA, fase } from './tu-anio-fecha.js'
import { ANIO } from './tu-anio-fecha.js'

export const MESES = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre']

// El mes de una fecha en España (una carta apuntada a las 00:30 del 1 de
// enero en Madrid es de enero, aunque en UTC sea del 31).
function mesYAnio(iso) {
  if (!iso) return null
  const d = new Date(iso)
  if (Number.isNaN(d.getTime())) return null
  const h = hoyEnEspana(d)
  return { anio: h.anio, mes: h.mes - 1 }
}

const copiasDe = (l) => Number(l?.cantidad) || 1
const nombreDeCarta = (c) => c?.name_es || c?.name || ''
// «Rara o más» (la escala de rareza-escala.js: la rara es el 3).
const esRaraOMas = (c) => (rangoDeRareza(c?.rarity_en) ?? rangoDeRareza(c?.rarity) ?? 0) >= 3
const esEspecial = (c) => (rangoDeRareza(c?.rarity_en) ?? rangoDeRareza(c?.rarity) ?? 0) >= 8
const esPokemon = (c) => !c?.category || /pok/i.test(c.category)

function contarPor(lineas, clave) {
  const m = new Map()
  for (const l of lineas) {
    for (const k of [].concat(clave(l) ?? [])) {
      if (k === null || k === undefined || k === '') continue
      m.set(k, (m.get(k) || 0) + copiasDe(l))
    }
  }
  return m
}
const masAlto = (m) => [...m].sort((a, b) => b[1] - a[1] || String(a[0]).localeCompare(String(b[0])))[0] || null
const pct = (n, total) => (total ? Math.round((n / total) * 100) : 0)

// LAS SEIS FORMAS DE COLECCIONAR (la tabla de la propuesta). Cada una da una
// nota (lo que tienes / lo que pide la regla): sale la más alta, y con una
// colección pequeña, la que más se acerque.
export const FORMAS = {
  brillos: { nombre: 'Cazador de brillos', frase: 'Vas a por lo que reluce: ilustraciones especiales, holos y doradas.', icono: 'sparkles' },
  completista: { nombre: 'Completista', frase: 'Una expansión no está acabada hasta que está entera.', icono: 'checkCircle' },
  fiel: { nombre: 'Fiel a un Pokémon', frase: 'Tienes un favorito y se nota en cada sobre.', icono: 'heart' },
  japon: { nombre: 'Viajero a Japón', frase: 'Lo tuyo son las cartas japonesas: otra calidad, otro arte.', icono: 'globe' },
  epoca: { nombre: 'Coleccionista de época', frase: 'Te tiran las de antes: las de cuando empezó todo.', icono: 'clock' },
  explorador: { nombre: 'Explorador', frase: 'Un poco de cada expansión: lo tuyo es recorrerlas todas.', icono: 'compass' },
}

export function formaDeColeccionar(todas, busca) {
  const total = todas.reduce((n, l) => n + copiasDe(l), 0)
  if (!total) return null
  const conCarta = todas.map((l) => ({ l, c: busca(l) })).filter((x) => x.c)
  const copias = (f) => conCarta.filter(f).reduce((n, x) => n + copiasDe(x.l), 0)
  const raras = copias((x) => esRaraOMas(x.c))
  const especiales = conCarta.filter((x) => esEspecial(x.c)).length
  const japonesas = copias((x) => (x.l.market || 'WEST') !== 'WEST')
  const antiguas = copias((x) => {
    const f = x.c.tcg_sets?.release_date
    return f && Number(String(f).slice(0, 4)) < 2010
  })
  // Por expansión: las distintas que tienes frente a las que tiene el set.
  const porSet = new Map()
  for (const { l, c } of conCarta) {
    if (!c.set_id) continue
    const k = `${l.market || 'WEST'}|${c.set_id}`
    if (!porSet.has(k)) porSet.set(k, { set: c.tcg_sets, ids: new Set() })
    porSet.get(k).ids.add(c.id)
  }
  const sets = [...porSet.values()]
  const mejorSet = sets
    .map((s) => ({ ...s, pct: s.set?.card_count_official ? s.ids.size / s.set.card_count_official : 0 }))
    .sort((a, b) => b.pct - a.pct)[0]
  const especies = contarPor(conCarta.filter((x) => esPokemon(x.c)).map((x) => ({ ...x.l, _c: x.c })), (l) => (l._c.dex_ids || []).slice(0, 1))
  const deEspecies = [...especies.values()].reduce((a, b) => a + b, 0)
  const favorita = masAlto(especies)
  const notas = {
    brillos: raras / total / 0.5,
    completista: (mejorSet?.pct || 0) / 0.8,
    fiel: deEspecies ? (favorita?.[1] || 0) / deEspecies / 0.15 : 0,
    japon: japonesas / total / 0.33,
    epoca: antiguas / total / 0.33,
    explorador: sets.length / 20,
  }
  const [id] = Object.entries(notas).sort((a, b) => b[1] - a[1])[0]
  const rasgos = {
    brillos: [`${pct(raras, total)} % de tus cartas son raras o más`, especiales ? `${especiales} ${especiales === 1 ? 'ilustración especial o más' : 'ilustraciones especiales o más'}` : null],
    completista: mejorSet?.set ? [`${mejorSet.set.name} al ${Math.min(100, Math.round(mejorSet.pct * 100))} %`, `${sets.length} expansiones empezadas`] : [],
    fiel: favorita ? [`${favorita[1]} cartas de ${especiePorDex(favorita[0]) || 'tu favorito'}`, `el ${pct(favorita[1], deEspecies)} % de tus Pokémon`] : [],
    japon: [`${pct(japonesas, total)} % de tus cartas son japonesas`],
    epoca: [`${pct(antiguas, total)} % de tus cartas son de antes de 2010`],
    explorador: [`cartas de ${sets.length} expansiones distintas`],
  }[id].filter(Boolean)
  return { id, ...FORMAS[id], rasgos }
}

// EL AÑO. `lineas`: todas tus líneas (con `created_at`). `busca(l)`: su carta.
// `valorDe(l)`: lo que vale la línea entera hoy (o null). `historico`: la foto
// diaria del valor ([{ dia, valor }]). `valorHoy`: lo de ahora (el del Panel).
// `extra`: lo de fuera de la colección (retos, racha, foro, guías, torneos,
// logros), cada cifra o null si no se ha podido leer.
export function resumenDelAnio({ anio = ANIO, lineas = [], busca = () => null, valorDe = () => null, historico = [], valorHoy = null, extra = {} } = {}) {
  const delAnio = lineas.filter((l) => mesYAnio(l.created_at)?.anio === anio)
  const cartas = delAnio.reduce((n, l) => n + copiasDe(l), 0)
  const porMes = Array(12).fill(0)
  for (const l of delAnio) porMes[mesYAnio(l.created_at).mes] += copiasDe(l)
  const mesTop = cartas ? porMes.indexOf(Math.max(...porMes)) : null
  // La expansión que más se apuntó en ese mes, para «Tu mes: agosto, con…».
  const setDelMes = mesTop === null ? null : masAlto(contarPor(delAnio.filter((l) => mesYAnio(l.created_at).mes === mesTop), (l) => busca(l)?.tcg_sets?.name || null))?.[0] || null

  // La más cara de las que apuntaste este año (lo que vale UNA copia hoy).
  let masCara = null
  for (const l of delAnio) {
    const v = valorDe(l)
    if (!(v > 0)) continue
    const una = v / copiasDe(l)
    if (!masCara || una > masCara.precio) masCara = { carta: busca(l), linea: l, precio: Math.round(una * 100) / 100, fecha: l.created_at }
  }
  if (masCara && !masCara.carta) masCara = null

  const conCarta = delAnio.map((l) => ({ ...l, _c: busca(l) })).filter((l) => l._c)
  const pokemons = conCarta.filter((l) => esPokemon(l._c))
  const especies = contarPor(pokemons, (l) => (l._c.dex_ids || []).slice(0, 1))
  const top = masAlto(especies)
  const pokemon = top ? { dex: Number(top[0]), nombre: especiePorDex(top[0]) || '', cartas: top[1] } : null

  // La energía: cada Pokémon cuenta por su primer tipo.
  const tipos = contarPor(pokemons, (l) => {
    const t = (l._c.types || [])[0]
    return t ? LETRA_DE_TIPO[t] || null : null
  })
  const deTipo = [...tipos.values()].reduce((a, b) => a + b, 0)
  const ordenTipos = [...tipos].sort((a, b) => b[1] - a[1])
  const energia = ordenTipos.length
    ? { letra: ordenTipos[0][0], nombre: NOMBRE_DE_LETRA[ordenTipos[0][0]], pct: pct(ordenTipos[0][1], deTipo), siguientes: ordenTipos.slice(1, 4).map(([letra, n]) => ({ letra, nombre: NOMBRE_DE_LETRA[letra], pct: pct(n, deTipo) })) }
    : null

  const expTop = masAlto(contarPor(conCarta, (l) => l._c.tcg_sets?.name || null))
  const expansion = expTop ? { nombre: expTop[0], cartas: expTop[1] } : null
  const ilu = masAlto(contarPor(conCarta, (l) => l._c.illustrator || null))
  const ilustrador = ilu && ilu[1] >= 3 ? { nombre: ilu[0], cartas: ilu[1] } : null

  // El valor: la primera foto del año frente a lo de hoy. Con menos de dos
  // puntos, o empezando en cero, no se cuenta (un +∞ % no dice nada).
  const fotos = (historico || []).filter((f) => String(f.dia).startsWith(String(anio)) && Number(f.valor) > 0)
  const inicio = fotos[0] || null
  const hoy = Number(valorHoy) > 0 ? Number(valorHoy) : Number(fotos.at(-1)?.valor) || null
  const valor = inicio && hoy && fotos.length >= 2
    ? { desde: Number(inicio.valor), desdeDia: inicio.dia, hoy, pct: Math.round(((hoy - Number(inicio.valor)) / Number(inicio.valor)) * 100) }
    : null
  // El mes que más subió, por la foto del último día de cada mes.
  let mesSubida = null
  if (valor) {
    const finDeMes = new Map()
    for (const f of fotos) finDeMes.set(Number(String(f.dia).slice(5, 7)) - 1, Number(f.valor))
    let antes = Number(inicio.valor)
    let mejor = 0
    for (const [m, v] of [...finDeMes].sort((a, b) => a[0] - b[0])) {
      if (v - antes > mejor) { mejor = v - antes; mesSubida = m }
      antes = v
    }
  }

  return {
    anio, cartas, porMes, mesTop, setDelMes, masCara, pokemon, energia, expansion, ilustrador, valor, mesSubida,
    forma: formaDeColeccionar(lineas, busca),
    extra: { retos: extra.retos ?? null, mejorRacha: extra.mejorRacha ?? null, mensajes: extra.mensajes ?? null, guias: extra.guias ?? null, torneos: extra.torneos ?? null, logros: extra.logros ?? null },
  }
}

// Las cifras «de fuera» que se enseñan: solo las que no son cero ni se
// desconocen, con su icono y su rótulo.
export function cifrasDeFuera(e = {}) {
  const fila = (n, icono, uno, varios) => (Number(n) > 0 ? { n: Number(n), icono, texto: Number(n) === 1 ? uno : varios } : null)
  return [
    fila(e.retos, 'target', 'reto jugado', 'retos jugados'),
    Number(e.mejorRacha) > 0 ? { n: `${e.mejorRacha} ${Number(e.mejorRacha) === 1 ? 'día' : 'días'}`, icono: 'flame', texto: 'tu mejor racha' } : null,
    fila(e.mensajes, 'messageSquare', 'mensaje en el foro', 'mensajes en el foro'),
    fila(e.guias, 'bookOpen', 'guía leída', 'guías leídas'),
    fila(e.torneos, 'trophy', 'torneo jugado', 'torneos jugados'),
    fila(e.logros, 'medal', 'logro ganado', 'logros ganados'),
  ].filter(Boolean)
}

// LAS HISTORIAS, en orden, solo las que tienen algo que contar. Cada una dice
// su `tipo` (el molde que la pinta) y su `fondo` (la clase de color).
export function historias(r) {
  if (!r) return []
  const lista = [{ tipo: 'portada', fondo: 'oro' }]
  if (r.cartas > 0) lista.push({ tipo: 'cartas', fondo: 'azul' })
  if (r.masCara) lista.push({ tipo: 'cara', fondo: 'noche' })
  if (r.pokemon && r.pokemon.cartas >= 2) lista.push({ tipo: 'pokemon', fondo: 'fuego' })
  if (r.energia) lista.push({ tipo: 'energia', fondo: `tipo-${r.energia.letra}` })
  if (r.valor) lista.push({ tipo: 'valor', fondo: r.valor.pct >= 0 ? 'verde' : 'noche' })
  if (r.forma) lista.push({ tipo: 'forma', fondo: 'violeta' })
  // Tú frente a PokeDoc (1519): solo con las cifras de todos y algo tuyo.
  if (r.frente && !r.ajeno) lista.push({ tipo: 'frente', fondo: 'azul' })
  if (cifrasDeFuera(r.extra).length >= 2) lista.push({ tipo: 'fuera', fondo: 'morado' })
  lista.push({ tipo: 'final', fondo: 'oro' })
  return lista
}

// Lo de la última historia (y de la imagen de compartir): las cuatro cosas
// que mejor te cuentan, por este orden.
export function resumenCorto(r) {
  if (!r) return []
  // En el enlace público de otra persona (1518), «su».
  const tu = r.ajeno ? 'su' : 'tu'
  return [
    r.cartas > 0 ? [String(r.cartas), r.cartas === 1 ? 'carta añadida' : 'cartas añadidas'] : null,
    r.pokemon ? [r.pokemon.nombre, `${tu} Pokémon`] : null,
    r.energia ? [r.energia.nombre, `${tu} energía`] : null,
    r.forma ? [r.forma.nombre, `${tu} forma de coleccionar`] : null,
  ].filter(Boolean)
}

export const nombreDeMes = (m) => (m === null || m === undefined ? '' : MESES[m])
export { nombreDeCarta }

// ── Compartir (tanda 1518) ──
// Los euros, ESCONDIDOS salvo que se enciendan (PINGU eligió «escondido por
// defecto, con un interruptor»): lo que sale sin ellos no lleva ni el precio
// de la carta más cara ni el valor de la colección.
const eurosDe = (n) => `${Number(n || 0).toLocaleString('es-ES', { minimumFractionDigits: 2, maximumFractionDigits: 2 })} €`

// Lo mínimo de una carta para pintar su escaneo en otra parte (el enlace
// público): lo que lee `cadenaDeEscaneo` y su nombre. Un resumen con las
// cartas enteras pesaría diez veces más.
// En una sola cadena: la guarda de la 640 mira que cada texto que nombra
// image_scrydex nombre también image_tcggo, y con una lista de sueltas no lo ve.
const CAMPOS_CARTA = 'id set_id local_id market image_path image_tcggo image_scrydex tcg_online_code name name_es'.split(' ')
export function cartaMinima(c) {
  if (!c) return null
  const m = {}
  for (const k of CAMPOS_CARTA) if (c[k] !== undefined && c[k] !== null) m[k] = c[k]
  if (c.tcg_sets) m.tcg_sets = { id: c.tcg_sets.id, name: c.tcg_sets.name, serie_id: c.tcg_sets.serie_id, tcg_online_code: c.tcg_sets.tcg_online_code }
  return m
}

// La foto de tu año que se guarda para tu enlace público: lo de las historias
// sin lo que no hace falta, y los euros solo si los enseñas.
export function resumenPublico(r, { euros = false } = {}) {
  if (!r) return null
  return {
    anio: r.anio,
    cartas: r.cartas,
    porMes: r.porMes,
    mesTop: r.mesTop,
    setDelMes: r.setDelMes || null,
    pokemon: r.pokemon || null,
    energia: r.energia || null,
    forma: r.forma || null,
    extra: r.extra || {},
    portada: (r.portada || []).map(cartaMinima).filter(Boolean),
    masCara: r.masCara ? { carta: cartaMinima(r.masCara.carta), fecha: r.masCara.fecha, precio: euros ? r.masCara.precio : null } : null,
    valor: euros ? r.valor || null : null,
    mesSubida: euros ? r.mesSubida ?? null : null,
    euros: Boolean(euros),
  }
}

export const rutaPublica = (usuario) => `/tu-2026/${encodeURIComponent(usuario)}`

// Las filas de la imagen: lo grande y lo pequeño, por este orden.
export function filasDeImagen(r, { euros = false } = {}) {
  if (!r) return []
  const filas = resumenCorto(r).map(([grande, pequeno]) => ({ grande, pequeno }))
  if (euros && r.masCara?.precio) filas.push({ grande: eurosDe(r.masCara.precio), pequeno: 'tu carta más cara' })
  if (euros && r.valor) filas.push({ grande: `${r.valor.pct >= 0 ? '+' : '−'}${Math.abs(r.valor.pct)} %`, pequeno: `tu colección, ${eurosDe(r.valor.hoy)}` })
  return filas
}

// El texto que acompaña a la imagen (y el que se escribe en X).
export function textoDeCompartir(r, { euros = false, enlace = '' } = {}) {
  const partes = []
  if (r?.cartas > 0) partes.push(`${r.cartas} ${r.cartas === 1 ? 'carta' : 'cartas'}`)
  if (r?.pokemon) partes.push(`${r.pokemon.nombre} como mi Pokémon`)
  if (r?.energia) partes.push(`tipo ${r.energia.nombre}`)
  if (euros && r?.valor) partes.push(`${r.valor.pct >= 0 ? '+' : '−'}${Math.abs(r.valor.pct)} % de valor`)
  const forma = r?.forma ? ` Soy ${r.forma.nombre}.` : ''
  return `Mi ${r?.anio || ANIO} en PokeDoc: ${partes.join(', ') || 'mi año en cartas'}.${forma} ¿Y el tuyo? ${enlace || 'https://pokedoc.es/tu-2026'}`
}

// ── Tú frente a PokeDoc y «El 2026 de PokeDoc» (tanda 1519) ──
// `com` es la fila de `tu_anio_comunidad` que calcula la base cada noche
// (supabase-migration-1519): los cortes de cuántas cartas añadió cada
// persona, y lo que más se añadió entre todos.
const TOPES = [['top1', 1], ['top3', 3], ['top5', 5], ['top10', 10], ['top25', 25]]

// ¿En qué «top» estás? El más pequeño cuyo corte alcanzas; con menos de
// diez coleccionistas no se dice (un «top 1 %» de cinco personas miente).
export function topDe(cartas, com) {
  const c = com?.cortes
  if (!c || !(Number(cartas) > 0) || Number(com.coleccionistas) < 10) return null
  for (const [k, pct] of TOPES) if (Number(c[k]) > 0 && Number(cartas) >= Number(c[k])) return pct
  return null
}

// Lo de la comunidad, ya con nombres: el Pokémon y la energía de todos (con
// su parte), la expansión y la carta que más se añadieron y su mes.
export function elAnioDePokedoc(com) {
  if (!com || !(Number(com.cartas) > 0)) return null
  const deTipo = (com.energias || []).reduce((s, e) => s + Number(e.cartas || 0), 0)
  const energias = (com.energias || []).map((e) => ({ letra: LETRA_DE_TIPO[e.tipo] || null, cartas: Number(e.cartas) })).filter((e) => e.letra)
  const meses = Array.isArray(com.meses) ? com.meses.map(Number) : []
  const mesTop = meses.length && Math.max(...meses) > 0 ? meses.indexOf(Math.max(...meses)) : null
  return {
    anio: com.anio || ANIO,
    coleccionistas: Number(com.coleccionistas) || 0,
    cartas: Number(com.cartas) || 0,
    mediana: Number(com.cortes?.mediana) || null,
    pokemon: (com.pokemon || []).map((p) => ({ dex: Number(p.dex), nombre: especiePorDex(p.dex) || '', cartas: Number(p.cartas) })).filter((p) => p.nombre),
    energia: energias[0] ? { letra: energias[0].letra, nombre: NOMBRE_DE_LETRA[energias[0].letra], pct: deTipo ? Math.round((energias[0].cartas / deTipo) * 100) : null } : null,
    expansion: com.expansiones?.[0] ? { nombre: com.expansiones[0].nombre, cartas: Number(com.expansiones[0].cartas) } : null,
    carta: com.carta?.id ? com.carta : null,
    meses,
    mesTop,
  }
}

// Tú frente a todos: tu «top», y si tu Pokémon o tu energía son los de
// PokeDoc. Sin nada que contar, null (y esa historia no sale).
export function frenteAPokedoc(r, com) {
  const p = elAnioDePokedoc(com)
  if (!r || !p) return null
  const top = topDe(r.cartas, com)
  const mismoPokemon = Boolean(r.pokemon && p.pokemon[0] && r.pokemon.dex === p.pokemon[0].dex)
  const mismaEnergia = Boolean(r.energia && p.energia && r.energia.letra === p.energia.letra)
  if (!top && !p.pokemon[0] && !p.energia) return null
  return { top, mediana: p.mediana, coleccionistas: p.coleccionistas, pokemon: p.pokemon[0] || null, mismoPokemon, energia: p.energia, mismaEnergia }
}
