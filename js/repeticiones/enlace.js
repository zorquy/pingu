
const PREFIJO = 'p='
const PREFIJO_PLANO = 't='

function aBase64Url(bytes) {
  let bin = ''
  for (let i = 0; i < bytes.length; i += 0x8000) bin += String.fromCharCode(...bytes.subarray(i, i + 0x8000))
  return btoa(bin).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '')
}

function deBase64Url(texto) {
  const b64 = texto.replace(/-/g, '+').replace(/_/g, '/')
  const bin = atob(b64 + '='.repeat((4 - (b64.length % 4)) % 4))
  const out = new Uint8Array(bin.length)
  for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i)
  return out
}

async function pasarPor(bytes, transformador) {
  const flujo = new Blob([bytes]).stream().pipeThrough(transformador)
  return new Uint8Array(await new Response(flujo).arrayBuffer())
}

// El registro → lo que va detrás del `#`.
export async function empaquetar(registro) {
  const bytes = new TextEncoder().encode(String(registro || ''))
  if (typeof CompressionStream !== 'function') return PREFIJO_PLANO + aBase64Url(bytes)
  return PREFIJO + aBase64Url(await pasarPor(bytes, new CompressionStream('deflate-raw')))
}

export async function desempaquetar(hash) {
  const h = String(hash || '').replace(/^#/, '')
  try {
    if (h.startsWith(PREFIJO_PLANO)) return new TextDecoder().decode(deBase64Url(h.slice(PREFIJO_PLANO.length)))
    if (!h.startsWith(PREFIJO)) return null
    if (typeof DecompressionStream !== 'function') throw new Error('sin descompresor')
    const bytes = await pasarPor(deBase64Url(h.slice(PREFIJO.length)), new DecompressionStream('deflate-raw'))
    return new TextDecoder().decode(bytes)
  } catch {
    return null
  }
}

export const esEnlaceDeRepeticion = (hash) => /^#?(p|t)=/.test(String(hash || ''))
