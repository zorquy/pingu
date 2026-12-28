
import { supabase } from './supabase.js'
import { cerrarTemas } from './foro-cierre.js'
import { escapeHtml } from './app.js'
import { showToast } from './toast.js'
import { icons } from './icons.js'
import { ETIQUETAS } from './foro-comun.js'
import { ordenarForos, opcionesDeForos } from './torneos/anuncio-foro.js'

let forosCache = null

const marcados = new Set()

let masAbierto = false

let ctx = { foro: null, temas: [], soyAdmin: false }

export function casillaHtml(tema) {
  return `<label class="foro-mod-casilla" title="Seleccionar para moderar">
    <input type="checkbox" data-mod-sel="${escapeHtml(tema.id)}" />
  </label>`
}

export function botonMenuHtml(tema) {
  return `<button type="button" class="foro-mod-menu-btn" data-mod-menu="${escapeHtml(tema.id)}"
    aria-haspopup="true" aria-expanded="false" title="Moderar este tema">${icons.moreHorizontal(18)}</button>`
}

// ── El arranque ──

export function engancharModeracion({ foro, temas, soyAdmin }) {
  ctx = { foro, temas: temas || [], soyAdmin: !!soyAdmin }
  marcados.clear()
  masAbierto = false

  document.querySelectorAll('[data-mod-sel]').forEach((c) =>
    c.addEventListener('change', () => {
      if (c.checked) marcados.add(c.dataset.modSel)
      else marcados.delete(c.dataset.modSel)
      c.closest('.foro-tema-fila')?.classList.toggle('foro-tema-marcado', c.checked)
      pintarBarra()
    })
  )

  document.querySelectorAll('[data-mod-menu]').forEach((b) =>
    b.addEventListener('click', (e) => {
      e.preventDefault()
      e.stopPropagation()
      abrirMenu(b)
    })
  )

  document.addEventListener('click', cerrarMenus)
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') cerrarMenus()
  })

  pintarBarra()
}

function barra() {
  let b = document.getElementById('foroModBarra')
  if (!b) {
    b = document.createElement('div')
    b.id = 'foroModBarra'
    b.className = 'foro-mod-barra'
    b.hidden = true
    document.body.appendChild(b)
  }
  return b
}

function pintarBarra() {
  const b = barra()
  const n = marcados.size
  if (!n) {
    b.hidden = true
    b.innerHTML = ''
    return
  }
  b.hidden = false
  b.innerHTML = `
    <span class="foro-mod-cuenta">${n} ${n === 1 ? 'tema seleccionado' : 'temas seleccionados'}</span>
    <div class="foro-mod-acciones">
      <button type="button" class="btn-secondary" data-lote="mover">${icons.folder(14)} Mover</button>
      <button type="button" class="btn-secondary" data-lote="etiqueta">${icons.hash(14)} Etiqueta</button>
      <button type="button" class="btn-secondary" data-lote="mas" aria-expanded="${masAbierto}">${icons.moreHorizontal(14)} Más</button>
      <button type="button" class="link-btn" data-lote="nada">Quitar selección</button>
    </div>
    <div class="foro-mod-acciones foro-mod-mas" ${masAbierto ? '' : 'hidden'}>
      <button type="button" class="btn-secondary" data-lote="fijar">${icons.pin(14)} Fijar arriba</button>
      <button type="button" class="btn-secondary" data-lote="soltar">${icons.pin(14)} Quitar de arriba</button>
      <button type="button" class="btn-secondary" data-lote="cerrar">${icons.lock(14)} Cerrar</button>
      <button type="button" class="btn-secondary" data-lote="abrir">${icons.lock(14)} Reabrir</button>
      <button type="button" class="btn-secondary foro-mod-peligro" data-lote="borrar">${icons.trash(14)} Borrar</button>
    </div>
    <div class="foro-mod-panel" id="foroModPanel" hidden></div>`

  b.querySelectorAll('[data-lote]').forEach((x) => x.addEventListener('click', () => enLote(x)))
}

