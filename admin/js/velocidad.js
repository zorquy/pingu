import { notaDeVital } from '../../js/vitales.js'

export const MINIMO_DE_MEDIDAS = 20

const PESO = { mal: 2, regular: 1, bien: 0, '': 0 }

export function gravedad(f) {
  return PESO[notaDeVital('lcp', f.lcp_p75)] + PESO[notaDeVital('inp', f.inp_p75)] + PESO[notaDeVital('cls', f.cls_p75 == null ? null : Number(f.cls_p75))]
}

export function ordenarPorLentitud(filas) {
  const fiable = (f) => (Number(f.visitas) || 0) >= MINIMO_DE_MEDIDAS
  return [...(filas || [])].sort((a, b) =>
    Number(fiable(b)) - Number(fiable(a)) ||
    gravedad(b) - gravedad(a) ||
    (Number(b.lcp_p75) || 0) - (Number(a.lcp_p75) || 0) ||
    (Number(b.visitas) || 0) - (Number(a.visitas) || 0))
}

const UMBRAL = {
  lcp: { veces: 1.2, minimo: 300 },
  inp: { veces: 1.25, minimo: 50 },
  cls: { veces: 1.5, minimo: 0.05 },
}
const CAMPOS = { lcp: ['lcp_p75', 'lcp_antes'], inp: ['inp_p75', 'inp_antes'], cls: ['cls_p75', 'cls_antes'] }

export function cambioDe(f, tipo) {
  const [ahora, antes] = CAMPOS[tipo].map((k) => (f[k] == null ? null : Number(f[k])))
  if (ahora == null || antes == null) return null
  return { ahora, antes, dif: ahora - antes }
}

export function empeora(f, tipo) {
  if ((Number(f.visitas) || 0) < MINIMO_DE_MEDIDAS || (Number(f.visitas_antes) || 0) < MINIMO_DE_MEDIDAS) return false
  const c = cambioDe(f, tipo)
  if (!c) return false
  const u = UMBRAL[tipo]
  return c.dif >= u.minimo && c.ahora >= c.antes * u.veces
}

// Las páginas que han ido a peor, la que más arriba, y en qué.
export function empeoradas(filas) {
  return ordenarPorLentitud(filas)
    .map((f) => ({ path: f.path, en: ['lcp', 'inp', 'cls'].filter((t) => empeora(f, t)) }))
    .filter((x) => x.en.length)
}

// «+0,6 s», «−40 ms», «+0,08»: el cambio con su signo, para la tabla.
export function textoDeCambio(tipo, dif) {
  if (dif == null || !Number.isFinite(dif)) return ''
  const signo = dif > 0 ? '+' : dif < 0 ? '−' : '±'
  const a = Math.abs(dif)
  if (tipo === 'lcp') return `${signo}${(a / 1000).toLocaleString('es-ES', { minimumFractionDigits: 1, maximumFractionDigits: 1 })} s`
  if (tipo === 'inp') return `${signo}${Math.round(a)} ms`
  return `${signo}${a.toLocaleString('es-ES', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`
}

// La frase del aviso de arriba: qué página, en qué y cuánto.
const QUE = { lcp: 'tarda más en verse', inp: 'responde más lento a los toques', cls: 'salta más al cargar' }
export function fraseDeEmpeoro(f, tipos) {
  const partes = tipos.map((t) => `${QUE[t]} (${textoDeCambio(t, cambioDe(f, t)?.dif)})`)
  const lista = partes.length > 1 ? `${partes.slice(0, -1).join(', ')} y ${partes.at(-1)}` : partes[0]
  return `${f.path} ${lista}`
}
