// UNA FICHA SENCILLA (1639 y, desde la 1653, PINGU: «simplificar la ficha, más visual y sin
// tanto texto ni tanto scroll»). La carta sobre su color, el nombre, el precio en el centro y
// abajo lo que se hace con ella. Los ataques, los datos, las otras versiones y dónde se habla de
// ella van plegados en «Más información», y no se piden hasta que se abre.
// Se MUDAN los botones de la página, no se copian: lo que hacen sigue en js/mi-coleccion.js.
import { escapeHtml } from './html.js'
import { icons, icon } from './icons.js'
import { vigilar, poner } from './app-vistas.js'

export function montarFicha(win) {
  const doc = win.document
  const hoja = doc.getElementById('mcEditor')
  if (hoja) montarHoja(win, hoja)
  const main = doc.getElementById('contenido')
  if (main && doc.getElementById('cartaNucleo')) montarPagina(win, main)
}

const BAJAR = icon('<polyline points="6 9 12 15 18 9"></polyline>', 20)

// LO QUE SE HACE CON ELLA (1648): cuatro iconos en una fila en vez de cuatro enlaces en
// columna. Cada uno pulsa el botón de siempre, que sigue en la página sin verse.
const ACCIONES = [
  ['aviso', 'bell', 'Avísame', '#cmAviso, #mcEdAviso'],
  ['album', 'cards', 'Al álbum', '#cmAlbumes .eta-anadir, #mcEdAlbumes .eta-anadir'],
  ['comparar', 'layers', 'Comparar', '#cmComparar'],
  ['suyas', 'search', 'Sus cartas', '.carta-mercado-ir'],
]
function montarAcciones(win, zona, colocar) {
  const doc = win.document
  const fila = doc.createElement('div')
  fila.className = 'app-carta-acciones'
  for (const [id, icono, texto] of ACCIONES) {
    const b = doc.createElement('button')
    b.type = 'button'
    b.dataset.que = id
    b.hidden = true
    b.innerHTML = `<i aria-hidden="true">${icons[icono](22)}</i><span>${texto}</span>`
    fila.append(b)
  }
  const suyo = (id) => zona.querySelector(ACCIONES.find(([x]) => x === id)[3])
  fila.addEventListener('click', (e) => { const b = e.target.closest('[data-que]'); if (b) suyo(b.dataset.que)?.click() })
  const mirar = () => {
    if (!fila.isConnected) colocar(fila)
    for (const [id, , , sel] of ACCIONES) {
      const o = zona.querySelector(sel)
      const b = fila.querySelector(`[data-que="${id}"]`)
      const hay = Boolean(o) && !o.closest('.hidden, [hidden]')
      if (b.hidden === hay) b.hidden = !hay
      if (o) poner(o, 'app-mudado', true)
      if (id !== 'aviso' || !o) continue
      // Con el aviso puesto, lo dice: su texto cambia («Te aviso…»).
      const puesto = !/^Avísame/.test(o.textContent.trim())
      if (b.getAttribute('aria-pressed') !== String(puesto)) { b.setAttribute('aria-pressed', String(puesto)); b.querySelector('span').textContent = puesto ? 'Te aviso' : 'Avísame' }
    }
    const albumes = zona.querySelector('#cmAlbumes, #mcEdAlbumes')
    if (albumes) poner(albumes, 'app-sin-albumes', !albumes.querySelector('.eta-fila > :not(.eta-anadir)'))
  }
  vigilar(win, zona, mirar, { childList: true, subtree: true, characterData: true, attributes: true, attributeFilter: ['class', 'hidden'] })
}

// Lo que se reconoce sin leer (1653): su rareza, su energía y quién la dibujó, con su icono.
// Sale de la tabla de atributos, que ya los trae puestos.
const DATOS = /^(Rareza|Tipo de energía|Tipo|Ilustrador|Ilustración)$/
export function datosALaVista(filas) {
  return filas.filter((f) => DATOS.test(f.rotulo) && f.valor).map(({ rotulo, icono, valor }) => ({ rotulo, icono, valor }))
}
function pintarDatos(caja, filas) {
  const html = datosALaVista(filas).map((f) => `<span title="${escapeHtml(f.rotulo)}"><i aria-hidden="true">${f.icono}</i>${escapeHtml(f.valor)}</span>`).join('')
  if (caja.dataset.html !== html) { caja.dataset.html = html; caja.innerHTML = html }
}

// En /carta, sin pestañas: js/carta-movil.js pone 'resumen' y esconde lo demás.
function montarPagina(win, main) {
  // Lo de más, plegado: los apartados siguen en su sitio y el botón los enseña.
  const doc = win.document
  const b = doc.createElement('button')
  b.type = 'button'
  b.className = 'app-ficha-mas-boton'
  b.innerHTML = `<span>Más información</span>${BAJAR}`
  const poner1 = (si) => { b.setAttribute('aria-expanded', String(si)); poner(doc.documentElement, 'app-carta-entera', si) }
  poner1(false)
  b.addEventListener('click', () => { poner1(b.getAttribute('aria-expanded') !== 'true'); if (b.getAttribute('aria-expanded') === 'true') win.requestAnimationFrame(() => b.scrollIntoView({ block: 'start', behavior: 'smooth' })) })
  const colocarMas = () => { if (!b.isConnected) main.querySelector('.carta-datos')?.before(b) }
  vigilar(win, main, colocarMas, { childList: true, subtree: true })
  const quitar = () => { if (main.dataset.pestana && main.dataset.pestana !== 'todo') main.dataset.pestana = 'todo' }
  new win.MutationObserver(quitar).observe(main, { attributes: true, attributeFilter: ['data-pestana'] })
  quitar()
  montarAcciones(win, main, (fila) => main.querySelector('#cmPrecios')?.after(fila))
}

