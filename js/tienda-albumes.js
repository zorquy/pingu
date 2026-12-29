// Los álbumes de la tienda, en Stock → Álbumes (1745). PINGU: «que las tiendas puedan categorizar sus cartas en álbumes…
// con cartas que tengan ya metidas en su stock y ordenarlas… y si una carta se vende, ese hueco se vaciaría».
//
// Entra por `import()` al abrir la pestaña. En el PC, el stock a la izquierda y el álbum abierto por dos páginas, y las
// cartas se arrastran; en el móvil, una página y «Meter cartas» en una hoja. Un hueco apunta a una línea del stock: lo
// vacía y lo vuelve a llenar la venta sola, aquí no hay nada que cuadrar.
import { supabase } from './supabase.js'
import { escapeHtml } from './html.js'
import { showToast } from './toast.js'
import { icons } from './icons.js'
import { euros } from './cardmarket.js'
import { banderaHtml } from './precio-vista.js'
import { chapaDeEstadoHtml } from './estado-chapa.js'
import { chapaDeGradeoHtml } from './gradeo-elegir.js'
import { nombreDeVariante } from './mi-coleccion/variantes.js'
import { REJILLAS, TAPAS, rejillaDe } from './mi-coleccion/album-forma.js'
import { estilos, traerCartas, fotoHtml, nombreDe, precioCorto, hojaHtml, tapaHtml, dosPaginas, pasarConElDedo } from './tienda-album-hoja.js'
import { ALBUMES_GRATIS, MAX_PAGINAS, NOMBRE_REJILLA, ORDENES_ALBUM, ocupa, paginasDe, cuentaDe, ordenarPara, lugarDe, textoDeLugar, enlaceDeAlbum, cartasTexto, textoDeVendida } from './tienda-albumes-puro.js'

const est = { caja: null, perfil: null, lista: null, album: null, pagina: 0, cartas: new Map(), moviendo: null, destino: null, panel: null }
const $ = (sel) => est.caja.querySelector(sel)
const faltaLaBase = (e) => ['PGRST202', 'PGRST205', '42883', '42P01'].includes(e?.code) || /schema cache|does not exist/i.test(e?.message || '')
const motivo = (e, otro) => (faltaLaBase(e) ? 'Los álbumes todavía no están listos: falta un paso en la base.' : String(e?.message || otro).replace(/^.*?ERROR:\s*/, ''))
const rpc = async (nombre, args) => {
  const { data, error } = await supabase.rpc(nombre, args)
  if (error) throw error
  return data
}

function enLaDireccion() {
  const u = new URL(location.href)
  if (u.searchParams.get('ver') !== 'stock') return
  u.searchParams.set('parte', 'albumes')
  if (est.album) u.searchParams.set('album', est.album.id)
  else u.searchParams.delete('album')
  history.replaceState(history.state, '', u)
}

// ── La estantería ──
async function pedirLista() {
  try {
    est.lista = await rpc('tienda_albumes_lista')
  } catch (e) {
    est.caja.innerHTML = `<p class="tal-vacio">${escapeHtml(motivo(e, 'No se han podido traer tus álbumes. Recarga la página.'))}</p>`
    return false
  }
  await traerCartas(est.lista.albumes.flatMap((a) => a.muestra || []), est.cartas)
  return true
}

function pintarLista() {
  const { albumes, sitios = [] } = est.lista
  const cartas = albumes.reduce((s, a) => s + a.cartas, 0)
  const deSitio = sitios.length ? `<section class="tal-sitios"><h3>Convierte en álbum lo que ya tienes ordenado</h3><p>Lo que escribiste en «Dónde está».</p>
      <ul>${sitios.map((s) => `<li><span><b>${escapeHtml(s.sitio)}</b><small>${cartasTexto(s.cartas)}</small></span><button type="button" class="btn-secondary" data-tal-sitio="${escapeHtml(s.sitio)}">Hacer álbum</button></li>`).join('')}</ul></section>` : ''
  est.caja.innerHTML = albumes.length
    ? `<div class="tal-cab"><p class="tal-resumen">${cartasTexto(cartas)} en ${albumes.length === 1 ? '1 álbum' : `${albumes.length} álbumes`}</p><button type="button" class="btn-primary" data-tal-nuevo>${icons.plus(18)}<span>Nuevo</span></button></div>
      <ul class="tal-lista">${albumes.map((a) => {
        const huecos = Math.max(a.paginas, 1) * rejillaDe(a.rejilla).porPagina - a.cartas
        return `<li><button type="button" class="tal-album" data-tal-abrir="${escapeHtml(a.id)}">${tapaHtml(a, est.cartas)}
          <strong>${escapeHtml(a.nombre)}</strong><span>${cartasTexto(a.cartas)} · ${precioCorto(Math.round(Number(a.valor) || 0))}</span><small>${a.visible ? '' : 'No se enseña · '}${huecos > 0 ? `${huecos} ${huecos === 1 ? 'hueco' : 'huecos'}` : 'Lleno'}</small></button></li>`
      }).join('')}</ul>${deSitio}`
    : `<div class="tal-vacio tal-primero"><span class="tal-tapa" data-tapa="azul" aria-hidden="true"><span class="tal-tapa-nombre">Tu álbum</span></span>
        <div><h3>Pon aquí los álbumes que enseñas en tu tienda</h3>
        <p>Los llenas con cartas de tu stock. Quien escanee su QR los hojea en el móvil con tus precios, y cuando vendes una carta su hueco se vacía solo.</p>
        <button type="button" class="btn-primary" data-tal-nuevo>${icons.plus(18)}<span>Crear tu primer álbum</span></button></div></div>${deSitio}`
}

