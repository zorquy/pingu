import { escapeHtml } from './html.js'
import { euros, dolares, precioParaIdioma, idiomaDe, estadoDe, enlaceCardmarket, enlaceTcgplayer, IDIOMAS, IDIOMAS_CON_PRECIO, IDIOMA_POR_DEFECTO, ESTADO_POR_DEFECTO, idiomaDePrecioDelSet } from './cardmarket.js'
import { marcaCardmarket } from './cardmarket-marca.js'
import { icons } from './icons.js'

export const CASAS_GRADEO = ['psa', 'bgs', 'cgc', 'ace', 'tag', 'sgc']

const fecha = (iso) => {
  const d = new Date(iso)
  return Number.isNaN(d.getTime()) ? '' : d.toLocaleDateString('es-ES', { day: 'numeric', month: 'short' })
}

export function gradeadasDe(gradeadas, { maximo = 8 } = {}) {
  const fuera = []
  const meter = (casa, nota, valor, moneda, ventas = null) => {
    const v = Number(valor)
    const n = String(nota || '').replace(new RegExp(`^${casa}`, 'i'), '').trim()
    if (!CASAS_GRADEO.includes(casa) || !n || !Number.isFinite(v) || v <= 0) return
    if (fuera.some((g) => g.casa === casa.toUpperCase() && g.nota === n)) return
    fuera.push({ casa: casa.toUpperCase(), nota: n, valor: v, moneda, ventas })
  }
  for (const [casa, notas] of Object.entries(gradeadas?.cardmarket || {})) {
    if (!notas || typeof notas !== 'object') continue
    for (const [nota, valor] of Object.entries(notas)) meter(casa.toLowerCase(), nota, valor, 'EUR')
  }
  for (const [casa, notas] of Object.entries(gradeadas?.ebay || {})) {
    if (!notas || typeof notas !== 'object') continue
    for (const [nota, dato] of Object.entries(notas)) meter(casa.toLowerCase(), nota, dato?.median_price, 'USD', dato?.sample_size ?? null)
  }
  const orden = (g) => CASAS_GRADEO.indexOf(g.casa.toLowerCase()) * 100 - (parseFloat(g.nota) || 0)
  return fuera.sort((a, b) => orden(a) - orden(b)).slice(0, maximo)
}

const cifraGradeada = (g) => (g.moneda === 'USD' ? dolares(g.valor) : euros(g.valor))

const fmtEntero = new Intl.NumberFormat('es-ES', { maximumFractionDigits: 0, useGrouping: 'always' })
const rangoHtml = (min, max) => `${fmtEntero.format(min)} – ${fmtEntero.format(max)} €`.replace(/ /g, '\u00a0')

export function chapasDeGradeadas(gradeadas) {
  const lista = gradeadasDe(gradeadas, { maximo: 24 })
  if (!lista.length) return ''
  const hayEbay = lista.some((g) => g.moneda === 'USD')
  const casas = [...new Set(lista.map((g) => g.casa))]
  const mejor = lista.find((g) => g.casa === 'PSA' && g.nota === '10') || lista[0]
  const filas = casas.map((casa) => `<div class="pv-casa-fila"><span class="pv-chapa pv-gradeada pv-casa" data-casa="${escapeHtml(casa)}"><b>${escapeHtml(casa)}</b></span><span class="pv-casa-notas">${lista.filter((g) => g.casa === casa)
    .map((g) => `<span class="pv-nota" title="${escapeHtml(g.moneda === 'USD' ? `Vendida en eBay${g.ventas ? ` (${g.ventas} ${g.ventas === 1 ? 'venta' : 'ventas'})` : ''}` : 'En venta en Cardmarket')}"><b>${escapeHtml(g.nota)}</b> ${cifraGradeada(g)}</span>`)
    .join('')}</span></div>`).join('')
  return `<details class="pv-fuente pv-gradeadas-fuente"><summary class="pv-fuente-cab pv-gradeadas-cab"><span class="pv-fuente-nombre">Gradeadas</span><span class="pv-gradeadas-resumen"><span class="pv-chapa pv-gradeada" data-casa="${escapeHtml(mejor.casa)}"><b>${escapeHtml(mejor.casa)} ${escapeHtml(mejor.nota)}</b> ${cifraGradeada(mejor)}</span><span class="pv-pie">${lista.length} ${lista.length === 1 ? 'nota' : 'notas'} · ${casas.length} ${casas.length === 1 ? 'casa' : 'casas'}</span></span></summary><div class="pv-gradeadas pv-casas">${filas}</div>${hayEbay ? '<p class="pv-pie">Los dólares son ventas en eBay; los euros, en venta en Cardmarket.</p>' : ''}</details>`
}

