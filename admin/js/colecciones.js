import { supabase } from '../../js/supabase.js'
import { escapeHtml, validateImageFile, uploadGuideImage } from '../../js/app.js'
import { showToast } from '../../js/toast.js'
import { nombreDeSet, esDelTCG, plegarHermanos, padreDeColeccion } from '../../js/catalogo-series.js'
import { MERCADOS_VISIBLES, NOMBRE_MERCADO } from '../../js/mercados.js'
import { moverEnLista, loQueCambia, dondeCae, idDeEraNueva, conEraEn } from './orden-arrastrable.js'
import { erasDeEstanteria } from '../../js/mi-coleccion/estanteria.js'
import { avisarALaWeb } from './avisar-web.js'
import { loQueCambia as cambiosDe, faltaLaMigracion as esFaltaDeRpc } from './catalogo-puro.js'
import { cartasDeLista, idDeCartaAMano } from './lista-cartas-puro.js'
import { rellenoDeSet, textoDeRelleno } from '../../js/rellenos-tcgdex.js'

const $ = (id) => document.getElementById(id)

let mercado = 'WEST'
// TODAS las filas del catálogo (para editar cualquiera por su id)…
let sets = []
// …y lo que de ellas enseña la web (976): `repartir()`.
let principales = []
let hijosDe = new Map()
let escondidas = []
let fueraDelTcg = 0
let eras = new Map()
let filtro = ''

const COLUMNAS =
  'id,market,name,name_en,serie_id,serie_name,serie_name_en,logo_path,logo_scrydex,logo_tcggo,' +
  'symbol_scrydex,release_date,card_count_official,card_count_total,tcg_online_code,' +
  'orden,oculto,scrydex_manda,scrydex_id,tcggo_id,origen'
const COLUMNA_GEMELAS = 'tcggo_gemelos'
let sinGemelas = false

const CORREGIBLES = new Set(['name', 'name_en', 'serie_id', 'serie_name', 'serie_name_en', 'release_date',
  'card_count_official', 'card_count_total', 'tcg_online_code', 'logo_tcggo', 'logo_scrydex', 'logo_path',
  'symbol_scrydex', 'oculto', 'orden', 'origen', 'tcggo_gemelos'])
const AVISO_MIGRACION = 'Guardado, pero falta ejecutar supabase-migration-885-catalogo-correcciones.sql: hasta entonces una pasada automática puede pisarlo.'
// id del set → Map(columna → { valor, anterior })
let correcciones = new Map()

let faltaLaMigracion = false
// ¿Existe `tcg_eras.grupo` (904)? Si no, el editor de eras no lo ofrece.
let hayGrupo = false

const TROZO = 1000
async function leerSets() {
  const filas = []
  for (let desde = 0; desde < 10 * TROZO; desde += TROZO) {
    const { data, error } = await supabase
      .from('tcg_sets')
      .select(sinGemelas ? COLUMNAS : `${COLUMNAS},${COLUMNA_GEMELAS}`)
      .eq('market', mercado)
      .order('release_date', { ascending: false, nullsFirst: false })
      .order('id')
      .range(desde, desde + TROZO - 1)
    if (error && !sinGemelas && /tcggo_gemelos/.test(error.message || '')) { sinGemelas = true; desde -= TROZO; continue }
    if (error) return { error }
    filas.push(...(data || []))
    if ((data || []).length < TROZO) break
  }
  return { data: filas }
}

function repartir() {
  const delTcg = sets.filter(esDelTCG)
  fueraDelTcg = sets.length - delTcg.length
  escondidas = delTcg.filter((s) => s.oculto)
  const visibles = delTcg.filter((s) => !s.oculto)
  principales = plegarHermanos(visibles.map((s) => ({ ...s })))
  const porId = new Map(principales.map((s) => [String(s.id).toLowerCase(), s]))
  hijosDe = new Map()
  for (const s of visibles) {
    const padre = padreDeColeccion(s.id)
    const suyo = padre ? porId.get(padre) : null
    if (!suyo) continue
    if (!hijosDe.has(suyo.id)) hijosDe.set(suyo.id, [])
    hijosDe.get(suyo.id).push(s)
  }
}

async function cargar() {
  faltaLaMigracion = false
  const { data, error } = await leerSets()
  if (error && /column|42703/i.test(error.message || '')) {
    faltaLaMigracion = true
    sets = []
    eras = new Map()
    repartir()
    return
  }
  if (error) showToast(`No se han podido leer las colecciones: ${String(error.message || error).slice(0, 100)}`, 'error')
  sets = data || []
  repartir()
  let { data: filas, error: eg } = await supabase.from('tcg_eras').select('id,nombre,orden,grupo').eq('market', mercado)
  hayGrupo = !eg
  if (eg) ({ data: filas } = await supabase.from('tcg_eras').select('id,nombre,orden').eq('market', mercado))
  eras = new Map((filas || []).map((e) => [e.id, { nombre: e.nombre, orden: e.orden, grupo: e.grupo || null }]))
  // Las correcciones de los sets (885). Si la tabla no está, no hay.
  correcciones = new Map()
  const { data: corr, error: e2 } = await supabase
    .from('tcg_correcciones').select('id,columna,valor,anterior').eq('tabla', 'tcg_sets').eq('market', mercado).limit(5000)
  if (!e2) {
    for (const c of corr || []) {
      if (!correcciones.has(c.id)) correcciones.set(c.id, new Map())
      correcciones.get(c.id).set(c.columna, { valor: c.valor, anterior: c.anterior })
    }
  }
}

function porEras() {
  return erasDeEstanteria(principales, eras, { vacias: true }).map((g) => ({ ...g, nombre: g.titulo }))
}

function opcionesDeEra(actual) {
  const lista = porEras()
  // Y las eras que solo tienen escondidas (976), que no salen en la lista.
  for (const x of escondidas) if (x.serie_id && !lista.some((g) => g.id === x.serie_id)) lista.push({ id: x.serie_id, nombre: x.serie_name || x.serie_id })
  if (actual && !lista.some((g) => g.id === actual)) lista.push({ id: actual, nombre: actual })
  return `<option value=""${actual ? '' : ' selected'}>Sin era</option>` +
    lista.filter((g) => g.id).map((g) => `<option value="${escapeHtml(g.id)}"${g.id === actual ? ' selected' : ''}>${escapeHtml(g.nombre)}</option>`).join('')
}

let abiertas = new Set()
const claveAbiertas = () => `pd-col-abiertas-${mercado}`
function leerAbiertas() {
  try { abiertas = new Set(JSON.parse(localStorage.getItem(claveAbiertas()) || '[]')) } catch { abiertas = new Set() }
}
function guardarAbiertas() {
  try { localStorage.setItem(claveAbiertas(), JSON.stringify([...abiertas])) } catch { /* sin almacenamiento, se pliegan al volver */ }
}

// La clave del bloque de escondidas entre las abiertas: no es una era.
const ID_ESCONDIDAS = '__escondidas'

// Las marcadas para «Mover a…». Por id de set; se vacían al cambiar de catálogo.
let marcadas = new Set()

function casa(s) {
  if (!filtro) return true
  const t = filtro.toLowerCase()
  const suyo = (x) => [x.id, x.name, x.name_en, x.tcg_online_code].filter(Boolean).some((v) => String(v).toLowerCase().includes(t))
  // Buscar una galería encuentra la expansión en la que se ve.
  return suyo(s) || (hijosDe.get(s.id) || []).some(suyo)
}

function logoDe(s) {
  if (s.logo_scrydex) return s.logo_scrydex
  if (s.logo_tcggo) return s.logo_tcggo
  if (s.logo_path) return `https://assets.tcgdex.net/${mercado === 'JP' ? 'ja' : 'es'}/${s.logo_path}.webp`
  return null
}

