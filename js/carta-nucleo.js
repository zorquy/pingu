import { escapeHtml } from './html.js'
import { normalizarNombre, claveDeCarta } from './normalizar.js'
import { rutaDeCarta, urlDeImagen, urlDeLogo, rutaDeIlustrador } from './carta-ruta.js'
import { cadenaDeEscaneo, atributosDeEscaneo } from './escaneo-carta.js'
export { cadenaDeEscaneo, atributosDeEscaneo }
import { canonizarCarta, esEnergiaBasica, esPokemon } from './carta-detalle.js'
import { nombreDeSet, eraDeSet, nombreDeCarta, logosDePago } from './catalogo-series.js'
import { tieneCJK } from './texto.js'
import { impresionesDe } from './coleccion-filtros.js'

export {
  aSlug,
  candidatosDeRuta,
  idDeRutaDeColeccion,
  rutaDeCarta,
  rutaDeColeccion,
  filtroDeColeccion,
  urlDeImagen,
  urlDeLogo,
} from './carta-ruta.js'

import {
  TIPOS_ES,
  FASES_ES,
  ENTRENADORES_ES,
  CATEGORIAS_ES,
  RAREZAS_ES,
  tipoEs,
  faseEs,
  categoriaEs,
  rarezaEs,
  rarezaDeCarta,
  rarezaCrudaDeCarta,
  marcaDeRarezaHtml,
  marcaDeCartaHtml,
  entrenadorEs,
  familiaDeBrillo,
} from './carta-traducciones.js'
export {
  TIPOS_ES,
  FASES_ES,
  ENTRENADORES_ES,
  CATEGORIAS_ES,
  RAREZAS_ES,
  tipoEs,
  faseEs,
  categoriaEs,
  rarezaEs,
  rarezaDeCarta,
  rarezaCrudaDeCarta,
  entrenadorEs,
  familiaDeBrillo,
}

export function huellaDeCarta(cartaCruda, conNombresDeAtaque = true) {
  const carta = canonizarCarta(cartaCruda)
  if (!carta || !esPokemon(carta)) return null
  const ataques = Array.isArray(carta.attacks) ? carta.attacks : null
  if (!ataques || !ataques.length) return null
  const trozos = ataques
    .map((a) => [
      conNombresDeAtaque ? normalizarNombre(a?.name) : '',
      String(a?.damage ?? ''),
      (Array.isArray(a?.cost) ? a.cost : []).join('+'),
    ].join('/'))
    .sort()
  return [
    normalizarNombre(carta.name),
    carta.hp ?? '',
    carta.stage ?? '',
    (Array.isArray(carta.types) ? carta.types : []).join('+'),
    trozos.join('|'),
  ].join('·')
}

export function idiomaDeFicha(carta) {
  return carta?.detalle_lang || 'en'
}

export function esLaMismaCarta(a, b) {
  const conNombres = idiomaDeFicha(a) === idiomaDeFicha(b)
  const ha = huellaDeCarta(a, conNombres)
  return Boolean(ha) && ha === huellaDeCarta(b, conNombres)
}

export function subtituloDeCarta(cartaCruda) {
  const carta = canonizarCarta(cartaCruda)
  const partes = []
  if (esPokemon(carta)) {
    if (carta.stage) partes.push(faseEs(carta.stage))
    if (carta.evolve_from) partes.push(`Evoluciona de ${carta.evolve_from}`)
    if (Number.isInteger(carta.hp)) partes.push(`${carta.hp} PS`)
    const tipos = (carta.types || []).map(tipoEs).filter(Boolean)
    if (tipos.length) partes.push(`Tipo ${tipos.join(' / ')}`)
  } else if (carta?.category === 'Trainer') {
    partes.push(entrenadorEs(carta.trainer_type) || 'Entrenador')
  } else if (carta?.category === 'Energy') {
    partes.push(esEnergiaBasica(carta) ? 'Energía básica' : 'Energía especial')
  }
  return partes.join(' · ')
}

function costeDeAtaque(coste) {
  const lista = Array.isArray(coste) ? coste : []
  if (!lista.length) return '<span class="carta-coste-libre">Sin coste</span>'
  return lista.map(puntoDeEnergia).join('')
}

