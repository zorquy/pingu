// La Pokédex de «Mi colección» (tanda 381).
//
// PINGU, sobre la app de TCGdex: «me gustaría hacer algo como lo que
// tienen ellos incrustado en Pokédex». Es lo que convierte un listado de
// cartas en una colección: **la gente no colecciona sets, colecciona
// Pokémon.** Entras en Pikachu y ves sus 300 cartas, de todas las
// colecciones, con cuáles tienes.
//
// ── QUÉ SE PREGUNTA Y QUÉ NO ──
//
// Lo que TIENES no se consulta: la página ya lleva tu colección en
// memoria, y de qué Pokémon es cada carta sale de su NOMBRE con
// `especiesDeCarta`. O sea que la rejilla de las 1.025 especies con tu
// progreso se pinta **sin una sola consulta**.
//
// Lo que sí se pregunta es cuántas hay EN EL CATÁLOGO de cada una
// (`pokedex_resumen`, una vez por visita) y, al abrir una especie, sus
// cartas. Y las dos degradan: sin la migración puesta la pestaña enseña
// lo tuyo y dice qué falta, en vez de salir vacía.
//
// Este módulo entra por `import()` y no se carga hasta que abres la
// pestaña: se trae `sprites-pokemon.js`, que son los 1.025 nombres.
import { escapeHtml } from '../html.js'
import { bandaSeccionHtml } from '../banda-seccion.js'
import { chapaDeVersionHtml } from './iconos-version.js'
import { dibujoDeOpcion, filaDeOpcionHtml, EN_FILAS } from './iconos-filtro.js'
import { rangoDeRareza } from '../rareza-escala.js'
import { migasHtml } from './migas.js'
import { diapoHtml, tiraHtml } from './diapos.js'
import { rutaDeCarta } from '../carta-ruta.js'
import { cadenaDeEscaneo, atributosDeEscaneo } from '../escaneo-carta.js'
import { especiesPorNombres, especiePorDex, POKEMON_POR_DEX } from '../pokedex-especies.js'
import { urlDeSprite, atributosDeRespaldo } from '../torneos/sprites-pokemon.js'
import { nombreDeSet, nombreDeCarta } from '../catalogo-series.js'
// Un reexport no es un import (624): se importa para usarlo aquí.
import { LETRA_DE_TIPO, NOMBRE_DE_LETRA, simboloDeTipoHtml } from './energias.js'
import { claveEnLaHoja, tituloEnLaHoja } from './hoja-filtros.js'
import { tipoDeEspecie } from '../tipos-de-especie.js'

const nombreDe = (c) => nombreDeCarta(c) || 'Carta'

// ── Lo que tienes, por especie ──
//
// De tus líneas y del mapa de cartas que la página ya tiene. Cuenta
// cartas DISTINTAS y no copias: una Pokédex se llena por Pokémon, y
// tres Charizards iguales son un Charizard.
//
// Una carta puede caer en DOS especies (las TAG TEAM), y entonces cuenta
// en las dos: si tienes «Pikachu & Zekrom-GX», tienes un Pikachu y
// tienes un Zekrom. Eso no es contar de más — es lo que la carta enseña.
// De qué Pokémon es una carta: PRIMERO lo que diga la columna, y si no
// la trae, el nombre (tanda 483).
//
// El orden importa y antes era al revés — solo el nombre. El motivo
// escrito era bueno: mientras `dex_ids` se rellena, las cartas que tienes
// no la traen todavía y son justo las que no pueden faltar en la pantalla.
// Pero deducir la especie de un nombre solo funciona si el nombre está en
// nuestro alfabeto, y 「フシギダネ」 no casa con ninguna lista: PINGU se fue a
// la Pokédex japonesa con 13.006 cartas importadas y la encontró VACÍA.
//
// Así que las dos, en este orden. La columna es la buena —es un número
// nacional y no depende del idioma— y el nombre se queda de respaldo para
// las occidentales que aún no la tengan.
export function especiesDeLaCarta(carta) {
  const dex = (carta?.dex_ids || []).map(Number).filter((n) => Number.isInteger(n) && n > 0)
  // Y el inglés al final (882): el de las japonesas de TCGGO.
  return dex.length ? dex : especiesPorNombres(carta?.name, carta?.name_es, carta?.name_en)
}

export function loMioPorEspecie(lineas, cartas) {
  const porDex = new Map()
  const vistas = new Set()
  for (const l of lineas || []) {
    if (vistas.has(l.card_id)) continue
    vistas.add(l.card_id)
    const carta = cartas.get(l.card_id)
    if (!carta) continue
    for (const dex of especiesDeLaCarta(carta)) {
      porDex.set(dex, (porDex.get(dex) || 0) + 1)
    }
  }
  return porDex
}

// ¿Esta carta es de esta especie? Misma regla: la columna manda y el
// nombre es el respaldo.
export function esDeLaEspecie(carta, dex) {
  return especiesDeLaCarta(carta).includes(Number(dex))
}

// ── El tipo de cada especie (711, C3 y V1) ──
//
// PINGU eligió la Pokédex con color: cada Pokémon que tienes, teñido con
// su tipo, su símbolo de energía y cuántas cartas tienes; los que faltan,
// en silueta. No hay una tabla de tipos por especie y no hace falta: el
// tipo de TCG sale de TUS cartas de ese Pokémon (la columna `types`, que
// se guarda canónica en inglés —334—, con el español de respaldo por si
// una fila vieja lo trae traducido). Si tienes un Charizard de Fuego y
// otro de Dragón, manda el que más se repite; a la par, el primero que
// llegó. Y solo los ocho tipos que tienen símbolo: el color nunca va solo,
// así que Dragón, Hada e Incoloro se quedan con la ficha neutra.
// El mapa vive en `./energias.js` desde la 714 (los chips de filtro lo
// necesitan también); se reexporta para quien lo pida desde aquí.
export { LETRA_DE_TIPO, NOMBRE_DE_LETRA }

