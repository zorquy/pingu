// ── /admin → Productos (tanda 1753) ──
//
// Las expansiones con cuántos productos tiene cada una; se toca una y se abre
// su mesa. Las que no tienen ninguno se ven aparte: son las que faltan.
import { supabase } from '../../js/supabase.js'
import { escapeHtml as esc } from '../../js/html.js'
import { icons } from '../../js/icons.js'
import { showToast } from '../../js/toast.js'
import { nombreDeSet, esDelTCG, plegarHermanos } from '../../js/catalogo-series.js'
import { MERCADOS_VISIBLES } from '../../js/mercados.js'
import { buscarProductos } from '../../js/productos-valor.js'
import { nombreDeTipo } from '../../js/productos.js'
import { abrirMesaDeProductos, cerrarMesaDeProductos } from './mesa-productos.js'

const $ = (id) => document.getElementById(id)
const COLUMNAS = 'id,market,name,name_en,serie_id,serie_name,serie_name_en,logo_path,logo_scrydex,logo_tcggo,release_date,card_count_official,card_count_total,tcg_online_code,oculto,tcggo_id,origen'
const NOMBRE = { WEST: 'Occidental', JP: 'Japonés' }
let mercado = 'WEST', ver = 'todas', texto = '', sets = [], cuentas = new Map(), sueltos = [], hallados = null, turno = 0, espera = 0, montado = false

const plural = (n) => (n ? `${n} ${n === 1 ? 'producto' : 'productos'}` : 'Sin productos')
const logoDe = (s) => s.logo_tcggo || s.logo_scrydex || (/^https?:/.test(s.logo_path || '') ? s.logo_path : '')
const cuantos = (s) => (s.tcggo_id ? cuentas.get(Number(s.tcggo_id)) || 0 : 0)

async function cargar() {
  const filas = []
  for (let desde = 0; ; desde += 1000) {
    const { data, error } = await supabase.from('tcg_sets').select(COLUMNAS).eq('market', mercado).order('release_date', { ascending: false, nullsFirst: false }).order('id').range(desde, desde + 999)
    if (error) { showToast(`No se han podido leer las colecciones: ${error.message.slice(0, 100)}`, 'error'); break }
    filas.push(...data)
    if (data.length < 1000) break
  }
  const { data, error } = await supabase.rpc('productos_por_expansion', { p_market: mercado })
  if (error) showToast(`No se han podido contar los productos: ${error.message.slice(0, 100)}`, 'error')
  cuentas = new Map((data || []).map((x) => [Number(x.episode_id), x.productos]))
  sets = plegarHermanos(filas.filter((s) => esDelTCG(s) && !s.oculto).map((s) => ({ ...s })))
  const conocidos = new Set(filas.filter((s) => !s.oculto).map((s) => Number(s.tcggo_id)))
  sueltos = [...cuentas.keys()].filter((ep) => !conocidos.has(ep))
}

