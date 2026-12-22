// CAMBIAR Y COMPRAR EN LA APP (tanda 1659, «las cartas mandan»): proponer un cambio con los dos
// montones en grande y lo que ganas en medio; una tienda con quién es y lo que tiene de tu lista
// arriba; y el perfil de otra persona, que empieza por vuestro cruce. Se visten los nodos que ya
// pintan cambio-propuesta.js, perfil-tienda.js y cruce-persona.js.
import { icons } from './icons.js'
import { escapeHtml } from './html.js'
import { euros } from './cardmarket.js'
import { vigilar, poner } from './app-vistas.js'

export const importe = (t) => { const m = String(t || '').replace(/[^\d,.]/g, '').replace(/\./g, '').replace(',', '.'); return m ? Number(m) : null }
// Lo que os lleváis de diferencia, dicho para quien propone. Sin precios, nada que decir.
export function balanceDe(teDa, leDas) {
  if (teDa == null || leDas == null) return null
  const d = Math.round((teDa - leDas) * 100) / 100
  if (Math.abs(d) < Math.max(0.5, Math.max(teDa, leDas) * 0.03)) return { clase: 'justo', texto: 'Os cuadra justo' }
  return d > 0 ? { clase: 'gana', texto: `Ganas ${euros(d)}` } : { clase: 'pone', texto: `Le das ${euros(-d)} de más` }
}

// ── PROPONER ──
export function montarPropuesta(win) {
  const doc = win.document
  const vistas = new Map() // bandeja → las cartas que ya estaban
  vigilar(win, doc.body, () => {
    const d = doc.getElementById('cpDialogo')
    if (!d?.open) { vistas.clear(); return }
    const h = d.querySelector('#cpTitulo')
    const quien = h?.textContent.match(/^Proponer a (.+)$/)?.[1]
    if (quien) h.textContent = `${quien} y tú`
    const B = [...d.querySelectorAll('.cp-bandeja')]
    if (B.length !== 2) return
    for (const [i, b] of B.entries()) {
      const L = [...b.querySelectorAll('.cp-tira-carta')]
      const n = String(L.length)
      const tira = b.querySelector('.cp-tira')
      if (tira && tira.style.getPropertyValue('--n') !== n) tira.style.setProperty('--n', n)
      // La carta que acabas de añadir cae en su montón.
      const antes = vistas.get(i)
      const ids = L.map((x) => x.dataset.cpCarta)
      if (antes && !win.matchMedia('(prefers-reduced-motion: reduce)').matches) for (const x of L) if (!antes.includes(x.dataset.cpCarta) && !x.dataset.cayo) { x.dataset.cayo = '1'; x.animate?.([{ transform: 'translateY(46vh) scale(0.7) rotate(8deg)', opacity: 0.2 }, { transform: 'none', opacity: 1 }], { duration: 420, easing: 'cubic-bezier(0.22, 1.2, 0.36, 1)' }) }
      vistas.set(i, ids)
    }
    const cruz = d.querySelector('.cp-cruz')
    const de = (b) => importe(b.querySelector('.cp-bandeja-cab b')?.textContent)
    const r = B.every((b) => b.querySelector('.cp-tira-carta')) ? balanceDe(de(B[0]), de(B[1])) : null
    if (!cruz || cruz.dataset.dice === (r?.texto || '')) return
    cruz.dataset.dice = r?.texto || ''
    cruz.dataset.como = r?.clase || ''
    if (r) cruz.removeAttribute('aria-hidden')
    cruz.innerHTML = `<span>${icons.arrowLeftRight(18)}${r ? `<b>${escapeHtml(r.texto)}</b>` : ''}</span>`
  })
}

// ── UNA TIENDA ──
export function montarTienda(win) {
  const doc = win.document
  const raiz = doc.documentElement
  vigilar(win, doc.querySelector('main'), () => {
    const t = doc.getElementById('perfilTienda')
    if (!t) return
    poner(raiz, 'app-tienda', true)
    // La dirección, junto al nombre: lo primero que quieres saber.
    const sub = t.querySelector('.pt-quien-texto small')
    const calle = t.querySelector('.pt-datos dd')?.textContent.trim()
    if (sub && !sub.dataset.app) {
      sub.dataset.app = '1'
      const ciudad = sub.textContent.split('·').pop().trim()
      const corta = calle?.replace(new RegExp(`,?\\s*${ciudad.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}$`), '')
      sub.textContent = [ciudad.startsWith('@') ? '' : ciudad, corta].filter(Boolean).join(' · ') || sub.textContent
    }
    // Lo que tiene de tu lista, con sus cartas y lo que cuestan juntas.
    const mia = t.querySelector('.pt-tuyas:not([data-app])')
    const suyas = [...t.querySelectorAll('.pt-rejilla .mk-la-quieres, .pt-rejilla .pt-foto:has(.mk-quiero)')]
    if (mia && suyas.length) {
      mia.dataset.app = '1'
      const total = suyas.reduce((n, a) => n + (importe(a.closest('.pt-carta')?.querySelector('.pt-precio')?.textContent) || 0), 0)
      const n = Number(mia.querySelector('strong')?.textContent.match(/\d+/)?.[0]) || suyas.length
      const abanico = suyas.slice(0, 3).map((a) => { const i = a.querySelector('img'); return i ? `<img src="${escapeHtml(i.currentSrc || i.src)}" alt="">` : '' }).join('')
      mia.querySelector('.pt-tuyas-icono')?.nextElementSibling?.replaceChildren()
      mia.querySelector('.pt-tuyas-icono').innerHTML = abanico
      mia.querySelector('.pt-tuyas-icono').nextElementSibling.innerHTML = `<strong>Tiene ${n} de tu lista</strong>${total && suyas.length === n ? `<small>${escapeHtml(euros(total))}${n > 1 ? ' en total' : ''}</small>` : ''}`
    }
  })
}

// ── VUESTRO CRUCE, EN EL PERFIL DE OTRA PERSONA ──
export function montarCruceDePerfil(win) {
  const doc = win.document
  vigilar(win, doc.querySelector('.perfil-cuerpo') || doc.body, () => {
    const c = doc.getElementById('pcCruce')
    const h = c?.querySelector('h2')
    const n = Number(c?.dataset.teDa || 0) + Number(c?.dataset.leDas || 0)
    poner(doc.documentElement, 'app-hay-cruce', Boolean(h && n))
    if (h && n) { const t = n === 1 ? 'Os cuadra 1 carta' : `Os cuadran ${n} cartas`; if (h.textContent !== t) h.textContent = t }
  })
}
