import { tieneCJK } from '../texto.js'

export const FRANJAS = {
  nombre: { y: 0.03, alto: 0.14 },
  codigo: { y: 0.86, alto: 0.12 },
}

export const IDIOMAS_ESCANER = [
  { id: 'es', nombre: 'Español' },
  { id: 'en', nombre: 'Inglés' },
  { id: 'ja', nombre: 'Japonés' },
  { id: 'zh', nombre: 'Chino' },
  { id: 'de', nombre: 'Alemán' },
  { id: 'fr', nombre: 'Francés' },
  { id: 'it', nombre: 'Italiano' },
]

export function marcoEnElVideo(video, marco) {
  const anchoV = video.videoWidth
  const altoV = video.videoHeight
  if (!anchoV || !altoV) return null
  const caja = video.getBoundingClientRect()
  if (!caja.width || !caja.height) return null
  const escala = Math.max(caja.width / anchoV, caja.height / altoV)
  const sobraX = (anchoV * escala - caja.width) / 2
  const sobraY = (altoV * escala - caja.height) / 2
  const m = marco.getBoundingClientRect()
  return {
    x: (m.left - caja.left + sobraX) / escala,
    y: (m.top - caja.top + sobraY) / escala,
    ancho: m.width / escala,
    alto: m.height / escala,
  }
}

// Las dos franjas, recortadas del fotograma y en JPEG.
export function recortarFranjas(video, marco, lienzo, calidad = 0.85) {
  const r = marcoEnElVideo(video, marco)
  if (!r) return null
  return recortarFranjasDe(video, r, lienzo, calidad)
}

export function recortarFranjasDe(fuente, r, lienzo, calidad = 0.85, anchoMaximo = 1200) {
  const ctx = lienzo.getContext('2d')
  const fuera = {}
  for (const [clave, f] of Object.entries(FRANJAS)) {
    const alto = Math.round(r.alto * f.alto)
    const ancho = Math.round(r.ancho)
    if (alto < 8 || ancho < 8) return null
    const escala = Math.min(1, anchoMaximo / ancho)
    lienzo.width = Math.round(ancho * escala)
    lienzo.height = Math.round(alto * escala)
    ctx.drawImage(fuente, Math.round(r.x), Math.round(r.y + r.alto * f.y), ancho, alto, 0, 0, lienzo.width, lienzo.height)
    fuera[clave] = lienzo.toDataURL('image/jpeg', calidad)
  }
  return fuera
}

export const PROPORCION_CARTA = 63 / 88
export function marcoEnLaFoto(ancho, alto) {
  if (!(ancho > 0) || !(alto > 0)) return null
  const porAlto = alto * PROPORCION_CARTA
  const w = Math.min(ancho, porAlto)
  const h = w / PROPORCION_CARTA
  return { x: (ancho - w) / 2, y: (alto - h) / 2, ancho: w, alto: h }
}

const PUNTOS_DE_VIDA = /\b(pv|hp|ps|kp)\s*\.?\s*\d{1,3}\b|\b\d{1,3}\s*(pv|hp|ps|kp)\b/gi

const FASE = new RegExp(
  '\\b(' + [
    'b[aá]sico', 'basic', 'basis', 'base', 'b[aá]sica',
    'fase\\s*\\d?', 'stage\\s*\\d?', 'phase\\s*\\d?', 'niveau\\s*\\d?', 'liv\\.?\\s*\\d?',
    'mega', 'break', 'v-?union', 'vstar', 'vmax', 'restaurado', 'restored',
  ].join('|') + ')\\b', 'gi')

const FASE_CJK = /(たね|[12１２]進化|基[础礎]|[一二]階|[一二]阶)/g

const EVOLUCIONA_DE = /\S*から進化/g
const FASE_CJK_SUELTA = /(^|\s)\S{0,2}進化/g
const MECANICA_CJK = /(テラスタル|ポケモンex|かがやく)/g

const BASURA = /[·•|¦×✕*_~^<>«»"'`´¨=+\\/•·]/g

const VIDA_SUELTA = /\b\d{2,3}0\b/g

export function nombreDeLaFranja(texto) {
  let t = String(texto || '')
  t = t.replace(BASURA, ' ')
  t = t.replace(PUNTOS_DE_VIDA, ' ')
  t = t.replace(FASE, ' ')
  t = t.replace(FASE_CJK, ' ')
  t = t.replace(VIDA_SUELTA, ' ')
  if (tieneCJK(t)) {
    t = t.replace(EVOLUCIONA_DE, ' ')
    t = t.replace(FASE_CJK_SUELTA, ' ')
    t = t.replace(MECANICA_CJK, ' ')
    const piezas = t.split(/[、。「」（）]/)[0].split(/\s+/).filter(Boolean).filter(tieneCJK)
    const primera = piezas.find((p) => p.length >= 2)
    if (primera) {
      const rachas = primera.split(/[^\p{Script=Han}\p{Script=Hiragana}\p{Script=Katakana}ー々]+/u).filter(Boolean)
      const mejor = rachas.length ? rachas.reduce((a, b) => (b.length > a.length ? b : a)) : ''
      if (mejor.length >= 2) return mejor
      return primera
    }
  }
  const limpio = t.replace(/\s{2,}/g, ' ').trim()
  return limpio || String(texto || '').trim()
}

const RELOJ = /\b\d{1,2}\s*:\s*\d{2}/
const IDIOMAS_CJK = ['ja', 'zh']

export function pareceNombreDeCarta(nombre, idioma = 'es') {
  const t = String(nombre || '').trim()
  if (!t) return { vale: false, porque: 'vacio' }
  if (RELOJ.test(t)) return { vale: false, porque: 'pantalla' }
  if (IDIOMAS_CJK.includes(String(idioma)) && !tieneCJK(t)) return { vale: false, porque: 'sin-cjk' }
  return { vale: true }
}

export function numeroDeLaFranja(texto) {
  const t = String(texto || '').normalize('NFKC')
  const conBarra = t.match(/\b(\d{1,3})\s*\/\s*\d{1,3}\b/)
  if (conBarra) return conBarra[1]
  const suelto = t.match(/\b(\d{1,3})\b/)
  return suelto ? suelto[1] : null
}
