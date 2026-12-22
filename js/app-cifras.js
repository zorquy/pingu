// ESTADÍSTICAS Y MOVIMIENTOS EN LA APP (tanda 1651). Las mismas cuentas de js/mi-coleccion/
// panel.js y movimientos.js, que son quienes llaman aquí, con otra cara: una cifra en grande,
// las cartas a la vista y una sola barra en vez de cinco. En la web no se baja.
import { escapeHtml } from './html.js'
import { icons } from './icons.js'
import { rutaDeCarta } from './carta-ruta.js'
import { cadenaDeEscaneo, atributosDeEscaneo } from './escaneo-carta.js'
import { banderaHtml } from './precio-vista.js'
import { IDIOMAS } from './cardmarket.js'

const foto = (c, clase = '') => { const e = c && atributosDeEscaneo(cadenaDeEscaneo(c)); return e ? `<img${clase ? ` class="${clase}"` : ''} ${e} alt="" width="245" height="342" loading="lazy" decoding="async" />` : `<span class="app-sinfoto ${clase}"></span>` }
const enlace = (c, clase, dentro, nombre) => `<a class="${clase}" href="${escapeHtml(c ? rutaDeCarta(c) : '#')}"${c ? ` data-carta="${escapeHtml(c.id)}"` : ''}${nombre ? ` aria-label="${escapeHtml(nombre)}"` : ''}>${dentro}</a>`
const miles = (n) => Number(n).toLocaleString('es-ES', { useGrouping: 'always' })

// De una lista larga, las cinco primeras y «Otras»: seis trozos es lo que se distingue.
export function conOtras(filas, tope = 5) {
  if (filas.length <= tope + 1) return filas
  return [...filas.slice(0, tope), ['Otras', filas.slice(tope).reduce((s, [, n]) => s + n, 0)]]
}

// Las dos barras del balance, a escala: la mayor es el ancho entero y la otra, su parte
// (con un mínimo para que quepa la cifra).
export function anchosDeBalance(pagado, valor) {
  const mayor = Math.max(pagado, valor, 1)
  const de = (x) => Math.max(38, Math.round((x / mayor) * 100))
  return { pagado: de(pagado), valor: de(valor) }
}

const tramo = (titulo, dentro, ir = '') => `<section class="app-cif-tramo"><h2>${ir ? `<a href="${ir}">${escapeHtml(titulo)}${icons.chevronRight(18)}</a>` : escapeHtml(titulo)}</h2>${dentro}</section>`

export function estadisticasHtml({ balance, valiosas = [], rarezas = [], idiomas = [], das = { copias: 0, cartas: [] }, nombreDe, euros }) {
  const sube = balance.diferencia >= 0
  const a = anchosDeBalance(balance.pagado, balance.valor)
  const cabeza = balance.hayBalance
    ? `<section class="app-cif-cabeza"><p class="app-cif-gordo ${sube ? 'sube' : 'baja'}">${sube ? '+' : '−'}${escapeHtml(euros(Math.abs(balance.diferencia)))}</p>
        <p class="app-cif-sub">${sube ? 'has ganado' : 'has perdido'} con ${balance.copias === 1 ? 'la carta' : `las ${miles(balance.copias)} cartas`} de las que apuntaste el precio</p>
        <div class="app-cif-barras"><p style="--a:${a.pagado}%"><span>Pagaste</span><b>${escapeHtml(euros(balance.pagado))}</b></p><p class="${sube ? 'sube' : 'baja'}" style="--a:${a.valor}%"><span>Valen hoy</span><b>${escapeHtml(euros(balance.valor))}</b></p></div></section>`
    : `<section class="app-cif-cabeza"><p class="app-cif-sub">Apunta lo que pagaste por una carta y aquí verás cuánto has ganado.</p><a class="app-cif-boton" href="/mi-coleccion?ver=anadidas&amp;sin=pagado&amp;parte=1">Apuntar lo que pagué</a></section>`
  const raras = conOtras(rarezas)
  const total = raras.reduce((s, [, n]) => s + n, 0)
  return `<div class="app-cifras">${cabeza}
    ${valiosas.length ? tramo('Las que más valen', `<div class="app-cif-tres">${valiosas.map((v) => enlace(v.carta, 'app-cif-carta', `${foto(v.carta)}<b>${escapeHtml(euros(v.valor))}</b><span>${escapeHtml(nombreDe(v.carta))}</span>`)).join('')}</div>`, '/mi-coleccion?ver=ranking&amp;parte=1') : ''}
    ${total ? tramo('Tus rarezas', `<div class="app-cif-cinta" aria-hidden="true">${raras.map(([, n], i) => `<i data-c="${i}" style="flex:${n}"></i>`).join('')}</div>
      <ul class="app-cif-ley">${raras.map(([nombre, n], i) => `<li><i data-c="${i}" aria-hidden="true"></i><span>${escapeHtml(nombre)}</span><b>${miles(n)}</b></li>`).join('')}</ul>`) : ''}
    ${idiomas.length > 1 ? tramo('En qué idioma', `<ul class="app-cif-idiomas">${idiomas.map(([nombre, n]) => `<li>${banderaHtml(IDIOMAS.find((i) => i.nombre === nombre)?.id || '')}<b>${miles(n)}</b><span>${escapeHtml(nombre)}</span></li>`).join('')}</ul>`) : ''}
    <div id="mcEstEra"></div>
    ${das.copias ? tramo(`Das ${miles(das.copias)} ${das.copias === 1 ? 'copia' : 'copias'}`, `<div class="app-cif-tira">${das.cartas.slice(0, 12).map((d) => enlace(d.carta, 'app-cif-mini', foto(d.carta), `${nombreDe(d.carta)}, das ${d.das}`)).join('')}</div>`, '/mi-coleccion?ver=cambios') : ''}
  </div>`
}