function bloqueAtaques(carta) {
  const ataques = Array.isArray(carta?.attacks) ? carta.attacks : []
  const habilidades = Array.isArray(carta?.abilities) ? carta.abilities : []
  if (!ataques.length && !habilidades.length) return ''
  const filas = [
    ...habilidades.map(
      (h) =>
        '<li class="carta-mov carta-mov-habilidad">' +
        `<p class="carta-mov-nombre"><span class="carta-etiqueta-hab">${escapeHtml(h?.type || 'Habilidad')}</span> ${escapeHtml(h?.name || '')}</p>` +
        (h?.effect ? `<p class="carta-mov-texto">${escapeHtml(h.effect)}</p>` : '') +
        '</li>'
    ),
    ...ataques.map(
      (a) =>
        '<li class="carta-mov">' +
        `<p class="carta-mov-nombre"><span class="carta-mov-coste">${costeDeAtaque(a?.cost)}</span> ${escapeHtml(a?.name || '')}` +
        (a?.damage ? ` <span class="carta-mov-dano">${escapeHtml(a.damage)}</span>` : '') +
        '</p>' +
        (a?.effect ? `<p class="carta-mov-texto">${escapeHtml(a.effect)}</p>` : '') +
        '</li>'
    ),
  ]
  return `<section class="carta-ataques"><h2>Ataques y habilidades</h2><ul class="carta-movs">${filas.join('')}</ul></section>`
}

export const TIPOS_CONOCIDOS = Object.keys(TIPOS_ES)

export const COLUMNAS_FICHA =
  'id,market,set_id,local_id,name,name_es,name_en,image_path,image_scrydex,image_tcggo,category,rarity,rarity_en,types,hp,illustrator,' +
  'stage,evolve_from,retreat,attacks,abilities,weaknesses,resistances,variants,' +
  'trainer_type,energy_type,suffix,description,regulation_mark,detalle_at,detalle_lang,cm_id_product_propio,tp_id_product_propio,' +
  'tcg_sets(id,name,name_en,serie_id,serie_name_en,release_date,card_count_official,card_count_total,tcg_online_code,logo_scrydex,logo_tcggo,logo_path)'

// Las cartas japonesas traen el tipo en kanji (草, 炎…): era el «Tipo sin traducir» del
// registro de errores (1580). Se pasan al nombre en inglés, que es el que conoce la web.
const TIPO_DE_KANJI = { '草': 'Grass', '炎': 'Fire', '水': 'Water', '雷': 'Lightning', '超': 'Psychic', '闘': 'Fighting', '悪': 'Darkness', '鋼': 'Metal', '無': 'Colorless', '竜': 'Dragon', 'フェアリー': 'Fairy' }
export const tipoNormal = (tipo) => TIPO_DE_KANJI[tipo] || tipo

function puntoDeEnergia(crudo) {
  const tipo = tipoNormal(crudo)
  const conocido = TIPOS_CONOCIDOS.includes(tipo)
  const es = conocido ? tipoEs(tipo) : `Tipo sin traducir: ${String(tipo ?? '—')}`
  return (
    `<span class="carta-energia" data-tipo="${escapeHtml(conocido ? tipo : '?')}"` +
    ` title="${escapeHtml(es)}" aria-label="${escapeHtml(es)}"></span>`
  )
}

function bloqueCombate(carta) {
  if (!esPokemon(carta)) return ''
  const sabido = Boolean(carta.detalle_at)
  const uno = (etiqueta, filas) => {
    if (!Array.isArray(filas) && !sabido) return ''
    const lista = Array.isArray(filas) ? filas : []
    const dentro = lista.length
      ? lista
          .map((f) => `${puntoDeEnergia(f?.type)}<span class="carta-mult">${escapeHtml(f?.value || '')}</span>`)
          .join('')
      : '<span class="carta-nada">—</span>'
    return `<div><dt>${etiqueta}</dt><dd class="carta-combate-dato">${dentro}</dd></div>`
  }
  let retirada = ''
  if (Number.isInteger(carta.retreat)) {
    const dentro =
      carta.retreat === 0
        ? '<span class="carta-nada">Gratis</span>'
        : Array.from({ length: carta.retreat }, () => puntoDeEnergia('Colorless')).join('')
    retirada = `<div><dt>Retirada</dt><dd class="carta-combate-dato">${dentro}</dd></div>`
  }
  const hay = (f) => Array.isArray(f) && f.length > 0
  if (!hay(carta.weaknesses) && !hay(carta.resistances) && !retirada) return ''
  const dentro = `${uno('Debilidad', carta.weaknesses)}${uno('Resistencia', carta.resistances)}${retirada}`
  return dentro ? `<dl class="carta-combate">${dentro}</dl>` : ''
}

