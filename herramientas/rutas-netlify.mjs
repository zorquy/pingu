// LAS DIRECCIONES DE LA WEB, PARA LA APP (tanda 1618). En la web, Netlify
// convierte /carta/ninetales-sv03-199 en carta.html sin cambiar la dirección
// ([[redirects]] de netlify.toml, y /foro → foro.html por su cuenta). Dentro de
// la app no hay Netlify: la web va en el propio móvil y quien sirve los
// ficheros es la app (RutasWebViewClient.java en Android, RutasRouter.swift en
// iOS). Esta es la tabla que leen las dos, sacada de netlify.toml para que no
// haya dos listas que se desincronicen.
//
//   { de: '/usuario/:username', a: '/usuario.html' }   una página
//   { de: '/sprite/:n', red: true }                     va a pokedoc.es de verdad (una función)
//
// Lo que no casa con nada: /x → /x.html si existe, y si no, /404.html (eso lo
// hace la app). Los saltos a otro dominio y el /* → 404 final no entran.
export function rutasDeNetlify(toml) {
  const rutas = []
  for (const bloque of String(toml).split('[[redirects]]').slice(1)) {
    const trozo = bloque.split(/\n\s*\[/)[0]
    const de = trozo.match(/^\s*from\s*=\s*"([^"]+)"/m)?.[1]
    const a = trozo.match(/^\s*to\s*=\s*"([^"]+)"/m)?.[1]
    if (!de || !a || !de.startsWith('/') || de === '/*' || /^https?:/.test(a)) continue
    if (/conditions/.test(trozo)) continue
    if (a.startsWith('/.netlify/functions/')) rutas.push({ de, red: true })
    else rutas.push({ de, a: a.split('?')[0].split('#')[0] })
  }
  return rutas
}

// La misma resolución que hacen Android e iOS, en JS: para las pruebas y para
// comprobar al empaquetar que cada destino existe. `existe(ruta)` dice si hay
// ese fichero.
export function resolverRuta(ruta, rutas, existe) {
  let p = (ruta.split('?')[0].split('#')[0] || '/').replace(/\/+$/, '') || '/'
  for (let saltos = 0; saltos < 4; saltos++) {
    if (p === '/') return '/index.html'
    const esFichero = /\.[a-z0-9]+$/i.test(p.split('/').pop())
    if (esFichero && existe(p)) return p
    const regla = rutas.find((r) => casa(r.de, p))
    if (regla?.red) return { red: true }
    if (regla) { p = regla.a; continue }
    // Un fichero que la app no lleva dentro (un PDF, el RSS, un dibujo nuevo):
    // de pokedoc.es. Va DESPUÉS de la tabla: /usuario/ana.garcia no es un fichero.
    if (esFichero) return { red: true }
    return existe(`${p}.html`) ? `${p}.html` : '/404.html'
  }
  return '/404.html'
}

export function casa(patron, ruta) {
  const a = patron.split('/').filter(Boolean)
  const b = ruta.split('/').filter(Boolean)
  for (let i = 0; i < a.length; i++) {
    if (a[i] === '*') return true
    if (i >= b.length) return false
    if (!a[i].startsWith(':') && a[i] !== b[i]) return false
  }
  return a.length === b.length
}
