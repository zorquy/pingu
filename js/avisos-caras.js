// Los avisos con caras y cartas (tanda 1569, PINGU dijo «adelante» a la B:
// «que salga quién (su foto) o qué (la carta)»). Un aviso no guarda quién lo
// hizo ni de qué carta habla: solo su título y su enlace. De ahí se saca: el
// usuario de `/usuario/<nombre>` o, en los que empiezan por el nombre («Misty
// ha respondido…»), la primera palabra; la carta, de `?carta=` o `/carta?id=`.
// Dos consultas para toda la página; lo que no casa se queda con su icono,
// que pasa a la esquina cuando hay cara o carta. Y donde hay algo que hacer
// de un toque, su píldora (la fila entera ya es el enlace).
import { supabase } from './supabase.js'
import { escapeHtml } from './html.js'
import { urlDeImagen } from './carta-ruta.js'

// Los tipos cuyo título empieza por quien lo hizo.
const NOMBRE_DELANTE = new Set(['forum_reply', 'comment_reply', 'guide_comment', 'new_follower', 'forum_mention', 'mention', 'forum_reaction', 'guide_suggestion'])

// Puro: lo que se puede sacar de un aviso.
export function pistasDeAviso({ tipo = '', titulo = '', link = '', n = 1 } = {}) {
  const l = String(link || '')
  const usuarioEnlace = l.match(/\/usuario\/([^/?#]+)/)?.[1]
  const usuarioTitulo = Number(n) === 1 && NOMBRE_DELANTE.has(tipo) ? String(titulo).match(/^([\p{L}\p{N}_.-]{2,30})\s/u)?.[1] : null
  const carta = l.match(/[?&]carta=([^&#]+)/)?.[1] || l.match(/\/carta\?id=([^&#]+)/)?.[1] || null
  return {
    usuario: usuarioEnlace ? decodeURIComponent(usuarioEnlace) : usuarioTitulo || null,
    carta: carta ? decodeURIComponent(carta) : null,
  }
}

// Puro: la píldora de lo que se puede hacer, o null.
const ACCIONES = { trade_match: 'Proponer', trade_match_seguido: 'Proponer', trade_busca: 'Proponer', trade_redondo: 'Proponer', reto_dia: 'Jugar', liga_cierra: 'Jugar', torneo_partida: 'Ir a mi mesa', new_follower: 'Ver perfil', tienda_la_tiene: 'Ver', creador_post_quitado: 'Qué cuenta' }
export const accionDeAviso = (tipo) => ACCIONES[tipo] || null

export async function ponerCaras(lista) {
  if (!lista) return
  const filas = [...lista.querySelectorAll('.nav-bell-item:not([data-caras])')]
  if (!filas.length) return
  const pistas = filas.map((f) => {
    f.dataset.caras = '1'
    const accion = accionDeAviso(f.dataset.tipo)
    if (accion && !f.querySelector('.av-accion')) f.insertAdjacentHTML('beforeend', `<span class="av-accion" aria-hidden="true">${escapeHtml(accion)}</span>`)
    return pistasDeAviso({ tipo: f.dataset.tipo, titulo: f.querySelector('.nav-bell-item-title')?.firstChild?.textContent || '', link: f.getAttribute('href'), n: f.dataset.n })
  })
  const usuarios = [...new Set(pistas.map((p) => p.usuario).filter(Boolean))].slice(0, 60)
  const cartas = [...new Set(pistas.map((p) => p.carta).filter(Boolean))].slice(0, 60)
  const [{ data: gente }, { data: fotos }] = await Promise.all([
    usuarios.length ? supabase.from('user_profiles').select('username, avatar_url').in('username', usuarios) : { data: [] },
    cartas.length ? supabase.from('tcg_cards').select('id, market, image_path').in('id', cartas) : { data: [] },
  ]).catch(() => [{ data: [] }, { data: [] }])
  const cara = new Map((gente || []).filter((p) => p.avatar_url).map((p) => [p.username.toLowerCase(), p.avatar_url]))
  const foto = new Map((fotos || []).map((c) => [c.id, urlDeImagen(c.image_path, 'low', c.market)]).filter(([, u]) => u))
  filas.forEach((f, i) => {
    const p = pistas[i]
    const ico = f.querySelector('.av-ico')
    if (!ico) return
    const img = (p.carta && foto.get(p.carta)) ? { src: foto.get(p.carta), clase: 'av-carta' } : (p.usuario && cara.get(p.usuario.toLowerCase())) ? { src: cara.get(p.usuario.toLowerCase()), clase: 'av-cara' } : null
    if (!img) return
    ico.classList.add('av-con-foto')
    ico.insertAdjacentHTML('afterbegin', `<img class="${img.clase}" src="${escapeHtml(img.src)}" alt="" loading="lazy" onerror="this.parentElement.classList.remove('av-con-foto');this.remove()">`)
  })
}