export function tiposPorEspecie(lineas, cartas) {
  const cuentas = new Map()
  const vistas = new Set()
  for (const l of lineas || []) {
    if (vistas.has(l.card_id)) continue
    vistas.add(l.card_id)
    const carta = cartas.get(l.card_id)
    const letra = LETRA_DE_TIPO[(carta?.types || [])[0]]
    if (!letra) continue
    for (const dex of especiesDeLaCarta(carta)) {
      if (!cuentas.has(dex)) cuentas.set(dex, new Map())
      const c = cuentas.get(dex)
      c.set(letra, (c.get(letra) || 0) + 1)
    }
  }
  const tipos = new Map()
  for (const [dex, c] of cuentas) {
    let mejor = null
    for (const [letra, n] of c) if (!mejor || n > mejor[1]) mejor = [letra, n]
    tipos.set(dex, mejor[0])
  }
  return tipos
}

// ── Las filas de la rejilla ──
//
// `total` es null cuando no se sabe (sin migración, o una especie de la
// que el catálogo todavía no ha contado nada). `null` y `0` son cosas
// distintas y la pantalla dice cuál es — la lección de la 319.
// `mostrar` (1370): 'todos', 'tengo' o 'faltan' (los que no tienes de ningún
// modo); `soloMios` es el nombre de antes y sigue valiendo. `tiposPuestos`,
// las letras del filtro por tipo (vacío = todos).
export function filasDePokedex({ mio, totales, soloMios = false, mostrar = soloMios ? 'tengo' : 'todos', texto = '', tipos = new Map(), tiposPuestos = null }) {
  const busca = String(texto || '').trim().toLowerCase()
  const filas = []
  for (let dex = 1; dex <= POKEMON_POR_DEX.length; dex++) {
    const tengo = mio.get(dex) || 0
    if (mostrar === 'tengo' && !tengo) continue
    if (mostrar === 'faltan' && tengo) continue
    const nombre = POKEMON_POR_DEX[dex - 1]
    if (busca && !nombre.toLowerCase().includes(busca) && String(dex) !== busca) continue
    // El tipo de TUS cartas manda; si no lo traen, el de la especie (748):
    // si no, un Pokémon tuyo salía sin color solo porque sus cartas aún no
    // tienen la columna rellena. `tipoDe` es el de la especie, también para
    // los que faltan, que llevan su símbolo en gris.
    const tipoDe = tipoDeEspecie(dex)
    const tipo = tengo ? tipos.get(dex) || tipoDe : null
    if (tiposPuestos?.size && !tiposPuestos.has(tipo || tipoDe)) continue
    filas.push({ dex, nombre, tengo, total: totales.has(dex) ? totales.get(dex) : null, tipo, tipoDe })
  }
  return filas
}

// La barra va con `--ancho`, que es la variable que lee `.mc-barra i` en
// la hoja y la que escriben las otras cuatro barras de esta página. Con
// `--i` se pinta SIEMPRE al 0 % y no da ningún error: se lee como
// «todavía no tengo ninguna» en los 1.025. Lo vigila test-tanda-382,
// que barre TODAS las barras del sitio y no solo esta.
//
// (Y el comentario va AQUÍ y no dentro del HTML de abajo: un comentario
// con acentos graves METIDO EN UNA PLANTILLA la termina, y el fichero
// deja de parsear. Es la segunda vez esta semana.)
function filaHtml(f) {
  const sprite = urlDeSprite(f.dex)
  const pct = f.total ? Math.min(100, Math.round((f.tengo / f.total) * 100)) : 0
  const completo = f.total && f.tengo >= f.total
  // Como en su maqueta (748): «#001», el sprite, el nombre y cuántas cartas
  // tienes —«1 de 3» si se sabe cuántas hay, que es lo que se persigue al
  // completar una especie (381); la maqueta decía «3 cartas» a secas—; los que faltan, en silueta, con «???» y «te falta» —el nombre
  // sigue en la etiqueta, para quien no lo ve y para el que pasa el ratón—.
  const simbolo = f.tipo || f.tipoDe
  const nombreDeTipo = simbolo ? NOMBRE_DE_LETRA[simbolo] : ''
  const hay = f.total ? `; hay ${f.total}` : ''
  const etiqueta = `${f.nombre}, número ${f.dex}${f.tengo ? `, tienes ${f.tengo} ${f.tengo === 1 ? 'carta' : 'cartas'}` : ', te falta'}${hay}`
  return `
    <button type="button" class="pdx-especie${f.tengo ? ' tengo' : ''}${completo ? ' completo' : ''}${f.tipo ? ` tipo-${f.tipo}` : ''}" data-dex="${f.dex}" aria-label="${escapeHtml(etiqueta)}" title="${escapeHtml(f.nombre)}">
      ${simbolo && nombreDeTipo ? `<img class="pdx-energia" src="/assets/energias-redondas/${simbolo}.svg" alt="" title="${escapeHtml(nombreDeTipo)}" width="16" height="16" />` : ''}
      <span class="pdx-num">#${String(f.dex).padStart(3, '0')}</span>
      <span class="pdx-sprite">${
        sprite ? `<img src="${escapeHtml(sprite)}" alt="" width="68" height="56" loading="lazy" decoding="async"${atributosDeRespaldo(sprite)} />` : ''
      }</span>
      <span class="pdx-nombre">${f.tengo ? escapeHtml(f.nombre) : `<span class="pdx-nombre-oculto">???</span><span class="pdx-nombre-sombra">${escapeHtml(f.nombre)}</span>`}</span>
      <span class="pdx-cuenta">${!f.tengo ? 'te falta' : f.total ? `${f.tengo} de ${f.total}` : `${f.tengo} ${f.tengo === 1 ? 'carta' : 'cartas'}`}</span>
      ${f.total && f.tengo ? `<span class="mc-barra" role="presentation"><i style="--ancho:${pct}%"></i></span>` : ''}
    </button>`
}

