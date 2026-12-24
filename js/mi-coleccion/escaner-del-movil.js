// LA VENTANA DEL ORDENADOR (tanda 1687): un QR, y según pasas cartas por la cámara del móvil van
// saliendo aquí con su precio. No se guarda nada hasta pulsar «Añadir».
import { supabase } from '../supabase.js'
import { escapeHtml } from '../html.js'
import { icons } from '../icons.js'
import { svgQR } from '../qr.js'
import { euros, precioParaIdioma } from '../cardmarket.js'
import { nombreDeSet } from '../catalogo-series.js'
import { cadenaDeEscaneo, atributosDeEscaneo } from '../escaneo-carta.js'
import { banderaHtml } from '../precio-vista.js'
import { chapaDeEstadoHtml } from '../estado-chapa.js'
import { difundir } from '../vivo.js'
import { showToast } from '../toast.js'
import * as datos from './datos.js'
import { temaDe, EVENTO, codigoNuevo, cartaQueLlega } from './escaner-puente.js'

let ctx = null, caja = null, canal = null, filas = [], conectado = false, guardando = false
const HOJA = '/css/escaner-del-movil.css'
const hoja = () => document.querySelector(`link[href="${HOJA}"]`) ? Promise.resolve() : new Promise((r) => {
  const l = Object.assign(document.createElement('link'), { rel: 'stylesheet', href: HOJA }); l.onload = l.onerror = r; document.head.append(l)
})
const enlace = (codigo) => `${/(^|\.)pokedoc\.es$/.test(location.hostname) ? location.origin : 'https://pokedoc.es'}/escaner?para=${codigo}`

export async function abrir(c) {
  ctx = c
  await hoja()
  cerrar()
  filas = []; conectado = false
  const codigo = codigoNuevo()
  caja = document.createElement('dialog')
  caja.className = 'em-caja'
  caja.setAttribute('aria-labelledby', 'emTitulo')
  caja.innerHTML = `<header class="em-cab"><h2 id="emTitulo">Escanear con el móvil</h2><button type="button" class="mc-panel-cerrar" data-em="cerrar" aria-label="Cerrar">✕</button></header>
    <div class="em-cuerpo">
      <div class="em-qr"><div class="em-qr-papel">${svgQR(enlace(codigo), { tam: 232 })}</div><p class="em-estado" data-estado role="status"></p></div>
      <div class="em-lado"><ol class="em-lista" data-lista aria-live="polite"></ol></div>
    </div>
    <footer class="em-pie" data-pie hidden><span data-total></span><button type="button" class="btn-primary" data-em="todas"></button></footer>`
  document.body.append(caja)
  caja.addEventListener('click', pulsar)
  caja.addEventListener('close', cerrar)
  canal = difundir({ tema: temaDe(codigo), evento: EVENTO, alRecibir })
  pintar()
  caja.showModal()
}

function cerrar() {
  canal?.enviar({ t: 'fin' })
  canal?.parar(); canal = null
  const c = caja; caja = null
  if (c?.open) c.close()
  c?.remove()
}

function alRecibir(p) {
  if (!caja) return
  if (p?.t === 'hola') { conectado = true; canal.enviar({ t: 'ok' }); return pintar() }
  if (p?.t === 'adios') { conectado = false; return pintar() }
  if (p?.t === 'quitar') { filas = filas.filter((f) => f.id !== String(p.id)); return pintar() }
  const x = cartaQueLlega(p)
  if (!x) return
  conectado = true
  const ya = filas.find((f) => f.id === x.id)
  if (ya) { if (ya.hecha) return; const otra = ya.card_id !== x.card_id; Object.assign(ya, x); if (otra) ya.carta = null; ponerPrecio(ya) } else if (filas.length < 500) filas.unshift({ ...x, carta: null, precio: undefined })
  pintar()
  void completar()
}

// Las que llegan juntas se piden juntas.
let pidiendo = false
async function completar() {
  if (pidiendo) return
  const T = filas.filter((f) => !f.carta && !f.mala)
  if (!T.length) return
  pidiendo = true
  const ids = [...new Set(T.map((f) => f.card_id))].slice(0, 80)
  const [{ data, error }, P] = await Promise.all([supabase.from('tcg_cards').select(ctx.columnas).in('id', ids), datos.preciosGuardados(ids).catch(() => null)])
  const de = new Map((data || []).map((c) => [c.id, c]))
  for (const f of T) if (ids.includes(f.card_id)) { f.carta = de.get(f.card_id) || null; f.mala = !f.carta && (!error || (f.intentos = (f.intentos || 0) + 1) > 2); f.P = P; ponerPrecio(f) }
  pidiendo = false
  pintar()
  setTimeout(completar, error ? 1500 : 0)
}
function ponerPrecio(f) {
  f.precio = f.P && f.carta ? precioParaIdioma(datos.precioDeLinea({ card_id: f.card_id, idioma: f.idioma, variante: f.variante }, f.P, new Map()), f.idioma)?.valor ?? null : null
}

