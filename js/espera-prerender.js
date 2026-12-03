export function fetchQueEspera(fetchImpl = (...a) => fetch(...a), doc = globalThis.document) {
  return (recurso, opciones = {}) => {
    const metodo = String(opciones?.method || recurso?.method || 'GET').toUpperCase()
    if (doc?.prerendering && metodo !== 'GET' && metodo !== 'HEAD') {
      return new Promise((ok) => doc.addEventListener('prerenderingchange', ok, { once: true })).then(() => fetchImpl(recurso, opciones))
    }
    return fetchImpl(recurso, opciones)
  }
}
