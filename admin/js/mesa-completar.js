// ── Completar las cartas hechas a mano (tanda 1748) ──
//
// Las listas pegadas con el lector viejo dejaron 46 cartas con el nombre roto
// («B», «Bulbasaur — Planta») y más de trescientas sin tipo. Aquí se proponen
// los cambios, colección a colección, con lo que el catálogo ya sabe de cada
// nombre; PINGU los mira, quita los que no, y solo entonces se guardan.
import { supabase } from '../../js/supabase.js'
import { escapeHtml as esc } from '../../js/html.js'
import { icons } from '../../js/icons.js'
import { showToast } from '../../js/toast.js'
import { avisarALaWeb } from './avisar-web.js'
import { cartaDeFila, camposDe, completar, enderezar, porNumero, porPreguntar } from './mesa-puro.js'
import { FALTA_LA_1748, cerrarMesa, tipoHtml } from './mesa-cartas.js'

const TANDA = 1000
async function leerAMano() {
  const filas = []
  for (let desde = 0; ; desde += TANDA) {
    const { data, error } = await supabase.from('tcg_cards').select('*').eq('origen', 'mano').order('id').range(desde, desde + TANDA - 1)
    if (error) throw error
    filas.push(...(data || []))
    if ((data || []).length < TANDA) return filas
  }
}

// [{ set, mercado, nombre, cambios: [{ id, n, antes, ahora, campos }] }], lo que
// queda sin saber incluido (para que se vea que no se ha olvidado).
export async function proponer(filas, sets, conoce) {
  const grupos = new Map()
  for (const f of filas) {
    const k = `${f.market}|${f.set_id}`
    if (!grupos.has(k)) grupos.set(k, [])
    grupos.get(k).push(f)
  }
  const fuera = []
  for (const [k, lista] of grupos) {
    const [mercado, id] = k.split('|')
    const set = sets.find((s) => s.id === id && s.market === mercado) || { id, name: id }
    const cartas = lista.map((f) => cartaDeFila(f, [], String(set.release_date || '').slice(0, 10))).sort(porNumero)
    const nombres = [...new Set(cartas.map(enderezar).flatMap((c) => porPreguntar([c], mercado).concat(c.en || c.name)).filter(Boolean))]
    const sabe = await conoce(nombres, set.release_date || null)
    const cambios = []
    let faltan = 0
    for (const c of cartas) {
      const r = completar(c, sabe, mercado)
      const campos = camposDe(r)
      if (!r.cat || (r.cat === 'Pokemon' && !r.tipos.length)) faltan++
      if (Object.keys(campos).length) cambios.push({ id: c.id, n: c.n, antes: c, ahora: r, campos })
    }
    if (cambios.length || faltan) fuera.push({ set, id, mercado, nombre: set.name_en || set.name || id, cambios, faltan })
  }
  return fuera.sort((a, b) => b.cambios.length - a.cambios.length || a.nombre.localeCompare(b.nombre))
}