// ── Por generaciones (tanda 414) ──
//
// Mil veinticinco casillas seguidas no son una lista, son un muro: no hay
// forma de saber por dónde vas ni de llegar a «los de Hoenn» sin
// desplazarse a ojo. En la app de Dex están agrupados por generación y
// con su cuenta al lado, y eso es lo que convierte el muro en un índice.
//
// **La última no tiene final.** Las ocho primeras son rangos cerrados que
// no van a cambiar nunca, pero la novena sí: el día que salga la décima,
// una lista cerrada dejaría a los nuevos FUERA de todos los grupos y
// desaparecerían de la pantalla sin dar error. Así, caen en la última.
export const GENERACIONES = [
  { nombre: 'Primera generación', region: 'Kanto', desde: 1, hasta: 151 },
  { nombre: 'Segunda generación', region: 'Johto', desde: 152, hasta: 251 },
  { nombre: 'Tercera generación', region: 'Hoenn', desde: 252, hasta: 386 },
  { nombre: 'Cuarta generación', region: 'Sinnoh', desde: 387, hasta: 493 },
  { nombre: 'Quinta generación', region: 'Teselia', desde: 494, hasta: 649 },
  { nombre: 'Sexta generación', region: 'Kalos', desde: 650, hasta: 721 },
  { nombre: 'Séptima generación', region: 'Alola', desde: 722, hasta: 809 },
  { nombre: 'Octava generación', region: 'Galar', desde: 810, hasta: 905 },
  { nombre: 'Novena generación', region: 'Paldea', desde: 906, hasta: Infinity },
]

export function porGeneraciones(filas) {
  const grupos = GENERACIONES.map((g) => ({ ...g, filas: [] }))
  for (const f of filas) {
    const g = grupos.find((x) => f.dex >= x.desde && f.dex <= x.hasta)
    if (g) g.filas.push(f)
  }
  // Un rótulo encima de nada es ruido: con un buscador puesto, la mayoría
  // de las generaciones se quedan vacías.
  return grupos.filter((g) => g.filas.length)
}

// ── Los que casi completas (tanda 429) ──
//
// Lo que persigue quien colecciona no es «el siguiente por número», es
// «¿a cuál le falta UNA?». Esa lista no existía y los datos ya estaban
// los dos en memoria: lo que tienes de cada especie y cuántas hay.
//
// Se ordena por lo que FALTA y no por porcentaje: a quien le faltan 2 de
// 4 (50 %) está más cerca de terminar que a quien le faltan 20 de 200
// (90 %), y lo que se va a hacer con la lista es ir a buscar cartas.
//
// Quedan fuera tres grupos, y los tres por un motivo distinto:
//   · los que no has empezado — no es que estés cerca, es que no has
//     empezado;
//   · los que ya tienes enteros — no hay nada que perseguir;
//   · y los que no sabemos cuántas cartas tienen (`total` a null, el
//     catálogo todavía sin engordar): sin saber el total no se puede
//     decir cuánto falta, y un 0 ahí diría «ya está» (la regla de los
//     tres estados, 319).
export function casiCompletos(filas) {
  return filas
    // El `f.total &&` es REDUNDANTE y se queda a propósito: con `total` a
    // null, `f.tengo < f.total` ya da falso porque JavaScript convierte el
    // null en 0. O sea que el filtro funcionaría igual sin él — pero
    // entonces dependería de una coerción que nadie ve al leerlo, y el día
    // que `total` llegue como `undefined` o como cadena la comparación
    // dice otra cosa. Lo que importa aquí es lo que se lee: «hace falta
    // saber cuántas hay».
    .filter((f) => f.tengo > 0 && f.total && f.tengo < f.total)
    .sort((a, b) => (a.total - a.tengo) - (b.total - b.tengo) ||
      b.tengo / b.total - a.tengo / a.total || a.dex - b.dex)
}

// UNA REGIÓN A LA VEZ (748, la C3 de su maqueta). Arriba, el título con
// «Kanto · 5 de 151» y el anillo del total, y las pestañas por región; la
// rejilla enseña la región elegida. Buscando, en cambio, salen TODAS las
// que casan, por generación: quien escribe «char» no sabe de qué región es.
export function encabezadoHtml(filas, { region = 0, registrados = 0, total = 1025 } = {}) {
  const g = GENERACIONES[region] || GENERACIONES[0]
  const deLaRegion = filas.filter((f) => f.dex >= g.desde && f.dex <= g.hasta)
  const tengo = deLaRegion.filter((f) => f.tengo).length
  const crudo = total ? (registrados / total) * 100 : 0
  const pct = crudo > 0 && crudo < 10 ? crudo.toFixed(1).replace('.', ',') : Math.round(crudo)
  const miles = (n) => n.toLocaleString('es-ES', { useGrouping: 'always' })
  const anillo = `<span class="mc-anillo" style="--pct:${crudo.toFixed(1)}" role="img" aria-label="${escapeHtml(String(pct))} % de la Pokédex registrado"><b>${escapeHtml(String(pct))} %</b></span>`
  // En el PC, la banda de la maqueta (1217): las especies, las de la región
  // y las que faltan, con el anillo a la derecha. En el móvil se queda el
  // encabezado de siempre (PINGU: «en móvil déjala como está»); la hoja
  // enseña uno u otro.
  const banda = bandaSeccionHtml({
    ceja: 'Colección · Pokédex',
    titulo: `${miles(registrados)} de ${miles(total)} especies`,
    lema: 'Cada Pokémon del que tienes al menos una carta. Toca uno para ver todas las suyas.',
    cifras: [
      { n: miles(registrados), texto: registrados === 1 ? 'especie' : 'especies' },
      { n: miles(tengo), texto: `de ${g.region}` },
      { n: miles(Math.max(0, total - registrados)), texto: 'te faltan' },
    ],
    derecha: anillo,
  }).replace('<section class="banda-s"', '<section class="banda-s pdx-banda"')
  return `${banda}<div class="pdx-encabezado">
      <div>
        <h2 class="pdx-titulo">Pokédex</h2>
        <p class="pdx-sub">${registrados.toLocaleString('es-ES', { useGrouping: 'always' })} de ${total.toLocaleString('es-ES', { useGrouping: 'always' })} especies</p>
      </div>
      <span class="mc-anillo" style="--pct:${crudo.toFixed(1)}" role="img" aria-label="${escapeHtml(String(pct))} % de la Pokédex registrado"><b>${escapeHtml(String(pct))} %</b></span>
    </div>`
}