function bloqueFicha(carta, set) {
  const filas = []
  const total = set?.card_count_official || set?.card_count_total
  if (carta?.local_id) {
    filas.push(['Número', total ? `${carta.local_id} / ${total}` : String(carta.local_id)])
  }
  if (set?.name) filas.push(['Colección', nombreDeSet(set)])
  const cruda = rarezaCrudaDeCarta(carta)
  if (cruda) filas.push(['Rareza', rarezaEs(cruda), marcaDeCartaHtml(carta)])
  if (carta?.regulation_mark) filas.push(['Marca de regulación', carta.regulation_mark])
  if (carta?.illustrator) filas.push(['Ilustración', carta.illustrator, '', rutaDeIlustrador(carta.illustrator)])
  if (set?.release_date) filas.push(['Salió', fechaLarga(set.release_date)])
  if (!filas.length) return ''
  return (
    '<dl class="carta-ficha">' +
    filas.map(([k, v, marca, href]) => `<div><dt>${escapeHtml(k)}</dt><dd>${marca || ''}${href ? `<a href="${escapeHtml(href)}">${escapeHtml(v)}</a>` : escapeHtml(v)}</dd></div>`).join('') +
    '</dl>'
  )
}

export function legalidadEstandar(cartaCruda, legalidad) {
  const marcas = legalidad?.marcas
  if (!Array.isArray(marcas) || !marcas.length) return null
  const carta = canonizarCarta(cartaCruda)
  if (!carta) return null
  if (esEnergiaBasica(carta)) return { estado: 'legal', energia: true }
  const marca = String(carta.regulation_mark || '')
  if (marca && marcas.includes(marca)) return { estado: 'legal', marca }
  if (!marca && !carta.detalle_at) return null
  if (legalidad.reimpresion) return { estado: 'reimpresion', marca }
  return { estado: 'fuera', marca }
}

const TEXTO_LEGALIDAD = {
  legal: 'Legal en Estándar',
  reimpresion: 'Esta impresión no, pero sí una reimpresión',
  fuera: 'No es legal en Estándar',
}

function bloqueLegalidad(carta, legalidad) {
  const ley = legalidadEstandar(carta, legalidad)
  if (!ley) return ''
  const porQue = ley.energia
    ? 'Una energía básica se puede jugar siempre, lleve la marca que lleve.'
    : ley.estado === 'legal'
      ? `Su marca de regulación (${ley.marca}) está entre las de esta temporada: ${legalidad.marcas.join(', ')}.`
      : ley.estado === 'reimpresion'
        ? `Esta copia ${ley.marca ? `lleva la marca ${ley.marca}` : 'no lleva marca de regulación'} y se ha quedado fuera, pero hay otra impresión de la misma carta con una marca legal (${legalidad.marcas.join(', ')}).`
        : `Esta temporada solo valen las marcas ${legalidad.marcas.join(', ')} (la letra pequeña de la esquina), y esta carta no tiene ninguna impresión que las lleve.`
  return (
    `<p class="carta-legal carta-legal-${ley.estado}" title="${escapeHtml(porQue)}">` +
    `<span class="carta-legal-titulo">${escapeHtml(TEXTO_LEGALIDAD[ley.estado])}</span>` +
    `<span class="carta-legal-porque">${escapeHtml(porQue)}</span>` +
    '</p>'
  )
}

const MESES = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio',
  'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre']

export function fechaLarga(iso) {
  const m = String(iso ?? '').match(/^(\d{4})-(\d{2})-(\d{2})/)
  if (!m) return ''
  return `${Number(m[3])} de ${MESES[Number(m[2]) - 1]} de ${m[1]}`
}

export function claveDeJuego(carta) {
  return claveDeCarta(carta?.name)
}

export function clavesDeJuego(carta) {
  const claves = [claveDeCarta(carta?.name), claveDeCarta(carta?.name_es)]
  return [...new Set(claves.filter(Boolean))]
}

export function unirJuego(filas) {
  const lista = (Array.isArray(filas) ? filas : []).filter(Boolean)
  if (lista.length < 2) return lista[0] || null
  const arqs = new Map()
  for (const f of lista) {
    for (const a of Array.isArray(f?.archetypes) ? f.archetypes : []) {
      const clave = claveDeCarta(a?.nombre)
      const previo = arqs.get(clave)
      arqs.set(clave, { nombre: previo?.nombre || a?.nombre, mazos: (previo?.mazos || 0) + (Number(a?.mazos) || 0) })
    }
  }
  const suma = (campo) => lista.reduce((t, f) => t + (Number(f?.[campo]) || 0), 0)
  return {
    decks: suma('decks'),
    total_copies: suma('total_copies'),
    tournaments: Math.max(...lista.map((f) => Number(f?.tournaments) || 0)),
    archetypes: [...arqs.values()].sort((a, b) => b.mazos - a.mazos),
  }
}

