import { escapeHtml } from '../html.js'
import { euros } from '../cardmarket.js'

const pct1 = new Intl.NumberFormat('es-ES', { minimumFractionDigits: 1, maximumFractionDigits: 1 })

const ANCHO = 600
const ALTO = 180
const MARGEN = { arriba: 14, abajo: 14, izq: 0, der: 84 }

const ejeConCentimos = new Intl.NumberFormat('es-ES', { style: 'currency', currency: 'EUR', useGrouping: 'always' })
const ejeSinCentimos = new Intl.NumberFormat('es-ES', { style: 'currency', currency: 'EUR', useGrouping: 'always', maximumFractionDigits: 0 })
const ejeCorto = new Intl.NumberFormat('es-ES', { style: 'currency', currency: 'EUR', notation: 'compact', maximumFractionDigits: 1 })
export function rotuloDeEje(v, max = v) {
  const m = Math.abs(max)
  return (m >= 100000 ? ejeCorto : m >= 1000 ? ejeSinCentimos : ejeConCentimos).format(v)
}

export const RANGOS = [
  { id: '1D', dias: 1, nombre: 'un día' },
  { id: '7D', dias: 7, nombre: 'siete días' },
  { id: '1M', dias: 30, nombre: 'un mes' },
  { id: '3M', dias: 90, nombre: 'tres meses' },
  { id: '6M', dias: 180, nombre: 'seis meses' },
  { id: 'MAX', dias: null, nombre: 'todo' },
]

export const RANGO_POR_DEFECTO = 'MAX'

export const RANGOS_CARTERA = [
  { id: '7D', dias: 7, nombre: 'siete días', rotulo: '7D', frase: 'esta semana' },
  { id: '1M', dias: 30, nombre: 'un mes', rotulo: '1M', frase: 'este mes' },
  { id: '6M', dias: 180, nombre: 'seis meses', rotulo: '6M', frase: 'en seis meses' },
  { id: '1A', dias: 365, nombre: 'un año', rotulo: '1A', frase: 'en un año' },
  { id: 'MAX', dias: null, nombre: 'todo', rotulo: 'Todo', frase: null },
]

export function diasDelRango(dias, rango) {
  const r = RANGOS.find((x) => x.id === rango) || RANGOS_CARTERA.find((x) => x.id === rango)
  if (!r || r.dias === null || !dias.length) return dias
  const ultimo = new Date(`${dias[dias.length - 1].dia.slice(0, 10)}T00:00:00Z`)
  const corte = new Date(ultimo.getTime() - r.dias * 86400000).toISOString().slice(0, 10)
  const dentro = dias.filter((d) => d.dia.slice(0, 10) >= corte)
  if (dentro.length >= 2) {
    const i = dias.indexOf(dentro[0])
    const pegadoAlBorde = dentro[0].dia.slice(0, 10) <= corte
    return i > 0 && !pegadoAlBorde ? [dias[i - 1], ...dentro] : dentro
  }
  return []
}

const num = (v) => (Number.isFinite(Number(v)) ? Number(v) : 0)

export function resumenDeValor(filas, { ahora = null } = {}) {
  const dias = (filas || [])
    .map((f) => ({ dia: String(f.dia), valor: num(f.valor), copias: num(f.copias), sinPrecio: num(f.sin_precio) }))
    .filter((f) => /^\d{4}-\d{2}-\d{2}/.test(f.dia))
    .sort((a, b) => a.dia.localeCompare(b.dia))
  if (typeof ahora === 'number' && Number.isFinite(ahora)) {
    const hoy = new Date().toISOString().slice(0, 10)
    const ultimo = dias[dias.length - 1]
    if (!ultimo) dias.push({ dia: hoy, valor: ahora, copias: 0, sinPrecio: 0 })
    else if (ultimo.dia.slice(0, 10) === hoy) ultimo.valor = ahora
    else dias.push({ dia: hoy, valor: ahora, copias: ultimo.copias, sinPrecio: ultimo.sinPrecio })
  }
  if (dias.length < 2) return { dias, bastante: false }
  const primero = dias[0]
  const ultimo = dias[dias.length - 1]
  const cambio = ultimo.valor - primero.valor
  const pct = primero.valor > 0 ? (cambio / primero.valor) * 100 : null
  return {
    dias,
    bastante: true,
    primero,
    ultimo,
    cambio,
    pct,
    sinPrecio: ultimo.sinPrecio,
  }
}