export function engancharVentasGradeadas(raiz, cardId) {
  const detalles = raiz?.querySelector?.('.pv-gradeadas-fuente')
  if (!detalles || !cardId) return
  const abrir = () => {
    if (!detalles.open) return
    import('./ventas-gradeadas.js').then((m) => m.montarVentas(detalles, cardId)).catch(() => {})
  }
  detalles.addEventListener('toggle', abrir)
  abrir()
}

// La frase pequeña bajo la cifra: de qué es ese número.
export function deQueEs(p, { idioma, estado = ESTADO_POR_DEFECTO, precio = null } = {}) {
  if (!p) return ''
  const cuando = precio?.actualizadoTcggo || precio?.actualizado
  const dia = cuando ? ` · ${fecha(cuando)}` : ''
  if (p.origen === 'cardmarket-idioma') return `mínimo en ${idiomaDe(idioma).nombre.toLowerCase()} en Cardmarket · NM${dia}`
  if (p.origen === 'cardmarket') return p.fuente === 'media30' ? `media de ventas de 30 días en Cardmarket, cualquier idioma${dia}` : p.fuente === 'tendencia' ? `tendencia en Cardmarket, cualquier idioma${dia}` : `mínimo en Cardmarket, cualquier idioma y estado${dia}`
  return p.dolares ? `TCGplayer, ${dolares(p.dolares)} convertidos a ojo` : `TCGplayer, en euros${dia}`
}

export function banderaHtml(idioma) {
  return `<i class="pv-bandera" data-idioma="${escapeHtml(idioma)}" aria-hidden="true"></i>`
}

// El idioma, con su bandera; las letras se quedan para quien no la ve.
export const lengua = (id) => (id ? `<span class="tdm-idi" title="${escapeHtml(idiomaDe(id)?.nombre || id)}">${banderaHtml(id)}<span class="sr-only">${escapeHtml(String(id).toUpperCase())}</span></span>` : '')

export function chipDeIdiomaHtml(i, activo = false, { noSalio = '' } = {}) {
  const texto = i.id ? i.id.toUpperCase() : i.nombre
  const titulo = noSalio ? `${i.nombre}: no salió en ${noSalio}` : i.nombre
  return `<button type="button" class="mc-idioma-chip${activo ? ' activo' : ''}" role="radio" aria-checked="${activo ? 'true' : 'false'}" data-idioma="${escapeHtml(i.id)}" aria-label="${escapeHtml(titulo)}" title="${escapeHtml(titulo)}"${noSalio ? ' disabled' : ''}>${i.id ? banderaHtml(i.id) : ''}<span>${escapeHtml(texto)}</span></button>`
}

export function rangoDeIdiomas(precio) {
  const por = precio?.porIdioma || null
  if (!por) return null
  const lista = IDIOMAS_CON_PRECIO.filter((id) => por[id]).map((id) => ({ id, valor: por[id] }))
  if (lista.length < 2) return null
  const orden = [...lista].sort((a, b) => a.valor - b.valor)
  return { min: orden[0].valor, max: orden[orden.length - 1].valor, barato: orden[0].id, caro: orden[orden.length - 1].id }
}

// La PSA 10, que es la cifra que la gente mira primero de las gradeadas.
export function psa10De(gradeadas) {
  return gradeadasDe(gradeadas, { maximo: 50 }).find((g) => g.casa === 'PSA' && g.nota === '10') || null
}