function chapaDe(s) {
  const n = correcciones.get(s.id)?.size || 0
  if (s.origen === 'mano') return '<span class="cat-chapa cat-chapa-mano">a mano</span>'
  if (n) return `<span class="cat-chapa cat-chapa-corregida">${n === 1 ? '1 corrección' : `${n} correcciones`}</span>`
  return ''
}

function filaDeSet(s) {
  const logo = logoDe(s)
  const cartas = s.card_count_official || s.card_count_total || 0
  const marcada = marcadas.has(s.id)
  return `<li class="col-set${s.oculto ? ' col-set-oculto' : ''}${marcada ? ' col-set-marcada' : ''}" data-set="${escapeHtml(s.id)}" draggable="${s.oculto ? 'false' : 'true'}">
    <input type="checkbox" class="col-marcar" data-marcar="${escapeHtml(s.id)}" aria-label="Marcar ${escapeHtml(nombreDeSet(s) || s.id)}"${marcada ? ' checked' : ''}>
    ${s.oculto ? '' : `<button class="col-asa" data-asa="${escapeHtml(s.id)}" aria-label="Mover ${escapeHtml(nombreDeSet(s) || s.id)}. Arrastra, o usa las flechas arriba y abajo." title="Arrastra para colocar (o flechas ↑ ↓)">⠿</button>`}
    <span class="col-set-logo">${logo ? `<img src="${escapeHtml(logo)}" alt="" loading="lazy">` : '<span class="col-set-sinlogo">sin logo</span>'}</span>
    <span class="col-set-nombre">
      <strong>${escapeHtml(nombreDeSet(s) || s.id)}</strong>
      <small>${escapeHtml(s.id)}${s.tcg_online_code ? ` · ${escapeHtml(s.tcg_online_code)}` : ''}${s.release_date ? ` · ${escapeHtml(s.release_date)}` : ''} · ${cartas} cartas ${chapaDe(s)}</small>
    </span>
    <span class="col-set-acciones">
      <button class="btn-outline btn-small" data-editar="${escapeHtml(s.id)}">Editar</button>
      ${s.oculto ? '' : `<button class="btn-outline btn-small" data-mover="${escapeHtml(s.id)}">Mover a…</button>`}
      <button class="btn-outline btn-small" data-ocultar="${escapeHtml(s.id)}">${s.oculto ? 'Mostrar' : 'Esconder'}</button>
      <button class="btn-outline btn-small col-borrar" data-borrar="${escapeHtml(s.id)}" aria-label="Borrar ${escapeHtml(nombreDeSet(s) || s.id)}">Borrar</button>
    </span>
    ${hijosHtml(s)}
  </li>`
}

function hijosHtml(s) {
  const hijos = hijosDe.get(s.id) || []
  if (!hijos.length) return ''
  return `<div class="col-hijos"><span class="col-hijos-rotulo">Dentro, como en la web:</span>${hijos.map((h) =>
    `<button class="col-hijo" data-editar="${escapeHtml(h.id)}" title="Editar «${escapeHtml(nombreDeSet(h) || h.id)}» (${escapeHtml(h.id)})">${escapeHtml(nombreDeSet(h) || h.id)} <small>${h.card_count_official || h.card_count_total || 0}</small></button>`).join('')}</div>`
}

function escondidasHtml() {
  if (!escondidas.length) return ''
  const visibles = escondidas.filter(casa)
  if (filtro && !visibles.length) return ''
  const abierta = filtro ? true : abiertas.has(ID_ESCONDIDAS)
  return `<section class="col-era col-era-escondidas${abierta ? ' col-era-abierta' : ''}" data-escondidas>
    <header class="col-era-cab">
      <button class="col-era-plegar" data-plegar="${ID_ESCONDIDAS}" aria-expanded="${abierta}">
        <span class="col-chevron" aria-hidden="true">▸</span>
        <h3>Escondidas</h3>
        <span class="col-era-cuenta">${escondidas.length}</span>
        <span class="col-era-nota">No salen en la web</span>
      </button>
    </header>
    <ul class="col-sets"${abierta ? '' : ' hidden'}>${visibles.map(filaDeSet).join('')}</ul>
  </section>`
}

export function pintarColecciones() {
  const caja = $('coleccionesLista')
  if (!caja) return
  if (faltaLaMigracion) {
    caja.innerHTML = `<p class="empty-state">Falta por ejecutar <code>supabase-migration-colecciones-editables.sql</code> en el SQL Editor. Hasta entonces esto no puede ordenar nada.</p>`
    return
  }
  const grupos = porEras()
  const resumen = $('coleccionesResumen')
  if (resumen) {
    const dentro = [...hijosDe.values()].reduce((n, l) => n + l.length, 0)
    resumen.textContent =
      `${principales.length} colecciones en la web, en ${grupos.filter((g) => g.sets.length).length} eras` +
      (dentro ? ` · ${dentro} dentro de otra` : '') +
      (escondidas.length ? ` · ${escondidas.length} escondida${escondidas.length === 1 ? '' : 's'}` : '') +
      (fueraDelTcg ? ` · ${fueraDelTcg} de TCG Pocket (no salen)` : '') +
      ` · ${principales.filter((s) => !logoDe(s)).length} sin logo`
  }
  caja.innerHTML = grupos
    .map((g, i) => {
      const visibles = g.sets.filter(casa)
      if (filtro && !visibles.length) return ''
      const abierta = filtro ? true : abiertas.has(g.id)
      const logos = g.sets.map(logoDe).filter(Boolean).slice(0, 4)
      const aMano = g.sets.some((x) => x.orden !== null && x.orden !== undefined)
      return `<section class="col-era${abierta ? ' col-era-abierta' : ''}" data-era="${escapeHtml(g.id)}" draggable="true">
        <header class="col-era-cab">
          <button class="col-asa" data-asa-era="${escapeHtml(g.id)}" aria-label="Mover la era ${escapeHtml(g.nombre)}. Arrastra, o usa las flechas arriba y abajo." title="Arrastra para colocar (o flechas ↑ ↓)">⠿</button>
          <button class="col-era-plegar" data-plegar="${escapeHtml(g.id)}" aria-expanded="${abierta}">
            <span class="col-chevron" aria-hidden="true">▸</span>
            <h3>${escapeHtml(g.nombre)}</h3>
            <span class="col-era-cuenta">${g.sets.length}</span>
            <span class="col-era-logos" aria-hidden="true">${logos.map((l) => `<img src="${escapeHtml(l)}" alt="" loading="lazy">`).join('')}</span>
          </button>
          ${aMano ? `<button class="col-chapa-orden" data-por-fecha="${escapeHtml(g.id)}" title="Quita el orden puesto a mano dentro de esta era">a mano · por fecha</button>` : ''}
          <span class="col-era-mandos">
            <button class="col-icono" data-subir-era="${escapeHtml(g.id)}" aria-label="Subir la era ${escapeHtml(g.nombre)}"${i === 0 ? ' disabled' : ''}>↑</button>
            <button class="col-icono" data-bajar-era="${escapeHtml(g.id)}" aria-label="Bajar la era ${escapeHtml(g.nombre)}"${i === grupos.length - 1 ? ' disabled' : ''}>↓</button>
            <button class="btn-outline btn-small" data-era-editar="${escapeHtml(g.id)}">Renombrar</button>
          </span>
        </header>
        <ul class="col-sets"${abierta ? '' : ' hidden'}>${visibles.map(filaDeSet).join('') || '<li class="col-vacia">Sin colecciones. Arrastra aquí, o márcalas y «Mover a…».</li>'}</ul>
      </section>`
    })
    .join('') + escondidasHtml() || '<p class="empty-state">Ninguna colección coincide con el filtro.</p>'
  pintarSeleccion()
  escuchar()
}