// La fecha, corta y en cristiano: «14 sept».
export function fechaCorta(iso) {
  const d = new Date(`${String(iso).slice(0, 10)}T00:00:00`)
  if (Number.isNaN(d.getTime())) return String(iso).slice(0, 10)
  return d.toLocaleDateString('es-ES', { day: 'numeric', month: 'short' }).replace('.', '')
}

const tono = (cambio) => (cambio > 0 ? 'sube' : cambio < 0 ? 'baja' : 'igual')

// Un porcentaje con su signo, o nada si no se puede calcular (desde cero).
function pctHtml(cambio, base) {
  if (!(base > 0)) return ''
  const p = (cambio / base) * 100
  return `${p > 0 ? '+' : ''}${pct1.format(p)} %`
}

function chipsHtml(diasTodos) {
  const chips = [['7D', '7 d'], ['1M', '30 d']].map(([id, rotulo]) => {
    const tramo = diasDelRango(diasTodos, id)
    if (tramo.length < 2) return ''
    const cubre = (Date.parse(`${tramo[tramo.length - 1].dia.slice(0, 10)}T00:00:00Z`) - Date.parse(`${tramo[0].dia.slice(0, 10)}T00:00:00Z`)) / 86400000
    if (cubre < RANGOS.find((x) => x.id === id).dias) return ''
    const cambio = tramo[tramo.length - 1].valor - tramo[0].valor
    const p = pctHtml(cambio, tramo[0].valor)
    return `<span class="mc-valor-chip ${tono(cambio)}">${rotulo} <b>${escapeHtml(p || `${cambio > 0 ? '+' : ''}${euros(cambio)}`)}</b></span>`
  }).join('')
  return chips ? `<div class="mc-valor-chips">${chips}</div>` : ''
}

function marcaHtml(xPct, yPct) {
  return `<span class="mc-valor-punto" style="--px:${xPct.toFixed(2)}%;--py:${yPct.toFixed(2)}%" aria-hidden="true"></span>`
}