async function volverALista() {
  est.album = null
  est.moviendo = null
  est.destino = null
  enLaDireccion()
  if (await pedirLista()) pintarLista()
}

// ¿Puede crear otro? Uno lo tiene cualquiera; más, desde Puesto.
async function cabeOtro() {
  if ((est.lista?.albumes.length || 0) < ALBUMES_GRATIS) return true
  const plan = await import('./tienda-plan.js').catch(() => null)
  return !plan || plan.permitido('albumes')
}

// ── El álbum abierto ──
async function abrir(id, { pagina = 0 } = {}) {
  let a = null
  try {
    a = await rpc('tienda_album_abrir', { p_album: id })
  } catch (e) {
    showToast(motivo(e, 'No se ha podido abrir el álbum.'), 'error')
  }
  if (!a) return volverALista()
  await traerCartas(a.huecos, est.cartas)
  est.album = a
  est.pagina = pagina
  est.moviendo = null
  est.destino = null
  enLaDireccion()
  pintarAlbum()
  return a
}

// Volver a pedirlo sin perder la página ni lo que se estuviera buscando a la izquierda.
async function alDia() {
  const a = await rpc('tienda_album_abrir', { p_album: est.album.id }).catch(() => null)
  if (!a) return volverALista()
  await traerCartas(a.huecos, est.cartas)
  est.album = a
  pintarCabecera()
  pintarHojas()
}

function pintarAlbum() {
  est.caja.innerHTML = `<div class="tal-abierto">
      <aside class="tal-panel" aria-label="Tu stock"></aside>
      <div class="tal-libro"><div class="tal-cab tal-cab-album"></div><div class="tal-aviso" role="status" hidden></div><div class="tal-hojas"></div><div class="tal-pie"></div></div>
    </div>`
  pintarCabecera()
  pintarHojas()
  pasarConElDedo($('.tal-hojas'), pasar)
  est.panel = null
  if (dosPaginas()) est.panel = montarCandidatas($('.tal-panel'))
}

function pintarCabecera() {
  const a = est.album
  const c = cuentaDe(a)
  $('.tal-cab-album').innerHTML = `<button type="button" class="tal-redondo" data-tal-volver aria-label="Todos los álbumes">${icons.chevronLeft(22)}</button>
    <div class="tal-titulo"><h3>${escapeHtml(a.nombre)}</h3><p>${cartasTexto(c.cartas)} · ${precioCorto(Math.round(c.valor))}${a.visible ? '' : ' · no se enseña'}</p></div>
    <div class="tal-mandos">
      <button type="button" class="btn-primary tal-solo-movil" data-tal-meter>${icons.plus(18)}<span>Meter cartas</span></button>
      <button type="button" class="btn-secondary" data-tal-ordenar>${icons.listOrdered(18)}<span>Ordenar</span></button>
      <button type="button" class="btn-secondary" data-tal-qr>${icons.share(18)}<span>QR y enlace</span></button>
      <button type="button" class="btn-secondary" data-tal-pagina>${icons.plus(18)}<span>Página</span></button>
      <button type="button" class="btn-secondary" data-tal-ajustes>${icons.edit(18)}<span>Editar</span></button>
    </div>`
}

function celda(pos, h) {
  const l = lugarDe(pos, est.album.rejilla)
  const sitio = `página ${l.pagina}, fila ${l.fila}, hueco ${l.columna}`
  const marca = `${est.destino === pos ? ' destino' : ''}${est.moviendo === pos ? ' moviendo' : ''}`
  if (!h) return { clase: `libre${marca}`, atributos: `aria-label="Hueco vacío: ${sitio}"`, dentro: `<span class="tal-mas" aria-hidden="true">${icons.plus(20)}</span>` }
  const nombre = nombreDe(h, est.cartas)
  if (!ocupa(h)) return { clase: `vendida${marca}`, atributos: `aria-label="${escapeHtml(nombre)}, vendida: ${sitio}"`, dentro: `<span class="tal-vendida"><b>${h.vendida ? 'Vendida' : 'Vacío'}</b><span>${escapeHtml(nombre)}</span><small>${escapeHtml(textoDeVendida(h.vendida, precioCorto))}</small></span>` }
  const reservada = !(h.unidades > 0)
  return {
    clase: `${reservada ? 'reservada' : ''}${h.visible ? '' : ' oculta'}${marca}`,
    atributos: `draggable="true" aria-label="${escapeHtml(nombre)}, ${escapeHtml(precioCorto(h.precio))}: ${sitio}"`,
    dentro: `${fotoHtml(h, est.cartas)}<span class="tal-precio">${reservada ? 'Reservada' : precioCorto(h.precio)}</span>${h.unidades > 1 ? `<span class="tal-uds">×${h.unidades}</span>` : ''}${h.visible ? '' : '<span class="tal-oculta">Oculta</span>'}`,
  }
}