async function enLote(boton) {
  const ids = [...marcados]
  const panel = document.getElementById('foroModPanel')
  const accion = boton.dataset.lote

  if (accion === 'nada') {
    document.querySelectorAll('[data-mod-sel]').forEach((c) => {
      c.checked = false
      c.closest('.foro-tema-fila')?.classList.remove('foro-tema-marcado')
    })
    marcados.clear()
    masAbierto = false
    pintarBarra()
    return
  }

  if (accion === 'mas') {
    masAbierto = !masAbierto
    pintarBarra()
    return
  }

  if (accion === 'cerrar') return cerrarConMotivo(ids)
  if (accion === 'mover') return abrirPanelMover(panel, ids)
  if (accion === 'etiqueta') return abrirPanelEtiqueta(panel, ids)

  if (accion === 'borrar') {
    if (!boton.dataset.armado) {
      boton.dataset.armado = '1'
      boton.textContent = `¿Seguro? Borrar ${ids.length}`
      return
    }
    return aplicarBorrado(ids)
  }

  const cambios = {
    fijar: { is_pinned: true },
    soltar: { is_pinned: false },
    abrir: { is_locked: false },
  }[accion]
  if (cambios) return aplicarCambio(ids, cambios)
}

function cerrarMenus() {
  document.querySelectorAll('.foro-mod-menu').forEach((m) => m.remove())
  document.querySelectorAll('[data-mod-menu]').forEach((b) => b.setAttribute('aria-expanded', 'false'))
}

function abrirMenu(boton) {
  const id = boton.dataset.modMenu
  const abierto = boton.getAttribute('aria-expanded') === 'true'
  cerrarMenus()
  if (abierto) return
  const tema = ctx.temas.find((t) => t.id === id)
  if (!tema) return
  const fila = boton.closest('.foro-tema-fila')

  boton.setAttribute('aria-expanded', 'true')
  const menu = document.createElement('div')
  menu.className = 'foro-mod-menu'
  menu.dataset.tema = tema.id
  menu.innerHTML = `
    <button type="button" data-uno="editar">${icons.edit(14)} Editar título y etiqueta</button>
    <button type="button" data-uno="mover">${icons.folder(14)} Mover a otro foro</button>
    <button type="button" data-uno="mensaje">${icons.messageSquare(14)} Editar el primer mensaje</button>
    <hr />
    <button type="button" data-uno="fijar">${icons.pin(14)} ${tema.is_pinned ? 'Quitar de arriba' : 'Fijar arriba'}</button>
    <button type="button" data-uno="cerrar">${icons.lock(14)} ${tema.is_locked ? 'Reabrir' : 'Cerrar'}</button>
    <hr />
    <button type="button" class="foro-mod-peligro" data-uno="borrar">${icons.trash(14)} Borrar tema</button>`
  document.body.appendChild(menu)
  colocarMenu(menu, boton)
  menu.addEventListener('click', (e) => e.stopPropagation())
  menu.querySelectorAll('[data-uno]').forEach((x) =>
    x.addEventListener('click', () => deUnTema(x, tema, fila))
  )
}

function colocarMenu(menu, boton) {
  const b = boton.getBoundingClientRect()
  const alto = menu.offsetHeight
  const cabeDebajo = b.bottom + alto + 8 < window.innerHeight
  menu.style.top = `${(cabeDebajo ? b.bottom + 4 : b.top - alto - 4) + window.scrollY}px`
  menu.style.left = `${Math.max(8, b.right - menu.offsetWidth) + window.scrollX}px`
}

