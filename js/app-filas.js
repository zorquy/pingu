// FILAS QUE SE DESLIZAN (tanda 1640, solo en la app): archivar una conversación o dar por
// leído un aviso empujándolos a la izquierda, como en cualquier correo. Solo donde no hay
// partes entre las que deslizar (js/app-deslizar.js): dos gestos iguales no caben.
import { icons } from './icons.js'

export const seHace = (dx, ancho) => dx < -Math.min(130, ancho * 0.34)

export function montarFilas(win, { caja, fila, que }) {
  const doc = win.document
  const raiz = doc.querySelector(caja)
  if (!raiz) return
  raiz.setAttribute('data-sin-deslizar', '')
  let g = null
  raiz.addEventListener('touchstart', (e) => {
    const f = e.target.closest?.(fila)
    const t = e.touches[0]
    g = f && e.touches.length === 1 && t.clientX > 26 ? { f, x: t.clientX, y: t.clientY, tira: false, dx: 0 } : null
  }, { passive: true })
  raiz.addEventListener('touchmove', (e) => {
    if (!g) return
    const dx = e.touches[0].clientX - g.x
    const dy = e.touches[0].clientY - g.y
    if (!g.tira) {
      if (Math.abs(dy) > 10 || dx > 10) { g = null; return }
      if (dx > -12) return
      g.que = que(g.f)
      if (!g.que) { g = null; return }
      g.tira = true
      g.fondo = doc.createElement('div')
      g.fondo.className = 'app-fila-fondo'
      g.fondo.style.cssText = `top:${g.f.offsetTop}px;height:${g.f.offsetHeight}px`
      g.fondo.innerHTML = `${icons[g.que.icono]?.(22) || ''}<span></span>`
      g.fondo.querySelector('span').textContent = g.que.texto
      g.f.before(g.fondo)
      g.f.classList.add('app-fila-movida')
    }
    g.dx = Math.min(0, dx)
    const si = seHace(g.dx, g.f.offsetWidth)
    if (si !== g.si) { g.si = si; g.fondo.classList.toggle('si', si); if (si) win.navigator.vibrate?.(8) }
    g.f.style.transform = `translateX(${Math.round(g.dx)}px)`
  }, { passive: true })
  const soltar = async (e) => {
    const x = g
    g = null
    if (!x?.tira) return
    const vale = x.si && e.type === 'touchend'
    // El toque que acaba el gesto no abre la fila.
    const tragar = (ev) => { ev.preventDefault(); ev.stopImmediatePropagation() }
    raiz.addEventListener('click', tragar, { capture: true, once: true })
    win.setTimeout(() => raiz.removeEventListener('click', tragar, true), 350)
    const hasta = vale && x.que.seVa ? -x.f.offsetWidth : 0
    await x.f.animate([{ transform: `translateX(${x.dx}px)` }, { transform: `translateX(${hasta}px)` }], { duration: 220, easing: 'cubic-bezier(0.32, 0.72, 0, 1)' }).finished.catch(() => {})
    x.f.style.transform = ''
    x.f.classList.remove('app-fila-movida')
    x.fondo.remove()
    if (vale) x.que.hacer(x.f)
  }
  raiz.addEventListener('touchend', soltar, { passive: true })
  raiz.addEventListener('touchcancel', soltar, { passive: true })
}

export function montarFilasDeMensajes(win) {
  montarFilas(win, {
    caja: 'main',
    fila: '.msg-fila',
    que: (f) => {
      const id = new URL(f.href, win.location.href).searchParams.get('c')
      if (!id) return null
      const dentro = Boolean(f.closest('.msg-archivadas'))
      return {
        icono: 'folder',
        texto: dentro ? 'Sacar' : 'Archivar',
        seVa: true,
        hacer: async (fila) => {
          const [{ ponerEnConversacion }, { showToast }, { getSession }] = await Promise.all([import('./messages.js'), import('./toast.js'), import('./app.js')])
          const yo = (await getSession())?.user?.id
          fila.hidden = true
          try {
            await ponerEnConversacion(id, yo, 'archivar', !dentro)
            showToast(dentro ? 'Ha vuelto a tu lista.' : 'Archivada. Vuelve sola a la lista si te escriben.', 'success')
          } catch {
            fila.hidden = false
            showToast('No se ha podido guardar.', 'error')
          }
        },
      }
    },
  })
}

export function montarFilasDeAvisos(win) {
  montarFilas(win, {
    caja: '#avLista',
    fila: '.nav-bell-item.unread',
    que: () => ({ icono: 'checkCircle', texto: 'Leído', hacer: (f) => f.dispatchEvent(new win.CustomEvent('pd-leido', { bubbles: true })) }),
  })
}
