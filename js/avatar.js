import { urlParaCss } from './html.js'

export function getInitial(name) {
  if (!name) return '?'
  return name.trim().charAt(0).toUpperCase()
}

const COLORES_AVATAR = [
  '#1e5175', // azul PokeDoc
  '#8b5cf6', // violeta
  '#0e9488', // verde azulado
  '#d97706', // ámbar
  '#db2777', // rosa
  '#0284c7', // celeste
  '#65a30d', // verde
  '#dc2626', // rojo
  '#7c3aed', // púrpura
  '#0891b2', // cian
]

export function avatarColorForKey(key) {
  const s = String(key ?? '')
  let h = 2166136261
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i)
    h = Math.imul(h, 16777619) >>> 0
  }
  h ^= h >>> 16
  h = Math.imul(h, 2246822507) >>> 0
  h ^= h >>> 13
  h = Math.imul(h, 3266489909) >>> 0
  h ^= h >>> 16
  return COLORES_AVATAR[(h >>> 0) % COLORES_AVATAR.length]
}

export function avatarStyle(profile) {
  const foto = urlParaCss(profile?.avatar_url)
  if (foto) return `background-image:url('${foto}'); background-color:transparent;`
  return `background-color:${avatarColorForKey(profile?.id || profile?.username || '')};`
}
