// Poner, mover, estirar, encuadrar y quitar las imágenes de un álbum (1762).
// `c` es lo que pasa albumes.js: { album, forma, paginas(), zona, uid, guardar(fondos, aviso?) }.
import { supabase } from '../supabase.js'
import { escapeHtml } from '../html.js'
import { icons } from '../icons.js'
import { showToast } from '../toast.js'
import { comprimirImagen, extensionDe } from '../imagen-comprimir.js'
import { urlDe, fotoHtml, encuadreCss, ponerHoja } from './album-imagenes.js'
import { CUBO, LARGO_TITULO, MAX_FOTOS, comoSeVe, conHoja, conImagen, encuadreMovido, formaDe, hojaDe, ocupadosDe, propuestas, sinRuta, tapadosPor } from './encaje.js'

const TOPE_ORIGINAL = 25 * 1024 * 1024
const hoja = (c, p) => hojaDe(c.album.fondos, p, c.forma.columnas, c.forma.filas)

// ── La ventana común ──
function ventana(html, clase = '') {
  const d = document.createElement('dialog')
  d.className = `mc-idd mc-foto-dlg ${clase}`
  d.innerHTML = `<div class="mc-idd-cuerpo">${html}</div>`
  document.body.append(d)
  d.addEventListener('click', (e) => { if (e.target === d || e.target.closest('[data-cerrar]')) d.close() })
  d.addEventListener('close', () => d.remove())
  d.showModal()
  return d
}

// ── El título de una página ──
export async function abrirTitulo(c, paginas) {
  await ponerHoja()
  const d = ventana(`<h2>${paginas.length > 1 ? 'Título de las páginas' : `Título de la página ${paginas[0] + 1}`}</h2>
    <form id="mcFotoTituloForm" class="mc-foto-titulos">${paginas.map((p) => `<label>${paginas.length > 1 ? `<span class="mc-idd-rot">Página ${p + 1}</span>` : ''}<input type="text" data-de="${p}" maxlength="${LARGO_TITULO}" value="${escapeHtml(hoja(c, p).titulo)}" placeholder="Mi primer viaje" aria-label="Título de la página ${p + 1}" autocomplete="off" /></label>`).join('')}</form>
    <p class="mc-idd-nota">Sale encima de las cartas y en la imagen al compartir la página. Vacío, se quita.</p>
    <div class="mc-idd-pie"><button type="button" class="btn-secondary" data-cerrar>Cancelar</button><button type="submit" form="mcFotoTituloForm" class="btn-primary">Guardar</button></div>`)
  d.querySelector('input').select()
  d.addEventListener('submit', (e) => {
    e.preventDefault()
    let fondos = c.album.fondos
    d.querySelectorAll('[data-de]').forEach((i) => { fondos = conHoja(fondos, i.dataset.de, { titulo: i.value.trim().slice(0, LARGO_TITULO) }) })
    c.guardar(fondos)
    d.close()
  })
}

// ── Añadir una imagen ──
async function misImagenes(uid) {
  const { data, error } = await supabase.storage.from(CUBO).list(uid, { limit: 100, sortBy: { column: 'created_at', order: 'desc' } })
  if (error) throw error
  return (data || []).filter((x) => x?.name && !x.name.startsWith('.')).map((x) => `${uid}/${x.name}`)
}
const medir = (src) => new Promise((ok, mal) => { const i = new Image(); i.onload = () => ok({ ancho: i.naturalWidth, alto: i.naturalHeight }); i.onerror = () => mal(new Error('Esa imagen no se puede leer: prueba con un JPG o un PNG.')); i.src = src })

