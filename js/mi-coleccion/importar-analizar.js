// Leer un CSV y buscar cada fila en el catálogo, sin pantalla (tanda 1662): lo usan la web
// (importar.js) y la app. Lo que se enseña y cómo se guarda es cosa de cada una.
import { supabase } from '../supabase.js'
import * as datos from './datos.js'
import { leerCsv, reconocerColumnas, faltanColumnas, entradasDe, emparejar, mercadoDeEntrada, merecePorElOtro } from './importar-csv.js'
import { consultaDeTcgdex, idDeTcgdex } from './cardmarket-wants.js'

async function setsConCodigo(mercado) {
  const { data, error } = await supabase
    .from('tcg_sets')
    .select('id,name,name_en,tcg_online_code')
    .eq('market', mercado)
    .limit(1000)
  if (error) throw error
  return data || []
}

async function ataquesEnIngles(ids, mercado) {
  const out = new Map()
  const nombres = (l) => (Array.isArray(l) ? l.map((x) => x?.name).filter(Boolean) : [])
  const { data } = await supabase.from('tcg_cards').select('id,attacks,abilities,detalle_lang').eq('market', mercado).in('id', ids)
  const preguntar = []
  for (const c of data || []) {
    if (c.detalle_lang === 'en' && nombres(c.attacks).length) out.set(c.id, [...nombres(c.abilities), ...nombres(c.attacks)])
    else if (idDeTcgdex(c.id)) preguntar.push(c.id)
  }
  if (preguntar.length) {
    try {
      const r = await fetch('https://api.tcgdex.net/v2/graphql', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ query: consultaDeTcgdex(preguntar.slice(0, 40)) }) })
      const j = r.ok ? await r.json() : null
      preguntar.slice(0, 40).forEach((id, k) => {
        const c = j?.data?.[`c${k}`]
        if (c) out.set(id, [...nombres(c.abilities), ...nombres(c.attacks)])
      })
    } catch {
      // Sin TCGdex no hay desempate: la fila sale en «no encontradas».
    }
  }
  return out
}

// { listas, perdidas, origen, columnas, sinUsar, nombreDeSet } o un Error con lo que falta.
export async function analizarCsv(texto, { modo = 'auto', idiomaSiFalta = 'es', alBuscar = null } = {}) {
  const filas = leerCsv(texto)
  if (filas.length < 2) throw new Error('No veo ninguna fila: pega el CSV con su cabecera y al menos una carta.')
  const { columnas, origen, sinUsar } = reconocerColumnas(filas[0])
  const faltan = faltanColumnas({ columnas })
  if (faltan.length) throw new Error(`En la cabecera no encuentro ${faltan.join(' ni ')}. Las columnas que veo: ${filas[0].join(', ')}.`)
  const entradas = entradasDe(filas.slice(1), columnas, { idiomaSiFalta, origen })
  alBuscar?.(entradas.length)
  // Cada línea en el catálogo de su idioma (1592), sin cambiar de región antes:
  // un CSV con españolas y japonesas entra de una vez. «Catálogo» lo puede forzar.
  const setsDe = new Map()
  const conSets = async (m) => {
    if (!setsDe.has(m)) setsDe.set(m, await setsConCodigo(m))
    return setsDe.get(m)
  }
  const buscarEn = async (m, lote) => emparejar(lote, {
    sets: await conSets(m),
    cartasDeSet: (setId) => datos.cartasDeSet(setId, m),
    cartaPorId: async (id) => (await datos.cartasPorIds([id], m)).get(id) || null,
    // El id de producto de Cardmarket (1459): el de su export y el de TheHobbyClub.
    cartasPorCardmarket: (ids) => datos.cartasPorCardmarket(ids, m),
    ataquesDe: (ids) => ataquesEnIngles(ids, m),
    mercado: m,
  })
  const r0 = { listas: [], perdidas: [] }
  for (const m of ['WEST', 'JP']) {
    const lote = entradas.filter((e) => mercadoDeEntrada(e, modo) === m)
    if (!lote.length) continue
    const r = await buscarEn(m, lote)
    r0.listas.push(...r.listas)
    r0.perdidas.push(...r.perdidas)
  }
  // Las de una expansión que su catálogo no conoce, en el otro (solo en «Según el idioma»).
  if (modo === 'auto') {
    const otra = r0.perdidas.filter(merecePorElOtro)
    for (const m of ['WEST', 'JP']) {
      const lote = otra.filter((p) => mercadoDeEntrada(p.entrada, 'auto') !== m).map((p) => p.entrada)
      if (!lote.length) continue
      const r = await buscarEn(m, lote)
      const halladas = new Set(r.listas.map((l) => l.entrada))
      r0.listas.push(...r.listas)
      r0.perdidas = r0.perdidas.filter((p) => !halladas.has(p.entrada))
    }
  }
  // Una carta del catálogo japonés sin idioma en el fichero es japonesa, no del
  // idioma de «si el fichero no lo dice» (que piensa en las occidentales).
  for (const l of r0.listas) if ((l.linea.market || l.carta.market) === 'JP' && !l.entrada.idiomaDelFichero) l.linea.idioma = 'ja'
  // En el orden del fichero, como antes.
  const orden = new Map(entradas.map((e, i) => [e, i]))
  r0.listas.sort((x, y) => orden.get(x.entrada) - orden.get(y.entrada))
  r0.perdidas.sort((x, y) => orden.get(x.entrada) - orden.get(y.entrada))
  const nombreDeSet = new Map([...setsDe.values()].flat().map((s) => [s.id, s.name || s.name_en]))
  return { ...r0, origen, columnas, sinUsar, nombreDeSet }
}
