// PINTAR SIN TIRAR (tanda 1525, PINGU: «el panel carga el gráfico y todas las
// cartas y después hace como otra carga»).
//
// Repintar con `caja.innerHTML = html` tira lo que había y lo vuelve a crear:
// las fotos se vuelven a meter (en el móvil, un parpadeo en blanco), una
// gráfica que ya se veía vuelve a su esqueleto y lo que entra con animación
// vuelve a entrar. Medido en la 1525: el Panel se rehacía 14 veces al cargar.
// `ponerHtml` cambia SOLO lo distinto: lo igual se queda (el mismo nodo), un
// texto que cambia se cambia en su sitio, un atributo igual, y lo de otra
// forma se sustituye. Dos reglas más:
//   · lo que ESPERA no pisa lo que ya se ve: un hueco nuevo con `aria-busy`
//     no sustituye al de la vez anterior que ya tiene su contenido (la
//     gráfica que volvía a esqueleto); se queda lo de antes hasta que su
//     dueño lo repinte de verdad;
//   · lo que se conserva no vuelve a entrar: `clasesFijas` son clases que se
//     le quedan aunque el HTML nuevo no las traiga (la de «sin entrada»).
// Los nodos que se quedan conservan sus manejadores: quien repinta con esto
// engancha por delegación (en la caja) o una sola vez, nunca a cada pintada.
// Sin imports, para probarlo en Node con un DOM de juguete.

const esperando = (el) => el.nodeType === 1 && el.getAttribute('aria-busy') === 'true'

// Cada pintada avisa con `pd-pintado` en la caja, cambie algo o no (1526): lo
// que espera a que una zona se repinte (el punto de «pidiendo lo nuevo» de
// `vistaVigilada`) miraba las mutaciones, y una zona que llega igual que lo
// guardado ya no muta nada.
export function ponerHtml(caja, html, { clasesFijas = [] } = {}) {
  if (!caja) return
  // Lo mismo que la última vez, ni se mira (el caso más común al repintar),
  // salvo que otro la haya reescrito entre medias (su primer nodo ya no es el
  // que se dejó).
  if (caja.__html !== html || caja.__primero !== caja.firstChild) {
    const plantilla = caja.ownerDocument.createElement('template')
    plantilla.innerHTML = html
    casarHijos(caja, plantilla.content, { clasesFijas })
    caja.__html = html
    caja.__primero = caja.firstChild
  }
  const Ev = caja.ownerDocument.defaultView?.CustomEvent
  if (Ev) caja.dispatchEvent(new Ev('pd-pintado'))
}

function casarHijos(viejo, nuevo, op) {
  const nuevos = [...nuevo.childNodes]
  let i = 0
  for (const n of nuevos) {
    let v = viejo.childNodes[i]
    // Un bloque con id que se ha movido de sitio se busca entre los de detrás
    // y se trae (sin volver a crearlo).
    if (n.nodeType === 1 && n.id && v && v.id !== n.id) {
      const suyo = [...viejo.childNodes].slice(i + 1).find((x) => x.nodeType === 1 && x.id === n.id)
      if (suyo) { viejo.insertBefore(suyo, v); v = suyo }
    }
    if (!v) viejo.appendChild(n)
    else casar(viejo, v, n, op)
    i++
  }
  while (viejo.childNodes.length > i) viejo.removeChild(viejo.lastChild)
}

function casar(padre, v, n, op) {
  if (v.nodeType === 3 && n.nodeType === 3) {
    if (v.data !== n.data) v.data = n.data
    return
  }
  if (v.nodeType !== 1 || n.nodeType !== 1 || v.tagName !== n.tagName || (v.id || '') !== (n.id || '')) {
    padre.replaceChild(n, v)
    return
  }
  // Lo que ya se ve no se cambia por su espera.
  if (esperando(n) && !esperando(v) && v.firstChild) return
  if (v.isEqualNode(n)) return
  const fijas = op.clasesFijas.filter((c) => v.classList.contains(c))
  for (const a of [...v.attributes]) if (!n.hasAttribute(a.name)) v.removeAttribute(a.name)
  for (const a of n.attributes) if (v.getAttribute(a.name) !== a.value) v.setAttribute(a.name, a.value)
  for (const c of fijas) v.classList.add(c)
  casarHijos(v, n, op)
}