export function graficaHtml(filas, { ahora = null, rango = RANGO_POR_DEFECTO, nombre = 'tu colección' } = {}) {
  const r = resumenDeValor(filas, { ahora })
  if (!r.bastante) {
    const unico = r.dias[0]
    if (!unico) return `<p class="subtext">La primera foto del valor de tu colección se toma esta noche.</p>`
    return `
    <div class="mc-valor-cifras">
      <p class="mc-valor-ahora">${escapeHtml(euros(unico.valor))}</p>
      <p class="mc-valor-cambio igual">hoy, ${escapeHtml(fechaCorta(unico.dia))}</p>
    </div>
    <div class="mc-valor-lienzo igual">
      <svg class="mc-valor-grafica mc-valor-un-punto" viewBox="0 0 ${ANCHO} ${ALTO}" preserveAspectRatio="none" role="img" aria-label="El valor de ${escapeHtml(nombre)} hoy: ${escapeHtml(euros(unico.valor))}. Todavía no hay más días.">
        <line class="mc-valor-base" x1="0" y1="${ALTO / 2}" x2="${ANCHO}" y2="${ALTO / 2}" vector-effect="non-scaling-stroke" />
      </svg>
      ${marcaHtml(50, 50)}
    </div>`
  }
  const hay = RANGOS.map((x) => ({ ...x, dias: diasDelRango(r.dias, x.id) }))
  const elegido = hay.find((x) => x.id === rango && x.dias.length >= 2)
    || hay.find((x) => x.dias.length >= 2 && x.id === RANGO_POR_DEFECTO)
    || hay.filter((x) => x.dias.length >= 2).pop()
  const dias = elegido ? elegido.dias : r.dias
  const primero = dias[0]
  const ultimo = dias[dias.length - 1]
  const cambio = ultimo.valor - primero.valor
  const pct = primero.valor > 0 ? (cambio / primero.valor) * 100 : null

  const valores = dias.map((d) => d.valor)
  const max = Math.max(...valores)
  const min = Math.min(...valores)
  const span = max - min || 1
  const ancho = ANCHO - MARGEN.izq - MARGEN.der
  const alto = ALTO - MARGEN.arriba - MARGEN.abajo
  const x = (i2) => MARGEN.izq + (dias.length === 1 ? ancho / 2 : (i2 / (dias.length - 1)) * ancho)
  const y = (v) => MARGEN.arriba + alto - ((v - min) / span) * alto
  const puntos = dias.map((d, i2) => `${x(i2).toFixed(1)},${y(d.valor).toFixed(1)}`)
  const linea = `M${puntos.join(' L')}`
  // Y el relleno: la misma línea, bajada al suelo y cerrada.
  const relleno = `${linea} L${x(dias.length - 1).toFixed(1)},${ALTO} L${x(0).toFixed(1)},${ALTO} Z`
  const sube = cambio >= 0
  const signo = cambio > 0 ? '+' : ''
  const cuantosDias = Math.max(
    1,
    Math.round(
      (Date.parse(`${ultimo.dia.slice(0, 10)}T00:00:00Z`) - Date.parse(`${primero.dia.slice(0, 10)}T00:00:00Z`)) / 86400000
    )
  )
  const botones = hay
    .map((b) => {
      const puede = b.dias.length >= 2
      const puesto = elegido && b.id === elegido.id
      return `<button type="button" class="mc-valor-rango${puesto ? ' activo' : ''}" data-rango="${b.id}"${puede ? '' : ' disabled'} aria-pressed="${puesto ? 'true' : 'false'}" aria-label="Ver ${escapeHtml(b.nombre)}">${b.id}</button>`
    })
    .join('')

  const alturas = max === min ? [max] : [max, (max + min) / 2, min]
  const rayas = alturas.map((v) => `<line class="mc-valor-raya" x1="0" y1="${y(v).toFixed(1)}" x2="${ANCHO}" y2="${y(v).toFixed(1)}" vector-effect="non-scaling-stroke" />`).join('')
  const rotulos = alturas.map((v) => `<span style="--py:${((y(v) / ALTO) * 100).toFixed(2)}%">${escapeHtml(rotuloDeEje(v, max))}</span>`).join('')
  const medio = dias[Math.floor((dias.length - 1) / 2)]
  const fechas = cuantosDias >= 6 && medio !== primero && medio !== ultimo
    ? [primero, medio, ultimo]
    : [primero, ultimo]
  const ejeFechas = fechas.map((d) => `<span>${escapeHtml(fechaCorta(d.dia))}</span>`).join('')
  const puntosLectura = dias.map((d, i2) => [d.dia.slice(0, 10), Number(d.valor.toFixed(2)), Number(((x(i2) / ANCHO) * 100).toFixed(2)), Number(((y(d.valor) / ALTO) * 100).toFixed(2))])

  return `
    <div class="mc-valor-cifras">
      <p class="mc-valor-ahora">${escapeHtml(euros(ultimo.valor))}</p>
      <p class="mc-valor-cambio ${sube ? 'sube' : 'baja'}">
        ${escapeHtml(signo + euros(cambio))}${pct === null ? '' : ` <span>(${signo}${pct1.format(pct)} %)</span>`}
        en ${cuantosDias === 1 ? 'el último día' : `los últimos ${cuantosDias} días`}
      </p>
    </div>
    ${chipsHtml(r.dias)}
    <div class="mc-valor-lienzo ${tono(cambio)}" data-puntos="${escapeHtml(JSON.stringify(puntosLectura))}">
      <svg class="mc-valor-grafica" viewBox="0 0 ${ANCHO} ${ALTO}" preserveAspectRatio="none"
           role="img" aria-label="El valor de ${escapeHtml(nombre)}, del ${escapeHtml(fechaCorta(primero.dia))} al ${escapeHtml(fechaCorta(ultimo.dia))}: de ${escapeHtml(euros(primero.valor))} a ${escapeHtml(euros(ultimo.valor))}.">
        <defs>
          <linearGradient id="mcValorDegradado" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" class="mc-valor-arriba" />
            <stop offset="100%" class="mc-valor-abajo" />
          </linearGradient>
        </defs>
        ${rayas}
        <path class="mc-valor-area" d="${relleno}" />
        <path class="mc-valor-linea" d="${linea}" vector-effect="non-scaling-stroke" />
      </svg>
      <div class="mc-valor-rotulos" aria-hidden="true">${rotulos}</div>
      ${marcaHtml((x(dias.length - 1) / ANCHO) * 100, (y(ultimo.valor) / ALTO) * 100)}
      <div class="mc-valor-lectura" hidden aria-hidden="true"><span class="mc-valor-lectura-globo"></span></div>
    </div>
    <div class="mc-valor-fechas" aria-hidden="true">${ejeFechas}</div>
    <div class="mc-valor-rangos" role="group" aria-label="En cuántos días se mira">${botones}</div>
    `
}

