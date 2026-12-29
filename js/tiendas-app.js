// LAS DOS TIENDAS DE APPS (tanda 1741): los botones, y el enlace que abre la app.
// Puro y sin importar nada: lo usan la web (js/tira-app.js, Ajustes) y
// generar-tiendas.mjs, que escribe los botones en cada página cuando la app está
// en las DOS. Los enlaces salen de app-version.json; aquí no hay otra copia.
export const PAQUETE = 'es.pokedoc.app'

const DIBUJO = {
  ios: '<svg width="22" height="22" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M16.4 12.6c0-2.3 1.9-3.4 2-3.5-1.1-1.6-2.8-1.8-3.4-1.8-1.4-.1-2.8.9-3.5.9s-1.8-.8-3-.8c-1.5 0-3 .9-3.8 2.3-1.6 2.8-.4 7 1.2 9.3.8 1.1 1.7 2.4 2.9 2.3 1.2 0 1.6-.7 3-.7s1.8.7 3 .7c1.3 0 2.1-1.1 2.8-2.2.9-1.3 1.3-2.5 1.3-2.6 0 0-2.5-1-2.5-3.9zM14.1 5.7c.6-.8 1.1-1.8.9-2.9-.9 0-2 .6-2.7 1.4-.6.7-1.1 1.8-1 2.8 1.1.1 2.2-.5 2.8-1.3z"/></svg>',
  android: '<svg width="22" height="22" viewBox="0 0 24 24" aria-hidden="true"><path fill="#00a0ff" d="M4 2.4v19.2L13.6 12z"/><path fill="#00c853" d="M4 2.4 13.6 12l3-3z"/><path fill="#ff3d47" d="M4 21.6 13.6 12l3 3z"/><path fill="#ffc400" d="M16.6 9 21.2 12l-4.6 3-3-3z"/></svg>',
}
export const TIENDAS = {
  ios: { nombre: 'App Store', verbo: 'Descárgala en' },
  android: { nombre: 'Google Play', verbo: 'Consíguela en' },
}

// Solo valen los enlaces de verdad de cada tienda: uno a medias no enciende nada.
export function enlacesValidos(v) {
  const ios = String(v?.ios || '').trim(), android = String(v?.android || '').trim()
  return /^https:\/\/apps\.apple\.com\/[\w./%-]*id\d+/.test(ios) && android.startsWith(`https://play.google.com/store/apps/details?id=${PAQUETE}`) ? { ios, android } : null
}
export const idDeApple = (url) => /id(\d+)/.exec(url || '')?.[1] || null

const seguro = (u) => String(u).replace(/&/g, '&amp;').replace(/"/g, '&quot;')
export const botonDeTienda = (cual, url) => `<a class="tienda-app" data-tienda="${cual}" href="${seguro(url)}" target="_blank" rel="noopener">${DIBUJO[cual]}<span><small>${TIENDAS[cual].verbo}</small><b>${TIENDAS[cual].nombre}</b></span></a>`
export const botonesDeTiendas = ({ ios, android }) => `<div class="tiendas-app">${botonDeTienda('ios', ios)}${botonDeTienda('android', android)}</div>`

// Los que lleva puestos la página (el generador los escribe en el pie), o null si está apagado.
export function enlacesDeLaPagina(doc = document) {
  const de = (s) => doc.querySelector(`a[data-tienda="${s}"]`)?.getAttribute('href')
  return enlacesValidos({ ios: de('ios'), android: de('android') })
}

// «Abrir» en Android: la app por su esquema (vale para cualquier dirección, no solo
// las que abre sola), y si ya no la tienes, su ficha de la tienda.
export function enlaceAbrir({ pathname = '/', search = '' }, tienda) {
  const donde = `${pathname.replace(/^\//, '').replace(/\.html$/, '')}${search}`
  return `intent://${donde === 'index' ? '' : donde}#Intent;scheme=${PAQUETE};package=${PAQUETE};S.browser_fallback_url=${encodeURIComponent(tienda)};end`
}
