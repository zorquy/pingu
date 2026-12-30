// ── La mesa de productos de una expansión (tanda 1753) ──
//
// PINGU: «lo que no podemos hacer es añadir productos manualmente… hazme un
// panel igual que para las cartas». Mismas reglas que `mesa-cartas.js`: nada
// llega a la base hasta «Guardar» (o entra todo, o nada) y hasta entonces todo
// se deshace. Lo que se corrige de uno de TCGGO manda sobre su pasada; su
// precio no, que lo trae él cada día.
import { supabase } from '../../js/supabase.js'
import { escapeHtml as esc } from '../../js/html.js'
import { icon, icons } from '../../js/icons.js'
import { showToast } from '../../js/toast.js'
import { buscarProductos } from '../../js/productos-valor.js'
import { avisarALaWeb } from './avisar-web.js'
import {
  LOS_DE_SIEMPRE, TIPOS_DE_PRODUCTO, casarFotos, idDeCardmarket, idDeTcgplayer, leerProductos, nombreDeSiempre, planDeGuardar, problemas, productoDeFila, productoNuevo, repetidos, tipoPorNombre,
} from './productos-puro.js'

export const FALTA_LA_1753 = 'Falta ejecutar supabase-migration-1753-productos-a-mano.sql en el SQL Editor: hasta entonces se puede mirar, pero no guardar.'
const esSinFuncion = (e) => /PGRST202|42883/.test(String(e?.code || '')) || /could not find the function/i.test(String(e?.message || ''))
const plural = (n, uno, varios) => `${n} ${n === 1 ? uno : varios}`
const euros = (n) => `${Number(n).toLocaleString('es-ES', { minimumFractionDigits: 2, maximumFractionDigits: 2 })} €`
const DESHACER = '<path d="M4 9h11a5 5 0 0 1 0 10H9M4 9l4-4M4 9l4 4"></path>'

let abierta = null
export function cerrarMesaDeProductos() { abierta?.abort(); abierta = null }

