import { escapeHtml } from '../html.js'
import { bandaSeccionHtml } from '../banda-seccion.js'
import { chapaDeVersionHtml } from './iconos-version.js'
import { dibujoDeOpcion, filaDeOpcionHtml, EN_FILAS } from './iconos-filtro.js'
import { ordenGrupoHtml } from './orden-hoja.js'
import { rangoDeRareza } from '../rareza-escala.js'
import { migasHtml } from './migas.js'
import { diapoHtml, tiraHtml } from './diapos.js'
import { rutaDeCarta } from '../carta-ruta.js'
import { cadenaDeEscaneo, atributosDeEscaneo } from '../escaneo-carta.js'
import { especiesPorNombres, especiePorDex, POKEMON_POR_DEX } from '../pokedex-especies.js'
import { urlDeSprite, atributosDeRespaldo, SALTO_DE_RESPALDO } from '../torneos/sprites-pokemon.js'
import { nombreDeSet, nombreDeCarta } from '../catalogo-series.js'
// Un reexport no es un import (624): se importa para usarlo aquí.
import { LETRA_DE_TIPO, NOMBRE_DE_LETRA, simboloDeTipoHtml } from './energias.js'
import { claveEnLaHoja, tituloEnLaHoja } from './hoja-filtros.js'
import { tipoDeEspecie } from '../tipos-de-especie.js'
import { MECANICAS, mecanicasPorEra } from '../mecanicas.js'

// En la app (1650) los que tienes salen con su dibujo grande, no con el icono: la rejilla va
// de tres en tres y el icono, a ese tamaño, enseña los píxeles. Sin red, el icono de siempre.
const ARTE = ['https://cdn.jsdelivr.net/gh/PokeAPI/sprites@master', 'https://raw.githubusercontent.com/PokeAPI/sprites/master'].map((x) => `${x}/sprites/pokemon/other/official-artwork`)
const enLaApp = () => Boolean(globalThis.document?.documentElement?.classList.contains('en-app'))
function dibujoDeFila(f, sprite) {
  if (enLaApp() && f.tengo) return `<img src="${ARTE[0]}/${f.dex}.png" alt="" width="240" height="240" loading="lazy" decoding="async" data-respaldos="${ARTE[1]}/${f.dex}.png${sprite ? ` ${escapeHtml(sprite)}` : ''}" onerror="${SALTO_DE_RESPALDO}" />`
  return sprite ? `<img src="${escapeHtml(sprite)}" alt="" width="68" height="56" loading="lazy" decoding="async"${atributosDeRespaldo(sprite)} />` : ''
}

const nombreDe = (c) => nombreDeCarta(c) || 'Carta'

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

export function esDeLaEspecie(carta, dex) {
  return especiesDeLaCarta(carta).includes(Number(dex))
}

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

export function filasDePokedex({ mio, totales, soloMios = false, mostrar = soloMios ? 'tengo' : 'todos', texto = '', tipos = new Map(), tiposPuestos = null }) {
  const busca = String(texto || '').trim().toLowerCase()
  const filas = []
  for (let dex = 1; dex <= POKEMON_POR_DEX.length; dex++) {
    const tengo = mio.get(dex) || 0
    if (mostrar === 'tengo' && !tengo) continue
    if (mostrar === 'faltan' && tengo) continue
    const nombre = POKEMON_POR_DEX[dex - 1]
    if (busca && !nombre.toLowerCase().includes(busca) && String(dex) !== busca) continue
    const tipoDe = tipoDeEspecie(dex)
    const tipo = tengo ? tipos.get(dex) || tipoDe : null
    if (tiposPuestos?.size && !tiposPuestos.has(tipo || tipoDe)) continue
    filas.push({ dex, nombre, tengo, total: totales.has(dex) ? totales.get(dex) : null, tipo, tipoDe })
  }
  return filas
}

