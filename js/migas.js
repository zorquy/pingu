// LAS MIGAS, CON SU DIBUJO (tanda 1514, «Navegar más fácil», E). En el PC
// dicen dónde estás, pero eran una línea de texto pequeño que no parecía que
// se pudiera pulsar; ahora cada escalón es un botón con su icono (el CSS de
// `.foro-migas` y `.breadcrumb`, solo desde 900 px: en el móvil manda la
// flecha de volver, la 1053 de movil.css). Lo pintan el foro y un tema
// (`migasHtml`) y lo que ya viene escrito en el HTML (torneo, perfil, los
// retos…) lo viste `vestirMigas`, que app.js llama por `import()` si la página
// tiene migas.
import { icons } from './icons.js'
import { escapeHtml } from './html.js'

// El icono de un escalón por adónde lleva: el de su sección en la lateral.
const POR_RUTA = [
  [/^\/(index\.html)?$/, 'home'],
  [/^\/foro/, 'messageSquare'],
  [/^\/(aprender|guia|curso|categoria)/, 'bookOpen'],
  [/^\/(noticias|noticia)/, 'newspaper'],
  [/^\/(retos|reto)\b/, 'target'],
  [/^\/(torneos|torneo|meta|mazos|laboratorio|mis-partidas|jugar)/, 'trophy'],
  [/^\/(cartas|carta|mi-coleccion|coleccion|lanzamientos)/, 'cards'],
  [/^\/(usuarios|usuario|perfil)/, 'users'],
  [/^\/(eventos|evento)/, 'calendar'],
  [/^\/(tiendas|tienda)/, 'store'],
]
export function iconoDeMiga(url = '') {
  let ruta = url
  try { ruta = new URL(url, 'https://pokedoc.es').pathname } catch {}
  for (const [re, icono] of POR_RUTA) if (re.test(ruta)) return icono
  return null
}

const dibujo = (nombre) => (nombre && icons[nombre] ? `<span class="miga-ico" aria-hidden="true">${icons[nombre](14)}</span>` : '')

// `trozos`: [{ texto, url, icono }]; el último es donde estás (sin enlace).
export function migasHtml(trozos) {
  return trozos
    .map((t, i) =>
      i === trozos.length - 1
        ? `<span aria-current="page">${dibujo(t.icono)}${escapeHtml(t.texto)}</span>`
        : `<a href="${t.url}">${dibujo(t.icono || iconoDeMiga(t.url))}${escapeHtml(t.texto)}</a>`
    )
    .join('<span class="foro-migas-sep" aria-hidden="true">›</span>')
}

export function vestirMigas(raiz = document) {
  for (const a of raiz.querySelectorAll('.breadcrumb a')) {
    if (a.querySelector('.miga-ico')) continue
    const nombre = iconoDeMiga(a.getAttribute('href') || '')
    if (nombre) a.insertAdjacentHTML('afterbegin', dibujo(nombre))
  }
}
