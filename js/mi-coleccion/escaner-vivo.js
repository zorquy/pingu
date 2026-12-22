// EL ESCÁNER DE LA APP (tanda 1625): apuntas a una carta y sale abajo, sin tocar
// nada; pasas la siguiente y se suma. Lee el propio móvil (plugin PokeDoc), así
// que la foto no sale de él, no gasta nada y va a varias lecturas por segundo. La
// búsqueda es por «199/165» en nuestro catálogo (escaner-leer.js). Solo existe
// dentro de la app: lo abre `abrirEscaner` de mi-coleccion.js.
import { supabase } from '../supabase.js'
import { escapeHtml } from '../app.js'
import { icons } from '../icons.js'
import { showToast } from '../toast.js'
import { hojaInyectada } from '../hoja.js'
import { atributosDeEscaneo, cadenaDeEscaneo } from '../escaneo-carta.js'
import { banderaHtml } from '../precio-vista.js'
import { nombreDeSet } from '../catalogo-series.js'
import { ESTADO_POR_DEFECTO } from '../cardmarket.js'
import { marcoEnElVideo } from './escaner.js'
import { entenderLineas, elegir, formasDeNumero, lectorDeSeguidas } from './escaner-leer.js'
import * as datos from './datos.js'
import { comoDeshacer } from './deshacer.js'

const ANCHO = 1600
const ENTRE_LECTURAS = 220
const IDIOMAS = [['', 'Idioma: automático'], ['es', 'Español'], ['en', 'Inglés'], ['ja', 'Japonés'], ['fr', 'Francés'], ['de', 'Alemán'], ['it', 'Italiano'], ['pt', 'Portugués']]
const CLAVE_SOLAS = 'pd-escaner-solas'

const leerLocal = (k) => { try { return localStorage.getItem(k) } catch { return null } }
const plugin = () => window.Capacitor?.Plugins?.PokeDoc
const vibrar = (que) => { const h = window.Capacitor?.Plugins?.Haptics; (que === 'bien' ? h?.notification?.({ type: 'SUCCESS' }) : h?.impact?.({ style: 'MEDIUM' }))?.catch?.(() => {}) }

// Buscar lo leído: por número y total; si la carta no lleva total, por el código
// de su expansión; y si no hay ni eso, por el nombre con ese número.
export async function buscarLeida(leido, { columnas, mercado = 'WEST', db = supabase } = {}) {
  const market = leido.idioma ? (leido.idioma === 'ja' ? 'JP' : 'WEST') : mercado
  const formas = formasDeNumero(leido.numero)
  if (!formas.length) return []
  const conSet = columnas.replace('tcg_sets(', 'tcg_sets!inner(card_count_official,')
  const pedir = async (poner) => {
    const { data, error } = await poner(db.from('tcg_cards').select(conSet).eq('market', market).in('local_id', formas)).limit(40)
    if (error) throw error
    return data || []
  }
  if (leido.total) {
    const r = await pedir((q) => q.eq('tcg_sets.card_count_official', leido.total))
    if (r.length) return r
  }
  if (leido.codigo) {
    const r = await pedir((q) => q.eq('tcg_sets.tcg_online_code', leido.codigo))
    if (r.length) return r
  }
  const nombre = (leido.nombre || '').split(/\s+/).filter((p) => p.length > 2)[0]
  return nombre ? pedir((q) => q.or(['name', 'name_es', 'name_en'].map((c) => `${c}.ilike.*${nombre.replace(/[,()*%]/g, '')}*`).join(','))) : []
}

let caja = null
let ctx = null
let camara = null
let viva = false
let filas = []
let otroMercado = false

