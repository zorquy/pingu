
const esperando = (el) => el.nodeType === 1 && el.getAttribute('aria-busy') === 'true'

export function ponerHtml(caja, html, { clasesFijas = [] } = {}) {
  if (!caja) return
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
