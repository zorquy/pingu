// VALORAR A UNA TIENDA O A UNA PERSONA (1750), la parte que comparten la web y la app: los motivos, la nota, las frases y
// cuándo se puede. Sin tocar la página ni la red. Los motivos son los mismos que admite `valorar` en la base: uno que no
// esté allí se pierde en silencio.
import { caritaDe } from './cambios-hechos.js'

// clave → [icono de js/icons.js, texto]
export const MOTIVOS = {
  rapido: ['zap', 'Envío rápido'],
  protegida: ['shield', 'Bien protegida'],
  como_decia: ['check', 'Tal como decía'],
  trato: ['messageSquare', 'Buen trato'],
  puntual: ['clock', 'Puntual'],
  tardo: ['clock', 'Tardó mucho'],
  mal_protegida: ['package', 'Mal protegida'],
  no_era: ['x', 'No era como decía'],
  faltaba: ['triangleAlert', 'Faltaba algo'],
  no_llego: ['package', 'No ha llegado'],
  no_vino: ['clock', 'No vino'],
  mal_trato: ['messageSquare', 'Mal trato'],
}

// En mano no se pregunta por el envío: no lo hubo.
export function motivosPara(valor, { enMano = false, sinLlegar = false } = {}) {
  if (valor === 'bien') return enMano ? ['puntual', 'como_decia', 'trato'] : ['rapido', 'protegida', 'como_decia', 'trato']
  if (sinLlegar) return ['no_llego', 'mal_trato']
  return enMano ? ['no_vino', 'no_era', 'faltaba', 'mal_trato'] : ['tardo', 'mal_protegida', 'no_era', 'faltaba', 'mal_trato']
}

export const MAX_TEXTO = 300
const miles = (n) => (Number(n) || 0).toLocaleString('es-ES', { useGrouping: 'always' })

// Hasta tres compras valoradas no hay nota: con una sola mala sería un 0 % que no dice nada de la tienda.
export const HACEN_FALTA = 3
export function notaDe({ total = 0, bien = 0 } = {}) {
  const n = Number(total) || 0
  if (n < HACEN_FALTA) return { nueva: true, clave: 'nuevo', texto: 'Nueva', pct: null, total: n }
  const c = caritaDe({ hechos: n, bien: Number(bien) || 0, problemas: n - (Number(bien) || 0) })
  return { nueva: false, ...c, total: n }
}
export const comprasValoradas = (n) => (Number(n) === 1 ? '1 compra valorada' : n ? `${miles(n)} compras valoradas` : 'Aún sin valoraciones')
export const cuantosBien = (nota, tienda) => {
  const que = tienda ? (nota.total === 1 ? 'compra' : 'compras') : nota.total === 1 ? 'trato valorado' : 'tratos valorados'
  return nota.pct == null ? `${miles(nota.total)} ${que}` : `El ${nota.pct} % de ${miles(nota.total)} ${que} ${nota.total === 1 ? 'fue' : 'fueron'} bien`
}

export const TIPO_DE_TRATO = { cambio: ['arrowLeftRight', 'Un cambio'], venta: ['coins', 'Una venta'], compra: ['store', 'Una compra'] }

// Dónde sale lo que vas a escribir, antes de enviarlo.
export const dondeSale = (aQuien, nombre) => (aQuien === 'tienda' ? 'Sale en su tienda con tu nombre.' : `Sale en el perfil de ${nombre || 'esa persona'} sin tu nombre.`)

// Lo que se dice cuando ya está: [título, frase]. `e`: lo de `valoraciones_estado`.
export function yaValorado(e, nombre) {
  if (!e?.mia) return null
  if (e.a_quien === 'tienda') return e.mia.visible ? ['Tu opinión está en su tienda', e.puede ? 'Puedes cambiarla durante 30 días' : ''] : ['Hemos quitado tu opinión', '']
  if (e.mia.visible) return ['Ya lo has valorado', '']
  return ['Tu opinión está guardada', `Sale cuando ${nombre || e.nombre || 'la otra persona'} también valore, o en 14 días`]
}

// «No me ha llegado»: a los 14 días de mandarla (o de decir que te la dio).
export const DIAS_SIN_LLEGAR = 14
export function mandadaAt(o) {
  const paso = (o?.pasos || []).filter((x) => (x.que === 'enviada' || x.que === 'entregada') && x.at).map((x) => x.at).sort().at(-1)
  return paso || o?.updated_at || null
}
export function puedeNoLlega(o, ahora = Date.now()) {
  if (o?.soy !== 'comprador' || o.estado !== 'hecha' || o.recibida_at || !('no_llega_at' in o) || o.no_llega_at) return false
  const t = new Date(mandadaAt(o) || NaN).getTime()
  return Number.isFinite(t) && ahora - t >= DIAS_SIN_LLEGAR * 864e5
}
export const textoDeNoLlego = (o) => (o?.envio === 'correo' ? 'No me ha llegado' : 'Aún no la tengo')
// Una compra se valora cuando ya se tiene, o cuando se ha dicho que no llega.
export const seValora = (o) => o?.soy === 'comprador' && o.estado === 'hecha' && Boolean(o.recibida_at || o.no_llega_at)
