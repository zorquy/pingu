import { escapeHtml } from '../app.js'
import { supabase } from '../supabase.js'
import { rutaDeIlustrador, slugDeIlustrador } from '../carta-ruta.js'
import { cadenaDeEscaneo, atributosDeEscaneo } from '../escaneo-carta.js'
import { patronDeSlug, esDelIlustrador, ordenarPorFecha, nombreMasComun } from '../ilustrador.js'
import { showToast } from '../toast.js'
import { hojaInyectada } from '../hoja.js'
import { cabeceraDeVistaHtml, engancharVolver } from './movimientos.js'

const $ = (id) => document.getElementById(id)
export const CON_TOTAL = 12
const PRIMEROS = 40

export function porIlustrador(cartas) {
  const grupos = new Map()
  for (const c of cartas) {
    const firma = String(c?.illustrator || '').trim()
    if (!firma) continue
    const partes = firma.split(/\s+(?:&|and|y|x|,)\s+|\s*,\s*/i).map((s) => s.trim()).filter(Boolean)
    for (const p of new Set(partes.map(slugDeIlustrador))) {
      if (!p) continue
      if (!grupos.has(p)) grupos.set(p, [])
      grupos.get(p).push(c)
    }
  }
  return [...grupos].map(([slug, lista]) => ({ slug, nombre: nombreDeGrupo(lista, slug), cartas: lista }))
    .sort((a, b) => b.cartas.length - a.cartas.length || a.nombre.localeCompare(b.nombre, 'es'))
}

function nombreDeGrupo(lista, slug) {
  const solos = lista.filter((c) => slugDeIlustrador(c.illustrator) === slug)
  if (solos.length) return nombreMasComun(solos)
  const parte = String(lista[0].illustrator).split(/\s+(?:&|and|y|x|,)\s+|\s*,\s*/i).find((s) => slugDeIlustrador(s) === slug)
  return (parte || lista[0].illustrator).trim()
}

export const totalVisto = (tuyas, total) => (Number.isFinite(total) ? Math.max(total, tuyas) : null)

// ── La pantalla ──

let ctx = null
let grupos = []
let mostrar = PRIMEROS
const totales = new Map()

function tusCartas() {
  const lineas = ctx.lineasTodo?.length ? ctx.lineasTodo : ctx.lineas
  const cartaDe = ctx.lineasTodo?.length ? ctx.cartaDeLineaTodo : ctx.cartaDeLinea
  const vistas = new Map()
  for (const l of lineas || []) {
    const c = cartaDe(l)
    if (c?.id && !vistas.has(c.id)) vistas.set(c.id, c)
  }
  return [...vistas.values()]
}

async function totalDe(slug) {
  if (totales.has(slug)) return totales.get(slug)
  const { data, error } = await supabase.from('tcg_cards').select('id,illustrator').eq('market', 'WEST').ilike('illustrator', patronDeSlug(slug)).limit(2000)
  const n = error ? null : (data || []).filter((c) => esDelIlustrador(c, slug)).length
  totales.set(slug, n)
  return n
}

export async function abrir(c) {
  ctx = c
  const panel = $('mcPanelIlustradores')
  if (!panel || !ctx.esMia) return
  await hojaInyectada('css/vistas-coleccion.css')
  panel.innerHTML = `${cabeceraDeVistaHtml('Tus ilustradores')}
    <div class="vc-cuerpo" id="viCuerpo"></div>`
  engancharVolver(panel, ctx)
  grupos = porIlustrador(tusCartas())
  mostrar = PRIMEROS
  if (!grupos.length) {
    $('viCuerpo').innerHTML = '<p class="empty-state">Aquí sale quién ha dibujado tus cartas. Todavía no tienes ninguna con su ilustrador apuntado.</p>'
    return
  }
  if (!panel.dataset.enganchado) {
    panel.dataset.enganchado = '1'
    panel.addEventListener('click', (e) => {
      const b = e.target.closest('[data-album-de]')
      if (b) return void hacerAlbum(b.dataset.albumDe, b)
      if (e.target.closest('#viMas')) { mostrar += PRIMEROS; pintar() }
    })
  }
  pintar()
  // Los totales llegan después y repintan: la lista sale al momento.
  await Promise.all(grupos.slice(0, CON_TOTAL).map((g) => totalDe(g.slug)))
  if ($('viCuerpo')) pintar()
}