// Cada región dice cuántas llevas (750, K7): «Kanto 87/151» con su barra.
// Las cuentas salen de TODAS las especies (`filas` sin el filtro de «solo
// las mías»): con él puesto, cada región diría «87/87».
export function regionesHtml(region = 0, filas = null) {
  return `<div class="pdx-regiones" role="group" aria-label="Región">${GENERACIONES.map((x, i) => {
    const deLaRegion = filas ? filas.filter((f) => f.dex >= x.desde && f.dex <= x.hasta) : null
    const tengo = deLaRegion ? deLaRegion.filter((f) => f.tengo).length : 0
    const cuenta = deLaRegion && deLaRegion.length
      ? `<span class="pdx-region-cuenta">${tengo}/${deLaRegion.length}</span><span class="pdx-region-barra" aria-hidden="true"><i style="--ancho:${Math.round((tengo / deLaRegion.length) * 100)}%"></i></span>`
      : ''
    return `<button type="button" class="pdx-region${i === region ? ' activa' : ''}${cuenta ? ' con-cuenta' : ''}" data-pdx-region="${i}" aria-pressed="${i === region ? 'true' : 'false'}"><span class="pdx-region-nombre">${escapeHtml(x.region)}</span>${cuenta}</button>`
  }).join('')}</div>`
}

// La región que se mira, para el botón «Kanto ▾» de la fila (1370): su nombre
// y cuántos llevas de ella (de TODAS las especies, como `regionesHtml`).
export function regionDe(i = 0, filas = []) {
  const g = GENERACIONES[i] || GENERACIONES[0]
  const de = filas.filter((f) => f.dex >= g.desde && f.dex <= g.hasta)
  return { nombre: g.region, tengo: de.filter((f) => f.tengo).length, total: de.length }
}

// La hoja de Filtros de la lista (1370): Mostrar, Ordenar y Tipo, con el
// orden y los nombres de la hoja común. El tipo es el de la especie
// (`tipoDeEspecie`), así que también filtra los que te faltan.
export const ORDENES_DE_POKEDEX = [['dex', 'Por número'], ['cerca', 'Los que casi completas'], ['mas', 'Los que más tienes'], ['az', 'De la A a la Z']]
export function gruposDeListaHtml({ mostrar = 'todos', orden = 'dex', tipos = new Set(), conMostrar = true } = {}) {
  const radio = (attr, valor, puesto, texto) => `<button type="button" class="chip-filtro${puesto ? ' activa' : ''}" role="radio" ${attr}="${valor}" aria-checked="${puesto}">${texto}</button>`
  const mostrarHtml = conMostrar
    ? `<div class="mc-grupo-filtro" data-hoja="mostrar"><h3>${tituloEnLaHoja('mostrar')}</h3><div class="mc-chips-filtro" role="radiogroup" aria-label="Qué Pokémon ver">${[['todos', 'Todos'], ['tengo', 'Los que tengo'], ['faltan', 'Los que me faltan']].map(([v, t]) => radio('data-pdxl-mostrar', v, mostrar === v, t)).join('')}</div></div>`
    : ''
  const ordenHtml = `<div class="mc-grupo-filtro" data-hoja="orden"><h3>${tituloEnLaHoja('orden')}</h3><div class="mc-chips-filtro" role="radiogroup" aria-label="Cómo se ordenan">${ORDENES_DE_POKEDEX.filter(([v]) => conMostrar || v === 'dex' || v === 'az').map(([v, t]) => radio('data-pdxl-orden', v, orden === v, t)).join('')}</div></div>`
  const letras = Object.keys(NOMBRE_DE_LETRA).filter((l) => l !== 'Y')
  const tipoHtml = `<div class="mc-grupo-filtro" data-hoja="energia"><h3>${tituloEnLaHoja('energia')}</h3><div class="mc-chips-filtro mc-chips-energia">${letras
    .map((l) => `<button type="button" class="chip-filtro chip-energia-nombre${tipos.has(l) ? ' activa' : ''}" data-pdxl-tipo="${l}" aria-pressed="${tipos.has(l)}">${simboloDeTipoHtml(l, { tam: 22 })}${escapeHtml(NOMBRE_DE_LETRA[l])}</button>`)
    .join('')}</div></div>`
  return mostrarHtml + ordenHtml + tipoHtml
}

export function rejillaDeRegionHtml(filas, region = 0) {
  const g = GENERACIONES[region] || GENERACIONES[0]
  const deLaRegion = filas.filter((f) => f.dex >= g.desde && f.dex <= g.hasta)
  if (!deLaRegion.length) return '<p class="empty-state">Todavía no tienes ningún Pokémon de esta región.</p>'
  return `<div class="pdx-rejilla">${deLaRegion.map(filaHtml).join('')}</div>`
}