// La barra de las marcadas, pegada abajo: lo que se hace con varias a la vez.
function pintarSeleccion() {
  const barra = $('coleccionesSeleccion')
  if (!barra) return
  for (const id of [...marcadas]) if (!sets.some((x) => x.id === id)) marcadas.delete(id)
  barra.hidden = !marcadas.size
  barra.innerHTML = marcadas.size
    ? `<b>${marcadas.size} ${marcadas.size === 1 ? 'marcada' : 'marcadas'}</b>
       <button class="btn-primary btn-small" id="colMoverA">Mover a…</button>
       <button class="btn-secondary btn-small" id="colQuitarMarcas">Quitar marcas</button>`
    : ''
  $('colMoverA')?.addEventListener('click', () => abrirMoverA([...marcadas]))
  $('colQuitarMarcas')?.addEventListener('click', () => { marcadas.clear(); pintarColecciones() })
}

async function guardarSet(id, campos, { comoCorreccion = false } = {}) {
  const s = sets.find((x) => x.id === id)
  let directos = campos
  if (comoCorreccion) {
    // Lo corregible que ha cambiado, por la RPC; lo demás, directo.
    const cambios = cambiosDe(s, Object.fromEntries(Object.entries(campos).filter(([k]) => CORREGIBLES.has(k))))
    directos = Object.fromEntries(Object.entries(campos).filter(([k]) => !CORREGIBLES.has(k)))
    if (Object.keys(cambios).length) {
      const { error } = await supabase.rpc('catalogo_corregir', { p_tabla: 'tcg_sets', p_id: id, p_market: mercado, p_cambios: cambios })
      if (error && !esFaltaDeRpc(error)) { showToast(error.message.slice(0, 120), 'error'); return false }
      if (error) { showToast(AVISO_MIGRACION, 'error'); directos = { ...directos, ...cambios } }
    }
  }
  if (Object.keys(directos).length) {
    const { data, error } = await supabase
      .from('tcg_sets')
      .update(directos)
      .eq('id', id)
      .eq('market', mercado)
      .select('id')
    if (error) { showToast(error.message.slice(0, 120), 'error'); return false }
    if (!data?.length) { showToast('No se ha podido guardar: ¿sigues teniendo permiso de admin?', 'error'); return false }
  }
  if (s) Object.assign(s, campos)
  avisarALaWeb()
  return true
}

async function guardarOrden(ids, enLaEra = null) {
  const antes = new Map(sets.map((s) => [s.id, s.orden]))
  const cambios = new Map(loQueCambia(antes, ids).map((c) => [c.id, c.orden]))
  let tocadas = 0
  for (const id of ids) {
    const s = sets.find((x) => x.id === id)
    if (!s) continue
    const campos = {}
    if (cambios.has(id)) campos.orden = cambios.get(id)
    if (enLaEra !== null && s.serie_id !== enLaEra) {
      if (!(await guardarSet(s.id, { serie_id: enLaEra }, { comoCorreccion: true }))) continue
      if (!Object.keys(campos).length) { tocadas++; continue }
    }
    if (!Object.keys(campos).length) continue
    if (await guardarSet(s.id, campos)) tocadas++
  }
  return tocadas
}

// El que se está arrastrando. Uno a la vez, así que una variable basta.
let arrastrando = null
let cabeceraDestino = null

function filaDondeCae(contenedor, y) {
  const hijos = [...contenedor.querySelectorAll(':scope > [data-set], :scope > [data-era]')]
  const cajas = hijos.map((h, i) => {
    const c = h.getBoundingClientRect()
    return { id: i, top: c.top, alto: c.height }
  })
  const i = dondeCae(cajas, y)
  return i === null ? null : hijos[i]
}

function marcarCabecera(cab) {
  if (cabeceraDestino === cab) return
  cabeceraDestino?.classList.remove('col-era-destino')
  cabeceraDestino = cab
  cab?.classList.add('col-era-destino')
}

function escucharArrastre() {
  const lista = $('coleccionesLista')
  if (!lista || lista.dataset.arrastre) return
  lista.dataset.arrastre = '1'

  lista.addEventListener('dragstart', (e) => {
    const fila = e.target.closest('[data-set], [data-era]')
    if (!fila) return
    arrastrando = fila
    fila.classList.add('col-arrastrando')
    // Firefox no empieza a arrastrar si no se pone algo en el paquete.
    e.dataTransfer.effectAllowed = 'move'
    try { e.dataTransfer.setData('text/plain', fila.dataset.set || fila.dataset.era || '') } catch { /* da igual */ }
  })

  lista.addEventListener('dragover', (e) => {
    if (!arrastrando) return
    const esSet = !!arrastrando.dataset.set
    if (esSet) {
      // Sobre la cabecera de OTRA era: soltarlo ahí la mueve a esa era.
      const cab = e.target.closest('.col-era-cab')
      if (cab && cab.closest('[data-era]') !== arrastrando.closest('[data-era]')) {
        e.preventDefault()
        e.dataTransfer.dropEffect = 'move'
        marcarCabecera(cab)
        return
      }
      marcarCabecera(null)
    }
    const destino = esSet ? e.target.closest('.col-sets') : lista
    // Las escondidas no son una era: ahí no se suelta nada.
    if (!destino || destino.closest('[data-escondidas]')) return
    e.preventDefault()
    e.dataTransfer.dropEffect = 'move'
    const antes = filaDondeCae(destino, e.clientY)
    if (antes === arrastrando) return
    if (antes) destino.insertBefore(arrastrando, antes)
    else destino.appendChild(arrastrando)
  })

  lista.addEventListener('dragend', async () => {
    if (!arrastrando) return
    const fila = arrastrando
    arrastrando = null
    fila.classList.remove('col-arrastrando')
    const cab = cabeceraDestino
    marcarCabecera(null)
    if (cab && fila.dataset.set) {
      await moverA([fila.dataset.set], cab.closest('[data-era]').dataset.era)
      return
    }
    await guardarLoQueSeVe(fila)
  })
}

async function guardarOrdenDeEras(ids) {
  const nombres = new Map(porEras().map((g) => [g.id, g.nombre]))
  const filas = ids.filter((id) => id !== '').map((id, i) => {
    const fila = { market: mercado, id, nombre: eras.get(id)?.nombre || nombres.get(id) || id, orden: (i + 1) * 10 }
    if (hayGrupo) fila.grupo = null
    return fila
  })
  const { error } = await supabase.from('tcg_eras').upsert(filas, { onConflict: 'market,id' })
  if (error) { showToast(error.message.slice(0, 120), 'error'); return false }
  for (const f of filas) eras.set(f.id, { nombre: f.nombre, orden: f.orden, grupo: null })
  avisarALaWeb()
  return true
}

// Lo que hay en pantalla ES el orden. Se lee del DOM y se guarda.
async function guardarLoQueSeVe(fila) {
  if (fila.dataset.set) {
    const ul = fila.closest('.col-sets')
    const era = ul?.closest('.col-era')?.dataset.era ?? null
    const ids = [...ul.querySelectorAll(':scope > [data-set]')].map((x) => x.dataset.set)
    const n = await guardarOrden(ids, era === '' ? null : era)
    if (n) showToast(n === 1 ? 'Colocada' : `Colocadas ${n}`)
  } else {
    const ids = [...$('coleccionesLista').querySelectorAll(':scope > [data-era]')].map((x) => x.dataset.era)
    if (await guardarOrdenDeEras(ids)) showToast('Eras colocadas')
  }
  await cargar()
  pintarColecciones()
}

