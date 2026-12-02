// EL PIE, CON EL ICONO DE CADA SECCIÓN (tanda 1514, «Navegar más fácil», F).
// Las columnas del pie son las cuatro secciones del menú; con su icono (el de
// la lateral y la barra de abajo, `ICONOS` de barra-movil.js, copiado aquí
// para no bajar ese módulo en el PC) se ve que son lo mismo. El pie está en el
// HTML de las 51 páginas: esto lo viste al cargar, entra por `import()` desde
// app.js y no cambia el alto de nada (el hueco del icono va en la línea).
import { icons } from './icons.js'

export const ICONO_DE_COLUMNA = { Aprender: 'bookOpen', 'Colección': 'cards', Comunidad: 'messageSquare', Jugar: 'trophy' }

export function vestirPie(raiz = document) {
  for (const t of raiz.querySelectorAll('.pie-col .pie-titulo')) {
    if (t.querySelector('.pie-ico')) continue
    const nombre = ICONO_DE_COLUMNA[t.textContent.trim()]
    if (nombre && icons[nombre]) t.insertAdjacentHTML('afterbegin', `<span class="pie-ico" aria-hidden="true">${icons[nombre](14)}</span>`)
  }
}

vestirPie()
