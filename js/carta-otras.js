// Lo que se sabe de una carta además de ella misma: el detalle que falta (TCGdex), sus otras
// versiones y dónde se habla de ella. Vivía dentro de js/carta.js; salió en la 1639 porque la
// ficha única de la app (js/app-ficha.js) enseña lo mismo sin salir de la carta.
import { supabase } from './supabase.js'
import { esDelTCG, nombreDeSet, nombreDeCarta } from './catalogo-series.js'
import { detalleEnEspanol, IDIOMAS_DE_FICHA, completarNombres, detalleDeCarta, urlDeCartaEnIdioma } from './carta-detalle.js'
import { escapeHtml } from './html.js'
import { esLaMismaCarta, huellaDeCarta, idiomaDeFicha, rutaDeCarta, urlDeImagen, rarezaDeCarta } from './carta-nucleo.js'

export async function conDetalleDeTCGdex(carta, idiomas = undefined) {
  try {
    const encontrado = await detalleEnEspanol(carta.id, async (url) => {
      const res = await fetch(url, { headers: { Accept: 'application/json' } })
      if (!res.ok) return null
      return res.json()
    }, idiomas)
    if (!encontrado) return carta
    const mezcla = { ...encontrado.fila, ...carta }
    for (const [k, v] of Object.entries(encontrado.fila)) {
      if (carta[k] === null || carta[k] === undefined) mezcla[k] = v
    }
    if (encontrado.nombre && encontrado.idioma !== 'en') mezcla.name_es = encontrado.nombre
    mezcla.detalle_lang = encontrado.idioma
    mezcla.detalle_at = carta.detalle_at || new Date().toISOString()
    return mezcla
  } catch {
    return carta
  }
}

export async function conNombresDeTCGdex(carta) {
  try {
    const res = await fetch(urlDeCartaEnIdioma(carta.id, 'en'), { headers: { Accept: 'application/json' } })
    if (!res.ok) return carta
    const otra = detalleDeCarta(await res.json())
    const lista = completarNombres(carta, otra)
    // Si el inglés tampoco los tiene, la misma carta: así no se repinta para nada.
    return lista.attacks === carta.attacks && lista.abilities === carta.abilities ? carta : lista
  } catch {
    return carta
  }
}

const CANDIDATAS_QUE_SE_COMPLETAN = 8

function porCercania(carta) {
  return (a, b) => Number(b.set_id === carta.set_id) - Number(a.set_id === carta.set_id)
}

async function conTextoDeReglas(candidatas, carta) {
  const faltan = candidatas
    .filter((v) => !Array.isArray(v.attacks) || !v.attacks.length)
    .sort(porCercania(carta))
    .slice(0, CANDIDATAS_QUE_SE_COMPLETAN)
  if (!faltan.length) return candidatas

  const idiomas = [...new Set([idiomaDeFicha(carta), ...IDIOMAS_DE_FICHA])]
  const completadas = new Map()
  await Promise.all(
    faltan.map(async (v) => {
      const completa = await conDetalleDeTCGdex(v, idiomas)
      if (completa !== v) completadas.set(v.id, completa)
    })
  )
  return candidatas.map((v) => completadas.get(v.id) || v)
}

// Las otras versiones de la misma carta (su reimpresión, la full art…), en HTML, o ''.
export async function versionesHtml(carta, mercado = carta.market || 'WEST') {
  if (!huellaDeCarta(carta)) return ''

  const { data, error } = await supabase
    .from('tcg_cards')
    .select('id,market,name,name_es,name_en,local_id,image_path,image_scrydex,image_tcggo,rarity,rarity_en,set_id,category,hp,stage,types,attacks,detalle_lang,tcg_sets(name,name_en,serie_id,serie_name_en)')
    .eq('market', mercado)
    .eq('name', carta.name)
    .neq('id', carta.id)
    .limit(60)
  if (error || !data?.length) return ''

  const candidatas = data.filter((v) => esDelTCG({ id: v.set_id, serie_id: v.tcg_sets?.serie_id }))

  const mismas = (await conTextoDeReglas(candidatas, carta))
    .filter((v) => esLaMismaCarta(carta, v))
    .slice(0, 12)
  if (!mismas.length) return ''

  return mismas
    .map((v) => {
      const img = urlDeImagen(v.image_path, 'low', mercado)
      const pie = [v.local_id, rarezaDeCarta(v)].filter(Boolean).join(' · ')
      return (
        `<a class="carta-version" href="${escapeHtml(rutaDeCarta(v))}" data-marca-carta="${escapeHtml(v.id)}">` +
        (img
          ? `<img src="${escapeHtml(img)}" alt="" width="245" height="337" loading="lazy" decoding="async">`
          : '<span class="carta-version-vacia"></span>') +
        `<span class="carta-version-pie">${escapeHtml(pie)}</span>` +
        `<span class="carta-version-set">${escapeHtml(nombreDeSet(v.tcg_sets))}</span>` +
        '</a>'
      )
    })
    .join('')
}

const LETRAS_MINIMAS_PARA_BUSCAR = 4

// Las guías y los temas del foro que hablan de ella, en HTML, o ''.
export async function mencionesHtml(carta) {
  const nombre = String(nombreDeCarta(carta) || '').trim()
  if (nombre.length < LETRAS_MINIMAS_PARA_BUSCAR) return ''

  const [guias, temas] = await Promise.all([
    supabase
      .from('guides')
      .select('slug,title')
      .not('published_at', 'is', null)
      .ilike('search_content', `%${nombre}%`)
      .limit(4),
    supabase
      .from('forum_threads')
      .select('id,title')
      .ilike('title', `%${nombre}%`)
      .limit(4),
  ])

  const filas = [
    ...(guias.data || []).map((g) => ({ url: `/guia?slug=${encodeURIComponent(g.slug)}`, titulo: g.title, donde: 'Guía' })),
    ...(temas.data || []).map((t) => ({ url: `/tema/${encodeURIComponent(t.id)}`, titulo: t.title, donde: 'Foro' })),
  ]
  if (!filas.length) return ''

  return filas
    .map(
      (f) =>
        `<li><a href="${escapeHtml(f.url)}">` +
        `<span class="mencion-donde">${escapeHtml(f.donde)}</span>` +
        `<span class="mencion-titulo">${escapeHtml(f.titulo)}</span></a></li>`
    )
    .join('')
}