export function burbujasDe(precio, { idioma = IDIOMA_POR_DEFECTO, estado = ESTADO_POR_DEFECTO } = {}) {
  const p = precioParaIdioma(precio, idioma)
  const burbujas = [
    `<div class="pv-burbuja pv-burbuja-principal"><span class="pv-rotulo">Precio</span>${p ? `<p class="pv-cifra">${euros(p.valor)}</p><p class="pv-de">${escapeHtml(deQueEs(p, { idioma, estado, precio }))}</p>` : '<p class="pv-cifra pv-sin">Sin precio</p><p class="pv-de">Ni Cardmarket ni TCGplayer la tienen todavía.</p>'}</div>`,
  ]
  if (precio?.tpEur) burbujas.push(`<div class="pv-burbuja"><span class="pv-rotulo">TCGplayer</span><p class="pv-cifra-2">${euros(precio.tpEur)}</p><p class="pv-de">mercado US, en euros</p></div>`)
  const psa = psa10De(precio?.gradeadas)
  if (psa) burbujas.push(`<div class="pv-burbuja"><span class="pv-rotulo">PSA 10</span><p class="pv-cifra-2">${cifraGradeada(psa)}</p><p class="pv-de">${psa.moneda === 'USD' ? `vendidas en eBay${psa.ventas ? ` · ${psa.ventas} ${psa.ventas === 1 ? 'venta' : 'ventas'}` : ''}` : 'en venta en Cardmarket'}</p></div>`)
  const rango = rangoDeIdiomas(precio)
  if (rango) burbujas.push(`<div class="pv-burbuja"><span class="pv-rotulo">Entre idiomas</span><p class="pv-cifra-2">${rangoHtml(rango.min, rango.max)}</p><p class="pv-de">${escapeHtml(idiomaDe(rango.barato).nombre.toLowerCase())}, la más barata</p></div>`)
  return `<div class="pv-burbujas">${burbujas.join('')}</div>`
}

export function chapasDeImpresiones(variantes, variante, { pulsables = false, precio = null, idioma = IDIOMA_POR_DEFECTO } = {}) {
  const lista = (variantes || []).filter((v) => v?.id && v?.nombre)
  if (lista.length < 2) return ''
  const p = precioParaIdioma(precio, idioma)
  return `<div class="pv-impresiones"><span class="pv-rotulo">Impresión</span>${lista
    .map((v) => {
      const activa = v.id === variante
      const dentro = `<b>${escapeHtml(v.nombre)}</b>${activa && p ? `<span>${euros(p.valor)}</span>` : ''}`
      return pulsables
        ? `<button type="button" class="pv-impresion${activa ? ' pv-activa' : ''}" data-variante="${escapeHtml(v.id)}"${activa ? ' aria-pressed="true"' : ''}>${dentro}</button>`
        : `<span class="pv-impresion${activa ? ' pv-activa' : ''}" data-variante="${escapeHtml(v.id)}">${dentro}</span>`
    })
    .join('')}</div>`
}

export function fuenteCardmarket(precio, { idioma = IDIOMA_POR_DEFECTO, estado = ESTADO_POR_DEFECTO, variante = 'normal', nombre = '', rotuloActivo = 'tu idioma' } = {}) {
  const enlace = (id) => enlaceCardmarket({ idProduct: precio?.idProduct, url: precio?.url, dudoso: precio?.dudoso, idioma: id, estado, variante, nombre })
  const e = estadoDe(estado)
  const conProducto = Boolean(precio?.idProduct && !precio?.dudoso)
  const boton = `<a class="btn-cardmarket pv-boton" href="${escapeHtml(enlace(idioma))}" target="_blank" rel="noopener" title="${escapeHtml(conProducto ? `Cardmarket, ${idiomaDe(idioma).nombre.toLowerCase()} · ${e.nombre}` : 'Buscar en Cardmarket')}">${marcaCardmarket(18)}<span>Cardmarket</span></a>`
  const por = precio?.porIdioma || null
  const filas = []
  if (por) {
    for (const id of IDIOMAS_CON_PRECIO) {
      if (!por[id]) continue
      const activa = id === idioma
      filas.push(`<tr class="pv-fila${activa ? ' pv-activa' : ''}"><td><a class="pv-fila-enlace" href="${escapeHtml(enlace(id))}" target="_blank" rel="noopener" title="${escapeHtml(`Cardmarket, ${idiomaDe(id).nombre.toLowerCase()} · ${e.nombre}`)}">${banderaHtml(id)}<span>${escapeHtml(idiomaDe(id).nombre)}</span>${activa ? `<span class="pv-chapa pv-chapa-tuya">${escapeHtml(rotuloActivo)}</span>` : ''}</a></td><td class="pv-precio">${euros(por[id])}</td></tr>`)
    }
  } else {
    const general = !precio?.dudoso ? precio?.desde || precio?.tendencia || precio?.media30 || null : null
    if (general) filas.push(`<tr class="pv-fila"><td><a class="pv-fila-enlace" href="${escapeHtml(enlace(idioma))}" target="_blank" rel="noopener"><span>Cualquier idioma</span></a></td><td class="pv-precio">${euros(general)}</td></tr>`)
  }
  return `<div class="pv-fuente pv-cardmarket"><div class="pv-fuente-cab"><span class="pv-fuente-nombre">Cardmarket</span>${boton}</div>${
    filas.length
      ? `<table class="pv-tabla"><thead><tr><th>Idioma</th><th>Mínimo ${escapeHtml(e.id)}</th></tr></thead><tbody>${filas.join('')}</tbody></table><p class="pv-pie">${por ? 'Cada fila abre Cardmarket con ese idioma puesto.' : 'Precio de la guía general; el botón abre Cardmarket con tu idioma y estado.'}</p>`
      : ''
  }</div>`
}

