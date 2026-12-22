// LAS PESTAÑAS DE ARRIBA, CON SU ICONO (tanda 1653; PINGU: «ahora no queda tan limpio y tan
// visual, porque has quitado los iconos»). Las de Colección ya los traen en la página; a estas,
// que en la web van solo con letra, se los pone aquí la app.
import { icons } from './icons.js'
import { vigilar, poner } from './app-vistas.js'

export const ICONOS = {
  __proto__: null,
  '.app-vistas [data-vista=""]': 'clock', '.app-vistas [data-vista="salas"]': 'layoutGrid', '.app-vistas [data-vista="sigo"]': 'bookmark', '.app-vistas [data-vista="sin"]': 'helpCircle',
  '#communityTabs [data-ctab="users"]': 'users', '#communityTabs [data-app-gente="cruza"]': 'arrowLeftRight', '#communityTabs [data-app-gente="sigo"]': 'heart', '#communityTabs [data-ctab="guides"]': 'bookOpen', '#communityTabs [data-ctab="activity"]': 'zap', '#communityTabs [data-ctab="peticiones"]': 'lightbulb',
  '[data-msg-filtro="todas"]': 'mail', '[data-msg-filtro="sin-leer"]': 'bell', '[data-msg-filtro="tratos"]': 'arrowLeftRight', '[data-msg-filtro="tiendas"]': 'store',
}
export function montarPestanas(win) {
  const doc = win.document
  // En la app, la lista entera es «Todos» (1658): la pantalla ya se llama Gente.
  const gente = doc.querySelector('#communityTabs [data-ctab="users"]')
  if (gente?.firstChild?.nodeType === 3) gente.firstChild.data = 'Todos '
  const raiz = doc.getElementById('contenido') || doc.querySelector('main') || doc.body
  vigilar(win, raiz, () => {
    // Un 0 encima del icono no dice nada.
    for (const n of raiz.querySelectorAll('.mc-deseos-seg .mc-deseos-n')) poner(n, 'app-cero', n.textContent.trim() === '0')
    for (const [sel, icono] of Object.entries(ICONOS)) {
      for (const b of raiz.querySelectorAll(sel)) {
        if (b.querySelector(':scope > .app-pes-ico')) continue
        const i = doc.createElement('i')
        i.className = 'app-pes-ico'
        i.setAttribute('aria-hidden', 'true')
        i.innerHTML = icons[icono]?.(16) || ''
        b.prepend(i)
      }
    }
  })
}