async function moverA(ids, era) {
  let n = 0
  const nombres = []
  for (const id of ids) {
    const s = sets.find((x) => x.id === id)
    if (!s || (s.serie_id || '') === (era || '')) continue
    nombres.push(id)
    if (await guardarSet(id, { serie_id: era || null }, { comoCorreccion: true })) {
      if (s.orden !== null && s.orden !== undefined) await guardarSet(id, { orden: null })
      n++
    }
  }
  const destino = porEras().find((g) => g.id === era)?.nombre || era || 'Sin era'
  for (const id of ids) marcadas.delete(id)
  abiertas.add(era); guardarAbiertas()
  await cargar()
  pintarColecciones()
  if (n) showToast(`${n === 1 ? '1 colección movida' : `${n} colecciones movidas`} a «${destino}»`, 'success')
  return n
}

function abrirMoverA(ids) {
  if (!ids.length) return
  const lista = porEras().filter((g) => g.id)
  abrirHoja(`
    <h3>Mover ${ids.length === 1 ? '1 colección' : `${ids.length} colecciones`} a…</h3>
    <div class="col-destinos" role="radiogroup" aria-label="Era de destino">
      ${lista.map((g, i) => `<label class="col-destino"><input type="radio" name="colDestino" value="${escapeHtml(g.id)}"${i === 0 ? ' checked' : ''}><span>${escapeHtml(g.nombre)}</span><small>${g.sets.length}</small></label>`).join('')}
    </div>
    <div class="col-hoja-pie">
      <button class="btn-secondary" id="colMoverNueva">+ En una era nueva</button>
      <span style="flex:1"></span>
      <button class="btn-secondary" data-cerrar-hoja>Cancelar</button>
      <button class="btn-primary" id="colMoverAqui">Mover aquí</button>
    </div>`)
  $('colMoverAqui').addEventListener('click', async () => {
    const era = document.querySelector('input[name="colDestino"]:checked')?.value
    if (!era) return
    cerrarHoja()
    await moverA(ids, era)
  })
  $('colMoverNueva').addEventListener('click', () => abrirNuevaEra(ids))
}

function abrirNuevaEra(ids = []) {
  const lista = porEras().filter((g) => g.id)
  abrirHoja(`
    <h3>Nueva era</h3>
    <label>Cómo se llama<input id="colNuevaEraNombre" type="text" maxlength="80" placeholder="McDonald's"></label>
    <label>Dónde va
      <select id="colNuevaEraDonde">
        <option value="__arriba">Arriba del todo</option>
        ${lista.map((g) => `<option value="${escapeHtml(g.id)}">Después de «${escapeHtml(g.nombre)}»</option>`).join('')}
        <option value="__abajo" selected>Abajo del todo</option>
      </select></label>
    ${ids.length ? `<label class="col-check"><input type="checkbox" id="colNuevaEraMeter" checked> Meter las ${ids.length} marcadas</label>` : ''}
    <div class="col-hoja-pie">
      <button class="btn-secondary" data-cerrar-hoja>Cancelar</button>
      <button class="btn-primary" id="colNuevaEraCrear">Crear era</button>
    </div>`)
  $('colNuevaEraNombre').focus()
  $('colNuevaEraCrear').addEventListener('click', async () => {
    const nombre = $('colNuevaEraNombre').value.trim()
    if (!nombre) return showToast('La era necesita un nombre.', 'error')
    const id = idDeEraNueva(nombre, [...new Set([...eras.keys(), ...sets.map((x) => x.serie_id).filter(Boolean)])])
    const orden = conEraEn(lista.map((g) => g.id), id, $('colNuevaEraDonde').value)
    // Se lee ANTES de cerrar la hoja, que se lleva la casilla con ella.
    const meter = ids.length > 0 && !!$('colNuevaEraMeter')?.checked
    eras.set(id, { nombre, orden: 0, grupo: null })
    if (!(await guardarOrdenDeEras(orden))) return
    cerrarHoja()
    abiertas.add(id); guardarAbiertas()
    if (meter) await moverA(ids, id)
    else { await cargar(); pintarColecciones() }
    showToast(`Era «${nombre}» creada`, 'success')
  })
}

function escuchar() {
  escucharArrastre()
  document.querySelectorAll('[data-asa], [data-asa-era]').forEach((b) =>
    b.addEventListener('keydown', async (e) => {
      const paso = e.key === 'ArrowUp' ? -1 : e.key === 'ArrowDown' ? 1 : 0
      if (!paso) return
      e.preventDefault()
      const fila = b.closest('[data-set], [data-era]')
      const contenedor = fila.dataset.set ? fila.closest('.col-sets') : $('coleccionesLista')
      const sel = fila.dataset.set ? ':scope > [data-set]' : ':scope > [data-era]'
      const ids = [...contenedor.querySelectorAll(sel)].map((x) => x.dataset.set || x.dataset.era)
      const movida = moverEnLista(ids, fila.dataset.set || fila.dataset.era, paso)
      if (movida.join() === ids.join()) return
      const refs = new Map([...contenedor.querySelectorAll(sel)].map((x) => [x.dataset.set || x.dataset.era, x]))
      for (const id of movida) contenedor.appendChild(refs.get(id))
      await guardarLoQueSeVe(fila)
      const atributo = fila.dataset.set ? 'data-asa' : 'data-asa-era'
      document.querySelector(`[${atributo}="${CSS.escape(fila.dataset.set || fila.dataset.era)}"]`)?.focus()
    })
  )
  // ↑ ↓ de cada era: lo mismo sin arrastrar, que en el móvil es la forma.
  document.querySelectorAll('[data-subir-era], [data-bajar-era]').forEach((b) =>
    b.addEventListener('click', async () => {
      const id = b.dataset.subirEra ?? b.dataset.bajarEra
      const ids = porEras().map((g) => g.id)
      const movida = moverEnLista(ids, id, b.dataset.subirEra !== undefined ? -1 : 1)
      if (movida.join() === ids.join()) return
      if (await guardarOrdenDeEras(movida)) { await cargar(); pintarColecciones(); document.querySelector(`[${b.dataset.subirEra !== undefined ? 'data-subir-era' : 'data-bajar-era'}="${CSS.escape(id)}"]`)?.focus() }
    })
  )
  document.querySelectorAll('[data-plegar]').forEach((b) =>
    b.addEventListener('click', () => {
      const id = b.dataset.plegar
      if (filtro) return
      if (abiertas.has(id)) abiertas.delete(id)
      else abiertas.add(id)
      guardarAbiertas()
      const seccion = b.closest('.col-era')
      const abierta = abiertas.has(id)
      seccion.classList.toggle('col-era-abierta', abierta)
      seccion.querySelector('.col-sets').hidden = !abierta
      b.setAttribute('aria-expanded', String(abierta))
    })
  )
  document.querySelectorAll('[data-marcar]').forEach((c) =>
    c.addEventListener('change', () => {
      if (c.checked) marcadas.add(c.dataset.marcar)
      else marcadas.delete(c.dataset.marcar)
      c.closest('.col-set')?.classList.toggle('col-set-marcada', c.checked)
      pintarSeleccion()
    })
  )
  document.querySelectorAll('[data-por-fecha]').forEach((b) =>
    b.addEventListener('click', async () => {
      const g = porEras().find((x) => x.id === b.dataset.porFecha)
      if (!g) return
      for (const x of g.sets) if (x.orden !== null && x.orden !== undefined) await guardarSet(x.id, { orden: null })
      await cargar(); pintarColecciones(); showToast(`«${g.nombre}» vuelve a ir por fecha`)
    })
  )
  document.querySelectorAll('[data-ocultar]').forEach((b) =>
    b.addEventListener('click', async () => {
      const s = sets.find((x) => x.id === b.dataset.ocultar)
      if (s && (await guardarSet(s.id, { oculto: !s.oculto }, { comoCorreccion: true }))) { await cargar(); pintarColecciones() }
    })
  )
  document.querySelectorAll('[data-editar]').forEach((b) =>
    b.addEventListener('click', () => abrirEditor(b.dataset.editar))
  )
  document.querySelectorAll('[data-mover]').forEach((b) =>
    b.addEventListener('click', () => abrirMoverA([b.dataset.mover]))
  )
  document.querySelectorAll('[data-borrar]').forEach((b) =>
    b.addEventListener('click', () => abrirBorrar(b.dataset.borrar))
  )
  document.querySelectorAll('[data-era-editar]').forEach((b) =>
    b.addEventListener('click', () => abrirEditorDeEra(b.dataset.eraEditar))
  )
}

