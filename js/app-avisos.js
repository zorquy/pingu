// LOS AVISOS, CON SU CARA O SU CARTA (tanda 1633, solo en la app). El aviso guarda su título y
// su enlace, no quién lo hizo ni de qué carta es: se saca de ahí. Si dos personas se llaman
// igual, se queda el icono: mejor sin cara que con la de otro.
import { supabase } from './supabase.js'
import { avatarStyle, getInitial } from './app.js'
import { cadenaDeEscaneo, atributosDeEscaneo } from './escaneo-carta.js'

const DE_ALGUIEN = /^(.{1,40}?) (?:ha respondido|te ha |te sigue|ha empezado a seguirte|te propone|ha aceptado|ha votado|ha dado)/

// De quién o de qué carta es un aviso. Pura.
export function deQueEsElAviso(titulo, enlace) {
  const ruta = String(enlace || '').replace(/^https?:\/\/[^/]+/, '')
  const carta = ruta.match(/^\/carta(?:\.html\?id=|\/)([A-Za-z0-9._-]+)/)?.[1]
  if (carta) return { carta: decodeURIComponent(carta) }
  const usuario = ruta.match(/^\/usuario(?:\.html\?u=|\/)([^/?#]+)/)?.[1]
  if (usuario) return { usuario: decodeURIComponent(usuario) }
  const nombre = String(titulo || '').match(DE_ALGUIEN)?.[1]?.trim()
  return nombre ? { nombre } : {}
}

export function montarAvisosDeLaApp(win) {
  const lista = win.document.getElementById('avLista')
  if (!lista) return
  const vistos = new Map()
  const vestir = async () => {
    const filas = [...lista.querySelectorAll('.nav-bell-item:not([data-vestida])')].filter((f) => f.querySelector('.av-ico'))
    if (!filas.length) return
    const que = filas.map((f) => { f.dataset.vestida = '1'; return deQueEsElAviso(f.querySelector('.nav-bell-item-title')?.textContent, f.getAttribute('href')) })
    const faltan = (k) => [...new Set(que.map((q) => q[k]).filter((x) => x && !vistos.has(`${k}:${x}`)))].slice(0, 60)
    const [usuarios, nombres, cartas] = [faltan('usuario'), faltan('nombre'), faltan('carta')]
    const perfiles = (col, v) => (v.length ? supabase.from('user_profiles').select('id, username, display_name, avatar_url').in(col, v).limit(200) : { data: [] })
    const [porUsuario, porNombre, porUsuario2, lasCartas] = await Promise.all([
      perfiles('username', usuarios), perfiles('display_name', nombres), perfiles('username', nombres),
      cartas.length ? supabase.from('tcg_cards').select('id, set_id, local_id, name, image_path, image_scrydex, image_tcggo').in('id', cartas) : { data: [] },
    ])
    for (const p of porUsuario.data || []) vistos.set(`usuario:${p.username}`, p)
    for (const n of nombres) {
      const los = new Map([...(porNombre.data || []), ...(porUsuario2.data || [])].filter((p) => p.display_name === n || p.username === n).map((p) => [p.id, p]))
      vistos.set(`nombre:${n}`, los.size === 1 ? [...los.values()][0] : null)
    }
    for (const c of lasCartas.data || []) vistos.set(`carta:${c.id}`, c)
    filas.forEach((f, i) => {
      const ico = f.querySelector('.av-ico')
      const q = que[i]
      const p = q.usuario ? vistos.get(`usuario:${q.usuario}`) : q.nombre ? vistos.get(`nombre:${q.nombre}`) : null
      const c = q.carta && vistos.get(`carta:${q.carta}`)
      if (p) {
        ico.classList.add('con-cara')
        ico.style.cssText = avatarStyle(p)
        ico.textContent = p.avatar_url ? '' : getInitial(p.display_name || p.username)
      } else if (c) {
        const foto = atributosDeEscaneo(cadenaDeEscaneo(c))
        if (foto) { ico.classList.add('con-carta'); ico.innerHTML = `<img ${foto} alt="" width="44" height="61" loading="lazy">` }
      }
    })
  }
  new win.MutationObserver(() => { vestir().catch(() => {}) }).observe(lista, { childList: true, subtree: true })
  vestir().catch(() => {})
}
