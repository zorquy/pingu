// UN TEMA NUEVO, EN BLANCO (tanda 1655, solo en la app). En la web el formulario sale encima
// de la lista, con su barra de veinte botones. Aquí es una hoja a pantalla completa: arriba en
// qué foro va y su etiqueta, el título en grande, el texto, y abajo lo que se le puede poner.
// El formulario es el de js/foro.js con sus ids: se muda de sitio y sus botones se PULSAN.
import { supabase } from './supabase.js'
import { icons } from './icons.js'
import { vigilar } from './app-vistas.js'
import { urlForo } from './foro-comun.js'

const PLAY = (t) => `<svg width="${t}" height="${t}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="2" y="5" width="20" height="14" rx="4"/><path d="m10 9 5 3-5 3z"/></svg>`
const LLEVAR = 'pd-tema-llevar' // lo escrito, al cambiar de foro
// Donde puede escribir quien lo abre.
export const forosParaEscribir = (foros, equipo = false) => (foros || []).filter((f) => !f.is_hidden && !f.is_locked && (!f.post_policy || f.post_policy === 'todos' || equipo))

export function montarTemaNuevo(win) {
  const doc = win.document
  const hueco = doc.getElementById('formularioTema')
  if (!hueco) return
  doc.body.append(hueco)
  let vestido = null
  vigilar(win, hueco, () => {
    const form = doc.getElementById('temaForm')
    doc.documentElement.classList.toggle('app-tema-nuevo', Boolean(form))
    if (form && form !== vestido) { vestido = form; vestir(win, form) }
    if (!form && vestido) { vestido = null; if (/[?&]nuevo=1/.test(win.location.search)) win.history.back() }
  }, { childList: true })
}

function vestir(win, form) {
  const doc = win.document
  const $ = (id) => doc.getElementById(id)
  form.classList.add('app-tn')
  for (const [k, v] of [['role', 'dialog'], ['aria-modal', 'true'], ['aria-label', 'Tema nuevo']]) form.setAttribute(k, v)
  const titulo = $('temaTitulo')
  const cuerpo = $('temaCuerpo')

  // ── Arriba: cerrar, y «Publicar» siempre a mano ──
  const cab = doc.createElement('header')
  cab.className = 'app-tn-cab'
  cab.innerHTML = `<button type="button" class="app-tn-cerrar" aria-label="Cerrar. Lo escrito se guarda">${icons.x(24)}</button><button type="submit" class="app-tn-publicar">Publicar</button>`
  cab.firstElementChild.addEventListener('click', () => $('btnCancelarTema').click())
  // El de la página se apaga mientras envía: este, con él.
  const publicar = cab.lastElementChild
  vigilar(win, $('btnPublicarTema'), () => { publicar.disabled = $('btnPublicarTema').disabled }, { attributes: true, attributeFilter: ['disabled'] })

  // ── En qué foro y con qué etiqueta ──
  const donde = doc.createElement('div')
  donde.className = 'app-tn-donde'
  const sala = doc.createElement('select')
  sala.setAttribute('aria-label', 'En qué foro')
  const aqui = decodeURIComponent(win.location.pathname.split('/')[2] || '')
  const nombre = (doc.getElementById('foroTitulo')?.textContent || 'Este foro').trim()
  sala.append(new win.Option(nombre, aqui, true, true))
  const etiqueta = $('temaEtiqueta')
  etiqueta.options[0].textContent = 'Etiqueta'
  const vestirEtiqueta = () => etiqueta.classList.toggle('puesta', Boolean(etiqueta.value))
  etiqueta.addEventListener('change', vestirEtiqueta)
  donde.append(sala, etiqueta)
  void supabase.from('forum_boards_resumen').select('*').order('position').then(({ data }) => {
    const foros = forosParaEscribir(data)
    if (foros.length < 2) return
    sala.replaceChildren(...foros.map((f) => new win.Option(f.name, f.slug, false, f.slug === aqui)))
    if (!foros.some((f) => f.slug === aqui)) sala.prepend(new win.Option(nombre, aqui, true, true))
  })
  sala.addEventListener('change', () => {
    try { win.sessionStorage.setItem(LLEVAR, JSON.stringify({ titulo: titulo.value, html: cuerpo.innerHTML, etiqueta: etiqueta.value })) } catch { /* sin sitio: se queda en su borrador */ }
    win.location.replace(`${urlForo(sala.value)}?nuevo=1`)
  })

  // ── El título ── En varias líneas: el campo de la página es de una y cortaba los largos.
  const grande = doc.createElement('textarea')
  grande.className = 'app-tn-titulo'
  grande.rows = 1
  grande.maxLength = titulo.maxLength
  grande.placeholder = 'Título'
  grande.setAttribute('aria-label', 'Título')
  const medir = () => { grande.style.height = 'auto'; grande.style.height = `${grande.scrollHeight}px` }
  const alTitulo = () => { titulo.value = grande.value; titulo.dispatchEvent(new win.Event('input', { bubbles: true })) }
  grande.addEventListener('input', () => { if (/\n/.test(grande.value)) grande.value = grande.value.replace(/\n+/g, ' '); alTitulo(); medir() })
  grande.addEventListener('keydown', (e) => { if (e.key === 'Enter') { e.preventDefault(); cuerpo.focus() } })

  // ── Abajo, lo que se le pone ── «Aa» saca la barra entera.
  const barra = doc.createElement('div')
  barra.className = 'app-tn-barra'
  barra.setAttribute('role', 'toolbar')
  barra.setAttribute('aria-label', 'Añadir al tema')
  const B = [['image', 'Foto', '[data-action="image"]'], ['cards', 'Carta', '[data-action="cards"]'], [PLAY, 'Vídeo', '[data-action="video"]'], ['barChart', 'Encuesta', '#encuestaActivar'], ['', 'Formato', '']]
  barra.innerHTML = B.map(([i, n], k) => `<button type="button" data-k="${k}">${typeof i === 'function' ? i(22) : i ? icons[i](22) : '<b aria-hidden="true">Aa</b>'}<span>${n}</span></button>`).join('')
  // Sin quitarle el foco al texto: el móvil escondería el teclado y se perdería por dónde ibas.
  barra.addEventListener('pointerdown', (e) => e.preventDefault())
  barra.addEventListener('click', (e) => {
    const b = e.target.closest('button')
    if (!b) return
    const [, , sel] = B[b.dataset.k]
    if (!sel) { const abre = form.classList.toggle('app-tn-formato'); b.setAttribute('aria-pressed', String(abre)); return }
    form.querySelector(sel)?.click()
    if (sel === '#encuestaActivar') $('encuestaForm')?.scrollIntoView({ block: 'end', behavior: 'smooth' })
  })

  const hoja = doc.createElement('div')
  hoja.className = 'app-tn-hoja'
  hoja.append(donde, grande, form.querySelector('.rte-wrap'), $('encuestaForm'))
  form.prepend(cab, hoja)
  form.append($('temaBarra'), barra)

  let traido = null
  try { traido = JSON.parse(win.sessionStorage.getItem(LLEVAR)); win.sessionStorage.removeItem(LLEVAR) } catch { /* nada que traer */ }
  if (traido) {
    if (traido.titulo) titulo.value = traido.titulo
    if (traido.etiqueta) etiqueta.value = traido.etiqueta
    if (traido.html) { cuerpo.innerHTML = traido.html; cuerpo.dispatchEvent(new win.Event('input', { bubbles: true })) }
  }
  grande.value = titulo.value
  if (traido) alTitulo()
  vestirEtiqueta()
  medir()
  if (!grande.value) grande.focus()
}
