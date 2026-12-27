// LO QUE QUEDÓ A MEDIAS en el mostrador, por si se cierra sin querer. Cada cosa con lo suyo: lo
// que ibas a vender no es lo que das en un cambio.
export const medias = { vender: { V: [], C: [] }, comprar: { V: [], C: [] }, cambio: { V: [], C: [] } }
export const cuantasAMedias = (id) => { const { V, C } = medias[id]; return V.reduce((n, l) => n + l.vender, 0) + C.reduce((n, l) => n + (l.lote ? 1 : l.unidades), 0) }
