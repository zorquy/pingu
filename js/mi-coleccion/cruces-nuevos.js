export const claveDeFila = (lado, f) => `${lado}:${f.card_id}:${f.idioma || ''}:${f.variante || 'normal'}`

const filasDe = (p) => [...p.teDa.map((f) => claveDeFila('da', f)), ...p.leDas.map((f) => claveDeFila('busca', f))]

// Lo que se guarda: por persona, las claves de sus cartas.
export function fotoDeCruces(gente = []) {
  const foto = {}
  for (const p of gente) foto[p.user_id] = filasDe(p)
  return foto
}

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
