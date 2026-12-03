const COLUMNAS = 'id,market,name,name_en,serie_id,serie_name,serie_name_en,logo_path,logo_scrydex,logo_tcggo,symbol_scrydex,symbol_url,release_date,card_count_official,card_count_total,tcg_online_code,orden,oculto,tcggo_id'
const COLUMNA_SIMBOLO = 'symbol_tcggo'
// Y las gemelas (1027): opcionales que se quitan de una en una si no existen.
const COLUMNA_GEMELAS = 'tcggo_gemelos'
// Y el logo de la era de cada expansión (1363).
const COLUMNA_LOGO_ERA = 'logo_serie_tcggo'
let opcionales = [COLUMNA_SIMBOLO, COLUMNA_GEMELAS, COLUMNA_LOGO_ERA]
const columnasDeSets = () => (opcionales.length ? `${COLUMNAS},${opcionales.join(',')}` : COLUMNAS)
function quitarOpcional(texto) {
  const antes = opcionales.length
  const nombradas = opcionales.filter((c) => String(texto || '').includes(c))
  opcionales = nombradas.length ? opcionales.filter((c) => !nombradas.includes(c)) : []
  return opcionales.length < antes
}
const TROZO = 1000
const ESPERA_MS = 4000

const enCurso = new Map()

async function desdeLaCdn(mercado, fetchImpl) {
  const res = await fetchImpl(`/.netlify/functions/sets?market=${encodeURIComponent(mercado)}`, { signal: AbortSignal.timeout(ESPERA_MS) })
  if (!res.ok) throw new Error(`sets ${res.status}`)
  const cuerpo = await res.json()
  if (!Array.isArray(cuerpo?.sets)) throw new Error('sets sin lista')
  return cuerpo.sets
}

// Supabase corta a 1.000 filas sin avisar (la 808): a trozos con `.range()`.
async function desdeSupabase(mercado, cliente) {
  const filas = []
  for (let desde = 0; desde < 5 * TROZO; desde += TROZO) {
    let q = cliente.from('tcg_sets').select(columnasDeSets())
    if (mercado !== 'todos') q = q.eq('market', mercado)
    const { data, error } = await q
      .order('release_date', { ascending: false, nullsFirst: false })
      .order('id')
      .range(desde, desde + TROZO - 1)
    if (error && opcionales.length && /42703|does not exist/.test(`${error.code} ${error.message}`) && quitarOpcional(`${error.message}`)) {
      desde -= TROZO
      continue
    }
    if (error) throw error
    filas.push(...(data || []).filter((s) => !s.oculto))
    if ((data || []).length < TROZO) break
  }
  return filas
}

export function setsDelCatalogo(mercado, { cliente, fetchImpl = fetch } = {}) {
  if (enCurso.has(mercado)) return enCurso.get(mercado)
  const p = desdeLaCdn(mercado, fetchImpl)
    .catch(async () => {
      if (!cliente) cliente = (await import('./supabase.js')).supabase
      return desdeSupabase(mercado, cliente)
    })
    .catch((e) => {
      enCurso.delete(mercado)
      throw e
    })
  enCurso.set(mercado, p)
  return p
}

// Para quien vuelve a pedir después de cambiar algo (o para las pruebas).
export function olvidarSets() {
  enCurso.clear()
}
