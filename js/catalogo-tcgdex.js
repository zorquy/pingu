
import { MERCADO_POR_DEFECTO } from './mercados.js'
import { imagePathFromUrl } from './carta-detalle.js'

function fecha(valor) {
  return /^\d{4}-\d{2}-\d{2}$/.test(valor || '') ? valor : null
}

export function fechaDeSet(set) {
  return fecha(set?.releaseDate)
}

// El código de TCG Live de un set, normalizado.
//
// Comprobado contra los tipos del SDK oficial (@tcgdex/sdk):
// `Set.tcgOnline?: string`. Está en el Set completo, no en SetResume.
// OJO CON EL NOMBRE DEL CAMPO (tanda 345): `tcgOnline` es el código de
// Pokémon TCG **Online**, la plataforma vieja, que cerró en 2023 — y
// TCGdex dejó de rellenarlo entonces. Para todo lo posterior viene
// vacío, así que esta función devuelve null y NO es un fallo suyo: el
// dato no existe arriba. Los códigos de TCG **Live** (PBL, SSP, TWM…)
// salen de una lista curada a mano.
export function codigoLiveDeSet(set) {
  const bruto = set?.tcgOnline
  if (typeof bruto !== 'string') return null
  const limpio = bruto.trim().toUpperCase()
  return /^[A-Z0-9]{2,6}$/.test(limpio) ? limpio : null
}

export function setToRow(set, market = MERCADO_POR_DEFECTO) {
  const fila = {
    id: set.id,
    market,
    name: set.name || set.id,
    logo_path: imagePathFromUrl(set.logo),
    symbol_url: set.symbol || null,
    release_date: fecha(set.releaseDate),
    card_count_total: set.cardCount?.total ?? null,
    card_count_official: set.cardCount?.official ?? null,
  }
  const codigo = codigoLiveDeSet(set)
  if (codigo) fila.tcg_online_code = codigo
  if (set.serie?.id) fila.serie_id = set.serie.id
  if (set.serie?.name) fila.serie_name = set.serie.name
  return fila
}

export function cardToRow(card, setId, market = MERCADO_POR_DEFECTO) {
  return {
    id: card.id,
    set_id: setId,
    market,
    local_id: String(card.localId ?? ''),
    name: card.name || card.id,
    image_path: imagePathFromUrl(card.image),
  }
}

export function sinDuplicados(filas, claves) {
  const vistas = new Set()
  const limpias = []
  let repetidas = 0
  for (const f of filas) {
    const clave = claves.map((c) => f[c]).join('\u0000')
    if (vistas.has(clave)) {
      repetidas++
      continue
    }
    vistas.add(clave)
    limpias.push(f)
  }
  return { filas: limpias, repetidas }
}

// ── Las filas que traen foto y las que no, por separado (tanda 487) ──
//
// `cardToRow` pone `image_path: null` cuando la API se calla el campo. Y
// se lo calla en MILES de cartas asiáticas cuyo fichero SÍ está publicado
// en su servidor de imágenes: medido el 2026-10-03, en japonés la API dice
// 3.882 con imagen y existen 7.365.
//
// Esos null son inofensivos al INSERTAR —la columna nace vacía igual— y
// destructivos al REIMPORTAR: las dos importaciones escriben con
// `merge-duplicates`, así que un null PISA una foto que ya estuviera
// guardada. O sea que «importar los que faltan» o «reimportar un set»
// borraría todo lo que se haya encontrado buscando el fichero a mano, y
// **no daría ningún error**: la carta se queda sin foto y además marcada
// como ya mirada.
//
// Y no vale con omitir la clave y ya: PostgREST exige que todos los
// objetos de UNA sentencia tengan LAS MISMAS claves, así que son dos
// sentencias — las que traen foto la escriben, y las que no, no la
// mencionan. Una columna que no se menciona no se toca.
//
// Lo mismo valdría para cualquier otra columna que rellene alguien de
// fuera de la importación: si la API la deja a null y otro la cura, la
// importación no puede mandarla.
export function porImagen(filas) {
  const con = []
  const sin = []
  for (const f of filas || []) {
    if (!f) continue
    if (f.image_path) {
      con.push(f)
      continue
    }
    const { image_path: _fuera, ...resto } = f
    void _fuera
    sin.push(resto)
  }
  return { con, sin }
}
