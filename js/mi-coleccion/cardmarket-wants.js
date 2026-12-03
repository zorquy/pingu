
export const esPokemon = (category) => ['Pokemon', 'Pokémon'].includes(category)

const limpio = (t) => String(t || '').replace(/\s*\[[^\]]*\]/g, '').replace(/\s+/g, ' ').trim()

export function lineaParaCardmarket({ cantidad = 1, nombre, ataques = [], pokemon = false } = {}) {
  const n = limpio(nombre)
  if (!n) return null
  const extra = (ataques || []).map(limpio).filter(Boolean)
  if (pokemon && !extra.length) return null
  return `${Math.max(1, Math.round(Number(cantidad) || 1))}x ${[n, ...extra].join(' ')}`
}

export function textoDeWants(filas) {
  const porCarta = new Map()
  for (const f of filas || []) {
    if (!f?.card_id) continue
    const ya = porCarta.get(f.card_id)
    if (ya) ya.cantidad = Math.max(ya.cantidad, Number(f.cantidad) || 1)
    else porCarta.set(f.card_id, { ...f, cantidad: Number(f.cantidad) || 1 })
  }
  const porTexto = new Map()
  const sinDatos = []
  for (const f of porCarta.values()) {
    const l = lineaParaCardmarket({ ...f, cantidad: 1 })
    if (!l) {
      sinDatos.push(f)
      continue
    }
    const texto = l.replace(/^\d+x /, '')
    porTexto.set(texto, Math.min(99, (porTexto.get(texto) || 0) + Math.max(1, Math.round(Number(f.cantidad) || 1))))
  }
  const lineas = [...porTexto].map(([texto, n]) => `${n}x ${texto}`)
  return { texto: lineas.join('\n'), lineas: lineas.length, sinDatos }
}

export function datosEnIngles(carta, ingles = null) {
  if (!carta) return null
  const pokemon = esPokemon(carta.category)
  const nombres = (l) => (Array.isArray(l) ? l.map((x) => x?.name).filter(Boolean) : [])
  const guardadoEnIngles = carta.detalle_lang === 'en'
  const nombre = carta.name_en || (guardadoEnIngles ? carta.name : null) || ingles?.name || null
  if (!pokemon) return nombre ? { nombre, ataques: [], pokemon } : null
  const ataques = guardadoEnIngles && nombres(carta.attacks).length
    ? [...nombres(carta.abilities), ...nombres(carta.attacks)]
    : ingles
      ? [...nombres(ingles.abilities), ...nombres(ingles.attacks)]
      : []
  return nombre && ataques.length ? { nombre, ataques, pokemon } : null
}

export const idDeTcgdex = (id) => (id && !/^(tcggo|mano)-/.test(id) ? id : null)
export function faltaPreguntar(carta) {
  if (!carta || !idDeTcgdex(carta.id)) return false
  return !datosEnIngles(carta)
}

// La consulta a TCGdex (GraphQL) para un trozo de ids: un alias por carta.
export function consultaDeTcgdex(ids) {
  const campos = 'name attacks { name } abilities { name }'
  return `{ ${ids.map((id, i) => `c${i}: card(id: ${JSON.stringify(id)}) { ${campos} }`).join(' ')} }`
}

const IDIOMA_CM = { es: 'Spanish', en: 'English', fr: 'French', de: 'German', it: 'Italian', pt: 'Portuguese', ja: 'Japanese', ko: 'Korean', zh: 'Chinese' }
const CABECERA_DOY = ['idProduct', 'Count', 'Name', 'Expansion', 'Number', 'Language', 'Condition', 'isFoil', 'Comments']
const celda = (v) => {
  const s = v === null || v === undefined ? '' : String(v)
  return /[",\n\r;]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s
}
export function csvDeLoQueDoy(filas) {
  const out = [CABECERA_DOY]
  for (const { linea: l, carta: c } of filas || []) {
    if (!l || !c) continue
    out.push([
      c.cm_id_product_propio || '',
      Number(l.cambio) || Number(l.cantidad) || 1,
      c.name_en || c.name || '',
      c.tcg_sets?.name_en || c.tcg_sets?.name || c.set_id || '',
      c.local_id || '',
      IDIOMA_CM[l.idioma] || l.idioma || '',
      l.estado || 'NM',
      l.variante === 'reverse' ? 'true' : '',
      l.gradeo || '',
    ])
  }
  return out.map((f) => f.map(celda).join(',')).join('\r\n') + '\r\n'
}