// `set`: la expansión, o null para los que no son de ninguna (`episodios`: los
// números de TCGGO sin expansión nuestra). `colecciones`: para mover uno.
export async function abrirMesaDeProductos({ caja, set, titulo, mercado, episodios = [], colecciones = [], producto = null, alSalir, alGuardar }) {
  cerrarMesaDeProductos()
  const control = abierta = new AbortController()
  const st = { lista: [], abierto: null, historia: [], pegando: false, leido: null, sinBase: false, ocupado: '', salir: false, texto: '', tope: 150, gente: {}, corregido: {}, busca: null }
  const antes = new Map()
  const puesto = new Map()
  caja.hidden = false
  caja.innerHTML = '<div class="mesa mesa-productos"><p class="m-nada">Cargando los productos…</p></div>'
  const raiz = caja.firstElementChild
  const oye = (que, f) => raiz.addEventListener(que, f, { signal: control.signal })
  const $ = (sel) => raiz.querySelector(sel)
  const uno = (k) => st.lista.find((p) => p.k === k)
  const cerrado = () => control.signal.aborted

  // ── Leer ──
  async function cargar() {
    try {
      let filas = []
      const eps = set ? (set.tcggo_id ? [set.tcggo_id] : []) : episodios
      for (let desde = 0; eps.length; desde += 1000) {
        const { data, error } = await supabase.from('tcg_products').select('*').eq('market', mercado).in('episode_id', eps).order('name').order('id').range(desde, desde + 999)
        if (error) throw error
        filas.push(...data)
        if (data.length < 1000) break
      }
      const dentro = new Map()
      const ids = filas.map((f) => f.id)
      const trozos = []
      for (let i = 0; i < ids.length; i += 100) trozos.push(supabase.from('tcg_product_contenido').select('*').in('product_id', ids.slice(i, i + 100)).order('cantidad', { ascending: false }).limit(1000))
      for (const { data, error } of await Promise.all(trozos)) {
        if (error) throw error
        for (const d of data) dentro.set(d.product_id, [...(dentro.get(d.product_id) || []), d])
      }
      const quien = await supabase.rpc('catalogo_productos_mesa', { p_ids: ids })
      if (quien.error && !esSinFuncion(quien.error)) throw quien.error
      st.sinBase = Boolean(quien.error)
      st.gente = quien.data?.gente || {}
      st.corregido = quien.data?.corregido || {}
      if (cerrado()) return
      st.lista = filas.map((f) => productoDeFila(f, dentro.get(f.id)))
    } catch (e) {
      if (cerrado()) return
      raiz.innerHTML = `<p class="m-nada">No se han podido leer los productos: ${esc(String(e?.message || e).slice(0, 160))}</p><p class="m-nada"><button type="button" class="m-b" data-salir>Volver</button></p>`
      return
    }
    antes.clear()
    for (const p of st.lista) antes.set(p.k, structuredClone(p))
    Object.assign(st, { historia: [], leido: null, ocupado: '', intentado: false })
    puesto.clear()
    raiz.innerHTML = '<header id="pCab"></header><div id="pAvisos"></div><div id="pMeter"></div><div class="m-cuerpo"><div class="m-izq"><div id="pFiltro"></div><div id="pLista"></div></div><div id="pPanel"></div></div>'
    pintar()
  }

  // ── Deshacer ──
  const copia = () => JSON.stringify(st.lista)
  function hacer(texto, f) {
    const era = copia()
    f()
    if (copia() !== era) { st.historia.push([texto, era]); if (st.historia.length > 60) st.historia.shift() }
    pintar()
  }

  // ── Pintar ──
  const poner = (id, html) => { if (puesto.get(id) !== html) { puesto.set(id, html); const n = $(`#${id}`); if (n) n.innerHTML = html } }
  const foto = (src) => (src ? `<img src="${esc(src)}" alt="" loading="lazy">` : `<span class="m-sinfoto">${icons.image(18)}</span>`)
  const cambiado = (p) => !p.nuevo && planDeGuardar([p], antes).datos.length > 0
  const visibles = () => { const t = st.texto.toLowerCase(); return st.lista.filter((p) => !t || String(p.name).toLowerCase().includes(t)) }
  const enEuros = (v) => (typeof v === 'number' ? v.toFixed(2) : String(v)).replace('.', ',')
  const tipos = (t) => TIPOS_DE_PRODUCTO.map((x) => `<option value="${x.id}"${x.id === t ? ' selected' : ''}>${esc(x.nombre)}</option>`).join('')

  const cabecera = () => {
    const n = planDeGuardar(st.lista, antes).datos.length, u = st.historia.at(-1)
    return `<button type="button" class="m-x" data-salir aria-label="Volver a las expansiones">${icons.chevronLeft(20)}</button><div class="m-tit"><h2>${esc(titulo)}</h2><small>${plural(st.lista.filter((p) => !p.borrar).length, 'producto', 'productos')} · catálogo ${mercado === 'JP' ? 'japonés' : 'occidental'}</small></div>
      ${st.ocupado ? `<span role="status">${esc(st.ocupado)}</span>` : ''}<button type="button" class="m-b" data-deshacer${u ? ` title="Deshacer: ${esc(u[0])}"` : ' disabled'}>${icon(DESHACER, 18)}Deshacer</button>
      <button type="button" class="m-b m-si" data-guardar${st.ocupado || st.sinBase || !n ? ' disabled' : ''}>${n ? `Guardar ${plural(n, 'cambio', 'cambios')}` : 'Guardar'}</button>`
  }

  function avisos() {
    const T = []
    if (st.sinBase) T.push(`<div class="m-tira m-tira-mal" role="alert">${esc(FALTA_LA_1753)}</div>`)
    if (st.salir) T.push('<div class="m-tira m-tira-mal" role="alert"><b>Tienes cambios sin guardar.</b> <button type="button" class="m-b" data-seguir>Seguir aquí</button><button type="button" class="m-b" data-salir-ya>Salir sin guardar</button></div>')
    const rep = repetidos(st.lista)
    if (rep.length) T.push(`<div class="m-tira m-tira-ojo"><span><b>${rep.length === 1 ? `«${esc(uno(rep[0]).name)}» ya está en la lista.` : `${rep.length} de los nuevos ya están en la lista.`}</b></span><button type="button" class="m-b" data-quitar-repetidos>${rep.length === 1 ? 'Quitar el nuevo' : 'Quitar los nuevos'}</button></div>`)
    const mal = st.intentado ? problemas(st.lista) : []
    if (mal.length) T.push(`<div class="m-tira m-tira-mal" role="alert"><b>Antes de guardar:</b> ${mal.map((x) => esc(x.texto)).join(' · ')}</div>`)
    if (st.leido) T.push(`<div class="m-tira"><span><b>${plural(st.leido.n, 'producto leído', 'productos leídos')}.</b></span>${st.leido.raras.length ? `<span>${plural(st.leido.raras.length, 'línea no la he entendido', 'líneas no las he entendido')}: ${esc(st.leido.raras.slice(0, 3).join(' · '))}</span>` : ''}<button type="button" class="m-x" data-cerrar-leido aria-label="Cerrar">${icons.x(18)}</button></div>`)
    return T.join('')
  }

  const meter = () => `<section class="mp-meter"><form id="pNuevo"><input id="pNombre" autocomplete="off" placeholder="Nombre del producto" aria-label="Nombre del producto nuevo"><button class="m-b m-si">${icons.plus(18)}Añadir</button></form>
      ${set ? `<div class="mp-siempre" role="group" aria-label="Los de siempre">${LOS_DE_SIEMPRE.map(([r, en]) => `<button type="button" data-siempre="${esc(en)}">${icons.plus(14)}${esc(r)}</button>`).join('')}</div>` : ''}
      <div class="mp-mas"><button type="button" class="m-b" data-pegar aria-expanded="${st.pegando}">${icons.paperclip(16)}Pegar una lista</button><label class="m-b">${icons.image(16)}Fotos de golpe<input type="file" id="pFotos" accept="image/*" multiple class="m-oculto"></label></div>
      ${st.pegando ? `<div class="mp-pegar"><label for="pTexto">Uno por línea. Con el nombre basta; si al lado vienen la fecha, el PVP en euros o la dirección de la foto, también los coge.</label><textarea id="pTexto" rows="5" spellcheck="false" placeholder="Surging Sparks Elite Trainer Box   8 nov 2024   54,99 €"></textarea><button type="button" class="m-b m-si" data-leer>Leer la lista</button></div>` : ''}</section>`

  function filas() {
    const V = visibles()
    if (!V.length) return `<p class="m-nada">${st.lista.length ? 'Ninguno se llama así.' : 'Aún no tiene productos. Añade el primero arriba.'}</p>`
    const mal = new Set(st.intentado ? problemas(st.lista).flatMap((x) => x.cuales) : [])
    // Los especiales pasan del millar: con todos a la vez, escribir iba a tirones.
    const mas = V.length - st.tope
    return `<ul class="mp-lista">${V.slice(0, st.tope).map((p) => {
      const marca = p.borrar ? '<span class="m-falta">Se borra al guardar</span>' : p.nuevo ? '<span class="mp-nuevo">Nuevo</span>' : p.devolver ? 'Vuelve a lo de TCGGO al guardar' : cambiado(p) ? '<span class="mp-nuevo">Cambiado</span>' : p.origen === 'mano' ? 'Hecho a mano' : st.corregido[p.id] ? 'Corregido a mano' : ''
      return `<li class="${st.abierto === p.k ? 'abierto' : ''}${p.borrar ? ' borrado' : ''}${mal.has(p.k) ? ' mal' : ''}" data-suelta="${p.k}"><button type="button" class="mp-foto" data-abrir="${p.k}" aria-label="Abrir ${esc(p.name || 'el producto')}">${foto(p.image)}</button>
        <div class="mp-n"><input data-en="name" data-k="${p.k}" value="${esc(p.name)}" aria-label="Nombre"${p.borrar ? ' disabled' : ''}><small>${[marca, p.dentro.length ? `Lleva ${plural(p.dentro.reduce((n, d) => n + d.n, 0), 'cosa', 'cosas')} dentro` : '', p.precio !== '' && p.origen !== 'mano' ? `hoy ${euros(p.precio)}` : ''].filter(Boolean).join(' · ')}</small></div>
        <select data-en="tipo" data-k="${p.k}" aria-label="Tipo de ${esc(p.name)}"${p.borrar ? ' disabled' : ''}>${tipos(p.tipo)}</select>
        <label class="mp-pvp"><span>PVP</span><input data-en="pvp" data-k="${p.k}" inputmode="decimal" value="${esc(enEuros(p.pvp))}" placeholder="—"${p.borrar ? ' disabled' : ''}><i>€</i></label>
        <button type="button" class="m-x" data-abrir="${p.k}" aria-label="Todos los datos de ${esc(p.name || 'el producto')}" aria-expanded="${st.abierto === p.k}">${icons.chevronRight(20)}</button></li>`
    }).join('')}</ul>${mas > 0 ? `<p class="m-nada"><button type="button" class="m-b" data-ver-mas>Ver ${Math.min(mas, 150)} más</button></p>` : ''}`
  }

  const buscador = (que, rotulo) => `<div class="mp-busca"><input type="search" enterkeyhint="search" data-busca="${que}" autocomplete="off" placeholder="${esc(rotulo)}" aria-label="${esc(rotulo)}"><div class="mp-hallado" data-hallado="${que}"></div></div>`

  function panel() {
    const p = uno(st.abierto)
    if (!p) return ''
    const gente = Number(st.gente[p.id]) || 0
    if (p.borrar) {
      return `<aside class="m-panel" aria-label="${esc(p.name)}"><div class="m-pc"><b>${esc(p.name)}</b><button type="button" class="m-x" data-abrir="${p.k}" aria-label="Cerrar">${icons.x(18)}</button></div>
        <p>Se borra al guardar.${p.origen !== 'mano' ? ' TCGGO lo sigue trayendo, pero no volverá a entrar.' : ''}</p>
        ${gente ? `<h4>${gente === 1 ? 'Lo tiene 1 persona o tienda' : `Lo tienen ${gente} personas o tiendas`}</h4>${p.pasaA ? `<p>Lo suyo pasa a <b>${esc(p.pasaA.name)}</b>.</p><button type="button" class="m-b" data-otro-destino>Elegir otro</button>` : `<p class="m-falta">Elige a qué producto pasa lo suyo.</p>${buscador('destino', 'Buscar el producto')}`}` : ''}
        <div class="m-pp"><button type="button" class="m-b" data-no-borrar>No borrarlo</button></div></aside>`
    }
    const campo = (en, rotulo, extra = '', valor = p[en]) => `<label>${rotulo}<input data-en="${en}" data-k="${p.k}" value="${esc(String(valor ?? ''))}" ${extra}></label>`
    const corregido = !p.nuevo && p.origen !== 'mano' && st.corregido[p.id]
    return `<aside class="m-panel" aria-label="${esc(p.name || 'Producto nuevo')}"><div class="m-pc"><b>${esc(p.name || 'Producto nuevo')}</b><button type="button" class="m-x" data-abrir="${p.k}" aria-label="Cerrar">${icons.x(18)}</button></div>
      <div class="m-pa"><div class="m-pf" data-suelta="${p.k}">${foto(p.image)}<label class="m-enlace">${p.image ? 'Cambiar foto' : 'Poner foto'}<input type="file" accept="image/*" data-foto-de="${p.k}" class="m-oculto"></label></div>
      <div>${campo('fecha', 'Sale el', 'type="date"')}${p.origen === 'mano' ? campo('precio', 'Precio de hoy (€)', 'inputmode="decimal" placeholder="Sin precio"', enEuros(p.precio)) : `<p class="mp-tcggo">${p.precio !== '' ? `Hoy <b>${euros(p.precio)}</b>` : 'Sin precio'}<small>Lo trae TCGGO cada día</small></p>`}</div></div>
      <div class="mp-ids"><div class="mp-par"><label>Tipo<select data-en="tipo" data-k="${p.k}">${tipos(p.tipo)}</select></label>${campo('pvp', 'PVP (€)', 'inputmode="decimal" placeholder="—"', enEuros(p.pvp))}</div>${campo('image', 'Dirección de la foto', 'type="url" placeholder="https://…"', /^blob:/.test(p.image) ? '' : p.image)}${campo('cm', 'Cardmarket', 'placeholder="Número o dirección con idProduct"')}${campo('tp', 'TCGplayer', 'placeholder="Número o dirección"')}</div>
      ${p.origen === 'mano' ? `<p class="m-pista">${p.cm ? 'Con su número de Cardmarket, el precio se busca allí cada día; si no lo encuentra, se queda el que pongas.' : 'Con su número de Cardmarket, el precio puede ponerse solo y sale el botón para comprarlo.'}</p>` : ''}
      <h4>Qué lleva dentro</h4>${p.dentro.length ? `<ul class="mp-dentro">${p.dentro.map((d, i) => `<li>${foto(d.image)}<span>${esc(d.nombre)}</span><button type="button" class="m-x" data-menos="${i}" aria-label="Uno menos de ${esc(d.nombre)}">−</button><input data-cuantos="${i}" inputmode="numeric" value="${d.n}" aria-label="Cuántos de ${esc(d.nombre)}"><button type="button" class="m-x" data-mas="${i}" aria-label="Uno más de ${esc(d.nombre)}">+</button></li>`).join('')}</ul>` : ''}${buscador('dentro', 'Añadir un sobre, una carta…')}
      <h4>Colección</h4>${p.moverA ? `<p>Pasa a <b>${esc(p.moverA.nombre)}</b>. <button type="button" class="m-enlace" data-no-mover>Dejarlo aquí</button></p>` : p.nuevo ? `<p class="m-pista">${esc(titulo)}</p>` : buscador('coleccion', 'Pasarlo a otra colección')}
      <div class="m-pp">${corregido ? `<button type="button" class="m-b" data-devolver>${p.devolver ? 'Dejar lo corregido' : 'Volver a lo de TCGGO'}</button>` : ''}<button type="button" class="m-b m-rojo" data-borrar>Borrar el producto</button></div>
      ${corregido ? '<p class="m-pista">Lo que has corregido a mano manda sobre lo que trae TCGGO.</p>' : ''}</aside>`
  }

  function pintar() {
    if (cerrado() || !$('#pCab')) return
    const a = document.activeElement
    const foco = raiz.contains(a) ? (a.id ? `#${a.id}` : [...a.attributes].filter((x) => x.name.startsWith('data-')).map((x) => `[${x.name}="${CSS.escape(x.value)}"]`).join('')) : ''
    raiz.classList.toggle('con-panel', Boolean(uno(st.abierto)))
    poner('pCab', cabecera())
    poner('pAvisos', avisos())
    poner('pMeter', meter())
    poner('pFiltro', st.lista.length < 8 ? '' : `<div class="m-filtros"><input type="search" id="pBuscar" placeholder="Buscar en estos ${st.lista.length}" aria-label="Buscar un producto"></div>`)
    poner('pLista', filas())
    poner('pPanel', panel())
    if (foco && !raiz.contains(document.activeElement)) $(foco)?.focus({ preventScroll: true })
  }

  // ── Añadir ──
  const fechaDelSet = String(set?.release_date || '').slice(0, 10)
  function anadir(lista, texto) {
    const nuevos = lista.map((x) => productoNuevo({ fecha: fechaDelSet, ...x }))
    hacer(texto, () => { st.lista = [...nuevos, ...st.lista] })
    return nuevos
  }
  function leer() {
    const r = leerProductos($('#pTexto').value)
    if (!r.productos.length) return showToast('No he encontrado productos en lo que has pegado.', 'error')
    st.pegando = false
    st.leido = { n: r.productos.length, raras: r.raras }
    anadir(r.productos, 'pegar la lista')
  }
  async function soltarFotos(fs, k = null) {
    const { fotoLocal } = await import('./mesa-fotos.js')
    const buenas = [...fs].filter((f) => f.type?.startsWith('image/'))
    if (!buenas.length) return showToast('Eso no son imágenes.', 'error')
    if (k) return hacer('poner una foto', () => { uno(k).image = fotoLocal(buenas[0]) })
    const suyas = casarFotos(buenas.map((f) => f.name), st.lista.filter((p) => !p.borrar))
    const n = suyas.filter(Boolean).length
    hacer('poner fotos', () => suyas.forEach((x, i) => { if (x) uno(x).image = fotoLocal(buenas[i]) }))
    const mal = buenas.filter((_, i) => !suyas[i])
    showToast(mal.length ? `${n} de ${buenas.length} en su producto. No sé de cuál son: ${mal.slice(0, 3).map((f) => f.name).join(', ')}. Suéltalas encima del suyo.` : `${plural(n, 'foto puesta', 'fotos puestas')} en su producto`, mal.length ? 'error' : 'success')
  }

  // ── Buscar (lo de dentro, a cuál pasa, otra colección) ──
  let turno = 0, espera = 0
  async function buscar(que, q) {
    const mio = ++turno
    const zona = () => $(`[data-hallado="${que}"]`)
    if (q.length < 2) { if (zona()) zona().innerHTML = ''; return }
    let L = []
    if (que === 'coleccion') {
      const t = q.toLowerCase()
      L = colecciones.filter((s) => s.id !== set?.id && `${s.nombre} ${s.id}`.toLowerCase().includes(t)).slice(0, 8).map((s) => ({ que: 'set', id: s.id, name: s.nombre, pie: s.fecha }))
    } else {
      const p = uno(st.abierto)
      const patron = `%${q.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9ぁ-ヿ㐀-鿿]+/g, '%')}%`
      const [prod, cartas] = await Promise.all([buscarProductos(q, { mercado, limite: 12 }),
        que === 'dentro' ? supabase.from('tcg_cards').select('tcggo_id,name,name_en,local_id,set_id,image_tcggo').eq('market', mercado).gt('tcggo_id', 0).ilike('name_search', patron).limit(8) : { data: [] }])
      L = [...(prod.data || []).filter((x) => x.id !== p?.id).map((x) => ({ que: 'product', id: x.id, name: x.name, image: x.image, pie: 'Producto' })),
        ...(cartas.data || []).map((c) => ({ que: 'card', id: c.tcggo_id, name: `${c.name_en || c.name} ${c.local_id}`, image: c.image_tcggo, pie: `Carta · ${c.set_id}` }))]
    }
    if (mio !== turno || cerrado() || !zona()) return
    st.busca = { que, L }
    zona().innerHTML = L.length ? L.map((x, i) => `<button type="button" data-hallo="${i}">${que === 'coleccion' ? '' : foto(x.image)}<span><b>${esc(x.name)}</b><small>${esc(x.pie || '')}</small></span></button>`).join('') : '<p class="m-pista">Nada con ese nombre.</p>'
  }
  function elegirHallado(x) {
    const p = uno(st.abierto), que = st.busca.que
    if (que === 'destino') hacer('elegir a cuál pasa', () => { p.pasaA = { id: x.id, name: x.name } })
    else if (que === 'coleccion') hacer('pasarlo a otra colección', () => { p.moverA = { id: x.id, nombre: x.name } })
    else {
      hacer('añadir algo dentro', () => { const ya = p.dentro.find((d) => d.tipo === x.que && d.id === x.id); if (ya) ya.n++; else p.dentro.push({ tipo: x.que, id: x.id, n: 1, nombre: x.name, image: x.image }); p.tocado = true })
      $('[data-busca="dentro"]')?.focus()
    }
  }

  // ── Guardar ──
  const ocupar = (t) => { st.ocupado = t; if (!cerrado()) poner('pCab', cabecera()) }
  async function guardar() {
    if (st.ocupado) return
    st.intentado = true
    if (problemas(st.lista).length) { pintar(); return $('#pAvisos').scrollIntoView({ block: 'nearest' }) }
    const sinDestino = st.lista.find((p) => p.borrar && Number(st.gente[p.id]) && !p.pasaA)
    if (sinDestino) { st.abierto = sinDestino.k; pintar(); return showToast(`«${sinDestino.name}» lo tiene alguien: elige a qué producto pasa lo suyo.`, 'error') }
    try {
      ocupar('Guardando…')
      const { subirFotos, esLocal } = await import('./mesa-fotos.js')
      const locales = st.lista.filter((p) => !p.borrar && esLocal(p.image)).map((p) => p.image)
      if (locales.length) { const subidas = await subirFotos(locales, (a, b) => ocupar(`Subiendo fotos: ${a} de ${b}`)); for (const p of st.lista) if (subidas.has(p.image)) p.image = subidas.get(p.image) }
      const { datos } = planDeGuardar(st.lista, antes)
      const { data, error } = await supabase.rpc('catalogo_guardar_productos', { p_set: set?.id || null, p_market: mercado, p_datos: datos })
      if (error) throw esSinFuncion(error) ? new Error(FALTA_LA_1753) : error
      showToast(`Guardado: ${[data.nuevos && plural(data.nuevos, 'nuevo', 'nuevos'), data.cambiados && plural(data.cambiados, 'cambiado', 'cambiados'), data.borrados && plural(data.borrados, 'borrado', 'borrados')].filter(Boolean).join(', ')}`, 'success')
      // Una colección que estrena productos estrena también su número.
      avisarALaWeb()
      const r = await alGuardar?.(set?.id || null)
      if (cerrado()) return
      if (r?.set) set = r.set
      if (r?.episodios) episodios = r.episodios
      st.abierto = null
      await cargar()
    } catch (e) {
      st.ocupado = ''
      pintar()
      showToast(`No se ha guardado nada: ${String(e?.message || e).slice(0, 160)}`, 'error')
    }
  }
  function salir(ya = false) {
    if (st.ocupado) return
    if (!ya && st.historia.length) { st.salir = true; pintar(); return $('#pAvisos').scrollIntoView({ block: 'nearest' }) }
    cerrarMesaDeProductos()
    alSalir?.()
  }

  // ── Escuchar ──
  oye('click', (e) => {
    const b = e.target.closest('button')
    if (!b) return
    const d = b.dataset, p = uno(st.abierto)
    if ('salir' in d) return salir()
    if ('salirYa' in d) return salir(true)
    if ('seguir' in d) { st.salir = false; return pintar() }
    if ('guardar' in d) return void guardar()
    if ('deshacer' in d) { const u = st.historia.pop(); if (u) st.lista = JSON.parse(u[1]); if (u?.[0] === 'pegar la lista') st.leido = null; return pintar() }
    if ('pegar' in d) { st.pegando = !st.pegando; pintar(); return $('#pTexto')?.focus() }
    if ('leer' in d) return leer()
    if ('verMas' in d) { st.tope += 150; return pintar() }
    if ('cerrarLeido' in d) { st.leido = null; return pintar() }
    if ('quitarRepetidos' in d) { const r = new Set(repetidos(st.lista)); return hacer('quitar los repetidos', () => { st.lista = st.lista.filter((x) => !r.has(x.k)) }) }
    if (d.siempre) { const name = nombreDeSiempre(set.name_en || set.name, d.siempre); return void anadir([{ name, tipo: tipoPorNombre(name) }], `añadir ${name}`) }
    if (d.abrir) {
      st.abierto = st.abierto === d.abrir ? null : d.abrir
      pintar()
      if (st.abierto && matchMedia('(max-width: 900px)').matches) $('.m-panel')?.scrollIntoView({ block: 'start' })
      return
    }
    if (d.hallo) return elegirHallado(st.busca.L[Number(d.hallo)])
    if (!p) return
    if ('borrar' in d) return hacer(`borrar ${p.name}`, () => { if (p.nuevo) { st.lista = st.lista.filter((x) => x !== p); st.abierto = null } else p.borrar = true })
    if ('noBorrar' in d) return hacer('no borrarlo', () => { p.borrar = false; delete p.pasaA })
    if ('otroDestino' in d) return hacer('elegir otro', () => { delete p.pasaA })
    if ('noMover' in d) return hacer('no moverlo', () => { delete p.moverA })
    if ('devolver' in d) return hacer('volver a lo de TCGGO', () => { p.devolver = !p.devolver })
    if (d.menos || d.mas) return hacer('cambiar lo de dentro', () => { const x = p.dentro[Number(d.menos || d.mas)]; x.n += d.mas ? 1 : -1; if (x.n < 1) p.dentro = p.dentro.filter((y) => y !== x); p.tocado = true })
  })
  oye('submit', (e) => {
    e.preventDefault()
    const n = $('#pNombre'), name = n.value.trim()
    if (!name) return n.focus()
    anadir([{ name, tipo: tipoPorNombre(name) }], `añadir ${name}`)
    n.value = ''
    n.focus()
  })
  oye('input', (e) => {
    if (e.target.id === 'pBuscar') { st.texto = e.target.value.trim(); return poner('pLista', filas()) }
    const que = e.target.dataset.busca
    if (que) { clearTimeout(espera); espera = setTimeout(() => buscar(que, e.target.value.trim()), 220) }
  })
  oye('change', (e) => {
    const t = e.target, d = t.dataset, p = uno(st.abierto)
    if (t.id === 'pFotos') return void soltarFotos(t.files)
    if (d.fotoDe) return void soltarFotos(t.files, d.fotoDe)
    if (d.cuantos && p) return hacer('cambiar cuántos', () => { p.dentro[Number(d.cuantos)].n = Math.min(10000, Math.max(1, Math.round(Number(t.value)) || 1)); p.tocado = true })
    if (!d.en) return
    const x = uno(d.k)
    let v = t.value.trim()
    if (d.en === 'cm' || d.en === 'tp') {
      const id = (d.en === 'cm' ? idDeCardmarket : idDeTcgplayer)(v)
      if (v && !id) { puesto.delete('pPanel'); pintar(); return showToast(d.en === 'cm' ? 'Ahí no viene el número. En Cardmarket está en la dirección de la foto del producto: ábrela en otra pestaña y pégala aquí.' : 'Ahí no viene el número: está en la dirección de la página, detrás de /product/.', 'error') }
      v = id || ''
    }
    if (d.en === 'image' && v && !/^https:\/\//.test(v)) return showToast('La dirección de la foto empieza por https://', 'error')
    // El tipo se adivina por el nombre mientras no se haya elegido otro.
    const solo = d.en === 'name' && x.nuevo && x.tipo === tipoPorNombre(x.name)
    hacer({ name: 'cambiar el nombre', tipo: 'cambiar el tipo', pvp: 'cambiar el PVP' }[d.en] || 'cambiar el producto', () => { x[d.en] = v; if (solo) x.tipo = tipoPorNombre(v) })
  })
  const dondeCae = (e) => e.target.closest?.('[data-suelta]')
  oye('dragover', (e) => { if (![...(e.dataTransfer?.types || [])].includes('Files')) return; e.preventDefault(); raiz.querySelectorAll('.mp-encima').forEach((n) => n.classList.remove('mp-encima')); dondeCae(e)?.classList.add('mp-encima') })
  oye('drop', (e) => { if (!e.dataTransfer?.files?.length) return; e.preventDefault(); raiz.querySelectorAll('.mp-encima').forEach((n) => n.classList.remove('mp-encima')); void soltarFotos(e.dataTransfer.files, e.dataTransfer.files.length === 1 ? dondeCae(e)?.dataset.suelta || null : null) })

  await cargar()
  if (producto && !cerrado()) { st.abierto = `p${producto}`; st.tope = Math.max(st.tope, st.lista.findIndex((p) => p.id === producto) + 10); pintar(); $(`[data-abrir="p${producto}"]`)?.scrollIntoView({ block: 'center' }) }
}