export function rejillaHtml(filas, orden = 'dex') {
  if (!filas.length) {
    return '<p class="empty-state">Ningún Pokémon con ese nombre.</p>'
  }
  if (orden === 'cerca') {
    const cerca = casiCompletos(filas)
    if (!cerca.length) {
      return `<p class="empty-state">Todavía no tienes ningún Pokémon a medias: en cuanto tengas alguna carta de uno, aquí te diremos cuánto te falta para completarlo.</p>`
    }
    // Sin generaciones: agrupar por generación una lista que ya está
    // ordenada por otra cosa rompería justo el orden que se ha pedido.
    return `<h3 class="pdx-generacion">
        <span>Los que casi completas</span>
        <small>${cerca.length}</small>
      </h3>
      <div class="pdx-rejilla">${cerca.map(filaHtml).join('')}</div>`
  }
  // Los que más tienes y de la A a la Z (1370): una lista seguida, como «los
  // que casi completas»; la región no ayuda a ninguna de las dos.
  if (orden === 'mas' || orden === 'az') {
    const lista = orden === 'mas'
      ? filas.filter((f) => f.tengo).sort((a, b) => b.tengo - a.tengo || a.dex - b.dex)
      : [...filas].sort((a, b) => a.nombre.localeCompare(b.nombre, 'es'))
    if (!lista.length) return '<p class="empty-state">Todavía no tienes cartas de ningún Pokémon: en cuanto tengas alguna, aquí salen ordenados por cuántas tienes.</p>'
    return `<h3 class="pdx-generacion">
        <span>${orden === 'mas' ? 'Los que más tienes' : 'De la A a la Z'}</span>
        <small>${lista.length}</small>
      </h3>
      <div class="pdx-rejilla">${lista.map(filaHtml).join('')}</div>`
  }
  return porGeneraciones(filas)
    .map((g) => {
      const tengo = g.filas.filter((f) => f.tengo).length
      return `<h3 class="pdx-generacion">
          <span>${escapeHtml(g.nombre)}</span>
          <small>${tengo} de ${g.filas.length}</small>
        </h3>
        <div class="pdx-rejilla">${g.filas.map(filaHtml).join('')}</div>`
    })
    .join('')
}

// ── Una especie abierta ──
//
// `tuyas` es el conjunto de identificadores que tienes, para marcarlas.
// Las que no tienes salen en gris, igual que los bolsillos vacíos del
// álbum: es el mismo gesto y no hay que aprender otro.
// LOS FILTROS DE LA ESPECIE (tanda 453). PINGU: «cuando entras a un
// Pokémon en la Pokédex no hay filtros; debería haber los mismos que en
// buscar, porque dentro de un Pokémon también puede haber distintas
// rarezas y tipos».
//
// LA MISMA BARRA QUE BUSCAR (tanda 455). La primera versión los puso
// sueltos en la pantalla, pensando que casi siempre quedaría un grupo. En
// un Bulbasaur con 31 cartas quedaron TRES, con siete rarezas, y eso son
// 300 px de chips antes de ver una sola carta — PINGU mandó la captura:
// «estos filtros son una mierda; qué dijimos de los filtros, que ocupasen
// poco, igual que en buscar».
//
// Así que una fila que se desliza con un botón de «Filtros» y su chapa,
// exactamente como la de Buscar. La diferencia sigue siendo lo que
// OFRECEN, no dónde están: ahí todas las opciones del catálogo, aquí solo
// las que tiene esta especie.
// LA MISMA BARRA, ENTERA (tanda 458). PINGU: «debería haber una barra de
// búsqueda igual; quiero que me lo mantengas igual que en el apartado de
// buscar, porque es lo mismo. Incluso el idioma: si desde aquí quiero
// cambiarlo, debería poder».
//
// Tiene razón y el argumento es suyo: son la misma pieza. Una pantalla que
// enseña una rejilla de cartas lleva buscador, idioma, filtros y orden, y
// que aquí faltaran tres de los cuatro la hacía parecer de otra web.
//
// El buscador se queda aunque dentro de una especie haya treinta cartas y
// no veintiún mil: «un Bulbasaur de Pokémon GO» se encuentra antes
// escribiendo que mirando treinta dibujos, y PINGU lo dijo — «quizá aquí
// puedes quitarla, pero yo igualmente la mantendría».
// LA BARRA COMÚN (1054), EN UNA FILA COMO DEX (1369): buscar, el catálogo,
// Apilar, Filtros y Seleccionar. Todas/Tengo/Faltan vive en la hoja
// (`gruposDeEspecieHtml`), con el idioma de tus copias (1055).
function barraDeEspecie(grupos, cuantos, texto, { separadas = false, puedeMarcar = false } = {}) {
  return `<div class="mc-filtros mc-una-fila">
    <div class="mc-buscador">
      <span class="mc-buscador-lupa" data-icono="search" aria-hidden="true"></span>
      <input type="search" enterkeyhint="search" id="pdxEspecieBuscar" placeholder="Busca" autocomplete="off" aria-label="Buscar entre las cartas de este Pokémon por nombre, número o ilustrador" value="${escapeHtml(texto || '')}" />
    </div>
    <div class="mc-mandos">
      <!-- Apilar (692 → 1054): juntas o separadas, con la misma memoria que
           en una expansión, y el mismo botón (pulsado = apiladas). -->
      <button type="button" class="mc-chip-mando mc-chip-icono-movil" id="pdxVariantes" data-icono="cards" aria-pressed="${separadas ? 'false' : 'true'}"><span class="mc-chip-texto">${separadas ? 'Separar' : 'Apilar'}</span></button>
      <span class="mc-botones-filtro" id="pdxEspecieBotones"></span>
      <button type="button" class="mc-chip-mando mc-chip-icono-movil mc-rueda-filtros${cuantos ? ' mc-filtros-puestos' : ''}" id="pdxAbrirFiltros" data-icono="settings" aria-haspopup="dialog" aria-label="Todos los filtros" title="Todos los filtros">
        <span class="mc-chip-texto">Filtros</span><span class="mc-filtros-cuenta${cuantos ? '' : ' hidden'}">${cuantos || ''}</span>
      </button>
      ${puedeMarcar ? '<button type="button" class="mc-chip-mando mc-chip-icono-movil" id="pdxSeleccionar" data-seleccionar data-icono="checkSquare" aria-pressed="false"><span class="mc-chip-texto">Seleccionar</span></button>' : ''}
      <select class="mc-chapa-select mc-mercado" aria-label="Qué catálogo se mira"></select>
    </div>
  </div>`
}