function deUnTema(boton, tema, fila) {
  const accion = boton.dataset.uno

  if (accion === 'fijar') return aplicarCambio([tema.id], { is_pinned: !tema.is_pinned })
  if (accion === 'cerrar') return tema.is_locked ? aplicarCambio([tema.id], { is_locked: false }) : cerrarConMotivo([tema.id])
  if (accion === 'mensaje') {
    window.location.href = `/tema/${encodeURIComponent(tema.id)}?editar=primero`
    return
  }
  if (accion === 'borrar') {
    if (!boton.dataset.armado) {
      boton.dataset.armado = '1'
      const respuestas = Math.max(0, (tema.post_count || 1) - 1)
      boton.textContent = respuestas ? `¿Seguro? Se pierden ${respuestas} respuestas` : '¿Seguro? Borrar'
      return
    }
    return aplicarBorrado([tema.id])
  }

  cerrarMenus()
  if (!fila) return
  if (accion === 'editar') return abrirEdicionEnLaFila(fila, tema)
  if (accion === 'mover') return abrirMovidaEnLaFila(fila, tema)
}

// ── Editar el título y la etiqueta, en la propia fila ──
function abrirEdicionEnLaFila(fila, tema) {
  if (fila.querySelector('.foro-mod-form')) return
  const lista = ETIQUETAS.includes(tema.prefix) || !tema.prefix ? ETIQUETAS : [tema.prefix, ...ETIQUETAS]
  const form = document.createElement('form')
  form.className = 'foro-mod-form'
  form.innerHTML = `
    <select name="etiqueta">
      <option value="">Sin etiqueta</option>
      ${lista
        .map((e) => `<option value="${escapeHtml(e)}"${e === tema.prefix ? ' selected' : ''}>${escapeHtml(e)}</option>`)
        .join('')}
    </select>
    <input type="text" name="titulo" maxlength="160" value="${escapeHtml(tema.title)}" required />
    <button type="submit" class="btn-primary">Guardar</button>
    <button type="button" class="link-btn" data-cerrar>Cancelar</button>`
  fila.appendChild(form)
  form.querySelector('input')?.focus()
  form.querySelector('[data-cerrar]').addEventListener('click', () => form.remove())
  form.addEventListener('submit', async (e) => {
    e.preventDefault()
    const titulo = form.titulo.value.trim()
    if (!titulo) return showToast('El tema no puede quedarse sin título.')
    await aplicarCambio([tema.id], { title: titulo, prefix: form.etiqueta.value || null })
  })
}

// ── Mover, en la propia fila ──
async function abrirMovidaEnLaFila(fila, tema) {
  if (fila.querySelector('.foro-mod-form')) return
  const form = document.createElement('form')
  form.className = 'foro-mod-form'
  form.innerHTML = '<p class="subtext">Cargando los foros…</p>'
  fila.appendChild(form)
  const foros = await cargarForos()
  form.innerHTML = `
    <select name="destino">${opcionesDeForos(foros, ctx.foro)}</select>
    <button type="submit" class="btn-primary">Mover</button>
    <button type="button" class="link-btn" data-cerrar>Cancelar</button>`
  form.querySelector('[data-cerrar]').addEventListener('click', () => form.remove())
  form.addEventListener('submit', async (e) => {
    e.preventDefault()
    await mover([tema.id], form.destino.value)
  })
}

// ── Los paneles de la barra (lo mismo, pero para lo marcado) ──

async function abrirPanelMover(panel, ids) {
  panel.hidden = false
  panel.innerHTML = '<p class="subtext">Cargando los foros…</p>'
  const foros = await cargarForos()
  panel.innerHTML = `
    <form class="foro-mod-form">
      <label>Mover ${ids.length} ${ids.length === 1 ? 'tema' : 'temas'} a:</label>
      <select name="destino">${opcionesDeForos(foros, ctx.foro)}</select>
      <button type="submit" class="btn-primary">Mover</button>
    </form>`
  panel.querySelector('form').addEventListener('submit', async (e) => {
    e.preventDefault()
    await mover(ids, e.target.destino.value)
  })
}