// `alLeer(valor, dia)` al pasar el dedo y `alLeer(null)` al soltar: en la app la cifra grande
// del Panel es la que cambia (1639), en vez de un globo sobre la línea.
export function engancharLectura(lienzo, alLeer = null) {
  if (!lienzo || lienzo.dataset.lectura) return
  let puntos = []
  try { puntos = JSON.parse(lienzo.dataset.puntos || '[]') } catch { puntos = [] }
  if (puntos.length < 2) return
  lienzo.dataset.lectura = '1'
  const lectura = lienzo.querySelector('.mc-valor-lectura')
  const globo = lienzo.querySelector('.mc-valor-lectura-globo')
  if (!lectura || !globo) return
  const leer = (e) => {
    const caja = lienzo.getBoundingClientRect()
    if (!caja.width) return
    const pct = Math.min(100, Math.max(0, ((e.clientX - caja.left) / caja.width) * 100))
    let i = 0
    let mejor = Infinity
    for (let k = 0; k < puntos.length; k++) {
      const d = Math.abs(puntos[k][2] - pct)
      if (d < mejor) { mejor = d; i = k }
    }
    const [dia, valor, px, py] = puntos[i]
    lienzo.style.setProperty('--lx', `${px}%`)
    lienzo.style.setProperty('--ly', `${py}%`)
    lectura.classList.toggle('a-la-izquierda', px > 60)
    globo.innerHTML = `<b>${escapeHtml(euros(valor))}</b> ${escapeHtml(fechaCorta(dia))}`
    lectura.hidden = false
    alLeer?.(valor, dia)
  }
  const soltar = () => { if (lectura.hidden) return; lectura.hidden = true; alLeer?.(null) }
  lienzo.addEventListener('pointermove', leer)
  lienzo.addEventListener('pointerdown', leer)
  if (alLeer) lienzo.addEventListener('pointerup', soltar)
  lienzo.addEventListener('pointerleave', soltar)
  lienzo.addEventListener('pointercancel', soltar)
}

const conMiles = new Intl.NumberFormat('es-ES', { style: 'currency', currency: 'EUR', useGrouping: 'always' })
export const eurosConMiles = (v) => conMiles.format(Number(v) || 0)