function pintarHojas() {
  const a = est.album
  const total = paginasDe(a)
  const dos = dosPaginas()
  if (dos && est.pagina % 2) est.pagina -= 1
  est.pagina = Math.max(0, Math.min(est.pagina, total - 1))
  const porPosicion = new Map(a.huecos.map((h) => [h.posicion, h]))
  const cuales = dos && est.pagina + 1 < total ? [est.pagina, est.pagina + 1] : [est.pagina]
  const hojas = $('.tal-hojas')
  hojas.dataset.tapa = a.tapa
  hojas.style.setProperty('--forma', (rejillaDe(a.rejilla).columnas * 245) / (rejillaDe(a.rejilla).filas * 342))
  hojas.classList.toggle('dos', dos)
  hojas.innerHTML = cuales.map((p) => hojaHtml({ album: a, porPosicion, pagina: p, celda })).join('')
  const huecos = cuales.reduce((s, p) => s + Array.from({ length: rejillaDe(a.rejilla).porPagina }, (_, i) => porPosicion.get(p * rejillaDe(a.rejilla).porPagina + i)).filter((h) => !ocupa(h)).length, 0)
  $('.tal-pie').innerHTML = `<button type="button" class="tal-redondo" data-tal-pasar="-1" aria-label="Página anterior" ${est.pagina === 0 ? 'disabled' : ''}>${icons.chevronLeft(22)}</button>
    <p><b>${cuales.length > 1 ? `Páginas ${cuales[0] + 1} y ${cuales[1] + 1}` : `Página ${cuales[0] + 1}`} de ${total}</b><span>${huecos ? `${huecos} ${huecos === 1 ? 'hueco libre' : 'huecos libres'}` : 'Sin huecos'}</span></p>
    <button type="button" class="tal-redondo" data-tal-pasar="1" aria-label="Página siguiente" ${cuales.at(-1) >= total - 1 ? 'disabled' : ''}>${icons.chevronRight(22)}</button>`
  const aviso = $('.tal-aviso')
  const m = est.moviendo != null ? porPosicion.get(est.moviendo) : null
  aviso.hidden = !m && est.destino == null
  aviso.innerHTML = m
    ? `<span>Toca el hueco donde va <b>${escapeHtml(nombreDe(m, est.cartas))}</b>. Si está ocupado, se cambian.</span><button type="button" class="link-btn" data-tal-cancelar>Cancelar</button>`
    : est.destino != null ? `<span>Elige la carta para <b>${escapeHtml(textoDeLugar(est.destino, a.rejilla).toLowerCase())}</b>.</span><button type="button" class="link-btn" data-tal-cancelar>Cancelar</button>` : ''
}

function pasar(cuanto) {
  const paso = dosPaginas() ? 2 : 1
  const va = est.pagina + cuanto * paso
  if (va < 0 || va >= paginasDe(est.album)) return
  est.pagina = va
  pintarHojas()
}

// Cambia ya, confirma después y vuelve si la base dice que no (la 896).
async function mover(de, a) {
  est.moviendo = null
  if (de === a) return pintarHojas()
  const antes = est.album.huecos
  est.album.huecos = antes.map((h) => (h.posicion === de ? { ...h, posicion: a } : h.posicion === a ? { ...h, posicion: de } : h))
  pintarHojas()
  try {
    await rpc('tienda_album_mover', { p_album: est.album.id, p_de: de, p_a: a })
  } catch (e) {
    est.album.huecos = antes
    pintarHojas()
    showToast(motivo(e, 'No se ha podido mover.'), 'error')
  }
}

async function meter(ids, { nueva = false, posiciones = null } = {}) {
  try {
    const r = await rpc('tienda_album_meter', { p_album: est.album.id, p_stock: ids, p_pagina_nueva: nueva, p_posiciones: posiciones })
    est.destino = null
    if (!posiciones) est.pagina = Math.floor((r.primera || 0) / rejillaDe(est.album.rejilla).porPagina)
    await alDia()
    if (ids.length > 1) showToast(`${ids.length} cartas en ${est.album.nombre}.`, 'success')
    est.panel?.pedir()
    return true
  } catch (e) {
    showToast(motivo(e, 'No se han podido meter.'), 'error')
    return false
  }
}

// ── Las cartas del stock que se pueden meter: la columna del PC y la hoja del móvil ──
const detalleHtml = (f) => `${f.idioma ? banderaHtml(f.idioma) : ''}${f.gradeo ? chapaDeGradeoHtml(f.gradeo) : chapaDeEstadoHtml(f.estado)}${f.variante && f.variante !== 'normal' ? `<span>${escapeHtml(nombreDeVariante(f.variante))}</span>` : ''}${f.unidades > 1 ? `<span>×${f.unidades}</span>` : ''}`