export async function abrirAnadir(c, archivo = null) {
  await ponerHoja()
  let mias = []
  // `elegida`: { r } si ya estaba subida, { blob, tipo } si es nueva; con su `src`, ancho y alto.
  let elegida = null, entera = false, cual = 0
  let p = c.paginas()[0]
  const sueltas = []
  const d = ventana('', 'mc-foto-anadir')
  const cuerpo = d.firstElementChild
  d.addEventListener('close', () => sueltas.forEach((u) => URL.revokeObjectURL(u)))

  const opciones = (q) => propuestas(elegida.ancho / elegida.alto, c.forma.columnas, c.forma.filas, ocupadosDe(c.album.cartas, q, hoja(c, q).img, c.forma))

  function pintarElegir() {
    cuerpo.innerHTML = `<h2>Añadir una imagen</h2>
      <p class="mc-idd-nota">Ocupa varios bolsillos de la página, como un cuadro entre tus cartas.</p>
      <label class="mc-foto-zona">${icons.image(30)}<b>Elegir una imagen</b><span>JPG, PNG o WebP<span class="mc-foto-solo-pc">. También puedes arrastrarla aquí</span></span><input type="file" accept="image/*" /></label>
      <div data-mias></div>
      <p class="mc-idd-nota">Sube solo imágenes que puedas usar. ${c.album.is_public ? 'Este álbum es público: las ve quien lo abra.' : 'Este álbum es privado: solo lo abres tú.'}</p>
      <div class="mc-idd-pie"><button type="button" class="btn-secondary" data-cerrar>Cancelar</button></div>`
    pintarMias()
  }
  function pintarMias() {
    const caja = cuerpo.querySelector('[data-mias]')
    if (!caja || !mias.length) return void (caja && (caja.innerHTML = ''))
    caja.innerHTML = `<p class="mc-idd-rot">Tus imágenes · ${mias.length} de ${MAX_FOTOS}</p><div class="mc-foto-mias">${mias.map((r, i) => `<div class="mc-foto-mia"><button type="button" data-mia="${i}" aria-label="Usar tu imagen ${i + 1}"><img src="${escapeHtml(urlDe(r))}" alt="" loading="lazy" /></button><button type="button" data-borrar="${i}" aria-label="Borrar tu imagen ${i + 1}">${icons.trash(15)}</button></div>`).join('')}</div>`
  }
  function pintarForma() {
    const paginas = c.paginas()
    const L = opciones(p)
    cual = Math.min(cual, Math.max(0, L.length - 1))
    const o = L[cual]
    const { columnas, filas, porPagina } = c.forma
    const ocupados = ocupadosDe(c.album.cartas, p, hoja(c, p).img, c.forma)
    const mini = (x) => Array.from({ length: porPagina }, (_, k) => `<i class="${x && k % columnas < x.c && Math.floor(k / columnas) < x.f ? 'si' : ''}"></i>`).join('')
    cuerpo.innerHTML = `<h2>¿Cuántos huecos ocupa?</h2>
      ${paginas.length > 1 ? `<div class="mc-idioma-chips" role="radiogroup" aria-label="Página">${paginas.map((q) => `<button type="button" class="mc-idioma-chip${q === p ? ' activo' : ''}" role="radio" aria-checked="${q === p}" data-pag="${q}">Página ${q + 1}</button>`).join('')}</div>` : ''}
      <div class="mc-foto-mini" style="--cols:${columnas}" aria-hidden="true">${Array.from({ length: porPagina }, (_, k) => `<i class="${ocupados.has(k) ? 'con' : ''}"></i>`).join('')}${o ? fotoHtml({ r: 'x', x: o.x, y: o.y, c: o.c, f: o.f, px: 50, py: 50, z: 1, e: entera }, { p: 0, k: 0 }) : ''}</div>
      ${o ? `<p class="mc-idd-nota">Tu imagen es ${formaDe(elegida.ancho / elegida.alto)}. Luego la puedes mover, estirar y encuadrar.</p>
      <div class="mc-idioma-chips" role="radiogroup" aria-label="Cómo se ve"><button type="button" class="mc-idioma-chip${entera ? '' : ' activo'}" role="radio" aria-checked="${!entera}" data-entera="no">Llenar los huecos</button><button type="button" class="mc-idioma-chip${entera ? ' activo' : ''}" role="radio" aria-checked="${entera}" data-entera="si">Que se vea entera</button></div>
      <div class="mc-foto-formas" role="radiogroup" aria-label="Cuántos huecos ocupa">${L.map((x, i) => `<button type="button" class="mc-foto-forma" role="radio" aria-checked="${i === cual}" data-forma="${i}"><span style="--cols:${columnas}" aria-hidden="true">${mini(x)}</span><span><b>${x.n} ${x.n === 1 ? 'hueco' : `huecos · ${x.c} × ${x.f}`}</b><small>${entera ? 'Entera, con los bordes difuminados' : comoSeVe(x.ve)}</small></span>${i === 0 && !entera ? '<em>La mejor</em>' : ''}</button>`).join('')}</div>`
    : `<p class="mc-idd-nota">En la página ${p + 1} no queda ningún hueco${paginas.length > 1 ? ': prueba con la otra' : '. Ve a una con sitio o quita alguna carta'}.</p>`}
      <div class="mc-idd-pie"><button type="button" class="btn-secondary" data-atras>Atrás</button><button type="button" class="btn-primary" data-colocar${o ? '' : ' disabled'}>Colocarla</button></div>`
    cuerpo.querySelectorAll('.mc-foto-mini .mc-foto img').forEach((i) => { i.onerror = null; i.closest('.mc-foto').classList.remove('mc-foto-rota'); i.src = elegida.src })
  }

  async function usarArchivo(file) {
    if (!file) return
    try {
      if (!file.type.startsWith('image/')) throw new Error('Eso no es una imagen.')
      if (file.size > TOPE_ORIGINAL) throw new Error('Esa imagen pesa demasiado: hasta 25 MB.')
      if (mias.length >= MAX_FOTOS) throw new Error(`Ya tienes ${MAX_FOTOS} imágenes: borra alguna para subir otra.`)
      const { blob, tipo, ancho, alto } = await comprimirImagen(file, { ladoMax: 2000 })
      if (!ancho || !/^image\/(jpeg|png|webp)$/.test(tipo)) throw new Error('Esa imagen no se puede leer: prueba con un JPG o un PNG.')
      const src = URL.createObjectURL(blob)
      sueltas.push(src)
      empezarCon({ blob, tipo, src, ancho, alto })
    } catch (err) { showToast(err.message, 'error') }
  }
  function empezarCon(x) {
    elegida = x
    cual = 0
    entera = false
    // La página donde mejor queda, de las que se ven.
    p = c.paginas().map((q) => ({ q, o: opciones(q)[0] })).filter((y) => y.o).sort((a, b) => b.o.ve * b.o.n - a.o.ve * a.o.n)[0]?.q ?? c.paginas()[0]
    if (d.isConnected) pintarForma()
  }
  async function colocar(boton) {
    const o = opciones(p)[cual]
    if (!o) return
    boton.disabled = true
    boton.textContent = elegida.r ? 'Colocando…' : 'Subiendo…'
    try {
      let r = elegida.r
      if (!r) {
        r = `${c.uid}/${crypto.randomUUID()}.${extensionDe(elegida.tipo)}`
        const { error } = await supabase.storage.from(CUBO).upload(r, elegida.blob, { contentType: elegida.tipo, cacheControl: '31536000' })
        if (error) throw new Error(/row-level|policy|Unauthorized/i.test(error.message || '') ? `No se ha podido subir: el máximo son ${MAX_FOTOS} imágenes por persona.` : 'No se ha podido subir. Prueba otra vez.')
        elegida = { ...elegida, r }
      }
      const k = hoja(c, p).img.length
      c.guardar(conImagen({ ...c.album.fondos, [p]: { ...(c.album.fondos?.[p] || {}), img: hoja(c, p).img } }, p, null, { r, x: o.x, y: o.y, c: o.c, f: o.f, px: 50, py: 50, z: 1, ...(entera ? { e: true } : {}) }))
      d.close()
      seleccionar(c, p, k)
    } catch (err) {
      showToast(err.message, 'error')
      boton.disabled = false
      boton.textContent = 'Colocarla'
    }
  }
  async function borrar(b) {
    if (!b.classList.contains('seguro')) {
      b.classList.add('seguro')
      b.textContent = '¿Borrar?'
      return
    }
    const r = mias[Number(b.dataset.borrar)]
    b.disabled = true
    try {
      const { error } = await supabase.rpc('album_foto_quitar', { p_ruta: r })
      if (error) throw error
      await supabase.storage.from(CUBO).remove([r])
      mias = mias.filter((x) => x !== r)
      c.guardar(sinRuta(c.album.fondos, r))
      pintarMias()
    } catch { b.disabled = false; showToast('No se ha podido borrar. Prueba otra vez.', 'error') }
  }

  d.addEventListener('change', (e) => { if (e.target.type === 'file') void usarArchivo(e.target.files?.[0]) })
  for (const t of ['dragover', 'dragleave', 'drop']) d.addEventListener(t, (e) => {
    const z = d.querySelector('.mc-foto-zona')
    e.preventDefault()
    z?.classList.toggle('encima', t === 'dragover')
    if (t === 'drop') void usarArchivo(e.dataTransfer?.files?.[0])
  })
  d.addEventListener('click', async (e) => {
    const b = e.target.closest('button')
    if (!b) return
    if (b.dataset.borrar) return void borrar(b)
    if (b.dataset.mia) {
      const r = mias[Number(b.dataset.mia)]
      try { empezarCon({ r, src: urlDe(r), ...(await medir(urlDe(r))) }) } catch (err) { showToast(err.message, 'error') }
      return
    }
    if (b.dataset.pag) { p = Number(b.dataset.pag); cual = 0; return pintarForma() }
    if (b.dataset.entera) { entera = b.dataset.entera === 'si'; return pintarForma() }
    if (b.dataset.forma) { cual = Number(b.dataset.forma); return pintarForma() }
    if ('atras' in b.dataset) return pintarElegir()
    if ('colocar' in b.dataset) return void colocar(b)
  })
  pintarElegir()
  if (archivo) void usarArchivo(archivo)
  try { mias = await misImagenes(c.uid); if (!elegida) pintarMias() } catch { /* sin la lista se puede subir igual */ }
}