export function carteraHtml(filas, { ahora = null, rango = '1M', nombre = 'tu colección' } = {}) {
  const r = resumenDeValor(filas, { ahora })
  if (!r.bastante) {
    const unico = r.dias[0]
    if (!unico) return `<p class="mc-valor-cambio igual">La primera foto se toma esta noche</p>`
    return `<p class="mc-valor-cambio igual">hoy, ${escapeHtml(fechaCorta(unico.dia))}</p>
    <div class="mc-valor-lienzo igual">
      <svg class="mc-valor-grafica mc-valor-un-punto" viewBox="0 0 ${ANCHO} ${ALTO}" preserveAspectRatio="none" role="img" aria-label="El valor de ${escapeHtml(nombre)} hoy: ${escapeHtml(euros(unico.valor))}. Todavía no hay más días.">
        <line class="mc-valor-base" x1="0" y1="${ALTO / 2}" x2="${ANCHO}" y2="${ALTO / 2}" vector-effect="non-scaling-stroke" />
      </svg>
      ${marcaHtml(98, 50)}
    </div>`
  }
  // `tramo` y no `dias`: la tabla ya usa `dias` para el NÚMERO de días.
  const hay = RANGOS_CARTERA.map((x) => ({ ...x, tramo: diasDelRango(r.dias, x.id) }))
  const elegido = hay.find((x) => x.id === rango && x.tramo.length >= 2)
    || hay.find((x) => x.id === '1M' && x.tramo.length >= 2)
    || hay.find((x) => x.id === 'MAX')
  const dias = elegido.tramo.length >= 2 ? elegido.tramo : r.dias
  const primero = dias[0]
  const ultimo = dias[dias.length - 1]
  const cambio = ultimo.valor - primero.valor
  const pct = primero.valor > 0 ? (cambio / primero.valor) * 100 : null
  const cuantosDias = Math.max(1, Math.round((Date.parse(`${ultimo.dia.slice(0, 10)}T00:00:00Z`) - Date.parse(`${primero.dia.slice(0, 10)}T00:00:00Z`)) / 86400000))
  const frase = elegido.frase && cuantosDias >= elegido.dias
    ? elegido.frase
    : cuantosDias === 1 ? 'en un día' : `en ${cuantosDias} días`
  // Arriba y abajo con margen, y a los lados NADA: de borde a borde.
  const valores = dias.map((d) => d.valor)
  const max = Math.max(...valores)
  const min = Math.min(...valores)
  const span = max - min || 1
  const arriba = 20
  const alto = ALTO - arriba - 28
  const fin = ANCHO - 20
  const x = (i) => (dias.length === 1 ? fin / 2 : (i / (dias.length - 1)) * fin)
  const y = (v) => arriba + alto - ((v - min) / span) * alto
  const linea = `M${dias.map((d, i) => `${x(i).toFixed(1)},${y(d.valor).toFixed(1)}`).join(' L')}`
  const relleno = `${linea} L${fin},${ALTO} L0,${ALTO} Z`
  const puntosLectura = dias.map((d, i) => [d.dia.slice(0, 10), Number(d.valor.toFixed(2)), Number(((x(i) / ANCHO) * 100).toFixed(2)), Number(((y(d.valor) / ALTO) * 100).toFixed(2))])
  const t = tono(cambio)
  const flecha = cambio > 0
    ? '<span class="mc-valor-flecha" aria-hidden="true"></span><span class="sr-only">Sube </span>'
    : cambio < 0 ? '<span class="mc-valor-flecha abajo" aria-hidden="true"></span><span class="sr-only">Baja </span>' : ''
  const signo = ''
  const botones = hay.map((b) => {
    const puede = b.tramo.length >= 2 || b.id === 'MAX'
    const puesto = b.id === elegido.id
    return `<button type="button" class="mc-valor-rango${puesto ? ' activo' : ''}" data-rango="${b.id}"${puede ? '' : ' disabled'} aria-pressed="${puesto ? 'true' : 'false'}" aria-label="Ver ${escapeHtml(b.nombre)}">${escapeHtml(b.rotulo)}</button>`
  }).join('')
  return `<p class="mc-valor-cambio ${t}">${flecha}${escapeHtml(signo + eurosConMiles(Math.abs(cambio)))}${pct === null ? '' : ` · ${escapeHtml(pct1.format(Math.abs(pct)))} %`} <span class="mc-valor-frase">${escapeHtml(frase)}</span></p>
    <div class="mc-valor-lienzo ${t}" data-puntos="${escapeHtml(JSON.stringify(puntosLectura))}">
      <svg class="mc-valor-grafica" viewBox="0 0 ${ANCHO} ${ALTO}" preserveAspectRatio="none" role="img" aria-label="El valor de ${escapeHtml(nombre)}, del ${escapeHtml(fechaCorta(primero.dia))} al ${escapeHtml(fechaCorta(ultimo.dia))}: de ${escapeHtml(euros(primero.valor))} a ${escapeHtml(euros(ultimo.valor))}.">
        <defs>
          <linearGradient id="mcValorDegradado" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" class="mc-valor-arriba" />
            <stop offset="100%" class="mc-valor-abajo" />
          </linearGradient>
        </defs>
        <path class="mc-valor-area" d="${relleno}" />
        <path class="mc-valor-linea" d="${linea}" vector-effect="non-scaling-stroke" />
      </svg>
      ${marcaHtml((x(dias.length - 1) / ANCHO) * 100, (y(ultimo.valor) / ALTO) * 100)}
      <div class="mc-valor-lectura" hidden aria-hidden="true"><span class="mc-valor-lectura-globo"></span></div>
    </div>
    <div class="mc-valor-rangos" role="group" aria-label="En cuántos días se mira">${botones}</div>
    `
}
