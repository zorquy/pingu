// ¿HAY UNA VERSIÓN NUEVA? (1696) Lo dice `app-version.json` de la web, que se cambia al publicar una: `ultima` y `minima`
// son números de PAQUETE, y `android`/`ios`, su enlace en la tienda. Sin enlace no se avisa: no habría adónde ir.
// 'obliga' solo si la que tienes ya no funciona (`minima`); 'avisa', una vez por versión.
export function queHacer(info, paquete, sistema, vista = null) {
  if (!info || typeof info !== 'object') return null
  const n = (x) => (Number.isFinite(Number(x)) ? Number(x) : 0)
  if (paquete < n(info.minima)) return 'obliga'
  if (paquete < n(info.ultima) && info[sistema] && String(vista) !== String(info.ultima)) return 'avisa'
  return null
}
