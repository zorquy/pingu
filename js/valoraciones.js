// VALORAR Y LAS OPINIONES (1750, PINGU: «elegir si todo va bien o algo falló y luego… envío rápido, bien protegido… un
// comentario… lo mismo que has puesto para las tiendas, pero también para los usuarios»). Aquí van la hoja para valorar y la
// lista de lo que dicen de alguien; la pregunta de dos caritas la pone `valorarHtml` (js/cambios-hechos.js), que abre esta.
// Todo pasa por supabase-migration-1750-valoraciones.sql: sin ella, `estadoDeValoraciones` da null y no se pinta nada.
import { supabase } from './supabase.js'
import { escapeHtml } from './html.js'
import { icons } from './icons.js'
import { hojaInyectada } from './hoja.js'
import { haceCuanto, avatarHtml } from './foro-comun.js'
import { caritaSvg } from './cambios-hechos.js'
import { MOTIVOS, MAX_TEXTO, TIPO_DE_TRATO, motivosPara, notaDe, comprasValoradas, cuantosBien, dondeSale } from './valoraciones-puro.js'

export const FICHERO_VALORACIONES = 'supabase-migration-1750-valoraciones.sql'
const ponerEstilos = () => { hojaInyectada('css/valoraciones.css'); return hojaInyectada('css/cambios-hechos.css') }
const deLaBase = (e) => String(e?.message || 'No se ha podido.').replace(/^.*?ERROR:\s*/, '')

// { [id]: { a_quien, puede, el_otro_ya, hasta, en_mano, nombre, mia } } o null si no se puede preguntar.
export async function estadoDeValoraciones(ids) {
  const unicos = [...new Set((ids || []).filter(Boolean))]
  if (!unicos.length) return {}
  const { data, error } = await supabase.rpc('valoraciones_estado', { p_ids: unicos })
  return error ? null : data || {}
}

// La cifra de una tienda, para su cabecera y su panel; null si no se sabe.
export async function notasDeTiendas(ids) {
  if (!ids?.length) return new Map()
  const { data, error } = await supabase.rpc('valoraciones_notas', { p_ids: ids })
  return error ? null : new Map((data || []).map((f) => [f.id, notaDe(f)]))
}

function nuevaHoja(clase, titulo) {
  const d = document.createElement('dialog')
  d.className = `vl-hoja ${clase}`
  d.setAttribute('aria-label', titulo)
  document.body.append(d)
  d.addEventListener('click', (e) => { if (e.target === d || e.target.closest('[data-vl-cerrar]')) d.close() })
  d.addEventListener('close', () => d.remove())
  return d
}

const chipHtml = (clave, { boton = false, puesta = false, n = null } = {}) => {
  const [icono, texto] = MOTIVOS[clave] || []
  if (!texto) return ''
  const dentro = `${icons[icono](16)}<span>${escapeHtml(texto)}</span>${n == null ? '' : `<small>${n}</small>`}`
  return boton ? `<button type="button" class="vl-chip" data-vl-motivo="${clave}" aria-pressed="${puesta}">${dentro}</button>` : `<span class="vl-chip">${dentro}</span>`
}