// ── La imagen elegida en la página ──
let sel = null // { c, p, k, modo }
let barra = null
const el = () => sel?.c.zona.querySelector(`[data-foto="${sel.p}:${sel.k}"]`)
const laMia = () => hoja(sel.c, sel.p).img[sel.k]
export const hayElegida = () => Boolean(sel)

export function seleccionar(c, p, k) {
  sel = { c, p, k, modo: 'mover' }
  trasPintar()
}
export function soltar() {
  if (!sel) return
  el()?.classList.remove('puesta', 'encuadrando')
  el()?.querySelectorAll('[data-esq]').forEach((x) => x.remove())
  sel = null
  barra?.remove()
  barra = null
  document.documentElement.classList.remove('mc-seleccionando')
}
// El archivador se repinta entero a cada cambio: se le vuelve a poner lo de «elegida».
export function trasPintar() {
  if (!sel) return
  const f = el()
  if (!f) return soltar()
  sel.c.zona.querySelectorAll('.mc-foto.puesta').forEach((x) => { if (x !== f) { x.classList.remove('puesta', 'encuadrando'); x.querySelectorAll('[data-esq]').forEach((y) => y.remove()) } })
  f.classList.add('puesta')
  f.classList.toggle('encuadrando', sel.modo === 'encuadrar')
  if (!f.querySelector('[data-esq]')) f.insertAdjacentHTML('beforeend', ['no', 'ne', 'so', 'se'].map((q) => `<span data-esq="${q}"></span>`).join(''))
  pintarBarra()
}
function pintarBarra() {
  if (!barra) {
    barra = document.createElement('div')
    barra.className = 'mc-foto-barra'
    barra.setAttribute('role', 'toolbar')
    barra.setAttribute('aria-label', 'La imagen elegida')
    barra.addEventListener('click', (e) => { const b = e.target.closest('[data-foto-hacer]'); if (b) hacer(b.dataset.fotoHacer) })
    barra.addEventListener('input', (e) => { if (e.target.type === 'range') encuadrar({ z: Number(e.target.value) }) })
    barra.addEventListener('change', (e) => { if (e.target.type === 'range') guardarEncuadre() })
    document.body.append(barra)
    // Como al seleccionar cartas: las barras de abajo se apartan para dejarle el sitio.
    document.documentElement.classList.add('mc-seleccionando')
  }
  const i = laMia()
  const modo = `${sel.modo}${i.e}`
  if (barra.dataset.modo === modo) return
  barra.dataset.modo = modo
  barra.innerHTML = sel.modo === 'encuadrar'
    ? `<label>Acercar<input type="range" min="1" max="4" step="0.05" value="${i.z}" /></label><button type="button" data-foto-hacer="listo">${icons.check(16)}Listo</button>`
    : `${i.e ? '' : `<button type="button" data-foto-hacer="encuadrar">${icons.image(16)}Encuadrar</button>`}<button type="button" data-foto-hacer="entera">${i.e ? 'Llenar' : 'Entera'}</button><button type="button" data-foto-hacer="quitar">${icons.trash(16)}Quitar</button><button type="button" data-foto-hacer="listo">${icons.check(16)}Listo</button>`
}
function hacer(que) {
  const { c, p, k } = sel
  if (que === 'listo') {
    if (sel.modo !== 'encuadrar') return soltar()
    sel.modo = 'mover'
    return trasPintar()
  }
  if (que === 'encuadrar') { sel.modo = 'encuadrar'; return trasPintar() }
  if (que === 'entera') return c.guardar(conImagen(c.album.fondos, p, k, { e: !laMia().e }))
  if (que === 'quitar') {
    const antes = c.album.fondos
    soltar()
    c.guardar(conImagen(antes, p, k, null), { texto: 'Imagen quitada de la página.', deshacer: antes })
  }
}
const cambiar = (cambios) => sel.c.guardar(conImagen(sel.c.album.fondos, sel.p, sel.k, cambios))

