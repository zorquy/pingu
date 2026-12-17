// LOS ATAJOS DE CADA SECCIÓN (tanda 1507, PINGU: «todas menos la 1» de «Más
// app, tercera tanda»). Mantener el dedo en una sección de la barra de abajo
// saca, encima de ella, lo que más se hace allí (como mantener el icono de
// una app). La barra (barra-movil.js) mira el dedo y baja este módulo al
// abrirlo; tocar fuera, Esc o elegir uno lo cierra. Solo direcciones que ya
// existen (las de los atajos del icono de la app, manifest.webmanifest, y las
// pestañas de cada página); lo que pide cuenta (`cuenta`) no sale sin ella.
import { escapeHtml } from './html.js'
import { hojaInyectada } from './hoja.js'

export const ATAJOS = {
  Inicio: [
    { texto: 'Buscar', sub: 'Cartas, guías, hilos y gente', href: '/buscar' },
    { texto: 'Tus avisos', sub: 'Todo lo que te ha llegado', href: '/avisos', cuenta: true },
    { texto: 'Novedades', sub: 'Lo nuevo de PokeDoc', href: '/novedades' },
  ],
  Aprender: [
    { texto: 'Cursos', sub: 'Ponte a prueba con medalla', href: '/cursos' },
    { texto: 'Retos de hoy', sub: 'Tu racha, cada día', href: '/retos' },
    { texto: 'Guardados', sub: 'Tus guías y noticias', href: '/guardados', cuenta: true },
    { texto: 'Glosario', sub: 'Qué significa cada cosa', href: '/glosario' },
  ],
  'Colección': [
    { texto: 'Añadir una carta', sub: 'Búscala y añádela', href: '/mi-coleccion?ver=buscar', cuenta: true },
    { texto: 'La quiero', sub: 'Las que buscas', href: '/mi-coleccion?ver=quiero', cuenta: true },
    { texto: 'Tus cambios', sub: 'Tus tratos en marcha', href: '/mi-coleccion?ver=cambios', cuenta: true },
    { texto: 'Tus álbumes', sub: 'Expansión a expansión', href: '/mi-coleccion?ver=album', cuenta: true },
  ],
  Comunidad: [
    { texto: 'Mensajes', sub: 'Tus conversaciones', href: '/mensajes', cuenta: true },
    { texto: 'Eventos', sub: 'Quedadas y torneos en persona', href: '/eventos' },
    { texto: 'Gente', sub: 'Quién está en PokeDoc', href: '/usuarios' },
  ],
  Jugar: [
    { texto: 'Torneos', sub: 'Próximos, en juego y terminados', href: '/torneos' },
    { texto: 'Tus partidas', sub: 'Tu historial y tu racha', href: '/mis-partidas', cuenta: true },
    { texto: 'Mazos', sub: 'Los del meta y los tuyos', href: '/mazos' },
  ],
}

// Los de una sección por el nombre que se lee en la barra; sin cuenta, los
// que no la piden. Puro.
export function atajosDe(nombre, conSesion) {
  return (ATAJOS[String(nombre || '').trim()] || []).filter((a) => conSesion || !a.cuenta)
}

let abierto = null
export function cerrarAtajos() {
  abierto?.remove()
  abierto = null
}

export async function abrirAtajos(enlace, { conSesion = false, doc = document, win = window } = {}) {
  cerrarAtajos()
  const nombre = enlace.textContent.replace(/\d+/g, '').trim()
  const lista = atajosDe(nombre, conSesion)
  if (!lista.length) return false
  await hojaInyectada('css/atajos-barra.css')
  const r = enlace.getBoundingClientRect()
  const capa = doc.createElement('div')
  capa.className = 'bm-atajos'
  capa.innerHTML = `<div class="bm-atajos-velo"></div>
    <nav class="bm-atajos-caja" aria-label="Atajos de ${escapeHtml(nombre)}">
      <span class="bm-atajos-rotulo">${escapeHtml(nombre)}</span>
      ${lista.map((a) => `<a class="bm-atajo" href="${escapeHtml(a.href)}"><b>${escapeHtml(a.texto)}</b><small>${escapeHtml(a.sub)}</small></a>`).join('')}
    </nav>`
  doc.body.append(capa)
  abierto = capa
  const caja = capa.querySelector('.bm-atajos-caja')
  const ancho = caja.offsetWidth
  caja.style.left = `${Math.max(8, Math.min(win.innerWidth - ancho - 8, r.left + r.width / 2 - ancho / 2))}px`
  caja.style.bottom = `${win.innerHeight - r.top + 10}px`
  enlace.classList.add('bm-mantenida')
  const cerrar = () => { enlace.classList.remove('bm-mantenida'); cerrarAtajos() }
  capa.querySelector('.bm-atajos-velo').addEventListener('click', cerrar)
  capa.addEventListener('click', (e) => { if (e.target.closest('.bm-atajo')) enlace.classList.remove('bm-mantenida') })
  doc.addEventListener('keydown', function esc(e) { if (e.key === 'Escape') { cerrar(); doc.removeEventListener('keydown', esc) } })
  return true
}