function abrirPanelEtiqueta(panel, ids) {
  panel.hidden = false
  panel.innerHTML = `
    <form class="foro-mod-form">
      <label>Poner a ${ids.length} ${ids.length === 1 ? 'tema' : 'temas'} la etiqueta:</label>
      <select name="etiqueta">
        <option value="">Sin etiqueta</option>
        ${ETIQUETAS.map((e) => `<option value="${escapeHtml(e)}">${escapeHtml(e)}</option>`).join('')}
      </select>
      <button type="submit" class="btn-primary">Poner</button>
    </form>`
  panel.querySelector('form').addEventListener('submit', async (e) => {
    e.preventDefault()
    await aplicarCambio(ids, { prefix: e.target.etiqueta.value || null })
  })
}

async function cerrarConMotivo(ids) {
  cerrarMenus()
  const { preguntarMotivo } = await import('./foro-cierre-hoja.js')
  const motivo = await preguntarMotivo(ids.length)
  if (motivo === undefined) return
  const { data, error } = await cerrarTemas(supabase, ids, motivo)
  if (!seHizo(data, error, ids.length, 'No se ha podido cerrar')) return
  recargar(ids.length === 1 ? 'Tema cerrado.' : `${ids.length} temas cerrados.`)
}

async function aplicarCambio(ids, cambios) {
  const { data, error } = await supabase.from('forum_threads').update(cambios).in('id', ids).select('id')
  if (!seHizo(data, error, ids.length, 'No se ha podido cambiar')) return
  recargar(ids.length === 1 ? 'Tema actualizado.' : `${ids.length} temas actualizados.`)
}

async function mover(ids, destino) {
  if (!destino) return showToast('Elige un foro de destino.')
  if (destino === ctx.foro?.id) return showToast('Ese tema ya está en este foro.')
  const { data, error } = await supabase
    .from('forum_threads')
    .update({ board_id: destino })
    .in('id', ids)
    .select('id')
  if (!seHizo(data, error, ids.length, 'No se ha podido mover')) return
  recargar(ids.length === 1 ? 'Tema movido.' : `${ids.length} temas movidos.`)
}

async function aplicarBorrado(ids) {
  const { data, error } = await supabase.from('forum_threads').delete().in('id', ids).select('id')
  if (!seHizo(data, error, ids.length, 'No se ha podido borrar')) return
  recargar(ids.length === 1 ? 'Tema borrado.' : `${ids.length} temas borrados.`)
}

// La comprobación que hace que un «no» de la base no pase por un «sí».
function seHizo(data, error, esperadas, queNo) {
  if (error) {
    showToast(`${queNo}: ${error.message}`)
    return false
  }
  const hechas = data?.length || 0
  if (hechas === 0) {
    showToast(`${queNo}: la base no te deja hacerlo. ¿Sigues siendo del equipo?`)
    return false
  }
  if (hechas < esperadas) {
    showToast(`Hecho en ${hechas} de ${esperadas}. Los demás ya no estaban.`, 'success')
  }
  return true
}

function recargar(mensaje) {
  showToast(mensaje, 'success')
  setTimeout(() => window.location.reload(), 600)
}

async function cargarForos() {
  if (forosCache) return forosCache
  const [{ data: secciones }, { data: foros }] = await Promise.all([
    supabase.from('forum_sections').select('id, name, position').order('position', { ascending: true }),
    supabase
      .from('forum_boards')
      .select('id, name, section_id, parent_id, position, is_hidden')
      .order('position', { ascending: true }),
  ])
  const nombreSeccion = new Map((secciones || []).map((s) => [s.id, s.name]))
  const visibles = (foros || []).filter((f) => ctx.soyAdmin || !f.is_hidden)
  const conSeccion = visibles.map((f) => ({
    ...f,
    name: f.is_hidden ? `${f.name} (oculto)` : f.name,
    seccion: nombreSeccion.get(f.section_id) || 'Foro',
  }))
  forosCache = ordenarForos(conSeccion, secciones)
  return forosCache
}