// ── Encuadrar ──
let encuadre = null
function encuadrar(cambios) {
  encuadre = { ...(encuadre || laMia()), ...cambios }
  const img = el()?.querySelector('.mc-foto-img')
  if (img) img.style.cssText = encuadreCss(encuadre)
}
function guardarEncuadre() {
  if (!encuadre) return
  const { px, py, z } = encuadre
  encuadre = null
  cambiar({ px: Math.round(px * 10) / 10, py: Math.round(py * 10) / 10, z: Math.round(z * 100) / 100 })
}

// ── Mover y estirar ──
// Las cajas de los bolsillos de una hoja: de ahí sale a qué hueco cae.
function rejillaEnPantalla(h, { columnas }) {
  const B = [...h.querySelectorAll('.mc-bolsillo')].map((b) => b.getBoundingClientRect())
  return { x0: B[0].left, y0: B[0].top, w: B[0].width, h: B[0].height, px: columnas > 1 ? B[1].left - B[0].left : B[0].width, py: B[columnas] ? B[columnas].top - B[0].top : B[0].height }
}
const entre = (v, a, b) => Math.min(b, Math.max(a, v))
function cabe(z, p, k) {
  const { columnas } = sel.c.forma
  const s = tapadosPor(hoja(sel.c, p).img, columnas, k)
  for (let j = 0; j < z.f; j++) for (let i = 0; i < z.c; i++) if (s.has((z.y + j) * columnas + z.x + i)) return false
  return true
}
const ponerZona = (f, z, fila0) => { f.style.gridArea = `${z.y + fila0}/${z.x + 1}/span ${z.f}/span ${z.c}`; f.style.setProperty('--c', z.c); f.style.setProperty('--f', z.f) }