function montar() {
  caja = document.createElement('dialog')
  caja.className = 'ev'
  caja.setAttribute('aria-label', 'Escanear cartas')
  caja.setAttribute('data-sin-arrastre', '')
  caja.innerHTML = `
    <video class="ev-video" playsinline muted></video>
    <div class="ev-velo" aria-hidden="true"><div class="ev-marco"><i></i><i></i><i></i><i></i><b></b></div></div>
    <header class="ev-arriba">
      <button type="button" class="ev-redondo" data-ev="cerrar" aria-label="Cerrar el escáner">${icons.x?.(20) || '✕'}</button>
      <p class="ev-estado" role="status">Abriendo la cámara…</p>
      <button type="button" class="ev-redondo ev-luz" data-ev="luz" aria-label="Encender la luz" aria-pressed="false" hidden>${icons.zap?.(20) || ''}</button>
    </header>
    <section class="ev-bandeja" aria-label="Cartas leídas">
      <div class="ev-mandos">
        <select class="ev-idioma" aria-label="Idioma de las cartas">${IDIOMAS.map(([id, t]) => `<option value="${id}">${t}</option>`).join('')}</select>
        <label class="ev-solas"><input type="checkbox" role="switch"><span>Añadir solas</span></label>
      </div>
      <ol class="ev-lista"></ol>
      <button type="button" class="btn-primary ev-todas" data-ev="todas" hidden></button>
    </section>`
  document.body.append(caja)
  caja.querySelector('.ev-solas input').checked = leerLocal(CLAVE_SOLAS) === '1'
  caja.querySelector('.ev-solas input').addEventListener('change', (e) => { try { localStorage.setItem(CLAVE_SOLAS, e.target.checked ? '1' : '0') } catch {} })
  caja.addEventListener('click', alTocar)
  caja.addEventListener('close', parar)
  document.addEventListener('visibilitychange', () => {
    // Con la app en segundo plano la cámara se para sola: al volver, otra vez.
    if (!caja.open) return
    if (document.hidden) apagarCamara()
    else void encender()
  })
}

const estado = (t, que = '') => {
  const p = caja.querySelector('.ev-estado')
  if (p.textContent !== t) p.textContent = t
  caja.dataset.estado = que
}

function apagarCamara() {
  viva = false
  for (const p of camara?.getTracks?.() || []) p.stop()
  camara = null
  const v = caja?.querySelector('.ev-video')
  if (v) v.srcObject = null
}

function parar() {
  apagarCamara()
  caja.querySelector('.ev-luz').setAttribute('aria-pressed', 'false')
  // Lo añadido del otro catálogo no está en lo que esta página tenía cargado.
  if (otroMercado) location.reload()
}

async function encender() {
  if (viva) return
  viva = true
  try {
    camara = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'environment', width: { ideal: 3840 }, height: { ideal: 2160 } }, audio: false })
  } catch (err) {
    viva = false
    estado(err?.name === 'NotAllowedError' ? 'Sin permiso para la cámara. Dáselo a PokeDoc en los ajustes del móvil.' : 'No se ha podido abrir la cámara.', 'mal')
    return
  }
  if (!caja.open || !viva) return apagarCamara()
  const v = caja.querySelector('.ev-video')
  v.srcObject = camara
  await v.play().catch(() => null)
  const pista = camara.getVideoTracks()[0]
  caja.querySelector('.ev-luz').hidden = !pista?.getCapabilities?.().torch
  void leerSinParar()
}

// LO QUE SE LEE: la franja del nombre y la del número, una encima de otra y
// ampliadas. Con la carta entera, el «199/165» de una de arte completo eran ocho
// píxeles sobre un dibujo y no salía; y leer el dibujo, además, tarda. Con un poco
// de aire por los lados: una carta algo descuadrada también entra. `alMarco`
// devuelve cada línea a su altura en la carta (0…1).
const FRANJAS = [[-0.04, 0.15], [0.83, 1.03]]
const AIRE = 0.05
export function alturaEnLaCarta(y, franjas = FRANJAS) {
  const total = franjas.reduce((n, [a, b]) => n + b - a, 0)
  let queda = y * total
  for (const [a, b] of franjas) {
    if (queda <= b - a) return a + queda
    queda -= b - a
  }
  return franjas.at(-1)[1]
}
function fotograma(lienzo) {
  const v = caja.querySelector('.ev-video')
  const r = marcoEnElVideo(v, caja.querySelector('.ev-marco'))
  if (!r || r.ancho < 40) return null
  const w = r.ancho * (1 + 2 * AIRE)
  const e = ANCHO / w
  lienzo.width = ANCHO
  lienzo.height = Math.round(FRANJAS.reduce((n, [a, b]) => n + b - a, 0) * r.alto * e)
  const g = lienzo.getContext('2d')
  g.imageSmoothingQuality = 'high'
  let y = 0
  for (const [a, b] of FRANJAS) {
    const h = (b - a) * r.alto
    g.drawImage(v, r.x - r.ancho * AIRE, r.y + a * r.alto, w, h, 0, y, ANCHO, h * e)
    y += h * e
  }
  return { imagen: lienzo.toDataURL('image/jpeg', 0.85).split(',')[1], alMarco: (l) => ({ ...l, y: alturaEnLaCarta(l.y) }) }
}