export function fuenteTcgplayer(precio, tcgplayerId) {
  const tp = enlaceTcgplayer(tcgplayerId)
  if (!tp && !precio?.tpEur) return ''
  const filas = []
  if (precio?.tpEur) filas.push(`<tr class="pv-fila"><td><span class="pv-fila-enlace">Precio de mercado, en euros</span></td><td class="pv-precio">${euros(precio.tpEur)}</td></tr>`)
  if (precio?.tpMidEur) filas.push(`<tr class="pv-fila"><td><span class="pv-fila-enlace">Precio medio</span></td><td class="pv-precio">${euros(precio.tpMidEur)}</td></tr>`)
  return `<div class="pv-fuente pv-tcgplayer"><div class="pv-fuente-cab"><span class="pv-fuente-nombre">TCGplayer</span>${tp ? `<a class="btn-tcgplayer pv-boton" href="${escapeHtml(tp)}" target="_blank" rel="noopener">${icons.zap(16)}<span>TCGplayer</span></a>` : ''}</div>${filas.length ? `<table class="pv-tabla"><tbody>${filas.join('')}</tbody></table>` : ''}</div>`
}

// El bloque entero.
export function bloqueDePrecio(precio, { idioma = IDIOMA_POR_DEFECTO, estado = ESTADO_POR_DEFECTO, variante = 'normal', nombre = '', tcgplayerId = null, extraBotones = '', variantes = [], impresionesPulsables = false, rotuloActivo = 'tu idioma' } = {}) {
  return `<div class="pv">
    ${burbujasDe(precio, { idioma, estado })}
    ${chapasDeImpresiones(variantes, variante, { pulsables: impresionesPulsables, precio, idioma })}
    ${fuenteCardmarket(precio, { idioma, estado, variante, nombre, rotuloActivo })}
    ${fuenteTcgplayer(precio, tcgplayerId)}
    ${extraBotones ? `<div class="pv-botones">${extraBotones}</div>` : ''}
    ${chapasDeGradeadas(precio?.gradeadas)}
  </div>`
}