function pintar() {
  const t = texto.toLowerCase()
  const casa = (s) => !t || `${nombreDeSet(s)} ${s.name || ''} ${s.name_en || ''} ${s.id} ${s.tcg_online_code || ''}`.toLowerCase().includes(t)
  const L = sets.filter((s) => casa(s) && (ver === 'todas' || (ver === 'sin') === !cuantos(s)))
  const nSueltos = sueltos.reduce((n, ep) => n + cuentas.get(ep), 0)
  const baldosa = (que, logo, nombre, pie, n) => `<button type="button" class="mp-set${n ? '' : ' vacia'}" data-set="${esc(que)}"><span class="mp-logo">${logo ? `<img src="${esc(logo)}" alt="" loading="lazy">` : icons.package(26)}</span><b>${esc(nombre)}</b><small>${esc(pie)}</small></button>`
  $('productosLista').innerHTML = `<div class="mp-barra"><span class="m-vista" role="group" aria-label="Catálogo">${MERCADOS_VISIBLES.map((m) => `<button type="button" data-mercado="${m}" aria-pressed="${m === mercado}">${NOMBRE[m] || m}</button>`).join('')}</span>
      <span class="m-vista" role="group" aria-label="Qué colecciones">${[['todas', 'Todas'], ['con', 'Con productos'], ['sin', 'Sin ninguno']].map(([id, r]) => `<button type="button" data-ver="${id}" aria-pressed="${id === ver}">${r}</button>`).join('')}</span></div>
    ${hallados ? `<h3>${hallados.length ? 'Productos' : 'Ningún producto se llama así'}</h3><div class="mp-sueltos">${hallados.map((p) => `<button type="button" data-producto="${p.id}">${p.image ? `<img src="${esc(p.image)}" alt="" loading="lazy">` : `<span class="m-sinfoto">${icons.image(18)}</span>`}<span><b>${esc(p.name)}</b><small>${esc([nombreDeTipo(p.tipo), nombreDe(p.episode_id)].filter(Boolean).join(' · '))}</small></span></button>`).join('')}</div><h3>Colecciones</h3>` : ''}
    <div class="mp-sets">${!t && ver !== 'sin' ? baldosa('', '', 'Productos especiales', nSueltos ? `${plural(nSueltos)} · sin colección` : 'Los que no son de ninguna colección', nSueltos) : ''}${L.map((s) => baldosa(s.id, logoDe(s), nombreDeSet(s), `${String(s.release_date || '').slice(0, 4)}${s.release_date ? ' · ' : ''}${plural(cuantos(s))}`, cuantos(s))).join('')}</div>${L.length ? '' : '<p class="m-nada">Ninguna colección con eso.</p>'}`
}
const setDeEpisodio = (ep) => sets.find((s) => Number(s.tcggo_id) === Number(ep))
const nombreDe = (ep) => { const s = setDeEpisodio(ep); return s ? nombreDeSet(s) : 'Productos especiales' }

async function abrir(id, producto = null) {
  const set = id ? sets.find((s) => s.id === id) : null
  $('productosCaja').hidden = true
  scrollTo(0, 0)
  await abrirMesaDeProductos({
    caja: $('productosMesa'), set, titulo: set ? nombreDeSet(set) : 'Productos especiales', mercado, episodios: sueltos, producto,
    colecciones: sets.map((s) => ({ id: s.id, nombre: nombreDeSet(s), fecha: String(s.release_date || '').slice(0, 4) })),
    alSalir: () => { $('productosMesa').hidden = true; $('productosCaja').hidden = false; pintar(); document.querySelector(`#productosLista [data-set="${CSS.escape(id || '')}"]`)?.scrollIntoView({ block: 'center' }) },
    alGuardar: async () => { await cargar(); return { set: id ? sets.find((s) => s.id === id) : null, episodios: sueltos } },
  })
}

async function buscar(q) {
  const mio = ++turno
  if (q.length < 3) { hallados = null; return pintar() }
  const { data } = await buscarProductos(q, { mercado, limite: 24 })
  if (mio !== turno) return
  hallados = data || []
  pintar()
}

// `ir`: desde la mesa de cartas de una colección, a la de sus productos.
export async function iniciarProductos(ir = null) {
  if (!montado) {
    montado = true
    $('productosFiltro').addEventListener('input', (e) => { texto = e.target.value.trim(); pintar(); clearTimeout(espera); espera = setTimeout(() => buscar(texto), 250) })
    $('productosLista').addEventListener('click', async (e) => {
      const d = e.target.closest('button')?.dataset
      if (!d) return
      if (d.ver) { ver = d.ver; return pintar() }
      if (d.mercado) { if (d.mercado === mercado) return; mercado = d.mercado; hallados = null; $('productosLista').innerHTML = '<p class="m-nada">Cargando…</p>'; await cargar(); return texto.length > 2 ? buscar(texto) : pintar() }
      if (d.producto) { const p = hallados.find((x) => String(x.id) === d.producto); return void abrir(setDeEpisodio(p.episode_id)?.id || '', p.id) }
      if ('set' in d) return void abrir(d.set)
    })
  } else if (!ir) return
  if (ir) { mercado = ir.mercado; cerrarMesaDeProductos() }
  await cargar()
  pintar()
  if (ir) await abrir(ir.set)
}