function montarCandidatas(caja, { alMeter = null } = {}) {
  const p = { q: '', todas: false, filas: [], total: 0, marcadas: new Map(), orden: 'tocadas', nueva: false, n: 0 }
  caja.innerHTML = `<div class="tal-panel-cab"><h3>Tu stock</h3><div class="seg" role="group" aria-label="Qué cartas"><button type="button" class="seg-btn activa" data-c-todas="0" aria-pressed="true">Sin álbum</button><button type="button" class="seg-btn" data-c-todas="1" aria-pressed="false">Todas</button></div></div>
    <input type="search" class="tal-busca" placeholder="Nombre, número o dónde está" aria-label="Buscar en tu stock" />
    <div class="tal-cands-cab"></div><ul class="tal-cands"></ul><div class="tal-cands-pie" hidden></div>`
  const q = (s) => caja.querySelector(s)
  const pintarPie = () => {
    const n = p.marcadas.size
    const pie = q('.tal-cands-pie')
    pie.hidden = !n || est.destino != null
    pie.innerHTML = n ? `<label>Orden<select data-c-orden>${ORDENES_ALBUM.map(([v, t]) => `<option value="${v}"${p.orden === v ? ' selected' : ''}>${t}</option>`).join('')}</select></label>
      <label>Empiezan en<select data-c-nueva><option value="0">Los huecos libres</option><option value="1"${p.nueva ? ' selected' : ''}>Una página nueva</option></select></label>
      <button type="button" class="btn-primary" data-c-meter>Meter ${n === 1 ? 'la carta' : `las ${n}`}</button>` : ''
  }
  const pintar = () => {
    q('.tal-cands-cab').innerHTML = p.filas.length && est.destino == null ? `<span>${cartasTexto(p.total)}</span><button type="button" class="link-btn" data-c-elegir>${p.filas.every((f) => p.marcadas.has(f.id)) ? 'Ninguna' : p.total > 1 ? `Elegir las ${Math.min(p.total, 300)}` : 'Elegirla'}</button>` : ''
    q('.tal-cands').innerHTML = p.filas.length
      ? p.filas.map((f) => `<li><button type="button" class="tal-cand${p.marcadas.has(f.id) ? ' si' : ''}" data-c-fila="${escapeHtml(f.id)}" aria-pressed="${p.marcadas.has(f.id)}" draggable="true">
          <span class="tal-cand-foto">${fotoHtml(f, est.cartas)}</span><span class="tal-cand-texto"><strong>${escapeHtml(nombreDe(f, est.cartas))}</strong><span class="tal-cand-det">${detalleHtml(f)}</span>${f.album ? `<small>En ${escapeHtml(f.album)}</small>` : f.ubicacion ? `<small>${escapeHtml(f.ubicacion)}</small>` : ''}</span><b>${precioCorto(f.precio)}</b></button></li>`).join('')
        + (p.filas.length < p.total ? '<li><button type="button" class="btn-secondary tal-cands-mas" data-c-mas>Ver más</button></li>' : '')
      : `<li class="tal-nada">${p.q ? 'Nada con ese nombre en tu stock.' : p.todas ? 'Tu stock todavía no tiene cartas.' : 'Todas tus cartas están ya en un álbum.'}</li>`
    pintarPie()
  }
  const pedir = async ({ mas = false, cuantas = 60 } = {}) => {
    const n = ++p.n
    try {
      const d = await rpc('tienda_album_candidatas', { p_q: p.q || null, p_todas: p.todas, p_orden: 'recientes', p_desde: mas ? p.filas.length : 0, p_cuantas: cuantas })
      if (n !== p.n) return
      p.filas = mas ? p.filas.concat(d.filas) : d.filas
      p.total = d.total
      await traerCartas(d.filas, est.cartas)
      if (n === p.n) pintar()
    } catch (e) {
      q('.tal-cands').innerHTML = `<li class="tal-nada">${escapeHtml(motivo(e, 'No se ha podido traer tu stock.'))}</li>`
    }
  }
  let espera = null
  q('.tal-busca').addEventListener('input', (e) => { clearTimeout(espera); espera = setTimeout(() => { p.q = e.target.value.trim(); pedir() }, 250) })
  caja.addEventListener('change', (e) => {
    if (e.target.matches('[data-c-orden]')) p.orden = e.target.value
    if (e.target.matches('[data-c-nueva]')) p.nueva = e.target.value === '1'
  })
  caja.addEventListener('dragstart', (e) => {
    const b = e.target.closest?.('[data-c-fila]')
    if (b) e.dataTransfer.setData('text/plain', `stock:${b.dataset.cFila}`)
  })
  caja.addEventListener('click', async (e) => {
    const seg = e.target.closest('[data-c-todas]')
    if (seg) {
      p.todas = seg.dataset.cTodas === '1'
      for (const b of caja.querySelectorAll('[data-c-todas]')) { b.classList.toggle('activa', b === seg); b.setAttribute('aria-pressed', String(b === seg)) }
      return pedir()
    }
    if (e.target.closest('[data-c-mas]')) return pedir({ mas: true })
    if (e.target.closest('[data-c-elegir]')) {
      if (p.filas.every((f) => p.marcadas.has(f.id))) p.marcadas.clear()
      else {
        if (p.filas.length < Math.min(p.total, 300)) await pedir({ cuantas: 300 })
        for (const f of p.filas) p.marcadas.set(f.id, f)
      }
      return pintar()
    }
    const fila = e.target.closest('[data-c-fila]')
    if (fila) {
      const f = p.filas.find((x) => x.id === fila.dataset.cFila)
      if (!f) return
      // Con un hueco tocado, la carta va a ese y ya está.
      if (est.destino != null) {
        if (await meter([f.id], { posiciones: [est.destino] })) alMeter?.()
        return
      }
      p.marcadas.has(f.id) ? p.marcadas.delete(f.id) : p.marcadas.set(f.id, f)
      return pintar()
    }
    const b = e.target.closest('[data-c-meter]')
    if (b) {
      b.disabled = true
      const ids = ordenarPara([...p.marcadas.values()], p.orden).map((f) => f.id)
      if (await meter(ids, { nueva: p.nueva })) {
        p.marcadas.clear()
        alMeter?.()
        pintar()
      } else b.disabled = false
    }
  })
  pedir()
  return { pedir, pintar }
}