export function tarjetasDePrecio(precio, { idioma = IDIOMA_POR_DEFECTO, estado = ESTADO_POR_DEFECTO, variante = 'normal', nombre = '', tcgplayerId = null, rotuloActivo = 'tu idioma', idiomasDelSet = null } = {}) {
  if (rotuloActivo !== 'tu copia') {
    const delSet = idiomaDePrecioDelSet(idioma, idiomasDelSet)
    if (delSet !== idioma) { idioma = delSet; rotuloActivo = '' }
  }
  const enlace = (id) => enlaceCardmarket({ idProduct: precio?.idProduct, url: precio?.url, dudoso: precio?.dudoso, idioma: id, estado, variante, nombre })
  const e = estadoDe(estado)
  const por = precio?.porIdioma || {}
  const p = precioParaIdioma(precio, idioma)
  // Sin copias NM en tu idioma (1605): si TCGGO da precio de OTROS idiomas y del tuyo no,
  // es que no hay ninguna NM a la venta. Se dice, y las referencias van aparte con su
  // nombre; antes la casilla con tu bandera enseñaba el mínimo de cualquier idioma y
  // estado (el Rayquaza-EX a «35 €» en español).
  const sinNm = !por[idioma] && Object.keys(por).length > 0
  const refs = sinNm ? [precio?.media30 ? `<span>Ventas de los últimos 30 días, todos los idiomas: <b>${euros(precio.media30)}</b></span>` : '', precio?.desde ? `<span>La más barata de cualquier idioma y estado: <b>${euros(precio.desde)}</b></span>` : ''].join('') : ''
  const delSet = Array.isArray(idiomasDelSet) && idiomasDelSet.length ? IDIOMAS_CON_PRECIO.filter((id) => idiomasDelSet.includes(id)) : null
  const otros = (delSet || IDIOMAS_CON_PRECIO.filter((id) => por[id])).filter((id) => id !== idioma)
  const cab = (id, extra = '') => `<span class="pv-t-cab">${banderaHtml(id)}<b>${escapeHtml(String(id).toUpperCase())}</b>${extra}</span>`
  const titulo = (id) => `Cardmarket, ${idiomaDe(id).nombre.toLowerCase()} · ${e.nombre}`
  const tarjetas = [
    `<a class="pv-tarjeta pv-tarjeta-tuya" href="${escapeHtml(enlace(idioma))}" target="_blank" rel="noopener" title="${escapeHtml(precio?.idProduct && !precio?.dudoso ? titulo(idioma) : 'Buscar en Cardmarket')}">${cab(idioma, rotuloActivo ? `<span class="pv-chapa-tuya">${escapeHtml(rotuloActivo)}</span>` : '')}${
      sinNm
        ? `<span class="pv-cifra pv-sin">Sin copias NM</span><span class="pv-de">Ahora no hay ninguna en ${escapeHtml(idiomaDe(idioma).nombre.toLowerCase())} a la venta en Cardmarket.</span>`
        : p
        ? `<span class="pv-cifra">${euros(p.valor)}</span><span class="pv-de">${escapeHtml(deQueEs(p, { idioma, estado, precio }))}</span>`
        : '<span class="pv-cifra pv-sin">Sin precio</span><span class="pv-de">Ni Cardmarket ni TCGplayer la tienen todavía.</span>'
    }</a>`,
    ...otros.map((id) => `<a class="pv-tarjeta${por[id] ? '' : ' pv-tarjeta-sin'}" href="${escapeHtml(enlace(id))}" target="_blank" rel="noopener" title="${escapeHtml(titulo(id))}">${cab(id)}<span class="pv-t-cifra">${por[id] ? euros(por[id]) : 'sin precio'}</span><span class="pv-t-nombre">${escapeHtml(idiomaDe(id).nombre)}</span></a>`),
  ]
  const tp = enlaceTcgplayer(tcgplayerId)
  if (precio?.tpEur || tp) {
    const dentro = `<span class="pv-t-cab"><b>TCGplayer</b></span><span class="pv-t-cifra">${precio?.tpEur ? euros(precio.tpEur) : 'ver precio'}</span><span class="pv-t-nombre">EE. UU.${precio?.tpEur ? ', en euros' : ''}</span>`
    tarjetas.push(tp ? `<a class="pv-tarjeta pv-tarjeta-tcg btn-tcgplayer${precio?.tpEur ? '' : ' pv-tarjeta-sin'}" href="${escapeHtml(tp)}" target="_blank" rel="noopener">${dentro}</a>` : `<div class="pv-tarjeta pv-tarjeta-tcg">${dentro}</div>`)
  }
  return `<div class="pv pv-con-tarjetas"><div class="pv-tarjetas">${tarjetas.join('')}</div>${refs ? `<p class="pv-refs">${refs}</p>` : ''}${tambienSalioEn(idiomasDelSet, idioma, enlace)}${chapasDeGradeadas(precio?.gradeadas)}</div>`
}
function tambienSalioEn(idiomasDelSet, idioma, enlace) {
  const sin = IDIOMAS.map((i) => i.id).filter((id) => (idiomasDelSet || []).includes?.(id) && id !== idioma && !IDIOMAS_CON_PRECIO.includes(id))
  if (!sin.length) return ''
  const uno = (id) => {
    const dentro = `${banderaHtml(id)}${escapeHtml(idiomaDe(id).nombre.toLowerCase())}`
    return idiomaDe(id).cm ? `<a href="${escapeHtml(enlace(id))}" target="_blank" rel="noopener">${dentro}</a>` : `<span>${dentro}</span>`
  }
  const lista = sin.length > 1 ? `${sin.slice(0, -1).map(uno).join(', ')} y ${uno(sin[sin.length - 1])}` : uno(sin[0])
  return `<p class="pv-tambien">También salió en ${lista}. De ${sin.length > 1 ? 'esos' : 'ese'} no hay precio todavía.</p>`
}