// En la hoja común (1055): cada grupo con su nombre y en su sitio, el tipo
// como símbolo, y el idioma de tus copias (lo que cuenta como «Tengo»)
// como un grupo más.
// Mostrar (Todas / Las que tengo / Las que me faltan) va el primero desde la
// 1369: salió de la barra. Solo con tu colección: sin ella no hay «tuyas».
function mostrarDeEspecieHtml(que) {
  return `<div class="mc-grupo-filtro" data-hoja="mostrar"><h3>${tituloEnLaHoja('mostrar')}</h3><div class="mc-chips-filtro" role="radiogroup" aria-label="Qué cartas ver">${[['todas', 'Todas'], ['tengo', 'Las que tengo'], ['faltan', 'Las que me faltan']]
    .map(([id, t]) => `<button type="button" class="chip-filtro${que === id ? ' activa' : ''}" role="radio" data-pdx-que="${id}" aria-checked="${que === id}">${t}</button>`)
    .join('')}</div></div>`
}

// Ordenar (1370): más nuevas (lo de siempre), más antiguas, las más raras y
// por nombre. «Más caras» no está: los precios de las cartas de una especie
// no se piden (serían cientos) y el orden mentiría con las que no lo tienen.
export const ORDENES_DE_ESPECIE = [['nuevas', 'Más nuevas primero'], ['antiguas', 'Más antiguas primero'], ['rareza', 'Las más raras primero'], ['nombre', 'Por nombre']]
function ordenDeEspecieHtml(orden) {
  return `<div class="mc-grupo-filtro" data-hoja="orden"><h3>${tituloEnLaHoja('orden')}</h3><div class="mc-chips-filtro" role="radiogroup" aria-label="Cómo se ordenan">${ORDENES_DE_ESPECIE
    .map(([id, t]) => `<button type="button" class="chip-filtro${orden === id ? ' activa' : ''}" role="radio" data-pdx-orden="${id}" aria-checked="${orden === id}">${t}</button>`)
    .join('')}</div></div>`
}

export function gruposDeEspecieHtml(grupos, puestos, { idioma = '', idiomas = [], que = 'todas', conMostrar = false, orden = 'nuevas' } = {}) {
  const mostrar = (conMostrar ? mostrarDeEspecieHtml(que) : '') + ordenDeEspecieHtml(orden)
  const chips = mostrar + grupos
    .map((g) => {
      const energia = claveEnLaHoja(g.id) === 'energia'
      // Como en una expansión (1513): rareza y tipo de carta en filas con su
      // dibujo (la rareza, de la más común a la más rara); las energías,
      // redondas y con su nombre.
      const filas = EN_FILAS.has(g.id)
      const valores = g.id === 'rarity' ? [...g.valores].sort((a, b) => (rangoDeRareza(a.crudos?.[0] || a.rotulo) ?? 999) - (rangoDeRareza(b.crudos?.[0] || b.rotulo) ?? 999)) : g.valores
      return `<div class="mc-grupo-filtro" data-hoja="${claveEnLaHoja(g.id)}"><h3>${escapeHtml(tituloEnLaHoja(g.id, g.nombre))}</h3><div class="mc-chips-filtro${filas ? ' mc-seg-lista' : ''}">${valores
        .map(({ rotulo, crudos }) => {
          const puesto = !!puestos?.[g.id]?.has(rotulo)
          const datos = `data-egrupo="${escapeHtml(g.id)}" data-evalor="${escapeHtml(rotulo)}" aria-pressed="${puesto ? 'true' : 'false'}"`
          if (filas) return filaDeOpcionHtml({ dibujo: dibujoDeOpcion(g.id, crudos?.[0] || rotulo) || dibujoDeOpcion(g.id, rotulo), nombre: rotulo, puesto, atributos: datos })
          const simbolo = energia ? simboloDeTipoHtml(crudos?.[0] || rotulo, { tam: 22 }) || simboloDeTipoHtml(rotulo, { tam: 22 }) : ''
          return `<button type="button" class="chip-filtro${simbolo ? ' chip-energia-nombre' : ''}${puesto ? ' activa' : ''}" ${datos}>${simbolo}${escapeHtml(rotulo)}</button>`
        })
        .join('')}</div></div>`
    })
    .join('')
  if (!idiomas.length) return chips
  const opciones = [{ id: '', nombre: 'Cualquiera' }, ...idiomas]
  return `${chips}<div class="mc-grupo-filtro" data-hoja="idioma"><h3>${tituloEnLaHoja('idioma')} <small class="mc-hoja-nota">lo que cuenta como «Tengo»</small></h3><div class="mc-chips-filtro" role="radiogroup" aria-label="${tituloEnLaHoja('idioma')}">${opciones
    .map((i) => `<button type="button" class="chip-filtro${i.id === idioma ? ' activa' : ''}" role="radio" data-pdx-idioma="${escapeHtml(i.id)}" aria-checked="${i.id === idioma}">${escapeHtml(i.nombre)}</button>`)
    .join('')}</div></div>`
}