function filaHtml(f) {
  const sprite = urlDeSprite(f.dex)
  const pct = f.total ? Math.min(100, Math.round((f.tengo / f.total) * 100)) : 0
  const completo = f.total && f.tengo >= f.total
  const simbolo = f.tipo || f.tipoDe
  const nombreDeTipo = simbolo ? NOMBRE_DE_LETRA[simbolo] : ''
  const hay = f.total ? `; hay ${f.total}` : ''
  const etiqueta = `${f.nombre}, número ${f.dex}${f.tengo ? `, tienes ${f.tengo} ${f.tengo === 1 ? 'carta' : 'cartas'}` : ', te falta'}${hay}`
  return `
    <button type="button" class="pdx-especie${f.tengo ? ' tengo' : ''}${completo ? ' completo' : ''}${f.tipo ? ` tipo-${f.tipo}` : ''}" data-dex="${f.dex}" aria-label="${escapeHtml(etiqueta)}" title="${escapeHtml(f.nombre)}">
      ${simbolo && nombreDeTipo ? `<img class="pdx-energia" src="/assets/energias-redondas/${simbolo}.svg" alt="" title="${escapeHtml(nombreDeTipo)}" width="16" height="16" />` : ''}
      <span class="pdx-num">#${String(f.dex).padStart(3, '0')}</span>
      <span class="pdx-sprite">${dibujoDeFila(f, sprite)}</span>
      <span class="pdx-nombre">${f.tengo ? escapeHtml(f.nombre) : `<span class="pdx-nombre-oculto">???</span><span class="pdx-nombre-sombra">${escapeHtml(f.nombre)}</span>`}</span>
      <span class="pdx-cuenta">${!f.tengo ? 'te falta' : f.total ? `${f.tengo} de ${f.total}` : `${f.tengo} ${f.tengo === 1 ? 'carta' : 'cartas'}`}</span>
      ${f.total && f.tengo ? `<span class="mc-barra" role="presentation"><i style="--ancho:${pct}%"></i></span>` : ''}
    </button>`
}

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
  return grupos.filter((g) => g.filas.length)
}

export function casiCompletos(filas) {
  return filas
    .filter((f) => f.tengo > 0 && f.total && f.tengo < f.total)
    .sort((a, b) => (a.total - a.tengo) - (b.total - b.tengo) ||
      b.tengo / b.total - a.tengo / a.total || a.dex - b.dex)
}

export function encabezadoHtml(filas, { region = 0, registrados = 0, total = 1025 } = {}) {
  const g = GENERACIONES[region] || GENERACIONES[0]
  const deLaRegion = filas.filter((f) => f.dex >= g.desde && f.dex <= g.hasta)
  const tengo = deLaRegion.filter((f) => f.tengo).length
  const crudo = total ? (registrados / total) * 100 : 0
  const pct = crudo > 0 && crudo < 10 ? crudo.toFixed(1).replace('.', ',') : Math.round(crudo)
  const miles = (n) => n.toLocaleString('es-ES', { useGrouping: 'always' })
  const anillo = `<span class="mc-anillo" style="--pct:${crudo.toFixed(1)}" role="img" aria-label="${escapeHtml(String(pct))} % de la Pokédex registrado"><b>${escapeHtml(String(pct))} %</b></span>`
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

// Los tres iniciales de la región en un solo dibujo (1711): el n.º 1 de Teselia es Victini, y no la cuenta nadie.
export const inicialesDe = (region) => `/assets/iniciales/${String(region).toLowerCase()}.webp`

export function regionesHtml(region = 0, filas = null) {
  return `<div class="pdx-regiones" role="group" aria-label="Región">${GENERACIONES.map((x, i) => {
    const deLaRegion = filas ? filas.filter((f) => f.dex >= x.desde && f.dex <= x.hasta) : null
    const tengo = deLaRegion ? deLaRegion.filter((f) => f.tengo).length : 0
    const cuenta = deLaRegion && deLaRegion.length
      ? `<span class="pdx-region-cuenta">${tengo} de ${deLaRegion.length}</span><span class="pdx-region-barra" aria-hidden="true"><i style="--ancho:${Math.round((tengo / deLaRegion.length) * 100)}%"></i></span>`
      : ''
    return `<button type="button" class="pdx-region${i === region ? ' activa' : ''}${cuenta ? ' con-cuenta' : ''}" data-pdx-region="${i}" aria-pressed="${i === region ? 'true' : 'false'}"><img class="pdx-iniciales" src="${inicialesDe(x.region)}" width="110" height="74" loading="lazy" alt="" /><span class="pdx-region-nombre">${escapeHtml(x.region)}</span>${cuenta}</button>`
  }).join('')}</div>`
}

export function regionDe(i = 0, filas = []) {
  const g = GENERACIONES[i] || GENERACIONES[0]
  const de = filas.filter((f) => f.dex >= g.desde && f.dex <= g.hasta)
  return { nombre: g.region, tengo: de.filter((f) => f.tengo).length, total: de.length }
}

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
    return `<h3 class="pdx-generacion">
        <span>Los que casi completas</span>
        <small>${cerca.length}</small>
      </h3>
      <div class="pdx-rejilla">${cerca.map(filaHtml).join('')}</div>`
  }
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

