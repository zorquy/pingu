// «PARA TI» EN LA PORTADA (tanda 1742): hasta tres tarjetas con algo tuyo, donde estaba «Sigue donde lo
// dejaste». Las reglas, en la base y en js/para-ti-puro.js; aquí, el HTML y el «Ahora no».
import { icons } from './icons.js'
import { escapeHtml } from './html.js'
import { cadenaDeEscaneo, atributosDeEscaneo } from './escaneo-carta.js'
import { artePokemonHtml } from './arte-pokemon.js'
import { COLOR, TINTA, esconder, lasTuyas } from './para-ti-puro.js'

const LLAVE = 'pd-para-ti-no'
const leer = () => { try { return JSON.parse(localStorage.getItem(LLAVE) || '{}') || {} } catch { return {} } }

function arteHtml(x) {
  const cartas = x.cartas.map((c) => atributosDeEscaneo(cadenaDeEscaneo(c))).filter(Boolean)
  if (cartas.length) return `<span class="pt-cartas" aria-hidden="true">${cartas.map((a) => `<img ${a} alt="" width="58" height="81" decoding="async">`).join('')}</span>`
  if (x.foto) return `<img class="pt-foto" src="${escapeHtml(x.foto)}" alt="" width="104" height="84" decoding="async" onerror="this.remove()">`
  if (x.logo) return `<img class="pt-logo" src="${escapeHtml(x.logo)}" alt="" width="104" height="60" decoding="async" onerror="this.remove()">`
  return x.dex ? artePokemonHtml(x.dex, 'pt-pokemon') : ''
}
export function tarjetaHtml(x) {
  return `<article class="pt" style="--c:${COLOR[x.de]};--tc:${TINTA[x.de][0]};--to:${TINTA[x.de][1]}">
      <a class="pt-enlace" href="${escapeHtml(x.link)}"><span class="pt-texto"><small>${(icons[x.icono] || icons.cards)(15)} ${escapeHtml(x.ceja)}</small><b>${escapeHtml(x.titulo)}</b><span>${escapeHtml(x.texto)}</span>${x.pct == null ? '' : `<i class="pt-barra" style="--p:${Math.max(0, Math.min(100, Number(x.pct) || 0))}%" aria-hidden="true"></i>`}</span>${arteHtml(x)}</a>
      <button type="button" class="pt-no" data-pt-no="${escapeHtml(x.clave)}" aria-label="Ahora no: ${escapeHtml(x.titulo)}" title="Ahora no">${icons.x(14)}</button>
    </article>`
}
export const paraTiHtml = (L) => (L.length ? `<div class="hoy-sigue-cabeza"><h2>Para ti</h2></div><div class="pt-fila" data-n="${L.length}">${L.map(tarjetaHtml).join('')}</div>` : '')

export function pintarParaTi(hueco, lista) {
  const pintar = () => {
    const html = paraTiHtml(lasTuyas(lista, leer()))
    hueco.innerHTML = html
    hueco.classList.toggle('hidden', !html)
  }
  pintar()
  hueco.onclick = (e) => {
    const no = e.target.closest('[data-pt-no]')
    if (!no) return
    try { localStorage.setItem(LLAVE, JSON.stringify(esconder(leer(), no.dataset.ptNo))) } catch { /* sin almacén vuelve en la próxima visita */ }
    pintar()
    hueco.querySelector('.pt-enlace')?.focus({ preventScroll: true })
  }
}