async function guardarEra(id, campos) {
  const antes = eras.get(id) || { nombre: porEras().find((g) => g.id === id)?.nombre || id, orden: 0, grupo: null }
  const fila = { market: mercado, id, nombre: campos.nombre ?? antes.nombre, orden: campos.orden ?? antes.orden ?? 0 }
  if (hayGrupo) fila.grupo = 'grupo' in campos ? campos.grupo || null : antes.grupo ?? null
  const { error } = await supabase.from('tcg_eras').upsert(fila, { onConflict: 'market,id' })
  if (error) { showToast(error.message.slice(0, 120), 'error'); return false }
  eras.set(id, { nombre: fila.nombre, orden: fila.orden, grupo: fila.grupo ?? null })
  avisarALaWeb()
  return true
}

function abrirEditorDeEra(id) {
  const g = porEras().find((x) => x.id === id)
  if (!g) return
  abrirHoja(`
    <h3>La era «${escapeHtml(g.nombre)}»</h3>
    <p class="admin-note">${g.sets.length === 1 ? '1 colección' : `${g.sets.length} colecciones`}.</p>
    <label>Cómo se llama<input id="colEraNombre" type="text" maxlength="80" value="${escapeHtml(g.nombre)}"></label>
    <div class="col-hoja-pie">
      ${id ? '<button class="btn-danger btn-small" id="colEraBorrar">Borrar la era…</button>' : ''}
      <span style="flex:1"></span>
      <button class="btn-secondary" data-cerrar-hoja>Cancelar</button>
      <button class="btn-primary" id="colEraGuardar">Guardar</button>
    </div>`)
  $('colEraBorrar')?.addEventListener('click', () => abrirBorrarEra(id))
  $('colEraGuardar').addEventListener('click', async () => {
    const nombre = $('colEraNombre').value.trim()
    if (!nombre) return showToast('La era necesita un nombre.', 'error')
    if (await guardarEra(id, { nombre })) {
      cerrarHoja(); pintarColecciones(); showToast('Era guardada')
    }
  })
}

function abrirBorrarEra(id) {
  const g = porEras().find((x) => x.id === id)
  if (!g) return
  const suyas = sets.filter((s) => (s.serie_id || '') === id)
  const destinos = porEras().filter((x) => x.id && x.id !== id)
  abrirHoja(`
    <h3>Borrar la era «${escapeHtml(g.nombre)}»</h3>
    ${suyas.length
      ? `<p class="admin-note">Tiene ${suyas.length === 1 ? '1 colección' : `${suyas.length} colecciones`} (contando las escondidas y las que van dentro de otra). Se mueven antes a:</p>
         <div class="col-destinos" role="radiogroup" aria-label="Era a la que van sus colecciones">
           ${destinos.map((x, i) => `<label class="col-destino"><input type="radio" name="colEraDestino" value="${escapeHtml(x.id)}"${i === 0 ? ' checked' : ''}><span>${escapeHtml(x.nombre)}</span><small>${x.sets.length}</small></label>`).join('')}
         </div>`
      : '<p class="admin-note">No tiene ninguna colección.</p>'}
    <div class="col-hoja-pie">
      <span style="flex:1"></span>
      <button class="btn-secondary" data-cerrar-hoja>Cancelar</button>
      <button class="btn-danger" id="colEraBorrarYa">Borrar la era</button>
    </div>`)
  $('colEraBorrarYa').addEventListener('click', async () => {
    const destino = document.querySelector('input[name="colEraDestino"]:checked')?.value || null
    if (suyas.length && !destino) return showToast('Elige a qué era van sus colecciones.', 'error')
    $('colEraBorrarYa').disabled = true
    for (const s of suyas) {
      if (!(await guardarSet(s.id, { serie_id: destino }, { comoCorreccion: true }))) {
        $('colEraBorrarYa').disabled = false
        return showToast(`Se ha parado en «${nombreDeSet(s) || s.id}»: la era no se ha borrado.`, 'error')
      }
      if (s.orden !== null && s.orden !== undefined) await guardarSet(s.id, { orden: null })
    }
    if (eras.has(id)) {
      const { data, error } = await supabase.from('tcg_eras').delete().eq('market', mercado).eq('id', id).select('id')
      if (error || !data?.length) {
        $('colEraBorrarYa').disabled = false
        return showToast(error ? error.message.slice(0, 120) : 'Sus colecciones se han movido, pero la era no se ha podido borrar: ¿sigues teniendo permiso de admin?', 'error')
      }
      eras.delete(id)
    }
    abiertas.delete(id)
    if (destino) abiertas.add(destino)
    guardarAbiertas()
    avisarALaWeb()
    cerrarHoja(); await cargar(); pintarColecciones()
    showToast(`Era «${g.nombre}» borrada${suyas.length ? `; sus colecciones, en «${destinos.find((x) => x.id === destino)?.nombre || destino}»` : ''}`, 'success')
  })
}

