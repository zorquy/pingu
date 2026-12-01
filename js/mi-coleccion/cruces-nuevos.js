// LO NUEVO EN CRUCES (tanda 1510, B de «Lo nuevo, marcado»). PINGU: «cuando
// yo tengo la notificación y entro, no me marca que es nuevo. No sé a qué
// tengo que mirar». La persona con algo nuevo lleva «Nuevo» y la carta concreta
// «Nueva», y suben arriba. Se marca por dos caminos:
//   · el aviso que te trajo (`trade_match*`: te da una carta que buscas;
//     `trade_busca`: busca una que das). Desde la 1510 su enlace lleva a quién
//     señala (`#cruce-<id>`); los de antes, solo el nombre de la carta, y se
//     busca a quien la tenga en ese lado;
//   · lo que ha cambiado desde la última vez que abriste Cruces en ESTE
//     navegador (`fotoDeCruces`, que guarda deseos.js). La primera vez no hay
//     con qué comparar y no se marca nada: todo sería «nuevo».
// Puro: lo prueba node.

// Una carta de un lado, con su idioma y versión: la misma carta en otra
// versión es otra cosa que te da (1047), y aquí también otra cosa nueva.
export const claveDeFila = (lado, f) => `${lado}:${f.card_id}:${f.idioma || ''}:${f.variante || 'normal'}`

const filasDe = (p) => [...p.teDa.map((f) => claveDeFila('da', f)), ...p.leDas.map((f) => claveDeFila('busca', f))]

// Lo que se guarda: por persona, las claves de sus cartas.
export function fotoDeCruces(gente = []) {
  const foto = {}
  for (const p of gente) foto[p.user_id] = filasDe(p)
  return foto
}

// Lo que no estaba la última vez. `antes` null (nunca habías entrado aquí, o
// el navegador no guarda nada) = nada nuevo.
export function nuevosDesde(gente = [], antes = null) {
  const nuevos = new Map()
  if (!antes || typeof antes !== 'object') return nuevos
  for (const p of gente) {
    const vistas = new Set(Array.isArray(antes[p.user_id]) ? antes[p.user_id] : [])
    const suyas = filasDe(p).filter((k) => !vistas.has(k))
    if (suyas.length) nuevos.set(p.user_id, new Set(suyas))
  }
  return nuevos
}

// A quién señala el enlace de un aviso (`…#cruce-<id>`), o null.
export const cruceDelEnlace = (link) => /#cruce-([\w-]+)/.exec(String(link || ''))?.[1] || null

// Lo que señalan los avisos. `nombreDeFila(f)` dice el nombre de la carta de
// una fila tal como lo escribe el aviso (su `body`). Con la persona en el
// enlace y sin carta que case (la quitó, o el nombre cambió), se marca la
// persona sola: algo nuevo hay.
export function nuevosPorAvisos(gente = [], avisos = [], nombreDeFila = () => '') {
  const nuevos = new Map()
  const poner = (uid, claves) => {
    if (!nuevos.has(uid)) nuevos.set(uid, new Set())
    for (const k of claves) nuevos.get(uid).add(k)
  }
  for (const a of avisos || []) {
    if (!/^trade_/.test(a?.type || '')) continue
    const lado = a.type === 'trade_busca' ? 'busca' : 'da'
    const uid = cruceDelEnlace(a.link)
    for (const p of uid ? gente.filter((x) => x.user_id === uid) : gente) {
      const filas = lado === 'da' ? p.teDa : p.leDas
      const casan = filas.filter((f) => a.body && nombreDeFila(f) === a.body)
      if (casan.length) poner(p.user_id, casan.map((f) => claveDeFila(lado, f)))
      else if (uid) poner(p.user_id, [])
    }
  }
  return nuevos
}

// La gente con sus marcas: `nuevo` y `nuevas` (las claves), lo nuevo de cada
// lado delante (el lado enseña tres cartas y «+N»: la nueva no puede quedar
// escondida en el «+N») y las personas con algo nuevo arriba, sin cambiar el
// orden de siempre entre ellas.
export function marcarNuevos(gente = [], ...mapas) {
  const juntos = new Map()
  for (const m of mapas) for (const [uid, claves] of m || []) {
    if (!juntos.has(uid)) juntos.set(uid, new Set())
    for (const k of claves) juntos.get(uid).add(k)
  }
  if (!juntos.size) return gente
  const delante = (lado, filas, nuevas) => [...filas].sort((a, b) => Number(nuevas.has(claveDeFila(lado, b))) - Number(nuevas.has(claveDeFila(lado, a))))
  const marcada = gente.map((p) => {
    const nuevas = juntos.get(p.user_id)
    if (!nuevas) return p
    return { ...p, nuevo: true, nuevas, teDa: delante('da', p.teDa, nuevas), leDas: delante('busca', p.leDas, nuevas) }
  })
  return marcada.map((p, i) => [p, i]).sort((a, b) => Number(Boolean(b[0].nuevo)) - Number(Boolean(a[0].nuevo)) || a[1] - b[1]).map(([p]) => p)
}