// ── Las hojas (diálogos) ──
let dialogo = null
function abrirDialogo(html, clase = '') {
  if (!dialogo) {
    dialogo = document.createElement('dialog')
    document.body.appendChild(dialogo)
    dialogo.addEventListener('click', (e) => { if (e.target === dialogo || e.target.closest('[data-tal-cerrar]')) dialogo.close() })
    dialogo.addEventListener('close', () => { if (est.destino != null && est.album) { est.destino = null; pintarHojas() } })
  }
  dialogo.className = `tal-dialogo ${clase}`
  dialogo.setAttribute('aria-labelledby', 'talTitulo')
  dialogo.innerHTML = `<div class="tal-dialogo-cuerpo">${html}</div>`
  if (!dialogo.open) dialogo.showModal()
  return dialogo.firstElementChild
}
const cabDialogo = (t) => `<div class="tal-dialogo-cab"><h2 id="talTitulo">${escapeHtml(t)}</h2><button type="button" class="tal-redondo" data-tal-cerrar aria-label="Cerrar">${icons.x(20)}</button></div>`

function abrirMeter() {
  const c = abrirDialogo(`${cabDialogo(est.destino != null ? 'Elige la carta' : `Meter en ${est.album.nombre}`)}<div class="tal-panel"></div>`, 'tal-dialogo-alto')
  montarCandidatas(c.querySelector('.tal-panel'), { alMeter: () => dialogo.close() })
}

function formHtml(a) {
  return `<label class="tal-campo">Nombre<input name="nombre" maxlength="80" required value="${escapeHtml(a?.nombre || '')}" placeholder="Charizard, Todo a 5 €…" /></label>
    <fieldset class="tal-campo"><legend>Color de la tapa</legend><div class="tal-colores">${TAPAS.map((t) => `<label title="${t.nombre}"><input type="radio" name="tapa" value="${t.id}" ${(a?.tapa || 'azul') === t.id ? 'checked' : ''} /><span data-tapa="${t.id}"><span class="sr-only">${t.nombre}</span></span></label>`).join('')}</div></fieldset>
    <fieldset class="tal-campo"><legend>Cartas por página</legend><div class="tal-rejillas">${REJILLAS.map((r) => `<label><input type="radio" name="rejilla" value="${r.id}" ${(a?.rejilla || '3x3') === r.id ? 'checked' : ''} /><span><i class="tal-mini" style="--columnas:${r.columnas}" aria-hidden="true">${'<i></i>'.repeat(r.columnas * r.filas)}</i>${NOMBRE_REJILLA[r.id]}</span></label>`).join('')}</div></fieldset>`
}

function nuevoAlbum(sitio = null) {
  const c = abrirDialogo(`${cabDialogo(sitio ? 'Hacer álbum' : 'Álbum nuevo')}<form class="tal-form">${formHtml({ nombre: sitio || '' })}
    <p class="tal-error" role="alert"></p><button type="submit" class="btn-primary">${sitio ? 'Crear con sus cartas' : 'Crear álbum'}</button></form>`)
  const form = c.querySelector('form')
  form.onsubmit = async (e) => {
    e.preventDefault()
    const d = Object.fromEntries(new FormData(form))
    const boton = form.querySelector('[type="submit"]')
    if (!d.nombre.trim()) return
    boton.disabled = true
    const { data, error } = await supabase.from('tienda_albumes').insert({ tienda_id: est.perfil.id, nombre: d.nombre.trim(), tapa: d.tapa, rejilla: d.rejilla }).select('id').single()
    if (error || !data) {
      boton.disabled = false
      form.querySelector('.tal-error').textContent = motivo(error, 'No se ha podido crear.')
      return
    }
    if (sitio) await meterLasDe(sitio, data.id).catch((x) => showToast(motivo(x, 'El álbum está, pero no se han podido meter sus cartas.'), 'error'))
    dialogo.close()
    await abrir(data.id)
    if (!sitio && !dosPaginas()) abrirMeter()
  }
}

// Las cartas de un «Dónde está» pasan a su álbum, por número de colección.
async function meterLasDe(sitio, album) {
  const suyas = []
  for (let desde = 0; ; desde += 300) {
    const d = await rpc('tienda_album_candidatas', { p_q: sitio, p_todas: false, p_orden: 'numero', p_desde: desde, p_cuantas: 300 })
    suyas.push(...d.filas.filter((f) => String(f.ubicacion || '').trim() === sitio))
    if (!d.filas.length || desde + d.filas.length >= d.total) break
  }
  const ids = ordenarPara(suyas, 'numero').map((f) => f.id)
  for (let i = 0; i < ids.length; i += 500) await rpc('tienda_album_meter', { p_album: album, p_stock: ids.slice(i, i + 500), p_pagina_nueva: false, p_posiciones: null })
}

