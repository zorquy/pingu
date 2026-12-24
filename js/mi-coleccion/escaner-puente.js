// EL MÓVIL HACE DE ESCÁNER DEL ORDENADOR (tanda 1687): lo que se dicen los dos. Lo usan la web y la app,
// así que aquí no hay ni DOM ni React. El canal es de usar y tirar y su nombre no se adivina: quien no
// ha visto el QR no puede ni mirar ni meter nada.
export const temaDe = (codigo) => `escaner-${codigo}`
export const EVENTO = 'escaner'
export const codigoBueno = (c) => (/^[0-9a-f]{32}$/.test(String(c || '')) ? String(c) : null)
export const codigoNuevo = () => [...crypto.getRandomValues(new Uint8Array(16))].map((b) => b.toString(16).padStart(2, '0')).join('')

const IDIOMA = /^[a-z]{2}(-[a-z]{2})?$/i, CORTO = /^[\w .:-]{1,40}$/
// Lo que llega viene de fuera: solo pasa lo que tiene forma de carta, y la carta se busca en el catálogo.
export function cartaQueLlega(p) {
  if (p?.t !== 'carta' || !CORTO.test(String(p.id || '')) || !CORTO.test(String(p.card_id || '')) || !IDIOMA.test(String(p.idioma || ''))) return null
  const corto = (v, si) => (CORTO.test(String(v || '')) ? String(v) : si)
  return { id: String(p.id), card_id: String(p.card_id), idioma: String(p.idioma), estado: corto(p.estado, 'NM'), variante: corto(p.variante, 'normal'), cantidad: Math.min(99, Math.max(1, Math.round(Number(p.cantidad)) || 1)) }
}

// Lo que hay que contar de una lista a la siguiente: las nuevas, las que cambian y las que se quitan.
export function loQueCambia(antes, lista) {
  const ahora = new Map(lista.map((f) => [String(f.id), JSON.stringify(f)]))
  const envios = [...antes.keys()].filter((id) => !ahora.has(id)).map((id) => ({ t: 'quitar', id }))
  for (const f of [...lista].reverse()) if (antes.get(String(f.id)) !== ahora.get(String(f.id))) envios.push({ t: 'carta', ...f, id: String(f.id) })
  return { envios, ahora }
}