let gesto = null
function abajo(e) {
  const f = e.target.closest?.('.mc-foto.puesta')
  if (!f || e.button > 0) return
  e.preventDefault()
  e.stopPropagation()
  const i = laMia()
  const h = f.closest('.mc-hoja')
  const r = f.getBoundingClientRect()
  const img = f.querySelector('.mc-foto-img')
  if (gesto && sel.modo === 'encuadrar') { // el segundo dedo: acercar
    gesto.otro = { id: e.pointerId, x: e.clientX, y: e.clientY }
    gesto.dist = Math.hypot(gesto.x - e.clientX, gesto.y - e.clientY)
    gesto.z0 = (encuadre || i).z
    return
  }
  gesto = { id: e.pointerId, x: e.clientX, y: e.clientY, f, i, h, r, img, esq: e.target.closest('[data-esq]')?.dataset.esq || null, fila0: h.querySelector('.mc-hoja-titulo') ? 2 : 1, rej: rejillaEnPantalla(h, sel.c.forma), zona: null, p: sel.p }
  try { f.setPointerCapture(e.pointerId) } catch { /* un puntero que ya no está */ }
}
function mueve(e) {
  if (!gesto) return
  if (gesto.otro?.id === e.pointerId) {
    gesto.otro = { ...gesto.otro, x: e.clientX, y: e.clientY }
    if (gesto.dist > 0) encuadrar({ z: entre(gesto.z0 * (Math.hypot(gesto.x - e.clientX, gesto.y - e.clientY) / gesto.dist), 1, 4) })
    const s = barra?.querySelector('input[type="range"]'); if (s) s.value = String(encuadre.z)
    return
  }
  if (e.pointerId !== gesto.id) return
  const { columnas, filas } = sel.c.forma
  const dx = e.clientX - gesto.x, dy = e.clientY - gesto.y
  if (sel.modo === 'encuadrar') {
    const base = encuadre || gesto.i
    encuadrar(encuadreMovido(gesto.img.naturalWidth || 1, gesto.img.naturalHeight || 1, gesto.r.width, gesto.r.height, base, dx, dy))
    gesto.x = e.clientX
    gesto.y = e.clientY
    return
  }
  if (!gesto.zona && Math.hypot(dx, dy) < 6) return
  const { i, rej } = gesto
  let z, p = sel.p
  if (gesto.esq) {
    const cx = Math.round(dx / rej.px), cy = Math.round(dy / rej.py)
    let x1 = i.x, y1 = i.y, x2 = i.x + i.c, y2 = i.y + i.f
    if (gesto.esq.endsWith('e')) x2 = entre(x2 + cx, x1 + 1, columnas); else x1 = entre(x1 + cx, 0, x2 - 1)
    if (gesto.esq.startsWith('s')) y2 = entre(y2 + cy, y1 + 1, filas); else y1 = entre(y1 + cy, 0, y2 - 1)
    z = { x: x1, y: y1, c: x2 - x1, f: y2 - y1 }
    ponerZona(gesto.f, z, gesto.fila0)
  } else {
    gesto.f.classList.add('moviendo')
    gesto.f.style.transform = `translate(${dx}px, ${dy}px)`
    // En el PC se ven dos páginas: se puede llevar a la otra.
    const centro = gesto.r.left + gesto.r.width / 2 + dx
    const h = [...sel.c.zona.querySelectorAll('.mc-hoja[data-pagina]')].find((q) => { const r = q.getBoundingClientRect(); return centro >= r.left && centro <= r.right }) || gesto.h
    p = Number(h.dataset.pagina)
    const o = h === gesto.h ? rej : rejillaEnPantalla(h, sel.c.forma)
    z = { c: i.c, f: i.f, x: entre(Math.round((gesto.r.left + dx - o.x0) / o.px), 0, columnas - i.c), y: entre(Math.round((gesto.r.top + dy - o.y0) / o.py), 0, filas - i.f) }
  }
  gesto.zona = z
  gesto.p = p
  gesto.f.classList.toggle('no-cabe', !cabe(z, p, p === sel.p ? sel.k : -1))
}
function arriba(e) {
  if (!gesto) return
  if (gesto.otro?.id === e.pointerId) { gesto.otro = null; return }
  if (e.pointerId !== gesto.id) return
  const g = gesto
  gesto = null
  tragar = Boolean(g.zona) || sel.modo === 'encuadrar'
  if (tragar) setTimeout(() => { tragar = false }, 0)
  if (sel.modo === 'encuadrar') return guardarEncuadre()
  g.f.classList.remove('moviendo', 'no-cabe')
  g.f.style.transform = ''
  if (!g.zona || e.type === 'pointercancel') return ponerZona(g.f, g.i, g.fila0)
  const { c, p, k } = sel
  if (!cabe(g.zona, g.p, g.p === p ? k : -1)) {
    ponerZona(g.f, g.i, g.fila0)
    return showToast('Ahí ya hay otra imagen.', 'info')
  }
  if (g.p === p) return cambiar(g.zona)
  const sin = conImagen(c.album.fondos, p, k, null)
  sel.p = g.p
  sel.k = hoja(c, g.p).img.length
  c.guardar(conImagen(sin, g.p, null, { ...c.album.fondos[p].img[k], ...g.zona }))
}
let tragar = false
export const acabaDeMover = () => tragar

