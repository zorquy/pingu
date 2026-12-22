// ESCRIBIR UNA GUÍA O UNA NOTICIA, EN BLANCO (tanda 1649, solo en la app). Lo primero es la
// portada, el título y el texto, como quedan al publicarla; la categoría, el nivel, la
// descripción y el curso se piden al final, en la hoja de «Publicar». Los campos son los de
// editor-guia.html: se MUDAN de sitio con su id, así que js/editor-guia.js no se entera.
import { icons } from './icons.js'
import { vigilar, poner } from './app-vistas.js'

export function montarEscribir(win) {
  const doc = win.document
  const $ = (id) => doc.getElementById(id)
  const general = $('etab-general')
  const titulo = $('mgTitle')
  if (!general || !titulo) return
  const raiz = doc.documentElement
  raiz.classList.add('app-escribir')

  // ── La portada ──
  const portada = doc.createElement('button')
  portada.type = 'button'
  portada.className = 'app-esc-portada'
  portada.innerHTML = `<span>${icons.image(28)}<b>Poner portada</b></span>`
  portada.addEventListener('click', () => $('btnUploadCoverImage').click())
  const foto = $('mgCoverImagePreview')
  portada.append(foto)

  // ── El título ── En varias líneas: el campo de la página es de una y cortaba los largos.
  const grande = doc.createElement('textarea')
  grande.className = 'app-esc-titulo'
  grande.rows = 1
  grande.maxLength = 160
  grande.setAttribute('aria-label', 'Título')
  const medir = () => { grande.style.height = 'auto'; grande.style.height = `${grande.scrollHeight}px` }
  grande.addEventListener('input', () => {
    if (/\n/.test(grande.value)) grande.value = grande.value.replace(/\n+/g, ' ')
    titulo.value = grande.value
    titulo.dispatchEvent(new win.Event('input', { bubbles: true }))
    medir()
  })
  // Intro pasa al texto, como en una nota.
  grande.addEventListener('keydown', (e) => { if (e.key === 'Enter') { e.preventDefault(); $('refRteSurface').focus() } })
  const alDia = () => {
    if (doc.activeElement !== grande && grande.value !== titulo.value) { grande.value = titulo.value; medir() }
    if (grande.placeholder !== titulo.placeholder) grande.placeholder = titulo.placeholder.replace(/ de la guía| de la noticia/, '')
    const hay = Boolean(foto.getAttribute('src')) && !foto.classList.contains('hidden')
    poner(portada, 'con-foto', hay)
    // El encuadre y «Quitar», solo con una portada puesta: se elige tocándola.
    poner($('mgCoverFoco').closest('.form-group'), 'app-sin-portada', !hay)
  }

  const hojaEnBlanco = doc.createElement('div')
  hojaEnBlanco.className = 'app-esc'
  hojaEnBlanco.append(portada, grande, doc.querySelector('.rte-wrap'))
  general.prepend(hojaEnBlanco)

  $('refRteSurface').dataset.placeholder = 'Empieza a escribir…'

  // ── La hoja de «Publicar» ──
  const hoja = doc.createElement('dialog')
  hoja.className = 'app-esc-hoja'
  hoja.setAttribute('aria-label', 'Antes de publicar')
  hoja.innerHTML = '<h2 tabindex="-1" autofocus>Antes de publicar</h2><div class="app-esc-campos"></div>'
  const campos = hoja.querySelector('.app-esc-campos')
  titulo.closest('.form-group').classList.add('app-mudado')
  const rejilla = doc.querySelector('.editor-general-grid')
  const icono = $('mgCoverEmoji').closest('.form-group')
  const plegado = doc.createElement('details')
  plegado.className = 'app-esc-icono'
  plegado.innerHTML = '<summary>Icono, si no pones portada</summary>'
  rejilla.append(plegado)
  plegado.append(icono)
  campos.append(rejilla, $('mgDescription').closest('.form-group'), $('mgTambienCampo'))
  const curso = doc.createElement('button')
  curso.type = 'button'
  curso.className = 'app-esc-curso'
  curso.innerHTML = `${icons.graduationCap(22)}<span><b>Curso interactivo</b><small>Preguntas para practicar lo que cuentas</small></span>${icons.chevronRight(20)}`
  campos.append(curso, doc.querySelector('.editor-actions'))
  doc.body.append(hoja)
  hoja.addEventListener('click', (e) => { if (e.target === hoja) hoja.close() })

  // El curso, en su pantalla; «Volver a la guía» lo cierra.
  const pestania = (cual) => doc.querySelector(`#editorTabs [data-etab="${cual}"]`)?.click()
  const vuelta = doc.createElement('button')
  vuelta.type = 'button'
  vuelta.className = 'app-esc-vuelta'
  vuelta.innerHTML = `${icons.chevronLeft(20)}Volver a la guía`
  $('etab-course').prepend(vuelta)
  curso.addEventListener('click', () => { hoja.close(); raiz.classList.add('app-esc-en-curso'); pestania('course'); win.scrollTo(0, 0) })
  vuelta.addEventListener('click', () => { raiz.classList.remove('app-esc-en-curso'); pestania('general') })

  const publicar = doc.createElement('button')
  publicar.type = 'button'
  publicar.className = 'app-barra-boton app-barra-texto app-esc-publicar'
  publicar.textContent = 'Publicar'
  publicar.addEventListener('click', () => {
    doc.activeElement?.blur()
    alDia()
    hoja.showModal()
  })
  const inner = doc.querySelector('.nav-inner')
  inner?.insertBefore(publicar, inner.querySelector(':scope > .bm-pastilla') || doc.querySelector('.nav-right'))

  // El editor rellena sus campos al llegar los datos (o al recuperar un borrador).
  vigilar(win, $('mgCategory'), alDia)
  vigilar(win, foto, alDia, { attributes: true })
  vigilar(win, titulo, alDia, { attributes: true })
  vigilar(win, $('refRteSurface'), alDia)
}