function abrirEditor(id) {
  const s = sets.find((x) => x.id === id)
  if (!s) return
  const corr = correcciones.get(s.id) || new Map()
  const quitar = (col, rotulo = 'corregida · quitar') => corr.has(col) ? ` <button type="button" class="cat-quitar" data-quitar-set="${col}" title="Quitar la corrección y volver a lo que traía el catálogo">${rotulo}</button>` : ''
  const clase = (col) => corr.has(col) ? ' class="cat-campo-corregida"' : ''
  const logoActual = s.logo_scrydex || s.logo_tcggo || ''
  const relleno = rellenoDeSet(s, mercado)
  abrirHoja(`
    <h3>${escapeHtml(nombreDeSet(s) || s.id)}</h3>
    <p class="admin-note"><code>${escapeHtml(s.id)}</code> · ${escapeHtml(mercado)}${s.tcggo_id ? ` · TCGGO ${escapeHtml(String(s.tcggo_id))}` : ''}${s.origen === 'mano' ? ' · escrita a mano' : ''}${corr.size ? ` · ${corr.size} ${corr.size === 1 ? 'corrección' : 'correcciones'}` : ''}</p>
    ${notaDePadre(s)}
    <p><button class="btn-secondary btn-small" id="colCartas">Ver y editar sus cartas →</button></p>
    <div class="col-relleno"><p class="admin-note">Las pasadas de TCGGO lo traen solas, cada una a su ritmo. Esto lo hace ahora para este set: casarlo, sus cartas, sus precios (y con ellos los idiomas), su logo, fecha y cuenta, y sus productos.</p>
      <p><button class="btn-secondary btn-small" id="colTcggoAhora">Actualizar desde TCGGO</button></p>
      <ol class="admin-note col-tcggo-pasos" id="colTcggoRes" aria-live="polite" hidden></ol></div>
    ${relleno ? `<div class="col-relleno"><p class="admin-note">Este set se completa desde TCGdex cada ${relleno.cadaDias} días (${escapeHtml(relleno.motivo)}).</p>
      <p><button class="btn-secondary btn-small" id="colTcgdexAhora">Traer ahora lo que falta de TCGdex</button></p>
      <p class="admin-note" id="colTcgdexRes" aria-live="polite"></p></div>` : ''}
    <div class="idi-caja" id="colIdiomas"></div>
    <label${clase('name')}>Nombre${quitar('name')}<input id="colNombre" type="text" value="${escapeHtml(s.name || '')}"></label>
    <label${clase('name_en')}>Nombre occidental <small>(el que se enseña si el de arriba lleva kanji)</small>${quitar('name_en')}
      <input id="colNombreEn" type="text" value="${escapeHtml(s.name_en || '')}"></label>
    <div class="cat-campos">
      <label class="cat-campo-medio${corr.has('release_date') ? ' cat-campo-corregida' : ''}">Fecha de salida${quitar('release_date')}<input id="colFecha" type="date" value="${escapeHtml(s.release_date || '')}"></label>
      <label class="cat-campo-medio${corr.has('tcg_online_code') ? ' cat-campo-corregida' : ''}">Código (TCG Live)${quitar('tcg_online_code')}<input id="colCodigo" type="text" value="${escapeHtml(s.tcg_online_code || '')}"></label>
      <label class="cat-campo-medio${corr.has('card_count_official') ? ' cat-campo-corregida' : ''}">Cartas (oficial)${quitar('card_count_official')}<input id="colCuentaOficial" type="number" inputmode="numeric" value="${s.card_count_official ?? ''}"></label>
      <label class="cat-campo-medio${corr.has('card_count_total') ? ' cat-campo-corregida' : ''}">Cartas (total)${quitar('card_count_total')}<input id="colCuentaTotal" type="number" inputmode="numeric" value="${s.card_count_total ?? ''}"></label>
      ${sinGemelas ? '' : `<label class="cat-campo-medio${corr.has('tcggo_gemelos') ? ' cat-campo-corregida' : ''}">Edición gemela <small>(ids de TCGGO en el otro catálogo, separados por comas; la pone la pasada)</small>${quitar('tcggo_gemelos')}<input id="colGemelas" type="text" inputmode="numeric" value="${escapeHtml((Array.isArray(s.tcggo_gemelos) ? s.tcggo_gemelos : []).join(', '))}"></label>`}
    </div>
    <label>Era <small>(para una nueva, «+ Nueva era» arriba; dentro de la era se coloca arrastrando)</small>
      <select id="colEra">${opcionesDeEra(s.serie_id || '')}</select></label>
    <label${corr.has('logo_scrydex') || corr.has('logo_tcggo') ? ' class="cat-campo-corregida"' : ''}>Logo <small>(vacío = el que traiga el catálogo)</small>${quitar('logo_scrydex', 'corregido · quitar')}
      <span class="col-logo-caja">
        <span class="col-logo-ver" id="colLogoVer">${logoDe(s) ? `<img src="${escapeHtml(logoDe(s))}" alt="">` : '<span class="col-set-sinlogo">sin logo</span>'}</span>
        <input type="file" id="colLogoFichero" accept="image/*" aria-label="Subir un logo">
      </span>
      <input id="colLogo" type="url" value="${escapeHtml(logoActual)}" placeholder="…o pega una dirección"></label>
    <label class="col-check"><input id="colScrydexManda" type="checkbox"${s.scrydex_manda ? ' checked' : ''}> Rellenar este set desde Scrydex aunque sea occidental</label>
    <label class="col-check${corr.has('oculto') ? ' cat-campo-corregida' : ''}"><input id="colOculto" type="checkbox"${s.oculto ? ' checked' : ''}> Escondido de la biblioteca${quitar('oculto', 'corregido · quitar')}</label>
    <div class="col-hoja-pie">
      <button class="btn-danger btn-small" id="colBorrar">Borrar la colección…</button>
      <span style="flex:1"></span>
      <button class="btn-secondary" data-cerrar-hoja>Cancelar</button>
      <button class="btn-primary" id="colGuardar">Guardar</button>
    </div>`)

  $('colLogoFichero')?.addEventListener('change', async (e) => {
    const fichero = e.target.files?.[0]
    if (!fichero) return
    const ver = $('colLogoVer')
    try {
      validateImageFile(fichero)
      if (ver) ver.innerHTML = '<span class="col-set-sinlogo">subiendo…</span>'
      const { data: { session } = {} } = await supabase.auth.getSession()
      if (!session) throw new Error('Hay que entrar para subir una imagen.')
      const url = await uploadGuideImage(session.user.id, fichero)
      $('colLogo').value = url
      if (ver) ver.innerHTML = `<img src="${escapeHtml(url)}" alt="">`
      showToast('Logo subido. Dale a Guardar para dejarlo puesto.')
    } catch (err) {
      if (ver) ver.innerHTML = '<span class="col-set-sinlogo">sin logo</span>'
      showToast(String(err?.message || err).slice(0, 140), 'error')
    } finally {
      e.target.value = ''
    }
  })

  // Los idiomas del set y sus versiones por idioma (956), en su módulo.
  void import('./idiomas-set.js').then((m) => m.pintarIdiomasDeSet({
    set: s,
    mercado,
    caja: $('colIdiomas'),
    abrirVersiones: () => m.abrirVersionesPorIdioma({ set: s, mercado, hoja: { abrir: abrirHoja }, volver: () => abrirEditor(s.id) }),
  }))

  $('colTcgdexAhora')?.addEventListener('click', async (e) => {
    const boton = e.currentTarget
    const res = $('colTcgdexRes')
    boton.disabled = true
    if (res) res.textContent = 'Pidiendo a TCGdex…'
    try {
      const { data: { session } = {} } = await supabase.auth.getSession()
      const r = await fetch('/.netlify/functions/tcgdex-rellenar-ahora', {
        method: 'POST',
        headers: { 'content-type': 'application/json', authorization: `Bearer ${session?.access_token || ''}` },
        body: JSON.stringify({ clave: relleno.clave }),
      }).then((x) => x.json().catch(() => ({ ok: false, error: `Error ${x.status}` })))
      if (res) res.textContent = textoDeRelleno(r)
      if (r?.ok && r.hecho?.escritas) { await cargar(); pintarColecciones() }
    } catch (err) {
      if (res) res.textContent = textoDeRelleno({ ok: false, error: String(err?.message || err).slice(0, 140) })
    } finally {
      boton.disabled = false
    }
  })

  // «Actualizar desde TCGGO» (1275): los cuatro pasos, un renglón cada uno.
  $('colTcggoAhora')?.addEventListener('click', async (e) => {
    const boton = e.currentTarget
    const lista = $('colTcggoRes')
    boton.disabled = true
    const { PASOS_TCGGO, textoDePaso, actualizarSetDesdeTcggo, paraLaCadena } = await import('./tcggo-set-ahora.js')
    lista.hidden = false
    lista.innerHTML = PASOS_TCGGO.map((p) => `<li data-paso="${p.paso}"><b>${escapeHtml(p.rotulo)}:</b> <span>esperando…</span></li>`).join('')
    const renglon = (paso) => lista.querySelector(`[data-paso="${paso}"] span`)
    try {
      const { data: { session } = {} } = await supabase.auth.getSession()
      if (renglon('emparejar')) renglon('emparejar').textContent = 'pidiendo a TCGGO…'
      const hecho = await actualizarSetDesdeTcggo({
        set: s.id, mercado, token: session?.access_token,
        alPaso: (paso, r, intento) => {
          const sigue = r?.ok && r.sigue
          if (renglon(paso)) renglon(paso).textContent = sigue ? `a medias, sigue (vuelta ${intento + 1})…` : textoDePaso(paso, r)
          const i = PASOS_TCGGO.findIndex((p) => p.paso === paso)
          const siguiente = PASOS_TCGGO[i + 1]
          if (!sigue && siguiente && !paraLaCadena(r) && renglon(siguiente.paso)) renglon(siguiente.paso).textContent = 'pidiendo a TCGGO…'
        },
      })
      for (const { paso } of PASOS_TCGGO) if (!hecho[paso] && renglon(paso)?.textContent === 'esperando…') renglon(paso).textContent = 'no se ha hecho.'
      if (hecho.cartas?.turno?.escritas || hecho.precios?.filaDelSet) { avisarALaWeb(); await cargar(); pintarColecciones() }
    } catch (err) {
      showToast(String(err?.message || err).slice(0, 140), 'error')
    } finally {
      boton.disabled = false
    }
  })

  $('colCartas').addEventListener('click', async () => {
    const { abrirCartasDeSet } = await import('./catalogo-cartas.js')
    abrirCartasDeSet(s, mercado, { abrir: abrirHoja, cerrar: cerrarHoja }, () => abrirEditor(s.id))
  })

  document.querySelectorAll('[data-quitar-set]').forEach((b) =>
    b.addEventListener('click', async () => {
      const col = b.dataset.quitarSet
      // El logo va en las dos columnas: se quitan las dos.
      const cols = col === 'logo_scrydex' ? ['logo_scrydex', 'logo_tcggo'].filter((c) => corr.has(c)) : [col]
      for (const c of cols) {
        const { error } = await supabase.rpc('catalogo_descorregir', { p_tabla: 'tcg_sets', p_id: s.id, p_market: mercado, p_columna: c })
        if (error) return showToast(error.message.slice(0, 140), 'error')
      }
      showToast('Corrección quitada: vuelve lo del catálogo', 'success')
      avisarALaWeb()
      await cargar(); pintarColecciones(); abrirEditor(s.id)
    })
  )

  $('colGuardar').addEventListener('click', async () => {
    const era = $('colEra').value
    const numero = (id) => { const t = $(id).value.trim(); return t === '' ? null : Number(t) }
    const campos = {
      name: $('colNombre').value.trim() || s.name,
      name_en: $('colNombreEn').value.trim() || null,
      serie_id: era || null,
      // Cambiar de era la deja por fecha en la nueva; si no, su sitio se queda.
      orden: (era || null) === (s.serie_id || null) ? s.orden ?? null : null,
      release_date: $('colFecha').value.trim() || null,
      tcg_online_code: $('colCodigo').value.trim() || null,
      card_count_official: numero('colCuentaOficial'),
      card_count_total: numero('colCuentaTotal'),
      scrydex_manda: $('colScrydexManda').checked,
      oculto: $('colOculto').checked,
    }
    // Las gemelas (1027): una lista de ids, o null si se vacía.
    if ($('colGemelas')) {
      const ids = [...new Set($('colGemelas').value.split(/[,\s]+/).map((x) => Number(x)).filter((n) => Number.isInteger(n) && n > 0))].sort((a, b) => a - b)
      campos.tcggo_gemelos = ids.length ? ids : null
    }
    const logo = $('colLogo').value.trim() || null
    if (logo !== (logoActual || null)) { campos.logo_scrydex = logo; campos.logo_tcggo = logo }
    if (await guardarSet(s.id, campos, { comoCorreccion: true })) {
      await cargar(); cerrarHoja(); pintarColecciones(); showToast('Colección guardada', 'success')
    }
  })

  $('colBorrar').addEventListener('click', () => abrirBorrar(s.id))
}