// Una casilla de la especie (692): la carta entera o UNA de sus versiones,
// con la chapa de la versión, el velo de la reverse y el «+» de esa
// versión, como en el álbum de una expansión.
//
// Las marcas (943) las pone quien sabe de la colección: el ✓ con sus
// insignias y el corazón de «La quiero», los mismos que en la expansión.
// Sin `marcas` queda el «×N» de antes.
function casillaDeEspecie(c, { version = null, mia, copias = 0, mas = '', marcas = null, quiere = false }) {
  const escaneo = atributosDeEscaneo(cadenaDeEscaneo(c))
  const set = nombreDeSet(c.tcg_sets) || c.set_id
  const rotulo = `${nombreDe(c)}${version ? ` — ${version.nombre}` : ''} — ${set}${mia ? (copias > 1 ? `, tienes ${copias}` : ', la tienes') : quiere ? ', te falta y la quieres' : ', te falta'}`
  return `<a class="pdx-carta${mia ? ' tengo' : ''}" href="${escapeHtml(rutaDeCarta(c))}" data-carta="${escapeHtml(c.id)}"${version ? ` data-version="${escapeHtml(version.id)}"` : ''} title="${escapeHtml(rotulo)}" aria-label="${escapeHtml(rotulo)}">
    <span class="pdx-carta-foto">
      ${
        escaneo
          ? `<img ${escaneo} alt="" width="245" height="342" loading="lazy" />`
          : `<span class="mc-carta-sinfoto">${escapeHtml(nombreDe(c))}${c.local_id ? `<small>${escapeHtml(c.local_id)}</small>` : ''}</span>`
      }
      ${version?.id === 'reverse' ? '<span class="mc-velo-reverse" aria-hidden="true"></span>' : ''}
      ${marcas != null ? marcas : copias > 1 ? `<span class="mc-cantidad" aria-hidden="true">×${copias}</span>` : ''}
      ${version ? chapaDeVersionHtml(version.id) : ''}
      ${mas}
    </span>
    <span class="pdx-carta-set">${escapeHtml(set)}</span>
  </a>`
}

export function especieHtml({ dex, cartas, tuyas, sinCatalogo = false, grupos = [], puestos = null, deCuantas = null, texto = '', que = 'todas', puedeMarcar = false, idioma = '', idiomas = [], separadas = false, versionesDe = null, tengoVersion = null, masDe = null, marcasDe = null, quiereDe = null }) {
  const nombre = especiePorDex(dex) || `N.º ${dex}`
  const sprite = urlDeSprite(dex)
  const tengo = cartas.filter((c) => tuyas.has(c.id)).length
  const conVersiones = separadas && typeof versionesDe === 'function' && typeof tengoVersion === 'function'
  const cuerpo = cartas.length
    ? `<div class="pdx-cartas">${cartas
        .map((c) => {
          if (conVersiones) {
            return versionesDe(c)
              .filter((v) => (que !== 'faltan' || tengoVersion(c, v.id) === 0) && (que !== 'tengo' || tengoVersion(c, v.id) > 0))
              .map((v) => casillaDeEspecie(c, { version: v, mia: tengoVersion(c, v.id) > 0, copias: tengoVersion(c, v.id), mas: masDe ? masDe(c, v.id) : '', marcas: marcasDe ? marcasDe(c, v.id) : null, quiere: !!quiereDe?.(c) }))
              .join('')
          }
          // Sin escaneo, la casilla pinta el nombre y el número en el hueco
          // (tanda 415): un sitio en blanco se lee como un fallo.
          const mia = tuyas.has(c.id)
          return casillaDeEspecie(c, { mia, mas: masDe ? masDe(c, null) : '', marcas: marcasDe ? marcasDe(c, null) : null, quiere: !!quiereDe?.(c) })
        })
        .join('')}</div>`
    : sinCatalogo
      ? '<p class="empty-state">El catálogo todavía no sabe de qué Pokémon habla cada carta. En cuanto termine de repasarlo, aquí saldrán todas las de este Pokémon.</p>'
      : puestos && deCuantas
        ? '<p class="empty-state">Ninguna carta de este Pokémon encaja con esos filtros.</p>'
        : '<p class="empty-state">No hay ninguna carta de este Pokémon en el catálogo.</p>'
  return `
    <!-- UNA MIGA (tanda 474). Era una chapa de 44 px en una fila para ella
         sola —la 458 la hizo chapa para quitar un «enlace pocho», y eso
         estuvo bien—, pero PINGU: «estás ocupando mucho espacio arriba».
         Una miga ocupa un renglón de texto y además dice lo que hace falta
         saber: de dónde vienes, no a dónde vas.

         Y no es un enlace pocho: no va subrayada, no va del azul de los
         enlaces y no compite con el título. El identificador pdxVolver se
         queda igual, que es por el que lo busca quien engancha el clic. -->
    ${migasHtml([{ texto: 'Pokédex', id: 'pdxVolver' }])}
    <div class="pdx-cabecera">
      <span class="pdx-sprite pdx-sprite-grande">${
        sprite ? `<img src="${escapeHtml(sprite)}" alt="" width="64" height="56"${atributosDeRespaldo(sprite)} />` : ''
      }</span>
      <div>
        <h3>${escapeHtml(nombre)}</h3>
        <p class="subtext">N.º ${String(dex).padStart(4, '0')}${
          cartas.length ? ` · tienes ${tengo} de ${cartas.length}` : ''
        }${
          // Con un filtro puesto, la cuenta de arriba se queda corta y
          // nada diría por qué: es la misma lección que la de «9 de 12»
          // de la tanda 441.
          deCuantas && deCuantas !== cartas.length ? ` · ${cartas.length} de ${deCuantas} con los filtros` : ''
        }</p>
      </div>
    </div>
    ${barraDeEspecie(grupos, (puestos ? Object.values(puestos).reduce((n, s) => n + s.size, 0) : 0) + (idioma ? 1 : 0) + (que !== 'todas' ? 1 : 0), texto, { separadas, puedeMarcar })}
    ${cuerpo}`
}

