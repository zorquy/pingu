import { escapeHtml } from '../html.js'

export const POR_PAGINA = 9

import { REJILLAS, rejillaDe, TAPAS, TAPA_POR_DEFECTO, tapaGuardada, guardarTapa } from './album-forma.js'
export { REJILLAS, rejillaDe, TAPAS, TAPA_POR_DEFECTO, tapaGuardada, guardarTapa }

export const ACABADOS = ['lona', 'piel', 'mate', 'holo']
export const HOJAS = ['grises', 'negras', 'blancas']
export const CIERRES = ['cremallera', 'ninguno', 'goma']
export const ESTILO_POR_DEFECTO = { acabado: 'lona', hojas: 'grises', cierre: 'cremallera' }
export function estiloDe(estilo) {
  const e = estilo && typeof estilo === 'object' ? estilo : {}
  return {
    acabado: ACABADOS.includes(e.acabado) ? e.acabado : ESTILO_POR_DEFECTO.acabado,
    hojas: HOJAS.includes(e.hojas) ? e.hojas : ESTILO_POR_DEFECTO.hojas,
    cierre: CIERRES.includes(e.cierre) ? e.cierre : ESTILO_POR_DEFECTO.cierre,
  }
}
function cabeceraHtml(pagina, trozo, numeroDe) {
  const numeros = trozo.map((c) => numeroDe(c)).filter((n) => n !== '' && n != null)
  const rango = numeros.length
    ? numeros.length === 1
      ? String(numeros[0])
      : `${numeros[0]} – ${numeros[numeros.length - 1]}`
    : ''
  return (
    '<span class="mc-hoja-cabecera" aria-hidden="true">' +
    `<span>Página ${pagina}</span>` +
    (rango ? `<span>${escapeHtml(rango)}</span>` : '') +
    '</span>'
  )
}

function esquinaHtml(con, lado, p0, deUnaVez, paginas) {
  if (!con) return ''
  if (lado === 'antes' && p0 === 0) return ''
  if (lado === 'despues' && p0 + deUnaVez >= paginas) return ''
  return `<button type="button" class="mc-hoja-esquina mc-hoja-esquina-${lado}" data-esquina="${lado}" aria-label="${lado === 'antes' ? 'Página anterior' : 'Página siguiente'}"></button>`
}

export function archivadorHtml({
  lista,
  pagina = 0,
  deUnaVez = 1,
  pintarBolsillo,
  numeroDe = (c) => c?.local_id ?? '',
  tapa = TAPA_POR_DEFECTO,
  porPagina = POR_PAGINA,
  columnas = 3,
  paginasMin = 1,
  pintarHueco = null,
  // Las esquinas de la hoja, para pasar página tocándolas (760, AL4).
  conEsquinas = false,
  portada = null,
  // 1048: acabado de la tapa, color de las hojas y cierre (ver `estiloDe`).
  estilo = null,
  // 1762: el título de una página y las imágenes que ocupan varios bolsillos.
  tituloDe = null,
  dentroDe = null,
}) {
  const e = estiloDe(estilo)
  const POR_PAGINA = porPagina
  const antes = portada ? 1 : 0
  const paginas = Math.max(1, paginasMin, antes + Math.ceil(lista.length / POR_PAGINA))
  let p0 = Math.min(Math.max(0, pagina), paginas - 1)
  p0 -= p0 % deUnaVez
  const hojas = []
  // Si una de las dos lleva título, las dos le hacen sitio: si no, un lado quedaría más alto.
  const titulos = new Map()
  for (let p = p0; tituloDe && p < Math.min(paginas, p0 + deUnaVez); p++) titulos.set(p, tituloDe(p) || '')
  const conTitulo = [...titulos.values()].some(Boolean)
  const ladoDe = (p) => (deUnaVez > 1 && p === p0 ? 'mc-hoja-izq' : 'mc-hoja-der')
  for (let p = p0; p < Math.min(paginas, p0 + deUnaVez); p++) {
    if (antes && p === 0) {
      hojas.push(`<div class="mc-hoja mc-hoja-portada ${ladoDe(p)}" aria-label="Dentro de la tapa">${portada}${esquinaHtml(conEsquinas, deUnaVez > 1 ? 'antes' : 'despues', p0, deUnaVez, paginas)}</div>`)
      continue
    }
    const desde = (p - antes) * POR_PAGINA
    const trozo = lista.slice(desde, desde + POR_PAGINA)
    hojas.push(
      // Con la tapa delante, la primera hoja de cartas sigue siendo la 1.
      `<div class="mc-hoja ${ladoDe(p)}" data-pagina="${p}" aria-label="Página ${p + 1 - antes}">` +
        cabeceraHtml(p + 1 - antes, trozo, numeroDe) +
        (conTitulo ? `<div class="mc-hoja-titulo">${titulos.get(p)}</div>` : '') +
        trozo.map((item, i) => pintarBolsillo(item, desde + i)).join('') +
        (pintarHueco
          ? Array.from({ length: POR_PAGINA - trozo.length }, (_, k) => pintarHueco(desde + trozo.length + k)).join('')
          : '<span class="mc-bolsillo mc-bolsillo-vacio" aria-hidden="true"></span>'.repeat(POR_PAGINA - trozo.length)) +
        (dentroDe?.(p, conTitulo ? 2 : 1) || '') +
        esquinaHtml(conEsquinas, deUnaVez > 1 && p === p0 ? 'antes' : 'despues', p0, deUnaVez, paginas) +
        '</div>'
    )
  }
  if (hojas.length === 1 && deUnaVez > 1) {
    hojas.push('<div class="mc-hoja mc-hoja-fantasma mc-hoja-der" aria-hidden="true"></div>')
  }
  const lomo = '<span class="mc-lomo" aria-hidden="true"></span>'
  return {
    html:
      `<div class="mc-binder" data-tapa="${escapeHtml(tapa)}" data-acabado="${e.acabado}" data-hojas="${e.hojas}" data-cierre="${e.cierre}"${columnas !== 3 ? ` style="--cols:${Number(columnas)}"` : ''}>` +
      `<div class="mc-archivador${deUnaVez > 1 ? ' mc-dos' : ''}">${hojas.join('')}${lomo}</div>` +
      '</div>',
    paginas,
    pagina: p0,
  }
}

// El texto de «Página 5-6 de 21», que también estaba escrito dos veces.
export function textoDePaginas(pagina, paginas, deUnaVez) {
  if (!paginas) return ''
  const hasta = Math.min(paginas, pagina + deUnaVez)
  return `Página ${pagina + 1}${hasta > pagina + 1 ? `-${hasta}` : ''} de ${paginas}`
}

export function opcionesDeSalto(paginas, deUnaVez, actual) {
  const opciones = []
  for (let p = 0; p < paginas; p += deUnaVez) {
    const hasta = Math.min(paginas, p + deUnaVez)
    opciones.push(
      `<option value="${p}"${p === actual ? ' selected' : ''}>` +
        `Página ${p + 1}${hasta > p + 1 ? `-${hasta}` : ''}` +
        '</option>'
    )
  }
  return opciones.join('')
}