export async function abrirCompletar({ caja, alSalir }) {
  cerrarMesa()
  caja.hidden = false
  caja.innerHTML = '<div class="mesa"><p class="m-nada">Mirando las cartas hechas a mano…</p></div>'
  const raiz = caja.firstElementChild
  const salir = () => { caja.innerHTML = ''; caja.hidden = true; alSalir?.() }
  const volver = `<button type="button" class="m-x" data-salir aria-label="Volver a Colecciones">${icons.chevronLeft(20)}</button>`
  raiz.addEventListener('click', (e) => { if (e.target.closest('[data-salir]')) salir() })
  let grupos
  try {
    const [filas, { data: sets, error }] = await Promise.all([leerAMano(), supabase.from('tcg_sets').select('id,market,name,name_en,release_date').limit(1000).eq('origen', 'mano')])
    if (error) throw error
    // Hay cartas a mano dentro de colecciones que sí traen las APIs.
    const faltan = [...new Set(filas.map((f) => f.set_id))].filter((id) => !(sets || []).some((s) => s.id === id))
    const otros = faltan.length ? (await supabase.from('tcg_sets').select('id,market,name,name_en,release_date').in('id', faltan)).data || [] : []
    grupos = await proponer(filas, [...(sets || []), ...otros], async (nombres, fecha) => {
      const { data, error: e } = await supabase.rpc('catalogo_conoce', { p_nombres: nombres, p_fecha: fecha })
      if (e) throw /PGRST202|42883/.test(String(e.code)) ? new Error(FALTA_LA_1748) : e
      return data
    })
  } catch (e) {
    raiz.innerHTML = `<header>${volver}<div class="m-tit"><h2>Completar las hechas a mano</h2></div></header><p class="m-nada">${esc(String(e?.message || e).slice(0, 200))}</p>`
    return
  }
  const total = () => raiz.querySelectorAll('[data-c]:checked').length
  const nombre = (c, mercado) => (mercado === 'JP' ? c.en || c.name : c.name)
  const cambio = (x, mercado) => {
    const nuevo = nombre(x.ahora, mercado) !== nombre(x.antes, mercado)
    return `<span class="mc-antes">${esc(nombre(x.antes, mercado))}${x.antes.name !== x.antes.en && x.antes.en ? `<small>${esc(mercado === 'JP' ? x.antes.name : x.antes.en)}</small>` : ''}</span><span class="mc-flecha" aria-hidden="true">${icons.chevronRight(16)}</span>
      <span class="mc-ahora${nuevo ? ' mc-nuevo' : ''}">${esc(nombre(x.ahora, mercado))}${mercado === 'JP' && x.ahora.name !== x.ahora.en ? `<small>${esc(x.ahora.name)}</small>` : ''}</span>${tipoHtml(x.ahora, 24)}`
  }
  raiz.innerHTML = `<header>${volver}<div class="m-tit"><h2>Completar las hechas a mano</h2><small>Lo que cambiaría, con lo que el catálogo ya sabe de cada nombre. Quita lo que no quieras.</small></div><button type="button" class="m-b m-si" id="mcGuardar"></button></header>
    <div class="mc-lista">${grupos.map((g, i) => `<section class="mc-set"><h3><label><input type="checkbox" data-set="${i}" checked${g.cambios.length ? '' : ' disabled'}> ${esc(g.nombre)}</label><small>${g.mercado === 'JP' ? 'Japonés' : 'Occidental'} · ${g.cambios.length} ${g.cambios.length === 1 ? 'cambio' : 'cambios'}${g.faltan ? ` · ${g.faltan} sin tipo que el catálogo no conoce` : ''}</small></h3>
      ${g.cambios.map((x, j) => `<label class="mc-fila"><input type="checkbox" data-c="${i}:${j}" checked><b>${esc(x.n)}</b>${cambio(x, g.mercado)}</label>`).join('')}</section>`).join('') || '<p class="m-nada">No hay nada que completar.</p>'}</div>`
  const boton = raiz.querySelector('#mcGuardar')
  const contar = () => { const n = total(); boton.textContent = `Guardar ${n} ${n === 1 ? 'cambio' : 'cambios'}`; boton.disabled = !n }
  contar()
  raiz.addEventListener('change', (e) => {
    if (e.target.dataset.set) for (const x of raiz.querySelectorAll(`[data-c^="${e.target.dataset.set}:"]`)) x.checked = e.target.checked
    contar()
  })
  boton.addEventListener('click', async () => {
    boton.disabled = true
    let hechas = 0
    for (const [i, g] of grupos.entries()) {
      const cartas = g.cambios.filter((_, j) => raiz.querySelector(`[data-c="${i}:${j}"]`)?.checked).map((x) => ({ id: x.id, campos: x.campos }))
      if (!cartas.length) continue
      boton.textContent = `Guardando ${g.nombre}…`
      const { error } = await supabase.rpc('catalogo_guardar_mesa', { p_set: g.id, p_market: g.mercado, p_datos: { cartas } })
      if (error) { showToast(`${g.nombre}: ${error.message.slice(0, 140)}`, 'error'); break }
      hechas += cartas.length
    }
    if (hechas) { showToast(`${hechas} ${hechas === 1 ? 'carta completada' : 'cartas completadas'}`, 'success'); avisarALaWeb() }
    await abrirCompletar({ caja, alSalir })
  })
}