export const erasHtml = (filas) => {
  if (!filas.length) return ''
  const mayor = filas[0][1]
  return tramo('Por era', `<ul class="app-cif-eras">${filas.slice(0, 6).map(([nombre, n]) => `<li style="--a:${Math.max(3, Math.round((n / mayor) * 100))}%"><span>${escapeHtml(nombre)}</span><b>${miles(n)}</b></li>`).join('')}</ul>`)
}

// ── MOVIMIENTOS ── La que más se mueve, en grande; las demás, en filas con su porcentaje.
const signo = (n) => (n > 0 ? '+' : '−')
const pct = (m, euros) => (m.pct === null ? `${signo(m.cambio)}${euros(Math.abs(m.cambio))}` : `${signo(m.cambio)}${Math.abs(Math.round(m.pct))} %`)
export function primeraMovidaHtml(m, { nombre, euros, cuando }) {
  if (!m) return ''
  const sube = m.cambio > 0
  return enlace(m.carta, `app-mov-primera mc-movida ${sube ? 'sube' : 'baja'}`, `${foto(m.carta)}<span class="app-mov-datos"><small>La que más ${sube ? 'sube' : 'baja'} ${escapeHtml(cuando)}</small><strong>${escapeHtml(nombre)}</strong><b>${escapeHtml(pct(m, euros))}</b><small>${escapeHtml(euros(m.antes))} → ${escapeHtml(euros(m.ahora))}</small></span>`)
}
export function filaDeMovidaDeLaApp(m, { nombre, euros }) {
  const e = `${signo(m.cambio)}${euros(Math.abs(m.cambio))}`
  return `<li>${enlace(m.carta, `app-mov-fila mc-movida ${m.cambio > 0 ? 'sube' : 'baja'}`, `${foto(m.carta)}<span class="app-mov-nombre"><b>${escapeHtml(nombre)}</b><small>${escapeHtml(euros(m.ahora))} ${banderaHtml(m.idioma || 'es')}</small></span><span class="app-mov-pct"><b>${escapeHtml(pct(m, euros))}</b>${m.pct === null ? '' : `<small>${escapeHtml(e)}</small>`}</span>`, `${nombre}: ${euros(m.ahora)}, ${pct(m, euros)}`)}</li>`
}
export const masMandosHtml = (puestos) => `<button type="button" class="app-redondo app-mov-mas${puestos ? ' con-punto' : ''}" data-mov-mas aria-label="Filtrar y ordenar" aria-expanded="false">${icons.moreHorizontal(22)}</button>`