// La hoja para valorar. `que`: 'trato' (entre personas) u 'oferta' (una compra a una tienda). Se abre con lo que ya habías
// dicho, si lo estás cambiando. Devuelve por `alAcabar` el estado nuevo.
export async function abrirValorar({ que = 'trato', id, nombre = '', valor = null, alAcabar = null }) {
  await ponerEstilos()
  const antes = document.activeElement
  const d = nuevaHoja('vl-form', `¿Qué tal con ${nombre}?`)
  const e = { valor, motivos: new Set(), texto: '', estado: null, enviando: false }
  const aQuien = que === 'oferta' ? 'tienda' : 'persona'
  const pintarMotivos = () => {
    const sinLlegar = Boolean(e.estado?.sin_llegar)
    d.querySelector('.vl-chips').innerHTML = e.valor ? motivosPara(e.valor, { enMano: Boolean(e.estado?.en_mano), sinLlegar }).map((c) => chipHtml(c, { boton: true, puesta: e.motivos.has(c) })).join('') : ''
    d.dataset.valor = e.valor || ''
    for (const b of d.querySelectorAll('[data-vl-valor]')) b.setAttribute('aria-pressed', String(b.dataset.vlValor === e.valor))
    d.querySelector('textarea').placeholder = e.valor === 'problema' ? 'Cuenta qué pasó, si quieres' : 'Cuéntalo si quieres'
    d.querySelector('[type="submit"]').disabled = !e.valor
  }
  d.innerHTML = `<form class="vl-cuerpo">
    <button type="button" class="vl-cerrar" data-vl-cerrar aria-label="Cerrar">${icons.x(20)}</button>
    <h2>¿Qué tal con ${escapeHtml(nombre || 'esta persona')}?</h2>
    <div class="vl-dos" role="group" aria-label="Cómo fue">
      <button type="button" data-vl-valor="bien">${caritaSvg('excelente', 30)}<span>Todo bien</span></button>
      <button type="button" data-vl-valor="problema">${caritaSvg('mal', 30)}<span>Algo falló</span></button>
    </div>
    <div class="vl-chips" role="group" aria-label="Qué destacas"></div>
    <label class="vl-texto"><span class="sr-only">Tu comentario</span><textarea rows="3" maxlength="${MAX_TEXTO}"></textarea></label>
    <p class="vl-donde">${escapeHtml(dondeSale(aQuien, nombre))}</p>
    <p class="vl-error" role="alert"></p>
    <button type="submit" class="btn-primary">Enviar</button>
  </form>`
  pintarMotivos()
  d.showModal()
  d.querySelector(e.valor ? `[data-vl-valor="${e.valor}"]` : '[data-vl-valor]')?.focus({ preventScroll: true })
  d.addEventListener('close', () => antes?.focus?.({ preventScroll: true }))
  d.addEventListener('click', (ev) => {
    const v = ev.target.closest('[data-vl-valor]')
    if (v && v.dataset.vlValor !== e.valor) { e.valor = v.dataset.vlValor; e.motivos.clear(); return pintarMotivos() }
    const m = ev.target.closest('[data-vl-motivo]')
    if (m) {
      const c = m.dataset.vlMotivo
      e.motivos.has(c) ? e.motivos.delete(c) : e.motivos.add(c)
      m.setAttribute('aria-pressed', String(e.motivos.has(c)))
    }
  })
  d.addEventListener('submit', async (ev) => {
    ev.preventDefault()
    if (!e.valor || e.enviando) return
    e.enviando = true
    const b = d.querySelector('[type="submit"]')
    const error = d.querySelector('.vl-error')
    b.disabled = true
    error.textContent = ''
    const { data, error: mal } = await supabase.rpc('valorar', {
      ...(que === 'oferta' ? { p_oferta: id } : { p_trato: id }), p_valor: e.valor, p_motivos: [...e.motivos], p_texto: d.querySelector('textarea').value.trim() || null,
    })
    e.enviando = false
    if (mal) { b.disabled = false; error.textContent = deLaBase(mal); return }
    d.close()
    alAcabar?.(data)
  })
  // Si fue en mano, lo que ya habías dicho: llega un momento después y no espera la hoja.
  e.estado = (await estadoDeValoraciones([id]))?.[id] || null
  if (!d.isConnected || !e.estado) return
  if (e.estado.mia && !e.motivos.size && !d.querySelector('textarea').value) {
    e.valor = valor && valor !== e.estado.mia.valor ? valor : e.estado.mia.valor
    if (e.valor === e.estado.mia.valor) e.motivos = new Set(e.estado.mia.motivos)
    d.querySelector('textarea').value = e.estado.mia.texto || ''
  }
  pintarMotivos()
}