async function leerSinParar() {
  const lienzo = document.createElement('canvas')
  const seguidas = lectorDeSeguidas()
  let desde = Date.now()
  estado('Pon la carta dentro del marco')
  while (viva && caja.open) {
    await new Promise((r) => setTimeout(r, ENTRE_LECTURAS))
    if (!viva) return
    const f = fotograma(lienzo)
    if (!f) continue
    const idioma = caja.querySelector('.ev-idioma').value
    const r = await plugin().leerTexto({ imagen: f.imagen, idioma: idioma || (ctx.mercado === 'JP' ? 'ja' : 'es') }).catch(() => null)
    if (!viva) return
    const leido = entenderLineas((r?.lineas || []).map(f.alMarco), { codigos: ctx.sets.map((s) => s.tcg_online_code), promos: ctx.sets.filter((s) => /promo/i.test(`${s.name_en || ''} ${s.name || ''}`)).map((s) => s.tcg_online_code) })
    if (idioma) leido.idioma = idioma
    caja.classList.toggle('ev-viendo', Boolean(leido.numero))
    if (seguidas(leido)) {
      desde = Date.now()
      await encontrada(leido)
    } else if (Date.now() - desde > 9000) {
      estado(r?.lineas?.length ? 'Acércala un poco: el número de abajo tiene que verse nítido' : 'No veo ninguna carta. Con luz y sin brillos va mejor')
    }
  }
}

async function encontrada(leido) {
  let r
  try {
    r = elegir(await (ctx.buscarLeida || buscarLeida)(leido, { columnas: ctx.columnas, mercado: ctx.mercado }), leido)
  } catch {
    estado('Sin conexión: no puedo buscar la carta', 'mal')
    return
  }
  if (!r.carta) return estado(`He leído ${leido.numero}${leido.total ? `/${leido.total}` : ''}, pero no la encuentro`, 'mal')
  vibrar()
  const fila = { id: `f${Date.now().toString(36)}${filas.length}`, carta: r.carta, otras: r.otras, segura: r.segura, idioma: leido.idioma || ctx.idiomaDeLaVista(), hecha: null }
  filas.unshift(fila)
  estado(`${ctx.nombreDe(r.carta)}. Pasa la siguiente`, 'bien')
  pintar()
  setTimeout(() => { if (caja.dataset.estado === 'bien') caja.dataset.estado = '' }, 900)
  if (r.segura && caja.querySelector('.ev-solas input').checked) await anadir(fila)
}

function filaHtml(f) {
  const c = f.carta
  const foto = atributosDeEscaneo(cadenaDeEscaneo(c))
  const nombre = ctx.nombreDe(c)
  const boton = f.hecha
    ? `<button type="button" class="ev-deshacer" data-ev="deshacer" aria-label="Deshacer: quitar ${escapeHtml(nombre)}">Deshacer</button>`
    : `<button type="button" class="ev-mas" data-ev="anadir" aria-label="Añadir ${escapeHtml(nombre)} a tu colección"${f.yendo ? ' disabled' : ''}>${icons.plus?.(22) || '+'}</button>`
  return `<li class="ev-fila${f.hecha ? ' ev-hecha' : ''}" data-fila="${f.id}">
    <button type="button" class="ev-carta" data-ev="abrir"><span class="ev-foto">${foto ? `<img ${foto} alt="" width="46" height="64">` : ''}</span>
      <span class="ev-texto"><b>${escapeHtml(nombre)}</b><small>${banderaHtml?.(f.idioma) || ''} ${escapeHtml(nombreDeSet(c.tcg_sets) || c.set_id)} · ${escapeHtml(c.local_id)}</small>${f.hecha ? '<small class="ev-ok">En tu colección</small>' : f.segura ? '' : '<small class="ev-ojo">Mira que sea esta</small>'}</span></button>
    ${!f.hecha && f.otras.length ? `<button type="button" class="ev-otra${f.segura ? '' : ' ev-duda'}" data-ev="otra">${f.segura ? 'Otra' : '¿No es?'}</button>` : ''}
    ${boton}</li>`
}