// Con el teclado: flechas mueven, Mayús + flechas estiran, Supr quita, Esc suelta.
function tecla(e) {
  if (!sel || e.target.closest?.('input, textarea, select, dialog') || document.querySelector('dialog:modal')) return
  const paso = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[e.key]
  if (!paso && !['Delete', 'Escape'].includes(e.key)) return
  e.preventDefault()
  e.stopPropagation()
  if (e.key === 'Escape') return hacer('listo')
  if (e.key === 'Delete') return hacer('quitar')
  const { columnas, filas } = sel.c.forma
  const i = laMia()
  if (sel.modo === 'encuadrar') return cambiar({ px: entre(i.px + paso[0] * 5, 0, 100), py: entre(i.py + paso[1] * 5, 0, 100) })
  const z = e.shiftKey ? { ...i, c: entre(i.c + paso[0], 1, columnas - i.x), f: entre(i.f + paso[1], 1, filas - i.y) } : { ...i, x: entre(i.x + paso[0], 0, columnas - i.c), y: entre(i.y + paso[1], 0, filas - i.f) }
  if (cabe(z, sel.p, sel.k)) cambiar({ x: z.x, y: z.y, c: z.c, f: z.f })
}

// Tocar fuera la suelta.
function fuera(e) {
  if (!sel || e.target.closest?.('.mc-foto.puesta, .mc-foto-barra, dialog, .toast, .toast-container')) return
  soltar()
}
let puesto = false
export function enganchar(zona) {
  if (puesto) return
  puesto = true
  zona.addEventListener('pointerdown', abajo, true)
  zona.addEventListener('pointermove', mueve, true)
  zona.addEventListener('pointerup', arriba, true)
  zona.addEventListener('pointercancel', arriba, true)
  zona.addEventListener('wheel', (e) => {
    if (sel?.modo !== 'encuadrar' || !e.target.closest('.mc-foto.puesta')) return
    e.preventDefault()
    encuadrar({ z: entre((encuadre || laMia()).z * (e.deltaY < 0 ? 1.08 : 0.93), 1, 4) })
    const s = barra?.querySelector('input[type="range"]'); if (s) s.value = String(encuadre.z)
    clearTimeout(rueda)
    rueda = setTimeout(guardarEncuadre, 350)
  }, { passive: false })
  document.addEventListener('keydown', tecla, true)
  document.addEventListener('pointerdown', fuera)
}
let rueda = 0