// ── Lo que dicen de una tienda o de una persona ──
function filaHtml(v, { nombre }) {
  const deTienda = Boolean(v.quien)
  const [icono, tipo] = TIPO_DE_TRATO[v.tipo] || TIPO_DE_TRATO.cambio
  const cara = deTienda ? avatarHtml({ username: v.quien.username, display_name: v.quien.nombre, avatar_url: v.quien.avatar_url }, 38) : `<span class="vl-op-ico">${icons[icono](18)}</span>`
  const motivos = (v.motivos || []).map((m) => MOTIVOS[m]?.[1]).filter(Boolean).join(' · ')
  return `<li class="vl-op" data-vl-op="${escapeHtml(v.id)}">
    <div class="vl-op-cab">${cara}<span class="vl-op-quien"><b>${escapeHtml(deTienda ? v.quien.nombre : tipo)}</b><small>${escapeHtml(haceCuanto(v.cuando))}</small></span>
      ${v.mia ? '' : `<button type="button" class="vl-op-mas" data-vl-reportar title="Reportar" aria-label="Reportar esta opinión">${icons.flag(15)}</button>`}
      ${caritaSvg(v.valor === 'bien' ? 'excelente' : 'mal', 28)}<span class="sr-only">${v.valor === 'bien' ? 'Todo bien' : 'Algo falló'}</span></div>
    ${v.texto ? `<p class="vl-op-texto">${escapeHtml(v.texto)}</p>` : ''}
    ${motivos ? `<p class="vl-op-motivos">${escapeHtml(motivos)}</p>` : ''}
    ${v.respuesta ? `<div class="vl-op-resp"><b>${escapeHtml(v.para_mi ? 'Tu respuesta' : nombre || 'Respuesta')}</b><p>${escapeHtml(v.respuesta)}</p></div>` : ''}
    ${v.puedo_contestar ? '<button type="button" class="btn-secondary vl-op-contestar" data-vl-contestar>Contestar</button>' : ''}
  </li>`
}

const CUANTAS = 20
export async function pedirOpiniones(userId, desde = 0) {
  const { data, error } = await supabase.rpc('valoraciones_de', { p_user: userId, p_desde: desde, p_cuantas: CUANTAS })
  return error ? null : data
}

// Los motivos contados y las opiniones, para meterlos en una hoja. `datos`: lo de `valoraciones_de`.
export function opinionesHtml(datos, { nombre = '', propia = false } = {}) {
  const lista = (datos?.lista || []).map((v) => ({ ...v, para_mi: propia }))
  const motivos = Object.entries(datos?.motivos || {}).filter(([k]) => MOTIVOS[k]).sort((a, b) => b[1] - a[1])
  return `${motivos.length ? `<div class="vl-chips vl-cuentas">${motivos.map(([k, n]) => chipHtml(k, { n })).join('')}</div>` : ''}
    <ul class="vl-ops">${lista.map((v) => filaHtml(v, { nombre })).join('')}</ul>
    ${lista.length < Number(datos?.total || 0) ? '<button type="button" class="btn-secondary vl-mas" data-vl-mas>Ver más</button>' : ''}`
}

// Contestar, reportar y «Ver más» de una caja con `opinionesHtml`. Una vez por caja.
export function engancharOpiniones(caja, { userId, nombre = '', propia = false }) {
  if (!caja || caja.dataset.vlEnganchada) return
  caja.dataset.vlEnganchada = '1'
  caja.addEventListener('click', async (e) => {
    const fila = e.target.closest('[data-vl-op]')
    if (e.target.closest('[data-vl-mas]')) {
      const b = e.target.closest('[data-vl-mas]')
      b.disabled = true
      const lista = caja.querySelector('.vl-ops')
      const datos = await pedirOpiniones(userId, lista.children.length)
      if (!datos) { b.disabled = false; return }
      lista.insertAdjacentHTML('beforeend', datos.lista.map((v) => filaHtml({ ...v, para_mi: propia }, { nombre })).join(''))
      if (!datos.lista.length || lista.children.length >= datos.total) b.remove()
      else b.disabled = false
      return
    }
    if (!fila) return
    if (e.target.closest('[data-vl-reportar]')) {
      const { data } = await supabase.auth.getSession()
      const yo = data?.session?.user?.id
      if (!yo) { location.href = `/auth.html?volver=${encodeURIComponent(location.pathname + location.search)}`; return }
      const { abrirMasDePersona } = await import('./persona-mas.js')
      return void abrirMasDePersona({ yo, persona: { id: userId, display_name: 'esta opinión' }, boton: e.target.closest('button'), compartir: false, reporte: ['valoracion', fila.dataset.vlOp] })
    }
    const contestar = e.target.closest('[data-vl-contestar]')
    if (contestar) {
      contestar.outerHTML = `<form class="vl-op-form"><label><span class="sr-only">Tu respuesta</span><textarea rows="2" maxlength="${MAX_TEXTO}" placeholder="Tu respuesta. Se ve debajo de la opinión."></textarea></label><p class="vl-error" role="alert"></p><button type="submit" class="btn-primary">Contestar</button></form>`
      fila.querySelector('textarea').focus()
    }
  })
  caja.addEventListener('submit', async (e) => {
    const f = e.target.closest('.vl-op-form')
    if (!f) return
    e.preventDefault()
    const texto = f.querySelector('textarea').value.trim()
    const mal = f.querySelector('.vl-error')
    if (!texto) { mal.textContent = 'Escribe tu respuesta.'; return }
    const b = f.querySelector('button')
    b.disabled = true
    const { error } = await supabase.rpc('valoracion_responder', { p_id: f.closest('[data-vl-op]').dataset.vlOp, p_texto: texto })
    if (error) { b.disabled = false; mal.textContent = deLaBase(error); return }
    f.outerHTML = `<div class="vl-op-resp"><b>Tu respuesta</b><p>${escapeHtml(texto)}</p></div>`
  })
}