export function mediaDeCopias(play) {
  const mazos = Number(play?.decks)
  const copias = Number(play?.total_copies)
  if (!mazos || !Number.isFinite(copias)) return null
  return (copias / mazos).toFixed(1).replace('.', ',')
}

export const MAZOS_MINIMOS = 1

// A partir de aquí una media y un reparto por arquetipo significan algo.
export const MAZOS_PARA_TENDENCIA = 3

export function hayDatosDeJuego(play) {
  return Number(play?.decks) >= MAZOS_MINIMOS
}

export function hayMuestra(play) {
  return Number(play?.decks) >= MAZOS_PARA_TENDENCIA
}

export function bloqueDeJuego(play) {
  if (!hayDatosDeJuego(play)) return ''
  const muestra = hayMuestra(play)
  const media = muestra ? mediaDeCopias(play) : null
  const torneos = Number(play?.tournaments) || 0
  const arqs = Array.isArray(play?.archetypes) ? play.archetypes : []
  const masMazos = arqs.reduce((a, b) => a + (Number(b?.mazos) || 0), 0)
  const otros = Math.max(0, Number(play.decks) - masMazos)

  const copias = Number(play?.total_copies)
  const unaLista = Number(play.decks) === 1 && Number.isFinite(copias) && copias > 0
  const cifras =
    '<dl class="juego-cifras">' +
    `<div><dt>${Number(play.decks) === 1 ? 'Mazo que la lleva' : 'Mazos que la llevan'}</dt>` +
    `<dd>${escapeHtml(play.decks)}</dd></div>` +
    (media ? `<div><dt>Copias de media</dt><dd>${escapeHtml(media)}</dd></div>` : '') +
    (unaLista ? `<div><dt>${copias === 1 ? 'Copia' : 'Copias'}</dt><dd>${escapeHtml(copias)}</dd></div>` : '') +
    (torneos ? `<div><dt>${torneos === 1 ? 'Torneo' : 'Torneos'}</dt><dd>${escapeHtml(torneos)}</dd></div>` : '') +
    '</dl>'

  const filas = !muestra ? [] : [
    ...arqs.map(
      (a) =>
        '<li>' +
        `<span class="juego-arq-nombre">${escapeHtml(a?.nombre || 'Sin catalogar')}</span>` +
        `<span class="juego-arq-barra" style="--parte: ${Math.round(((Number(a?.mazos) || 0) / Number(play.decks)) * 100)}%"></span>` +
        `<span class="juego-arq-num">${escapeHtml(a?.mazos ?? 0)}</span>` +
        '</li>'
    ),
    otros > 0
      ? '<li class="juego-arq-otros">' +
        '<span class="juego-arq-nombre">Otros</span>' +
        `<span class="juego-arq-barra" style="--parte: ${Math.round((otros / Number(play.decks)) * 100)}%"></span>` +
        `<span class="juego-arq-num">${escapeHtml(otros)}</span>` +
        '</li>'
      : '',
  ].filter(Boolean)

  return (
    '<section class="carta-juego">' +
    '<h2>En los torneos de PokeDoc</h2>' +
    cifras +
    (filas.length ? `<p class="juego-donde">Se juega sobre todo en</p><ul class="juego-arqs">${filas.join('')}</ul>` : '') +
    `<p class="juego-pie">` +
    (muestra
      ? ''
      : `Son ${play.decks === 1 ? 'los datos de una sola lista' : `los datos de ${play.decks} listas`}: ` +
        'suficiente para decir que se juega, no para sacar una media ni un mazo típico. ') +
    `Contado sobre las listas públicas de los torneos de PokeDoc. ` +
    `Una lista solo entra aquí cuando su torneo la deja ver.</p>` +
    '<p class="juego-enlace"><a href="/torneos">Ver los torneos</a></p>' +
    '</section>'
  )
}