function notaDePadre(s) {
  const padre = principales.find((p) => (hijosDe.get(p.id) || []).some((h) => h.id === s.id))
  if (!padre) return ''
  return `<p class="col-nota-padre">En la web se ve <b>dentro de «${escapeHtml(nombreDeSet(padre) || padre.id)}»</b> (${s.tcggo_id && s.tcggo_id === padre.tcggo_id ? 'TCGGO las da como una sola expansión' : 'es su galería'}): su era y su sitio son los de esa expansión.</p>`
}

async function abrirBorrar(id) {
  const s = sets.find((x) => x.id === id)
  if (!s) return
  const nombre = nombreDeSet(s) || s.id
  const { count: cartas } = await supabase
    .from('tcg_cards').select('id', { count: 'exact', head: true })
    .eq('set_id', s.id).eq('market', mercado)
  const hijos = hijosDe.get(s.id) || []
  const automatica = s.origen !== 'mano'
  abrirHoja(`
    <h3>Borrar «${escapeHtml(nombre)}»</h3>
    <p class="admin-note"><code>${escapeHtml(s.id)}</code> · ${cartas ?? '?'} cartas</p>
    <ul class="col-impacto">
      <li>Se borran sus <b>${cartas ?? '?'} cartas</b>, y las copias que alguien tenga de ellas se quedan sin carta.</li>
      ${hijos.length ? `<li>Lo que lleva dentro (${hijos.map((h) => `«${escapeHtml(nombreDeSet(h) || h.id)}»`).join(', ')}) <b>no</b> se borra: saldrá suelto.</li>` : ''}
      ${automatica ? '<li>Viene de un catálogo automático: su pasada <b>puede volver a crearla</b>. Si lo que quieres es no verla, escóndela.</li>' : ''}
    </ul>
    ${s.oculto ? '' : '<p><button class="btn-primary" id="colBorrarEsconder">Mejor esconderla (se deshace)</button></p>'}
    <label>Para borrarla del todo, escribe <code>${escapeHtml(s.id)}</code><input id="colBorrarConfirma" type="text" autocomplete="off" spellcheck="false"></label>
    <div class="col-hoja-pie">
      <span style="flex:1"></span>
      <button class="btn-secondary" data-cerrar-hoja>Cancelar</button>
      <button class="btn-danger" id="colBorrarYa" disabled>Borrar del todo</button>
    </div>`)
  $('colBorrarConfirma').addEventListener('input', (e) => { $('colBorrarYa').disabled = e.target.value.trim() !== s.id })
  $('colBorrarEsconder')?.addEventListener('click', async () => {
    if (await guardarSet(s.id, { oculto: true }, { comoCorreccion: true })) {
      cerrarHoja(); await cargar(); pintarColecciones(); showToast(`«${nombre}» escondida`, 'success')
    }
  })
  $('colBorrarYa').addEventListener('click', async () => {
    if ($('colBorrarConfirma').value.trim() !== s.id) return
    const { data, error } = await supabase.from('tcg_sets').delete().eq('id', s.id).eq('market', mercado).select('id')
    if (error) return showToast(error.message.slice(0, 120), 'error')
    if (!data?.length) return showToast('No se ha borrado: ¿sigues teniendo permiso de admin?', 'error')
    marcadas.delete(s.id)
    avisarALaWeb()
    cerrarHoja(); await cargar(); pintarColecciones(); showToast(`«${nombre}» borrada`, 'success')
  })
}

async function volverAlOrdenDelCatalogo() {
  const colocados = sets.filter((s) => s.orden !== null && s.orden !== undefined)
  const erasColocadas = [...eras.entries()].filter(([, e]) => Number(e.orden) !== 0)
  if (!colocados.length && !erasColocadas.length) return showToast('No hay nada colocado a mano en este catálogo.')
  const dicho = window.confirm(
    `Se va a quitar el orden puesto a mano en ${colocados.length} colecciones`
    + (erasColocadas.length ? ` y ${erasColocadas.length} eras` : '')
    + ' de este catálogo.\n\nVuelve a mandar el orden del catálogo: cada era en el sitio de su colección más nueva, '
    + 'y dentro de cada era las fechas, lo más nuevo arriba.\n\n'
    + 'Los nombres que les hayas puesto a las eras NO se pierden, y las colecciones que hayas movido de era se quedan donde están.'
  )
  if (!dicho) return
  const btn = $('coleccionesReordenar')
  if (btn) btn.disabled = true
  let n = 0
  for (const s of colocados) if (await guardarSet(s.id, { orden: null })) n++
  for (const [id] of erasColocadas) await guardarEra(id, { orden: 0 })
  if (btn) btn.disabled = false
  await cargar()
  pintarColecciones()
  showToast(`Hecho: ${n} ${n === 1 ? 'colección vuelve' : 'colecciones vuelven'} al orden del catálogo`)
}