// La hoja de una tienda, desde su nota (la de una persona es la de sus tratos, js/perfil-tratos.js).
export async function abrirOpiniones({ userId, nombre = '', propia = false }) {
  await ponerEstilos()
  const antes = document.activeElement
  const d = nuevaHoja('vl-opiniones', `Opiniones de ${nombre}`)
  d.addEventListener('close', () => antes?.focus?.({ preventScroll: true }))
  const cerrar = `<button type="button" class="vl-cerrar" data-vl-cerrar aria-label="Cerrar">${icons.x(20)}</button>`
  d.innerHTML = `${cerrar}<div class="vl-cuerpo"><div class="skeleton" style="height:72px"></div><div class="skeleton" style="height:160px"></div></div>`
  d.showModal()
  const datos = await pedirOpiniones(userId)
  if (!d.isConnected) return
  const nota = notaDe(datos || {})
  const vacio = !datos ? 'No se han podido cargar. Prueba otra vez en un momento.' : !datos.total ? (propia ? 'Cuando alguien te compre y confirme que le ha llegado, podrá valorarte. Lo que diga sale aquí.' : 'Aún nadie ha valorado sus compras aquí.') : ''
  d.innerHTML = `${cerrar}<div class="vl-cuerpo">
    <header class="vl-cab">${caritaSvg(nota.clave, 60)}<span><h2>${escapeHtml(datos?.total ? nota.texto : 'Opiniones')}</h2>${datos?.total ? `<p>${escapeHtml(nota.nueva ? `${comprasValoradas(nota.total)}. La nota sale a partir de tres.` : cuantosBien(nota, true))}</p>` : ''}</span></header>
    ${vacio ? `<p class="vl-vacio">${escapeHtml(vacio)}</p>` : opinionesHtml(datos, { nombre, propia })}
  </div>`
  engancharOpiniones(d, { userId, nombre, propia })
}

// La nota de una tienda, en su página y en su panel.
export const notaHtml = (nota) => `<button type="button" class="vl-nota${nota.nueva ? ' vl-nota-nueva' : ''}" data-vl-opiniones>${nota.nueva ? icons.store(22) : caritaSvg(nota.clave, 34)}<span><b>${escapeHtml(nota.nueva ? 'Nueva' : `${nota.texto} · ${nota.pct} %`)}</b><small>${escapeHtml(comprasValoradas(nota.total))}</small></span></button>`

// La pastilla de la lista de tiendas.
export const pastillaHtml = (nota) => (nota.nueva
  ? '<span class="vl-pastilla vl-pastilla-nueva">Nueva</span>'
  : `<span class="vl-pastilla" title="${escapeHtml(`${nota.texto}: ${comprasValoradas(nota.total)}`)}">${caritaSvg(nota.clave, 18)}<span class="sr-only">${escapeHtml(nota.texto)}, </span>${nota.pct} %</span>`)