export function nucleoDeCarta(cartaCruda, set, play = null, legalidad = null) {
  if (!cartaCruda) return ''
  const carta = canonizarCarta(cartaCruda)
  const brillo = familiaDeBrillo(rarezaCrudaDeCarta(carta))
  const escaneo = atributosDeEscaneo(
    cadenaDeEscaneo(carta, set?.tcg_online_code, 'high'),
    "this.replaceWith(Object.assign(document.createElement('div'),{className:'carta-scan-vacio',textContent:'Sin imagen'}))"
  )
  const sub = subtituloDeCarta(carta)
  const alt = `Carta de ${nombreDeCarta(carta)}${set?.name ? ` (${nombreDeSet(set)})` : ''}`
  return (
    '<div class="carta-cabecera">' +
    `<h1>${escapeHtml(nombreDeCarta(carta) || 'Carta')}</h1>` +
    (sub ? `<p class="carta-sub">${escapeHtml(sub)}</p>` : '') +
    '</div>' +
    '<div class="carta-cuerpo">' +
    '<figure class="carta-scan">' +
    (escaneo
      ? `<span class="carta-scan-holo"${brillo ? ` data-brillo="${brillo}"` : ''}><img ${escaneo} alt="${escapeHtml(alt)}" width="600" height="825" loading="eager" decoding="async" fetchpriority="high"></span>`
      : '<div class="carta-scan-vacio">Sin imagen</div>') +
    '</figure>' +
    '<div class="carta-datos">' +
    bloqueFicha(carta, set) +
    bloqueLegalidad(carta, legalidad) +
    bloqueCombate(carta) +
    bloqueAtaques(carta) +
    bloqueDeJuego(play) +
    (carta.description ? `<p class="carta-descripcion">${escapeHtml(carta.description)}</p>` : '') +
    '</div>' +
    '</div>'
  )
}

export function mereceIndexarse(carta, play = null) {
  return Boolean(carta?.detalle_at) && hayMuestra(play)
}

export function fichaDeRejilla(carta, codigoDeSet = null, extra = {}) {
  const attrs = atributosDeEscaneo(cadenaDeEscaneo(carta, codigoDeSet))
  const rareza = rarezaDeCarta(carta)
  const marcas = impresionesDe(carta)
  const pie = extra?.precio || marcas.length > 1
    ? `<span class="coleccion-carta-pie">${extra?.precio ? `<b>${escapeHtml(extra.precio)}</b>` : '<span></span>'}${marcas.length > 1 ? `<span class="coleccion-marcas">${marcas.map((m) => `<em title="${escapeHtml(m.nombre)}">${escapeHtml(m.corto)}</em>`).join('')}</span>` : ''}</span>`
    : ''
  return (
    `<a class="coleccion-carta${extra?.tengo ? ' coleccion-carta-tengo' : ''}" href="${escapeHtml(rutaDeCarta(carta))}">` +
    (attrs
      ? `<img ${attrs} alt="${escapeHtml(nombreDeCarta(carta))}" width="245" height="337" loading="lazy" decoding="async">`
      : '<span class="coleccion-carta-vacia"></span>') +
    `<span class="coleccion-carta-num">${escapeHtml([carta?.local_id || '', rareza || ''].filter(Boolean).join(' · '))}</span>` +
    `<span class="coleccion-carta-nombre">${escapeHtml(nombreDeCarta(carta))}</span>` +
    pie +
    '</a>'
  )
}

export function rejillaDeCartas(cartas, codigoDeSet = null, extraDe = null) {
  const lista = Array.isArray(cartas) ? cartas : []
  if (!lista.length) return ''
  return lista.map((c) => fichaDeRejilla(c, codigoDeSet, extraDe ? extraDe(c) : {})).join('')
}

export function cabeceraDeColeccion(set, cuantasHay = null) {
  if (!set) return ''
  const logo = logosDePago(set)[0] || urlDeLogo(set.logo_path)
  const datos = []
  if (eraDeSet(set)) datos.push(eraDeSet(set))
  if (set.release_date) datos.push(fechaLarga(set.release_date))
  const total = set.card_count_official || set.card_count_total
  if (total) datos.push(`${total} cartas`)
  else if (Number.isInteger(cuantasHay)) datos.push(`${cuantasHay} cartas`)
  return (
    '<div class="coleccion-cabecera">' +
    (logo
      ? `<img class="coleccion-logo" src="${escapeHtml(logo)}" alt="${escapeHtml(nombreDeSet(set))}" loading="eager" decoding="async">`
      : '') +
    `<h1${logo ? ' class="sr-only"' : ''}>${escapeHtml(nombreDeSet(set) || 'Colección')}</h1>` +
    (datos.length ? `<p class="coleccion-datos">${escapeHtml(datos.join(' · '))}</p>` : '') +
    '</div>'
  )
}

export function coleccionMereceIndexarse(set, cuantasCartas = 0) {
  return Boolean(set?.name) && cuantasCartas > 0
}