// ── La cabecera de la Pokédex (tanda 400) ──
//
// PINGU, enseñando Dex: arriba de su Pokédex hay cuatro cifras —cuántos
// llevas, cuántos has COMPLETADO, el que más tienes y el que menos— y
// aquí solo había un «X de 1.025» en letra pequeña.
//
// «Completado» es tener TODAS las cartas que el catálogo conoce de esa
// especie. Hace falta saber el total, así que una especie de la que no
// AQUÍ HABÍA UN «COMPLETADOS» y se fue en la tanda 431. PINGU: «es una
// estadística que sobra porque nadie o casi nadie tendrá completadas todas
// las cartas de un Pokémon». Tenía razón: un Pikachu tiene más de 300
// cartas, así que esa cifra era un cero permanente ocupando un cuarto de
// la cabecera. Lo que sí sirve —a cuál le falta poco— lo dice la vista
// «Los que casi completas» de la 429.
//
// Puro: `mio` es un Map dex → cuántas tienes, `totales` otro dex →
// cuántas hay. Se prueba en Node.
export function resumenDePokedex({ mio = new Map(), totales = new Map(), total = 1025 } = {}) {
  let registrados = 0
  let masDex = null
  let menosDex = null
  for (const [dex, n] of mio) {
    if (!n) continue
    registrados++
    if (masDex === null || n > mio.get(masDex)) masDex = dex
    // El que MENOS tienes es entre los que tienes: un cero no es «poco»,
    // es que no lo tienes, y para eso ya está lo que falta.
    if (menosDex === null || n < mio.get(menosDex)) menosDex = dex
  }
  return {
    registrados,
    total,
    // null y no {dex: 0}: con la Pokédex vacía no hay «el que más», y
    // enseñar a Bulbasaur con un 0 sería inventarlo.
    mas: masDex === null ? null : { dex: masDex, cuantas: mio.get(masDex) },
    menos: menosDex === null ? null : { dex: menosDex, cuantas: mio.get(menosDex) },
  }
}

// La cabecera pintada. Las tarjetas que no tienen nada que decir —con la
// Pokédex vacía, «el que más» y «el que menos»— no se pintan: una
// tarjeta con una raya ocupa lo mismo que el dato.
export function cabeceraHtml(resumen, { nombreDe = (d) => `#${d}` } = {}) {
  // Con un decimal por debajo del 10 %: 2 de 1.025 redondeado da «0 %»,
  // que parece que no tienes nada cuando sí tienes.
  const crudo = resumen.total ? (resumen.registrados / resumen.total) * 100 : 0
  const pct = crudo > 0 && crudo < 10 ? crudo.toFixed(1).replace('.', ',') : Math.round(crudo)
  // `useGrouping: 'always'`: en español los números de cuatro cifras no se
  // agrupan por defecto, así que 1025 salía sin punto y se leía como un
  // número de carta.
  const miles = (n) => new Intl.NumberFormat('es-ES', { useGrouping: 'always' }).format(n)
  // El anillo (tanda 414). Es el mismo dato que el pie —el porcentaje—,
  // pero un número suelto no dice si vas por la mitad o por el final; un
  // anillo sí, de un vistazo y sin leer. Va con `conic-gradient`, sin
  // dependencias ni dibujo: es un fondo.
  const anillo = `<span class="mc-anillo" style="--pct:${crudo.toFixed(1)}" role="img" aria-label="${escapeHtml(String(pct))} % registrado"><b>${escapeHtml(String(pct))} %</b></span>`
  // ── LA MISMA TIRA QUE UNA EXPANSIÓN (tanda 476) ──
  //
  // PINGU: «la Pokédex tiene que ser igual». Eran dos cajas apiladas que se
  // comían 230 px antes de la primera fila de Pokémon; ahora es la tira que
  // se desliza de la 467, con el molde compartido en `diapos.js`. Tenían
  // su propia familia de clases (`.mc-pdx-caja`, `.mc-pdx-cifra`…) para
  // decir lo mismo que `.mc-diapo`, y dos moldes para el mismo objeto se
  // separan.
  return tiraHtml([
    diapoHtml('Registrados', `
      <p class="mc-diapo-cifra">${resumen.registrados}</p>
      <p class="mc-diapo-pie">de ${escapeHtml(miles(resumen.total))}</p>
      ${anillo}`),
    resumen.mas
      ? diapoHtml('El que más tienes', `
        <p class="mc-diapo-cifra">${resumen.mas.cuantas}</p>
        <p class="mc-diapo-pie">${escapeHtml(nombreDe(resumen.mas.dex))}</p>`)
      : '',
    // «EL QUE MENOS» SOLO SI ES OTRO (tanda 466). Mientras todas tus
    // especies tengan una carta —o sea, al empezar, que es cuando más gente
    // lo mira— el que más y el que menos son EL MISMO, y la cabecera
    // enseñaba dos tarjetas con el mismo nombre y el mismo número. Dos
    // cajas que dicen lo mismo no son dos datos: son una repetida.
    resumen.menos && resumen.menos.dex !== resumen.mas?.dex
      ? diapoHtml('El que menos', `
        <p class="mc-diapo-cifra">${resumen.menos.cuantas}</p>
        <p class="mc-diapo-pie">${escapeHtml(nombreDe(resumen.menos.dex))}</p>`)
      : '',
  ], { idPuntos: 'mcPdxPuntos', etiqueta: 'Qué dato de la Pokédex se está viendo' })
}