const enLaApp = () => document.documentElement.classList.contains('en-app')
function fila(g) {
  const n = g.cartas.length
  const total = totalVisto(n, totales.get(g.slug))
  const pct = total ? Math.round((n / total) * 100) : 0
  const cara = g.cartas.find((c) => cadenaDeEscaneo(c).length) || g.cartas[0]
  const escaneo = atributosDeEscaneo(cadenaDeEscaneo(cara, null, 'low'))
  // En la app (1654): tres suyas al lado del nombre, y se entra tocando la fila.
  if (enLaApp()) {
    const tres = g.cartas.filter((c) => cadenaDeEscaneo(c).length).slice(0, 3)
    return `<li><a class="vi-fila vi-app" href="${escapeHtml(rutaDeIlustrador(g.nombre))}">
      <span class="vi-nombre"><b>${escapeHtml(g.nombre)}</b><small>${n}${total ? ` de ${total}` : n === 1 ? ' carta' : ' cartas'}</small></span>
      <span class="vi-tres" aria-hidden="true">${tres.map((c) => `<img ${atributosDeEscaneo(cadenaDeEscaneo(c, null, 'low'))} alt="" loading="lazy" />`).join('')}</span></a></li>`
  }
  return `<li class="vi-fila">
    <span class="vi-cara" aria-hidden="true">${escaneo ? `<img ${escaneo} alt="" loading="lazy" />` : ''}</span>
    <span class="vi-nombre">
      <a href="${escapeHtml(rutaDeIlustrador(g.nombre))}">${escapeHtml(g.nombre)}</a>
      ${total ? `<span class="vi-barra" role="img" aria-label="${pct} % de sus cartas"><i style="width:${Math.max(2, pct)}%"></i></span>` : ''}
    </span>
    <span class="vi-cifra">
      <b>${n}${total ? ` <small>de ${total}</small>` : ''}</b>
      <button type="button" class="btn-secondary" data-album-de="${escapeHtml(g.slug)}" aria-label="Hazme un álbum con tus cartas de ${escapeHtml(g.nombre)}">Álbum</button>
    </span>
  </li>`
}

function pintar() {
  const caja = $('viCuerpo')
  if (!caja) return
  const total = grupos.reduce((s, g) => s + g.cartas.length, 0)
  const top = grupos[0]
  caja.innerHTML = `${enLaApp() ? `
    <header class="app-des-cab"><h2>${escapeHtml(top.nombre)}</h2><p>firma ${top.cartas.length} de tus ${total} cartas</p></header>` : `
    <p class="mc-vista-resumen">Tus cartas las firman <b>${grupos.length}</b> ${grupos.length === 1 ? 'ilustrador' : 'ilustradores'}.</p>
    <div class="vc-cifras">
      <div><span>Tu ilustrador</span><b>${escapeHtml(top.nombre)}</b></div>
      <div><span>Cartas suyas</span><b>${top.cartas.length} de ${total}</b></div>
    </div>`}
    <ul class="vi-lista">${grupos.slice(0, mostrar).map(fila).join('')}</ul>
    ${grupos.length > mostrar ? `<div class="vc-acciones"><button type="button" class="btn-secondary" id="viMas">Ver ${Math.min(PRIMEROS, grupos.length - mostrar)} más</button></div>` : ''}`
}

async function hacerAlbum(slug, boton) {
  const g = grupos.find((x) => x.slug === slug)
  if (!g) return
  boton.disabled = true
  try {
    const { crearBinderCon } = await import('./albumes.js')
    const nombre = `Ilustrado por ${g.nombre}`.slice(0, 60)
    const ids = ordenarPorFecha(g.cartas).map((c) => c.id)
    const creada = await crearBinderCon({ nombre, descripcion: `Mis cartas de ${g.nombre}.`, ids, abrirlo: false })
    showToast(`Binder «${nombre}» creado con ${ids.length} ${ids.length === 1 ? 'carta' : 'cartas'}.`, 'success')
    location.assign(`/mi-coleccion?ver=carpetas&album=${encodeURIComponent(creada.id)}${document.documentElement.classList.contains('en-app') ? '&parte=1' : ''}`)
  } catch (err) {
    showToast(err.message || 'No se ha podido crear el álbum.', 'error')
    boton.disabled = false
  }
}