function pintar() {
  caja.querySelector('.ev-lista').innerHTML = filas.map(filaHtml).join('')
  const faltan = filas.filter((f) => !f.hecha).length
  const b = caja.querySelector('.ev-todas')
  b.hidden = faltan < 2
  b.textContent = `Añadir las ${faltan}`
}

async function anadir(f) {
  if (f.hecha || f.yendo) return
  if (!ctx.sesion) return void (location.href = `/auth.html?volver=${encodeURIComponent('/mi-coleccion?escanear=1')}`)
  f.yendo = true
  const c = f.carta
  const market = c.market || ctx.mercado
  const vs = ctx.variantesParaEditar(c, null)
  const linea = { card_id: c.id, idioma: f.idioma, estado: document.getElementById('mcTocarEstado')?.value || ESTADO_POR_DEFECTO, variante: vs.some((v) => v.id === 'normal') ? 'normal' : vs[0]?.id || 'normal', cantidad: 1 }
  try {
    const nueva = await datos.anadir(ctx.sesion.user.id, linea, market)
    f.hecha = { plan: comoDeshacer(linea, nueva), nueva }
    if (market === ctx.mercado) { ctx.meterLinea(nueva, c); ctx.repintar() } else otroMercado = true
    vibrar('bien')
  } catch (err) {
    showToast(err.message, 'error')
  }
  f.yendo = false
  pintar()
}

async function alTocar(e) {
  const que = e.target.closest('[data-ev]')?.dataset.ev
  if (!que) return
  if (que === 'cerrar') return caja.close()
  if (que === 'todas') { for (const f of [...filas].reverse()) await anadir(f); return }
  if (que === 'luz') {
    const b = e.target.closest('[data-ev]')
    const on = b.getAttribute('aria-pressed') !== 'true'
    await camara?.getVideoTracks()[0]?.applyConstraints({ advanced: [{ torch: on }] }).catch(() => {})
    return b.setAttribute('aria-pressed', String(on))
  }
  const f = filas.find((x) => x.id === e.target.closest('[data-fila]')?.dataset.fila)
  if (!f) return
  if (que === 'anadir') return anadir(f)
  if (que === 'otra') {
    // Da la vuelta por las que tienen ese mismo número, y ya la has mirado tú.
    f.otras.push(f.carta)
    f.carta = f.otras.shift()
    f.segura = true
    return pintar()
  }
  if (que === 'deshacer') {
    const ok = await ctx.deshacerAnadida(f.hecha.plan, f.carta, datos.deseosTachadosPor(f.hecha.nueva))
    if (ok) f.hecha = null
    return pintar()
  }
  if (que === 'abrir') ctx.abrirAnadir(f.carta.id)
}

// LA PUERTA: un botón redondo con la cámara encima de la burbuja, solo en Mi
// colección y solo en la app. Y el atajo del icono de la app (?escanear=1).
export function montarPuerta(abrir) {
  if (document.querySelector('.app-escanear')) return
  void hojaInyectada('css/app-escaner.css')
  const b = document.createElement('button')
  b.type = 'button'
  b.className = 'app-escanear'
  b.setAttribute('aria-label', 'Escanear cartas')
  b.innerHTML = icons.scan(26)
  b.addEventListener('click', () => { vibrar(); void abrir() })
  document.body.append(b)
  const u = new URL(location.href)
  if (!u.searchParams.has('escanear')) return
  u.searchParams.delete('escanear')
  history.replaceState(history.state, '', u.pathname + u.search + u.hash)
  void abrir()
}

export async function abrirEscanerVivo(c) {
  ctx = c
  await Promise.all([hojaInyectada('css/app-escaner.css'), hojaInyectada('css/cardmarket.css')])
  if (!caja) montar()
  if (!ctx.sets.length) void ctx.cargarSets?.()
  filas = []
  otroMercado = false
  pintar()
  estado('Abriendo la cámara…')
  if (!caja.open) caja.showModal()
  await encender()
}