function abrirAjustes() {
  const a = est.album
  const { porPagina } = rejillaDe(a.rejilla)
  const c = abrirDialogo(`${cabDialogo('Editar el álbum')}<form class="tal-form">${formHtml(a)}
    <label class="tal-campo">Páginas<input name="paginas" type="number" inputmode="numeric" min="1" max="${MAX_PAGINAS}" value="${paginasDe(a)}" /></label>
    <label class="tal-check"><input type="checkbox" name="visible" ${a.visible ? 'checked' : ''} /><span>Se enseña<small>En tu escaparate y con su QR. Si no, solo lo ves tú.</small></span></label>
    <p class="tal-error" role="alert"></p>
    <div class="tal-form-pie"><button type="button" class="btn-secondary tal-borrar" data-tal-borrar>Borrar</button><button type="submit" class="btn-primary">Guardar</button></div></form>`)
  const form = c.querySelector('form')
  const falla = (t) => { form.querySelector('.tal-error').textContent = t }
  form.onsubmit = async (e) => {
    e.preventDefault()
    const d = Object.fromEntries(new FormData(form))
    const paginas = Number(d.paginas)
    if (!d.nombre.trim()) return falla('Ponle un nombre.')
    const ultima = Math.max(-1, ...a.huecos.filter(ocupa).map((h) => h.posicion))
    const hacenFalta = Math.floor(ultima / rejillaDe(d.rejilla).porPagina) + 1
    if (!Number.isInteger(paginas) || paginas < 1 || paginas > MAX_PAGINAS) return falla(`De 1 a ${MAX_PAGINAS} páginas.`)
    if (d.rejilla === a.rejilla && paginas < hacenFalta) return falla(`Hay cartas hasta la página ${hacenFalta}: muévelas antes.`)
    const { data, error } = await supabase.from('tienda_albumes').update({ nombre: d.nombre.trim(), tapa: d.tapa, rejilla: d.rejilla, paginas: Math.max(paginas, hacenFalta), visible: Boolean(d.visible), updated_at: new Date().toISOString() }).eq('id', a.id).select('id')
    if (error || !data?.length) return falla(motivo(error, 'No se ha podido guardar.'))
    // Con otra medida, las cartas siguen seguidas pero la página en la que se estaba es otra.
    if (d.rejilla !== a.rejilla) est.pagina = Math.floor((est.pagina * porPagina) / rejillaDe(d.rejilla).porPagina)
    dialogo.close()
    await alDia()
  }
  // Borrar pide un segundo toque, como en Stock.
  form.querySelector('[data-tal-borrar]').onclick = async (e) => {
    const b = e.currentTarget
    if (b.dataset.seguro !== 'si') {
      b.dataset.seguro = 'si'
      b.textContent = '¿Borrarlo? Toca otra vez'
      return falla('Tus cartas se quedan en el stock: solo se va el álbum.')
    }
    const { error } = await supabase.from('tienda_albumes').delete().eq('id', a.id)
    if (error) return falla('No se ha podido borrar.')
    dialogo.close()
    showToast('Álbum borrado. Sus cartas siguen en tu stock.', 'success')
    volverALista()
  }
}

function abrirOrdenar() {
  const vivas = est.album.huecos.filter(ocupa)
  if (vivas.length < 2) return showToast('Mete antes algunas cartas.', 'info')
  const c = abrirDialogo(`${cabDialogo('Ordenar el álbum')}<p class="tal-nota">Se colocan seguidas desde la primera página y los huecos quedan al final. Hazlo si vas a reordenar también el álbum de verdad.</p>
    <div class="tal-opciones">${ORDENES_ALBUM.filter(([v]) => v !== 'tocadas').map(([v, t]) => `<button type="button" class="btn-secondary" data-orden="${v}">${t}</button>`).join('')}</div><p class="tal-error" role="alert"></p>`)
  c.addEventListener('click', async (e) => {
    const b = e.target.closest('[data-orden]')
    if (!b) return
    for (const x of c.querySelectorAll('[data-orden]')) x.disabled = true
    const ids = ordenarPara(vivas.map((h) => ({ ...h, nombre: nombreDe(h, est.cartas) })), b.dataset.orden).map((h) => h.id)
    try {
      await rpc('tienda_album_meter', { p_album: est.album.id, p_stock: ids, p_pagina_nueva: false, p_posiciones: ids.map((_, i) => i) })
      est.pagina = 0
      dialogo.close()
      await alDia()
    } catch (x) {
      c.querySelector('.tal-error').textContent = motivo(x, 'No se ha podido ordenar.')
      for (const y of c.querySelectorAll('[data-orden]')) y.disabled = false
    }
  })
}

async function abrirQr() {
  const a = est.album
  const { svgQR } = await import('./qr.js')
  const url = enlaceDeAlbum(est.perfil.username, a.id)
  const svg = svgQR(enlaceDeAlbum(est.perfil.username, a.id, { qr: true }), { tam: 220 })
  const cartel = `<div class="tal-cartel"><strong>${escapeHtml(a.nombre)}</strong><span class="tal-cartel-qr">${svg}</span><b>Míralo en tu móvil</b><small>Con los precios al día · ${escapeHtml(est.perfil.display_name || est.perfil.username)} en PokeDoc</small></div>`
  const c = abrirDialogo(`${cabDialogo('El QR del álbum')}${a.visible ? '' : '<p class="tal-nota">Este álbum no se enseña: quien lo escanee no lo verá. Cámbialo en «Editar».</p>'}${cartel}
    <div class="tal-opciones"><button type="button" class="btn-primary" data-qr="imprimir">Imprimir</button><button type="button" class="btn-secondary" data-qr="bajar">Descargar el QR</button><button type="button" class="btn-secondary" data-qr="copiar">Copiar el enlace</button></div>`)
  c.addEventListener('click', (e) => {
    const que = e.target.closest('[data-qr]')?.dataset.qr
    if (que === 'copiar') navigator.clipboard?.writeText(url).then(() => showToast('Enlace copiado.', 'success'), () => showToast(url, 'info'))
    if (que === 'bajar') {
      const enlace = document.createElement('a')
      enlace.href = URL.createObjectURL(new Blob([svg], { type: 'image/svg+xml' }))
      enlace.download = `qr-${a.nombre.toLowerCase().replace(/[^a-z0-9]+/gi, '-')}.svg`
      enlace.click()
      setTimeout(() => URL.revokeObjectURL(enlace.href), 4000)
    }
    // Se imprime una copia suelta en el <body>: dentro del diálogo saldría recortada a su alto.
    if (que === 'imprimir') {
      const copia = document.createElement('div')
      copia.className = 'tal-imprime'
      copia.innerHTML = cartel
      document.body.appendChild(copia)
      document.documentElement.classList.add('tal-imprimiendo')
      window.print()
      setTimeout(() => { copia.remove(); document.documentElement.classList.remove('tal-imprimiendo') }, 500)
    }
  })
}

