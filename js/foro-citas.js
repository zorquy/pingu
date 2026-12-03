
const TOPE_LETRAS = 400

export function recortarNodo(raiz, tope = TOPE_LETRAS) {
  let quedan = tope
  let cortado = false
  const recorrer = (nodo) => {
    for (const hijo of [...nodo.childNodes]) {
      if (cortado) {
        hijo.remove()
        continue
      }
      if (hijo.nodeType === 3) {
        const t = hijo.textContent
        if (t.length > quedan) {
          hijo.textContent = t.slice(0, quedan).trimEnd() + '…'
          cortado = true
        } else quedan -= t.length
      } else if (hijo.nodeType === 1) recorrer(hijo)
    }
  }
  recorrer(raiz)
  return raiz
}

function contenidoDe(cuerpo) {
  const copia = cuerpo.cloneNode(true)
  copia.querySelectorAll('blockquote').forEach((q) => q.remove())
  return recortarNodo(copia)
}

// La cita de un mensaje para la caja de responder: lo que se guarda.
export function citaDeMensaje({ id, nombre, cuerpo }) {
  const cita = document.createElement('blockquote')
  const cab = document.createElement('p')
  const a = document.createElement('a')
  a.href = `#mensaje-${id}`
  a.textContent = `${nombre} escribió:`
  cab.append(a)
  cita.append(cab)
  if (cuerpo) cita.append(...contenidoDe(cuerpo).childNodes)
  return cita
}

function vestir(cita, enlace) {
  // El renglón que llevaba el enlace se va: el enlace es ya la cabecera.
  const cab = enlace.parentElement
  if (cab !== cita && cab?.parentElement === cita) cab.remove()
  cita.classList.add('foro-cita')
  enlace.className = 'foro-cita-quien'
  enlace.title = 'Ver el mensaje completo en su sitio'
  if (!enlace.querySelector('.foro-cita-salto')) {
    const salto = document.createElement('span')
    salto.className = 'foro-cita-salto'
    salto.setAttribute('aria-hidden', 'true')
    salto.textContent = ' ↩'
    enlace.append(salto)
  }
  const cuerpo = document.createElement('div')
  cuerpo.className = 'article-body'
  const resto = [...cita.childNodes].filter((n) => n !== enlace)
  cuerpo.append(...resto)
  cita.replaceChildren(enlace, cuerpo)
}

// Al pintar los mensajes: las citas guardadas, con la ropa de la primera.
export function enriquecerCitas(raiz) {
  const cuerpos = [...raiz.querySelectorAll('[data-mensaje]')].map((art) => ({
    id: art.dataset.mensaje,
    nombre: art.querySelector('.foro-autor-nombre')?.textContent.trim() || '',
    cuerpo: art.querySelector('.foro-mensaje-texto'),
  }))
  for (const cita of raiz.querySelectorAll('.foro-mensaje-texto blockquote:not(.foro-cita)')) {
    // La de ahora: un renglón con el enlace a su mensaje, y nada más.
    const cab = cita.firstElementChild
    const enlace = cab?.tagName === 'P' && cab.children.length === 1 ? cab.querySelector('a[href^="#mensaje-"]') : null
    if (enlace && cab.textContent.trim() === enlace.textContent.trim()) {
      vestir(cita, enlace)
      continue
    }
    const m = /^([^:\n]{1,40}): ([\s\S]+)$/.exec(cita.textContent.trim())
    if (!m) continue
    const [, nombre, texto] = m
    const principio = texto.replace(/\s+/g, ' ').slice(0, 60)
    const suyo = cuerpos.find(
      (c) => c.nombre === nombre && c.cuerpo && !c.cuerpo.contains(cita) && c.cuerpo.innerText.replace(/\s+/g, ' ').trim().startsWith(principio)
    )
    if (!suyo) continue
    const nueva = citaDeMensaje(suyo)
    cita.replaceWith(nueva)
    vestir(nueva, nueva.querySelector('a'))
  }
}