function barraDeEspecie(grupos, cuantos, texto, { separadas = false, puedeMarcar = false } = {}) {
  return `<div class="mc-filtros mc-una-fila">
    <div class="mc-buscador">
      <span class="mc-buscador-lupa" data-icono="search" aria-hidden="true"></span>
      <input type="search" enterkeyhint="search" id="pdxEspecieBuscar" placeholder="Busca" autocomplete="off" aria-label="Buscar entre las cartas de este Pokémon por nombre, número o ilustrador" value="${escapeHtml(texto || '')}" />
    </div>
    <div class="mc-mandos">
      <!-- Apilar (692 → 1054): juntas o separadas, con la misma memoria que
           en una expansión, y el mismo botón (pulsado = apiladas). -->
      <button type="button" class="mc-boton-filtro mc-dos" id="pdxVariantes" aria-pressed="${separadas ? 'false' : 'true'}"><span class="sr-only">${separadas ? 'Separar' : 'Apilar'}</span><span class="mc-mitad" data-mitad="apilar" data-icono="cards" aria-hidden="true">Apilar</span><span class="mc-mitad" data-mitad="separar" data-icono="separadas" aria-hidden="true">Separar</span></button>
      <span class="mc-botones-filtro" id="pdxEspecieBotones"></span>
      <!-- Sin rueda (1523): cada filtro en su botón, y «Limpiar» al final. -->
      ${puedeMarcar ? '<button type="button" class="mc-boton-filtro" id="pdxSeleccionar" data-seleccionar data-icono="checkSquare" aria-pressed="false"><span class="mc-chip-texto">Seleccionar</span></button>' : ''}
      <select class="mc-chapa-select mc-mercado" aria-label="Qué catálogo se mira"></select>
    </div>
  </div>`
}

function mostrarDeEspecieHtml(que) {
  return `<div class="mc-grupo-filtro" data-hoja="mostrar"><h3>${tituloEnLaHoja('mostrar')}</h3><div class="mc-chips-filtro" role="radiogroup" aria-label="Qué cartas ver">${[['todas', 'Todas'], ['tengo', 'Las que tengo'], ['faltan', 'Las que me faltan']]
    .map(([id, t]) => `<button type="button" class="chip-filtro${que === id ? ' activa' : ''}" role="radio" data-pdx-que="${id}" aria-checked="${que === id}">${t}</button>`)
    .join('')}</div></div>`
}

function ordenDeEspecieHtml(orden, sentido) {
  return `<div class="mc-grupo-filtro" data-hoja="orden">${ordenGrupoHtml({ orden, sentido, attr: 'pdx' })}</div>`
}