function abrirHueco(h) {
  const a = est.album
  const c = abrirDialogo(`${cabDialogo(nombreDe(h, est.cartas))}
    <div class="tal-ficha"><span class="tal-ficha-foto">${fotoHtml(h, est.cartas)}</span><div><b class="tal-ficha-precio">${precioCorto(h.precio)}</b><span class="tal-cand-det">${detalleHtml(h)}</span><span>${escapeHtml(textoDeLugar(h.posicion, a.rejilla))}</span>${h.reservadas ? `<span>${h.reservadas === 1 ? '1 reservada' : `${h.reservadas} reservadas`}</span>` : ''}${h.visible ? '' : '<span>Oculta: la gente no la ve.</span>'}</div></div>
    <div class="tal-opciones">
      ${h.unidades > 0 ? '<button type="button" class="btn-primary" data-h="vender">Vender</button>' : ''}
      <button type="button" class="btn-secondary" data-h="mover">Cambiar de hueco</button>
      <button type="button" class="btn-secondary" data-h="portada">${a.portada === h.id ? 'Es la portada' : 'Poner de portada'}</button>
      <button type="button" class="btn-secondary" data-h="sacar">Sacar del álbum</button>
    </div>`)
  c.addEventListener('click', async (e) => {
    const que = e.target.closest('[data-h]')?.dataset.h
    if (!que) return
    dialogo.close()
    if (que === 'vender') return document.dispatchEvent(new CustomEvent('pokedoc:tienda-vender', { detail: [h] }))
    if (que === 'mover') { est.moviendo = h.posicion; return pintarHojas() }
    if (que === 'portada') {
      const { error } = await supabase.from('tienda_albumes').update({ portada: h.id }).eq('id', a.id)
      if (error) return showToast('No se ha podido.', 'error')
      a.portada = h.id
      return showToast('Es la portada del álbum.', 'success')
    }
    const { error } = await supabase.from('tienda_album_huecos').delete().eq('stock_id', h.id)
    if (error) return showToast('No se ha podido sacar.', 'error')
    await alDia()
    est.panel?.pedir()
  })
}

function tocarHueco(pos) {
  if (est.moviendo != null) return mover(est.moviendo, pos)
  const h = est.album.huecos.find((x) => x.posicion === pos)
  if (h && ocupa(h)) return abrirHueco(h)
  est.destino = pos
  pintarHojas()
  if (est.panel) {
    est.panel.pintar()
    $('.tal-busca')?.focus()
  } else abrirMeter()
}

// ── Desde el Stock: lo marcado, a un álbum ──
export async function meterEnAlbum(filas, { perfil, alTerminar = null }) {
  est.perfil = perfil
  await estilos()
  const cartas = filas.filter((f) => f.card_id && f.unidades > 0)
  if (!cartas.length) return showToast('A un álbum van cartas con alguna copia, no sellado.', 'info')
  let l
  try { l = await rpc('tienda_albumes_lista') } catch (e) { return showToast(motivo(e, 'No se han podido traer tus álbumes.'), 'error') }
  est.lista = l
  const c = abrirDialogo(`${cabDialogo(cartas.length === 1 ? 'Meter la carta en un álbum' : `Meter ${cartas.length} en un álbum`)}
    <form class="tal-form">
      <fieldset class="tal-campo"><legend>¿En cuál?</legend><div class="tal-cuales">${l.albumes.map((a, i) => `<label><input type="radio" name="album" value="${escapeHtml(a.id)}" ${i === 0 ? 'checked' : ''} /><span><i data-tapa="${escapeHtml(a.tapa)}"></i><b>${escapeHtml(a.nombre)}</b><small>${cartasTexto(a.cartas)}</small></span></label>`).join('')}
        <label><input type="radio" name="album" value="" ${l.albumes.length ? '' : 'checked'} /><span><i class="tal-nuevo-mas">${icons.plus(16)}</i><b>Un álbum nuevo</b></span></label></div></fieldset>
      <label class="tal-campo tal-nombre-nuevo"${l.albumes.length ? ' hidden' : ''}>Nombre<input name="nombre" maxlength="80" placeholder="Charizard, Todo a 5 €…" /></label>
      <label class="tal-campo">Orden<select name="orden">${ORDENES_ALBUM.map(([v, t]) => `<option value="${v}">${v === 'tocadas' ? 'Como salen en la lista' : t}</option>`).join('')}</select></label>
      <label class="tal-campo">Empiezan en<select name="nueva"><option value="0">Los huecos libres</option><option value="1">Una página nueva</option></select></label>
      <p class="tal-error" role="alert"></p><button type="submit" class="btn-primary">Meter ${cartas.length === 1 ? 'la carta' : `las ${cartas.length}`}</button>
    </form>`)
  const form = c.querySelector('form')
  form.addEventListener('change', () => { form.querySelector('.tal-nombre-nuevo').hidden = form.album.value !== '' })
  form.onsubmit = async (e) => {
    e.preventDefault()
    const falla = (t) => { form.querySelector('.tal-error').textContent = t }
    let album = form.album.value
    const boton = form.querySelector('[type="submit"]')
    if (!album) {
      if (!form.nombre.value.trim()) return falla('Ponle un nombre al álbum.')
      if (!(await cabeOtro())) return
    }
    boton.disabled = true
    try {
      if (!album) {
        const { data, error } = await supabase.from('tienda_albumes').insert({ tienda_id: perfil.id, nombre: form.nombre.value.trim() }).select('id').single()
        if (error) throw error
        album = data.id
      }
      await rpc('tienda_album_meter', { p_album: album, p_stock: ordenarPara(cartas, form.orden.value).map((f) => f.id), p_pagina_nueva: form.nueva.value === '1', p_posiciones: null })
      dialogo.close()
      showToast(cartas.length === 1 ? 'En su álbum.' : `${cartas.length} cartas en su álbum.`, 'success', { acciones: [{ texto: 'Verlo', alPulsar: () => document.dispatchEvent(new CustomEvent('pokedoc:tienda-album', { detail: album })) }] })
      alTerminar?.()
    } catch (x) {
      boton.disabled = false
      falla(motivo(x, 'No se han podido meter.'))
    }
  }
}