function filaHtml(f) {
  if (!f.carta) return `<li class="em-fila"><span class="em-foto"></span><span class="em-que">${f.mala ? 'Esa carta no está en el catálogo' : 'Buscándola…'}</span></li>`
  const c = f.carta, num = `${c.local_id}${c.tcg_sets?.card_count_official ? `/${c.tcg_sets.card_count_official}` : ''}`, foto = atributosDeEscaneo(cadenaDeEscaneo(c))
  return `<li class="em-fila${f.hecha ? ' es-hecha' : ''}">
    <span class="em-foto">${foto ? `<img ${foto} alt="" width="245" height="342" />` : ''}</span>
    <span class="em-que"><b>${escapeHtml(ctx.nombreDe(c))}</b><small>${escapeHtml(nombreDeSet(c.tcg_sets || {}) || '')} · ${escapeHtml(num)}</small><span class="em-marcas">${banderaHtml(f.idioma)}${chapaDeEstadoHtml(f.estado)}${f.cantidad > 1 ? `<b>×${f.cantidad}</b>` : ''}</span></span>
    <b class="em-precio">${f.precio == null ? '' : escapeHtml(euros(f.precio * f.cantidad))}</b>
    ${f.hecha ? `<span class="em-ok" title="En tu colección">${icons.check(18)}</span>` : `<button type="button" class="em-quitar" data-em="quitar" data-id="${escapeHtml(f.id)}" aria-label="Quitar ${escapeHtml(ctx.nombreDe(c))}">✕</button>`}</li>`
}

function pintar() {
  if (!caja) return
  caja.classList.toggle('con-cartas', filas.length > 0)
  const estado = caja.querySelector('[data-estado]'); const dice = conectado ? 'Móvil conectado' : 'Léelo con la cámara del móvil'
  if (estado.textContent !== dice) estado.textContent = dice
  estado.classList.toggle('es-bien', conectado)
  caja.querySelector('[data-lista]').innerHTML = filas.length ? filas.map(filaHtml).join('') : `<li class="em-vacio">${icons.scan(34)}<b>${conectado ? 'Pasa una carta por la cámara' : 'Aquí irán saliendo tus cartas'}</b></li>`
  const quedan = filas.filter((f) => f.carta && !f.hecha), n = quedan.reduce((s, f) => s + f.cantidad, 0), total = quedan.reduce((s, f) => s + (f.precio || 0) * f.cantidad, 0)
  const pie = caja.querySelector('[data-pie]'); pie.hidden = !filas.length
  pie.querySelector('[data-total]').textContent = n ? `${n} ${n === 1 ? 'carta' : 'cartas'}${total ? ` · ${euros(total)}` : ''}` : 'Todas en tu colección'
  const b = pie.querySelector('[data-em="todas"]'); b.hidden = !n; b.disabled = guardando; b.textContent = n === 1 ? 'Añadirla' : `Añadir las ${n}`
}

async function pulsar(e) {
  if (e.target === caja) return caja.close()
  const b = e.target.closest('[data-em]'); if (!b) return
  if (b.dataset.em === 'cerrar') return caja.close()
  if (b.dataset.em === 'quitar') { filas = filas.filter((f) => f.id !== b.dataset.id); canal?.enviar({ t: 'fuera', id: b.dataset.id }); return pintar() }
  if (b.dataset.em === 'todas') return anadirTodas()
}

async function anadirTodas() {
  if (guardando) return
  guardando = true; pintar()
  const T = filas.filter((f) => f.carta && !f.hecha)
  try {
    for (const market of new Set(T.map((f) => f.carta.market || 'WEST'))) {
      const deEse = T.filter((f) => (f.carta.market || 'WEST') === market)
      // La misma copia pasada tres veces es una línea con tres.
      const lineas = new Map()
      for (const f of deEse) {
        const vs = ctx.variantesParaEditar(f.carta, null), variante = vs.some((v) => v.id === f.variante) ? f.variante : vs[0]?.id || 'normal'
        const k = [f.card_id, f.idioma, f.estado, variante].join('|'), ya = lineas.get(k)
        if (ya) ya.cantidad += f.cantidad; else lineas.set(k, { card_id: f.card_id, idioma: f.idioma, estado: f.estado, variante, cantidad: f.cantidad })
      }
      const nuevas = await datos.anadirVarias(ctx.sesion.user.id, [...lineas.values()], market)
      for (const f of deEse) { f.hecha = true; canal?.enviar({ t: 'hecha', id: f.id }) }
      if (market === ctx.mercado) for (const l of nuevas) ctx.meterLinea(l, deEse.find((f) => f.card_id === l.card_id)?.carta)
    }
    ctx.repintar()
    showToast(T.length === 1 ? 'Añadida a tu colección' : `${T.reduce((s, f) => s + f.cantidad, 0)} cartas añadidas`, 'success')
  } catch (err) { showToast(err.message || 'No se han podido añadir.', 'error') }
  guardando = false; pintar()
}