function abrirNuevaColeccion() {
  abrirHoja(`
    <h3>Nueva colección</h3>
    <p class="admin-note">Para una colección que ninguna API tiene. Nace «a mano»: ninguna pasada automática la esconderá ni la borrará. Las cartas se pueden pegar abajo, o añadirlas después desde «Ver y editar sus cartas».</p>
    <label>Identificador <small>(minúsculas, sin espacios; será su dirección)</small><input id="colNuevoId" type="text" placeholder="pcg-silver_ja"></label>
    <label>Nombre<input id="colNuevoNombre" type="text" placeholder="ロケット団ハーフデッキW -silver-"></label>
    <label>Nombre occidental<input id="colNuevoNombreEn" type="text" placeholder="Silver Deck Kit"></label>
    <div class="cat-campos">
      <label class="cat-campo-medio">Fecha de salida<input id="colNuevoFecha" type="date"></label>
      <label class="cat-campo-medio">Código (TCG Live)<input id="colNuevoCodigo" type="text"></label>
      <label class="cat-campo-medio">Cartas (total)<input id="colNuevoCuenta" type="number" inputmode="numeric"></label>
      <label class="cat-campo-medio">Era<select id="colNuevoEra">${opcionesDeEra('')}</select></label>
    </div>
    <label>Las cartas <small>(opcional: una por línea con su número, su nombre y, si quieres, el nombre en inglés, separados por ·)</small>
      <textarea id="colNuevoLista" rows="8" placeholder="001 · ストライク · Scyther&#10;002 · アサナン · Meditite"></textarea></label>
    <p class="admin-note" id="colNuevoListaResumen" aria-live="polite"></p>
    <div class="col-hoja-pie">
      <span style="flex:1"></span>
      <button class="btn-secondary" data-cerrar-hoja>Cancelar</button>
      <button class="btn-primary" id="colNuevoCrear">Crear</button>
    </div>`)
  // Lo que se va a crear, al escribir la lista: una línea mala se ve antes.
  const leerLista = () => cartasDeLista($('colNuevoLista').value)
  $('colNuevoLista').addEventListener('input', () => {
    const { cartas, errores } = leerLista()
    // Las tres primeras y la última, para ver que se ha leído bien (962).
    const muestra = cartas.length > 4 ? [...cartas.slice(0, 3), null, cartas[cartas.length - 1]] : cartas
    const vistas = muestra.map((c) => (c ? `${c.local_id} ${c.name}` : '…')).join(', ')
    $('colNuevoListaResumen').textContent = !cartas.length && !errores.length ? '' : `${cartas.length} ${cartas.length === 1 ? 'carta' : 'cartas'}${vistas ? `: ${vistas}` : ''}${errores.length ? ` · ${errores.join(' · ')}` : ''}`
  })
  $('colNuevoCrear').addEventListener('click', async () => {
    const lista = leerLista()
    if (lista.errores.length) return showToast(`Corrige la lista antes: ${lista.errores[0]}`, 'error')
    const id = $('colNuevoId').value.trim().toLowerCase()
    const name = $('colNuevoNombre').value.trim()
    if (!/^[a-z0-9][a-z0-9_-]*$/.test(id)) return showToast('El identificador va en minúsculas, sin espacios (letras, números, guion y guion bajo).', 'error')
    if (!name) return showToast('La colección necesita un nombre.', 'error')
    if (sets.some((x) => x.id === id)) return showToast(`Ya hay una colección «${id}» en este catálogo.`, 'error')
    const cuenta = $('colNuevoCuenta').value.trim()
    const cambios = { name }
    if ($('colNuevoNombreEn').value.trim()) cambios.name_en = $('colNuevoNombreEn').value.trim()
    if ($('colNuevoFecha').value) cambios.release_date = $('colNuevoFecha').value
    if ($('colNuevoCodigo').value.trim()) cambios.tcg_online_code = $('colNuevoCodigo').value.trim()
    if (cuenta !== '') { cambios.card_count_total = Number(cuenta); cambios.card_count_official = Number(cuenta) }
    else if (lista.cartas.length) { cambios.card_count_total = lista.cartas.length; cambios.card_count_official = lista.cartas.length }
    if ($('colNuevoEra').value) cambios.serie_id = $('colNuevoEra').value
    const { error } = await supabase.rpc('catalogo_corregir', { p_tabla: 'tcg_sets', p_id: id, p_market: mercado, p_cambios: cambios, p_crear: true })
    if (error) return showToast(esFaltaDeRpc(error) ? 'Falta ejecutar supabase-migration-885-catalogo-correcciones.sql: sin ella no se pueden crear colecciones a mano.' : error.message.slice(0, 140), 'error')
    let hechas = 0
    const fallos = []
    for (const c of lista.cartas) {
      const { error: e } = await supabase.rpc('catalogo_corregir', { p_tabla: 'tcg_cards', p_id: idDeCartaAMano(id, c.local_id), p_market: mercado, p_cambios: { ...c, set_id: id }, p_crear: true })
      if (e) fallos.push(`${c.local_id}: ${e.message.slice(0, 60)}`)
      else hechas++
    }
    avisarALaWeb()
    await cargar(); pintarColecciones()
    if (fallos.length) showToast(`Colección creada con ${hechas} de ${lista.cartas.length} cartas. No se han podido crear: ${fallos.slice(0, 3).join(' · ')}`, 'error')
    else showToast(lista.cartas.length ? `Colección creada con ${hechas} ${hechas === 1 ? 'carta' : 'cartas'}` : 'Colección creada', 'success')
    abrirEditor(id)
  })
}

// ── La hoja lateral ──
function abrirHoja(html) {
  const hoja = $('coleccionesHoja')
  if (!hoja) return
  hoja.innerHTML = `<div class="col-hoja-caja">${html}</div>`
  hoja.classList.remove('hidden')
  hoja.querySelectorAll('[data-cerrar-hoja]').forEach((b) => b.addEventListener('click', cerrarHoja))
}
function cerrarHoja() {
  const hoja = $('coleccionesHoja')
  if (!hoja) return
  hoja.classList.add('hidden')
  hoja.innerHTML = ''
}

export async function iniciarColecciones() {
  const sel = $('coleccionesMercado')
  if (sel && !sel.dataset.montado) {
    sel.dataset.montado = '1'
    sel.innerHTML = MERCADOS_VISIBLES.map((m) => `<option value="${m}">${escapeHtml(NOMBRE_MERCADO[m] || m)}</option>`).join('')
    sel.value = mercado
    sel.addEventListener('change', async () => {
      mercado = sel.value
      marcadas.clear(); leerAbiertas()
      await cargar()
      pintarColecciones()
    })
  }
  $('coleccionesFiltro')?.addEventListener('input', (e) => { filtro = e.target.value.trim(); pintarColecciones() })
  $('coleccionesRecargar')?.addEventListener('click', async () => { await cargar(); pintarColecciones(); showToast('Recargado') })
  $('coleccionesReordenar')?.addEventListener('click', volverAlOrdenDelCatalogo)
  $('coleccionesNueva')?.addEventListener('click', abrirNuevaColeccion)
  $('coleccionesNuevaEra')?.addEventListener('click', () => abrirNuevaEra([...marcadas]))
  $('coleccionesDesplegar')?.addEventListener('click', () => { abiertas = new Set([...porEras().map((g) => g.id), ID_ESCONDIDAS]); guardarAbiertas(); pintarColecciones() })
  $('coleccionesPlegar')?.addEventListener('click', () => { abiertas.clear(); guardarAbiertas(); pintarColecciones() })
  leerAbiertas()
  await cargar()
  pintarColecciones()
  // Las repetidas (987), por su módulo: se miran poco.
  import('./repetidas.js').then((m) => m.iniciarRepetidas()).catch(() => {})
}