function montarHoja(win, hoja) {
  const doc = win.document
  const $ = (id) => doc.getElementById(id)
  const completa = $('mcEdFicha')
  const pie = doc.createElement('div')
  pie.className = 'app-ficha-pie'
  for (const id of ['mcEdAcciones', 'mcEdQuiero', 'mcEdDoy']) if ($(id)) pie.append($(id))
  $('mcEditorForm')?.append(pie)

  montarAcciones(win, hoja, (fila) => $('mcEdPrecioBloque')?.after(fila))
  // Tu copia se edita tocando (1650).
  import('./app-tocar.js').then((m) => m.montarCopia(win, hoja)).catch(() => {})

  const datos1 = doc.createElement('p')
  datos1.className = 'app-ficha-datos'
  $('mcEdSet')?.after(datos1)
  const tabla = $('mcEdTabla')
  if (tabla) vigilar(win, tabla, () => pintarDatos(datos1, [...tabla.querySelectorAll('.mc-atrib')].map((f) => ({ rotulo: f.querySelector('small')?.textContent.trim() || '', icono: f.querySelector('.mc-fila-ico')?.innerHTML || '', valor: f.querySelector('b')?.textContent.trim() || '' }))))

  const plegado = doc.createElement('details')
  plegado.className = 'app-ficha-plegado'
  plegado.innerHTML = `<summary>Más información${BAJAR}</summary>`
  const mas = doc.createElement('div')
  mas.className = 'app-ficha-mas'
  plegado.append(...[tabla?.closest('section'), mas].filter(Boolean))
  completa?.before(plegado)
  plegado.addEventListener('toggle', () => { if (!plegado.open) return; probar(); win.requestAnimationFrame(() => plegado.scrollIntoView({ block: 'start', behavior: 'smooth' })) })
  let de = ''
  const pintar = async () => {
    const ruta = completa?.getAttribute('href') || ''
    if (!plegado.open || !hoja.open || completa.hidden || ruta === de || !ruta.startsWith('/')) return
    de = ruta
    mas.replaceChildren()
    const [{ pedirCarta, cartaDeDireccion }, { nucleoDeCarta }, { legalidadDeCarta }, otras, { faltanNombres }] = await Promise.all([import('./ficha-rapida.js'), import('./carta-nucleo.js'), import('./carta-legalidad.js'), import('./carta-otras.js'), import('./carta-detalle.js'), import('./hoja.js').then((m) => m.hojaInyectada('css/carta.css'))])
    const cual = cartaDeDireccion(new URL(ruta, win.location.origin))
    let c = cual && await pedirCarta(cual)
    if (!c || de !== ruta) return
    if (!c.detalle_at) c = await otras.conDetalleDeTCGdex(c)
    if (faltanNombres(c)) c = await otras.conNombresDeTCGdex(c)
    const ley = await legalidadDeCarta(c).catch(() => null)
    if (de !== ruta) return
    // De lo de /carta, lo que la hoja no tiene: los atributos ya los lleva.
    const t = doc.createElement('template')
    t.innerHTML = nucleoDeCarta(c, c.tcg_sets || null, null, ley)
    const datos = t.content.querySelector('.carta-datos')
    datos?.querySelector('.carta-ficha')?.remove()
    if (datos?.children.length) mas.append(datos)
    const bloque = (titulo, clase, html) => html && mas.insertAdjacentHTML('beforeend', `<section class="${clase}"><h3>${escapeHtml(titulo)}</h3>${html}</section>`)
    const [versiones, menciones] = await Promise.all([otras.versionesHtml(c).catch(() => ''), otras.mencionesHtml(c).catch(() => '')])
    if (de !== ruta) return
    bloque('Otras versiones', 'app-ficha-versiones', versiones && `<div class="carta-versiones">${versiones}</div>`)
    bloque('Dónde se habla de ella', 'app-ficha-menciones', menciones && `<ul class="carta-menciones">${menciones}</ul>`)
    if (versiones) import('./marcas-carta.js').then((m) => m.marcarCartas(mas)).catch(() => {})
  }
  const probar = () => { pintar().catch(() => { de = '' }) }
  // Otra carta empieza plegada: lo que se lee de una no es lo que se busca en la siguiente.
  const ob = new win.MutationObserver(() => { if (plegado.open && (completa.getAttribute('href') || '') !== de) plegado.open = false; else probar() })
  if (completa) ob.observe(completa, { attributes: true, attributeFilter: ['href', 'hidden'] })
  ob.observe(hoja, { attributes: true, attributeFilter: ['open'] })
}