// ── Montar ──
let anchoPuesto = false
export async function montarAlbumes(caja, { perfil, album = null }) {
  const primera = est.caja !== caja
  est.caja = caja
  est.perfil = perfil
  await estilos()
  if (primera) enganchar(caja)
  if (!anchoPuesto) {
    anchoPuesto = true
    matchMedia('(min-width: 1000px)').addEventListener('change', () => { if (est.album) pintarAlbum() })
    // Una venta (o deshacerla) cambia los huecos: el álbum abierto se pone al día.
    document.addEventListener('pokedoc:tienda-vendida', () => { if (est.album) alDia() })
  }
  if (!(await pedirLista())) return
  if (album) await abrir(album)
  else { est.album = null; enLaDireccion(); pintarLista() }
}

function enganchar(caja) {
  caja.addEventListener('click', async (e) => {
    const t = (s) => e.target.closest(s)
    if (t('[data-tal-nuevo]')) return (await cabeOtro()) && nuevoAlbum()
    const sitio = t('[data-tal-sitio]')
    if (sitio) return (await cabeOtro()) && nuevoAlbum(sitio.dataset.talSitio)
    const ab = t('[data-tal-abrir]')
    if (ab) return abrir(ab.dataset.talAbrir)
    if (t('[data-tal-volver]')) return volverALista()
    if (t('[data-tal-meter]')) return abrirMeter()
    if (t('[data-tal-ordenar]')) return abrirOrdenar()
    if (t('[data-tal-qr]')) return abrirQr()
    if (t('[data-tal-ajustes]')) return abrirAjustes()
    if (t('[data-tal-pagina]')) {
      const paginas = paginasDe(est.album) + 1
      if (paginas > MAX_PAGINAS) return showToast(`Como mucho, ${MAX_PAGINAS} páginas.`, 'info')
      const { error } = await supabase.from('tienda_albumes').update({ paginas }).eq('id', est.album.id)
      if (error) return showToast('No se ha podido añadir la página.', 'error')
      est.album.paginas = paginas
      est.pagina = paginas - 1
      return pintarHojas()
    }
    if (t('[data-tal-cancelar]')) { est.moviendo = null; est.destino = null; est.panel?.pintar(); return pintarHojas() }
    const p = t('[data-tal-pasar]')
    if (p) return pasar(Number(p.dataset.talPasar))
    const hueco = t('[data-hueco]')
    if (hueco) return tocarHueco(Number(hueco.dataset.hueco))
  })
  // Arrastrar (PC): del stock a un hueco o de un hueco a otro. Pararse encima de una flecha pasa la página.
  let sobreFlecha = null
  caja.addEventListener('dragstart', (e) => {
    const h = e.target.closest?.('[data-hueco]')
    if (h) e.dataTransfer.setData('text/plain', `hueco:${h.dataset.hueco}`)
  })
  caja.addEventListener('dragover', (e) => {
    const h = e.target.closest?.('[data-hueco]')
    for (const x of caja.querySelectorAll('.tal-hueco.encima')) if (x !== h) x.classList.remove('encima')
    const flecha = e.target.closest?.('[data-tal-pasar]')
    if (!flecha) { clearTimeout(sobreFlecha); sobreFlecha = null }
    else if (!sobreFlecha) sobreFlecha = setTimeout(() => { sobreFlecha = null; pasar(Number(flecha.dataset.talPasar)) }, 600)
    if (!h && !flecha) return
    e.preventDefault()
    h?.classList.add('encima')
  })
  caja.addEventListener('drop', (e) => {
    const h = e.target.closest?.('[data-hueco]')
    for (const x of caja.querySelectorAll('.tal-hueco.encima')) x.classList.remove('encima')
    clearTimeout(sobreFlecha)
    sobreFlecha = null
    const [que, valor] = String(e.dataTransfer.getData('text/plain')).split(':')
    if (!h || !['stock', 'hueco'].includes(que)) return
    e.preventDefault()
    const pos = Number(h.dataset.hueco)
    if (que === 'hueco') mover(Number(valor), pos)
    else meter([valor], { posiciones: [pos] })
  })
}