export function gruposDeEspecieHtml(grupos, puestos, { idioma = '', idiomas = [], que = 'todas', conMostrar = false, orden = 'salida', sentido = null } = {}) {
  const mostrar = (conMostrar ? mostrarDeEspecieHtml(que) : '') + ordenDeEspecieHtml(orden, sentido)
  const chips = mostrar + grupos
    .map((g) => {
      const energia = claveEnLaHoja(g.id) === 'energia'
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

// Las mecánicas de ESTE Pokémon (1759): solo las que tiene. Con una sola suelta no hay qué elegir.
function filaDeMecanicasHtml(mecanicas, puesta) {
  if (!mecanicas.length) return ''
  const boton = (id, nombre, n) => `<button type="button" class="chip-filtro${id === puesta ? ' activa' : ''}" data-pdx-mec="${id}" aria-pressed="${id === puesta}">${escapeHtml(nombre)}${n ? ` <small>${n}</small>` : ''}</button>`
  return `<div class="pdx-mecs" role="group" aria-label="Mecánica">${boton('', 'Todas')}${mecanicas.map((m) => boton(m.id, m.nombre, m.n)).join('')}</div>`
}

// Sus cartas, o las de otros en las que sale (1760). Sin cameos no hay nada que elegir.
function trioDeCameosHtml(suyas, cameos, viendo) {
  if (!cameos) return ''
  const boton = (id, texto, n) => `<button type="button" class="seg-btn" data-pdx-cameos="${id}" aria-pressed="${viendo === Boolean(id)}">${texto} <small>${n}</small></button>`
  return `<div class="seg pdx-modo pdx-cameos" role="group" aria-label="Qué cartas ver">${boton(0, 'Sus cartas', suyas)}${boton(1, 'Cameos', cameos)}</div>`
}

// La Pokédex por mecánica: un cuadro por cada una, por épocas, con cuántas llevas.
export function mecanicasHtml({ totales = null, mias = new Map(), tuya = true } = {}) {
  const miles = (n) => new Intl.NumberFormat('es-ES', { useGrouping: 'always' }).format(n)
  const cuadro = (m) => {
    const total = totales?.get(m.id) || 0, n = mias.get(m.id) || 0
    const pie = !totales ? '' : tuya ? `${miles(n)} de ${miles(total)}` : `${miles(total)} cartas`
    return `<button type="button" class="pdx-mec" data-mec="${m.id}" style="--mec:${m.color}" aria-label="${escapeHtml(`${m.nombre}${pie ? `, ${tuya ? 'tienes ' : ''}${pie}` : ''}`)}">
      <img src="${m.foto}/low.webp" alt="" width="245" height="337" loading="lazy" decoding="async" />
      <strong>${escapeHtml(m.nombre)}</strong>
      <small>${pie}</small>
      ${tuya ? `<span class="pdx-mec-barra"><i style="--ancho:${total && n ? Math.max(4, Math.round((n / total) * 100)) : 0}%"></i></span>` : ''}
    </button>`
  }
  return mecanicasPorEra(totales ? MECANICAS.filter((m) => totales.get(m.id) || mias.get(m.id)) : MECANICAS)
    .map((g) => `<h3 class="pdx-generacion"><span>${escapeHtml(g.era)}</span></h3><div class="pdx-mec-rejilla">${g.mecanicas.map(cuadro).join('')}</div>`)
    .join('')
}

export function especieHtml({ dex, mecanica = null, mecanicas = [], mecanicaPuesta = '', cameos = 0, suyas = 0, viendoCameos = false, tope = Infinity, cartas, tuyas, sinCatalogo = false, grupos = [], puestos = null, deCuantas = null, texto = '', que = 'todas', puedeMarcar = false, idioma = '', idiomas = [], separadas = false, versionesDe = null, tengoVersion = null, masDe = null, marcasDe = null, quiereDe = null }) {
  const nombre = mecanica ? mecanica.nombre : especiePorDex(dex) || `N.º ${dex}`
  const sprite = mecanica ? '' : urlDeSprite(dex)
  const queSon = mecanica ? `carta ${mecanica.nombre}` : viendoCameos ? 'carta en la que sale' : 'carta de este Pokémon'
  const tengo = cartas.filter((c) => tuyas.has(c.id)).length
  const conVersiones = separadas && typeof versionesDe === 'function' && typeof tengoVersion === 'function'
  const cuerpo = cartas.length
    ? `<div class="pdx-cartas">${cartas.slice(0, tope)
        .map((c) => {
          if (conVersiones) {
            return versionesDe(c)
              .filter((v) => (que !== 'faltan' || tengoVersion(c, v.id) === 0) && (que !== 'tengo' || tengoVersion(c, v.id) > 0))
              .map((v) => casillaDeEspecie(c, { version: v, mia: tengoVersion(c, v.id) > 0, copias: tengoVersion(c, v.id), mas: masDe ? masDe(c, v.id) : '', marcas: marcasDe ? marcasDe(c, v.id) : null, quiere: !!quiereDe?.(c) }))
              .join('')
          }
          const mia = tuyas.has(c.id)
          return casillaDeEspecie(c, { mia, mas: masDe ? masDe(c, null) : '', marcas: marcasDe ? marcasDe(c, null) : null, quiere: !!quiereDe?.(c) })
        })
        .join('')}</div>${cartas.length > tope ? `<button type="button" class="btn-outline pdx-mas" id="pdxMas">Ver más (quedan ${cartas.length - tope})</button>` : ''}`
    : sinCatalogo && !mecanica
      ? '<p class="empty-state">El catálogo todavía no sabe de qué Pokémon habla cada carta. En cuanto termine de repasarlo, aquí saldrán todas las de este Pokémon.</p>'
      : puestos && deCuantas
        ? `<p class="empty-state">Ninguna ${escapeHtml(queSon)} encaja con esos filtros.</p>`
        : `<p class="empty-state">No hay ninguna ${escapeHtml(queSon)} en el catálogo.</p>`
  return `
    <!-- UNA MIGA (tanda 474). Era una chapa de 44 px en una fila para ella
         sola —la 458 la hizo chapa para quitar un «enlace pocho», y eso
         estuvo bien—, pero PINGU: «estás ocupando mucho espacio arriba».
         Una miga ocupa un renglón de texto y además dice lo que hace falta
         saber: de dónde vienes, no a dónde vas.

         Y no es un enlace pocho: no va subrayada, no va del azul de los
         enlaces y no compite con el título. El identificador pdxVolver se
         queda igual, que es por el que lo busca quien engancha el clic. -->
    ${migasHtml([{ texto: mecanica ? 'Mecánicas' : 'Pokédex', id: 'pdxVolver' }])}
    <div class="pdx-cabecera">
      <span class="${mecanica ? 'pdx-mec-foto' : 'pdx-sprite pdx-sprite-grande'}">${
        mecanica ? `<img src="${escapeHtml(mecanica.foto)}/low.webp" alt="" width="245" height="337" />` : enLaApp() ? dibujoDeFila({ dex, tengo: 1 }, sprite) : sprite ? `<img src="${escapeHtml(sprite)}" alt="" width="64" height="56"${atributosDeRespaldo(sprite)} />` : ''
      }</span>
      <div>
        <h3>${escapeHtml(nombre)}</h3>
        <p class="subtext">${mecanica ? escapeHtml(mecanica.era) : `N.º ${String(dex).padStart(4, '0')}`}${
          cartas.length ? ` · tienes ${tengo} de ${cartas.length}` : ''
        }${
          deCuantas && deCuantas !== cartas.length ? ` · ${cartas.length} de ${deCuantas} con los filtros` : ''
        }</p>
      </div>
    </div>
    ${trioDeCameosHtml(suyas, cameos, viendoCameos)}
    ${viendoCameos ? '<p class="subtext pdx-cameos-pie">Cartas de otros en las que sale. No cuentan para completarlo.</p>' : ''}
    ${filaDeMecanicasHtml(mecanicas, mecanicaPuesta)}
    ${barraDeEspecie(grupos, (puestos ? Object.values(puestos).reduce((n, s) => n + s.size, 0) : 0) + (idioma ? 1 : 0) + (que !== 'todas' ? 1 : 0), texto, { separadas, puedeMarcar })}
    ${cuerpo}`
}

export function resumenDePokedex({ mio = new Map(), totales = new Map(), total = 1025 } = {}) {
  let registrados = 0
  let masDex = null
  let menosDex = null
  for (const [dex, n] of mio) {
    if (!n) continue
    registrados++
    if (masDex === null || n > mio.get(masDex)) masDex = dex
    if (menosDex === null || n < mio.get(menosDex)) menosDex = dex
  }
  return {
    registrados,
    total,
    mas: masDex === null ? null : { dex: masDex, cuantas: mio.get(masDex) },
    menos: menosDex === null ? null : { dex: menosDex, cuantas: mio.get(menosDex) },
  }
}

export function cabeceraHtml(resumen, { nombreDe = (d) => `#${d}` } = {}) {
  const crudo = resumen.total ? (resumen.registrados / resumen.total) * 100 : 0
  const pct = crudo > 0 && crudo < 10 ? crudo.toFixed(1).replace('.', ',') : Math.round(crudo)
  const miles = (n) => new Intl.NumberFormat('es-ES', { useGrouping: 'always' }).format(n)
  const anillo = `<span class="mc-anillo" style="--pct:${crudo.toFixed(1)}" role="img" aria-label="${escapeHtml(String(pct))} % registrado"><b>${escapeHtml(String(pct))} %</b></span>`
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
    resumen.menos && resumen.menos.dex !== resumen.mas?.dex
      ? diapoHtml('El que menos', `
        <p class="mc-diapo-cifra">${resumen.menos.cuantas}</p>
        <p class="mc-diapo-pie">${escapeHtml(nombreDe(resumen.menos.dex))}</p>`)
      : '',
  ], { idPuntos: 'mcPdxPuntos', etiqueta: 'Qué dato de la Pokédex se está viendo' })
}

