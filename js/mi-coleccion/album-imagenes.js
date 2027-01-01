// Cómo se ven las imágenes de un álbum (1762). Lo de ponerlas y moverlas, en
// album-imagenes-editar.js, que solo baja quien las pone.
import { supabase } from '../supabase.js'
import { escapeHtml } from '../html.js'
import { hojaInyectada } from '../hoja.js'
import { CUBO, hojaDe } from './encaje.js'

export const urlDe = (ruta) => supabase.storage.from(CUBO).getPublicUrl(ruta).data.publicUrl
export const ponerHoja = () => hojaInyectada('css/album-imagenes.css')
// El encuadre: la foto llena su zona (object-fit), corrida hacia px/py y acercada desde ahí.
export const encuadreCss = (i) => `object-position:${i.px}% ${i.py}%;transform-origin:${i.px}% ${i.py}%;transform:scale(${i.z})`

export function fotoHtml(i, { p, k, fila0 = 1, mio = false }) {
  const url = escapeHtml(urlDe(i.r))
  const zona = `grid-area:${i.y + fila0}/${i.x + 1}/span ${i.f}/span ${i.c};--c:${i.c};--f:${i.f}`
  const img = `<img class="mc-foto-img" src="${url}" alt="" draggable="false" style="${i.e ? '' : encuadreCss(i)}" onerror="this.closest('.mc-foto')?.classList.add('mc-foto-rota')" />`
  return `<div class="mc-foto${i.e ? ' mc-foto-entera' : ''}" data-foto="${p}:${k}" style="${zona}"${mio ? ` role="button" tabindex="0" aria-label="Imagen de ${i.c} por ${i.f} bolsillos: moverla, encuadrarla o quitarla"` : ' aria-hidden="true"'}><span class="mc-foto-marco">${i.e ? `<img class="mc-foto-velo" src="${url}" alt="" draggable="false" />` : ''}${img}</span></div>`
}

// Lo que va dentro de cada hoja del archivador.
export function dentroDe(album, forma, mio) {
  return (p, fila0) => hojaDe(album.fondos, p, forma.columnas, forma.filas).img.map((i, k) => fotoHtml(i, { p, k, fila0, mio })).join('')
}
export function tituloDe(album, forma, mio) {
  return (p) => {
    const t = escapeHtml(hojaDe(album.fondos, p, forma.columnas, forma.filas).titulo)
    return t && mio ? `<button type="button" data-titulo-hoja="${p}" aria-label="Cambiar el título de la página ${p + 1}: ${t}">${t}</button>` : t && `<span>${t}</span>`
  }
}
