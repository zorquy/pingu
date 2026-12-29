// LO QUE SE DICE AL BUSCAR ADEMÁS DEL NOMBRE (1733): «charizard full art», «slowpoke tomokazu», «umbreon alt art»,
// «pikachu japonés», «mewtwo dorada», «gyarados 2023». Cada cosa que no es el nombre se lee como una PISTA, y la
// pantalla la enseña con su aspa: así se ve qué se ha entendido. Puro: aquí no se pide nada a la red.
import { normalizeSearch } from './texto.js'
import { filtroDeNumero, partirBusqueda } from './mi-coleccion/busqueda.js'
import { nombresDeCartaParaBuscar } from './catalogo-series.js'

// Las grafías de las DOS columnas (`rarity` y `rarity_en`), porque el japonés solo rellena la segunda.
const ILUSTRACION = ['Illustration rare', 'Illustration Rare', 'Rara Ilustración', 'Art Rare', 'Character Rare', 'Character Holo Rare']
const ESPECIAL = ['Special illustration rare', 'Special Illustration Rare', 'Rara Ilustración Especial', 'Special Art Rare', 'Character Super Rare']
const ULTRA = ['Rare Ultra', 'Ultra Rare', 'Super Rare', 'Super RARE', 'スーパーレア', 'Entrenador de arte completo', 'Trainer Rare']
const ARCOIRIS = ['Rare Rainbow']
const DORADAS = ['Hyper Rare', 'Hyper rare', 'Rara Híper', 'Mega Hiper Rara', 'Mega hyper rare', 'Mega Hyper Rare', 'Mega Ultra Rare', 'Rare Secret', 'ハイパーレア', 'Ultra Rare ☆']
const GALERIA = ['Trainer Gallery Rare Holo', 'Rara Blanca y Negra']
const BRILLANTES = ['Shiny rare', 'Shiny Rare', 'Rare Shiny', 'Rare Shiny GX', 'Shiny Ultra Rare', 'Shiny Super Rare', 'Shiny rare V', 'Shiny rare VMAX', 'Rare Shining', 'Shining Holo Rare', 'Rara Ultra Variocolor']

// `antes`: se prueba primero, porque ninguna carta se llama así. Las demás, solo si el texto tal cual no encuentra
// nada («Shining Charizard», «Gold Berry» y «Pocion secreta» son nombres). `moderna`: antes de Blanco y Negro no
// había full art, y una secreta de entonces es una carta corriente con número de más.
export const FAMILIAS = [
  { id: 'alternativa', rotulo: 'Arte alternativo', antes: true, moderna: true, como: /\b(alt(ernat(e|iva?|ivo))?( full)? arts?|artes? alternativ[ao]s?|alternativ[ao]s?|alt)\b/, rarezas: [...ESPECIAL, ...ULTRA, ...ARCOIRIS] },
  { id: 'fullart', rotulo: 'Full art', antes: true, moderna: true, como: /\b(full ?arts?|artes? complet[ao]s?|fa)\b/, rarezas: [...ILUSTRACION, ...ESPECIAL, ...ULTRA, ...ARCOIRIS, ...DORADAS, ...GALERIA] },
  { id: 'especial', rotulo: 'Ilustración especial', antes: true, como: /\b(sar|sir|special art( rare)?|special illustration( rare)?|(rara )?ilustracion especial( rara)?)\b/, rarezas: ESPECIAL },
  { id: 'ilustracion', rotulo: 'Ilustración', antes: true, como: /\b(ar|ir|art rare|illustration( rare)?|(rara )?ilustracion( rara)?)\b/, rarezas: ILUSTRACION },
  { id: 'arcoiris', rotulo: 'Arcoíris', antes: true, como: /\b(rainbow( rare)?|arco ?iris)\b/, rarezas: ARCOIRIS },
  { id: 'estrella', rotulo: 'Gold Star', como: /\b(gold star|estrella dorada)\b/, rarezas: ['Rare Holo Star', 'Rare Gold Star', 'Gold Star'] },
  { id: 'dorada', rotulo: 'Dorada', moderna: true, como: /\b(gold(en)?|dorad[ao]s?|oro)\b/, rarezas: DORADAS },
  { id: 'secreta', rotulo: 'Secreta', como: /\b(secret|secretas?)( rare)?\b/, rarezas: [...DORADAS, ...ARCOIRIS, 'Secret Rare', 'Rara Secreta'] },
  { id: 'brillante', rotulo: 'Shiny', como: /\b(shiny|shining|brillantes?|variocolor)\b/, rarezas: BRILLANTES },
]
const ENERGIAS = [['Fire', 'Fuego', /\b(fuego|fire)\b/], ['Water', 'Agua', /\b(agua|water)\b/], ['Grass', 'Planta', /\b(planta|grass)\b/], ['Lightning', 'Rayo', /\b(rayo|electric[oa]|lightning)\b/], ['Psychic', 'Psíquico', /\b(psiquic[oa]|psychic)\b/], ['Fighting', 'Lucha', /\b(lucha|fighting)\b/], ['Darkness', 'Oscura', /\b(oscur[oa]|siniestr[oa]|dark(ness)?)\b/], ['Metal', 'Metal', /\b(acero|steel)\b/], ['Dragon', 'Dragón', /\bdragon\b/], ['Fairy', 'Hada', /\b(hada|fairy)\b/], ['Colorless', 'Incolora', /\b(incolor[oa]|colorless)\b/]]
const IDIOMA = /\b(japones(as?|es)?|japan(ese)?|jp)\b/
// «tipo fuego» y nada más: todas las de esa energía, las nuevas primero (1738). Sin «tipo», «planta» o «rayo» son nombres.
const DE_TIPO = /\btipos? (?=\S)/
export const soloDeTipo = (crudo) => { const { resto, pistas } = leerPistas(crudo); return !resto && pistas.length > 0 && DE_TIPO.test(normalizeSearch(crudo)) && pistas.some((p) => p.tipo === 'energia') && pistas.every((p) => ['energia', 'idioma'].includes(p.tipo)) }
const SOBRAN = /\b(cartas?|pokemon|de|del|la|el|los|las|con|en|por|ilustrad[ao]s?|(psa|bgs|cgc|beckett)( ?\d+(\.5)?)?)\b/g
const juntar = (t) => t.replace(/\s+/g, ' ').trim()

// Lo escrito → el nombre que queda y las pistas. `dicho` es lo que se escribió, para poder quitarlo.
export function leerPistas(crudo) {
  let t = ` ${juntar(normalizeSearch(crudo).replace(/["«»“”]/g, ' '))} `
  const pistas = []
  const saca = (r, hacer) => {
    const m = t.match(r)
    if (!m) return false
    t = juntar(t.replace(r, ' '))
    pistas.push({ ...hacer, dicho: m[0].trim() })
    return true
  }
  saca(IDIOMA, { tipo: 'idioma', valor: 'JP', rotulo: 'Japonés' })
  FAMILIAS.some((f) => saca(f.como, { tipo: 'familia', valor: f.id, rotulo: f.rotulo }))
  const anio = t.match(/\b(199[6-9]|20[0-3]\d)\b/)
  if (anio) saca(/\b(199[6-9]|20[0-3]\d)\b/, { tipo: 'anio', valor: Number(anio[0]), rotulo: anio[0] })
  const conTipo = DE_TIPO.test(t)
  if (ENERGIAS.some(([valor, rotulo, r]) => saca(r, { tipo: 'energia', valor, rotulo })) && conTipo) { const p = pistas.at(-1); t = ` ${t} `.replace(/ tipos? /, ' '); p.dicho = `tipo ${p.dicho}` }
  return { resto: juntar(t.replace(SOBRAN, ' ')), pistas }
}
// Quitar una pista de lo escrito: con ella se van las palabras que la unían («slowpoke ilustrado por» tomokazu).
export function quitarPista(texto, dicho) {
  let t = ` ${juntar(normalizeSearch(texto).replace(/["«»“”]/g, ' '))} `
  if (t.includes(` ${dicho} `)) t = t.replace(` ${dicho} `, ' ')
  else for (const w of dicho.split(' ')) t = t.replace(` ${w} `, ' ')
  return juntar(t).replace(/( (ilustrad[ao]s?|por|de|del|con|en))+$/, '')
}
// Lo que se ofrece para afinar cuando salen muchas.
export const PARA_AFINAR = [['Full art', 'full art'], ['Arte alternativo', 'arte alternativo'], ['Arcoíris', 'arcoiris'], ['Doradas', 'dorada'], ['Shiny', 'shiny'], ['Promo', 'promo']]
export const ICONO_DE_PISTA = { familia: 'gem', rareza: 'gem', ilustrador: 'edit', anio: 'clock', energia: 'sparkles', idioma: 'globe', set: 'cards' }
export const familiaDe = (id) => FAMILIAS.find((f) => f.id === id) || null
export const vaAntes = (pistas) => pistas.some((p) => p.tipo === 'familia' && familiaDe(p.valor)?.antes)
// En japonés, lo que aquí es Ultra lo llama «Secret Rare» el catálogo.
const rarezasDe = (id, market) => (market === 'JP' && ['alternativa', 'fullart'].includes(id) ? [...familiaDe(id).rarezas, 'Secret Rare'] : familiaDe(id).rarezas)

const enLista = (L) => `(${L.map((r) => `"${String(r).replace(/"/g, '')}"`).join(',')})`
// La rareza buena es la inglesa; donde no hay, la otra. En japonés `rarity` va casi siempre vacía: preguntando solo
// por ella, «pikachu sar» y el filtro de Rareza no encontraban nada.
export const filtroDeRareza = (rarezas, market = 'WEST') => (market === 'JP'
  ? `rarity_en.in.${enLista(rarezas)},rarity.in.${enLista(rarezas)}`
  : `rarity.in.${enLista(rarezas)},and(rarity.is.null,rarity_en.in.${enLista(rarezas)})`)

// Cada palabra que queda, en el nombre o en quien la dibuja: «arita charizard» y «charizard arita» son lo mismo.
export function filtrarPorPistas(q, { resto, pistas }, market = 'WEST') {
  for (const p of resto.split(' ').filter(Boolean)) {
    const w = p.replace(/[^\p{L}\p{N}'’&-]/gu, '')
    if (!w) continue
    const { numero, prefijo } = partirBusqueda(w)
    q = q.or(`name_search.like."*${w}*",illustrator.ilike."*${w}*"${numero ? `,${filtroDeNumero(numero, prefijo)}` : ''}`)
  }
  for (const p of pistas) {
    if (p.tipo === 'familia') {
      const L = enLista(rarezasDe(p.valor, market))
      q = q.or(`rarity_en.in.${L},and(rarity_en.is.null,rarity.in.${L})`)
    }
    if (p.tipo === 'energia') q = q.contains('types', [p.valor])
    if (p.tipo === 'anio') q = q.gte('tcg_sets.release_date', `${p.valor}-01-01`).lte('tcg_sets.release_date', `${p.valor}-12-31`)
  }
  return q
}

const numeroDe = (c) => Number(String(c.local_id || '').replace(/\D/g, '')) || 0
const suRareza = (c) => c.rarity_en || c.rarity || ''
// El catálogo no marca el arte alternativo de Sol y Luna ni de Espada y Escudo: es la SEGUNDA del mismo nombre con esa
// rareza en su expansión (Umbreon V 188 y 189). En Escarlata y Púrpura son las de ilustración especial.
export function soloAlternativas(cartas) {
  const clave = (c) => `${c.set_id}|${c.name}|${suRareza(c)}`, primera = new Map()
  for (const c of cartas) primera.set(clave(c), Math.min(primera.get(clave(c)) ?? Infinity, numeroDe(c)))
  return cartas.filter((c) => ESPECIAL.includes(suRareza(c)) || numeroDe(c) > primera.get(clave(c)))
}
export function afinarPorPistas(cartas, { pistas }) {
  let L = cartas
  const f = pistas.map((p) => (p.tipo === 'familia' ? familiaDe(p.valor) : null)).find(Boolean)
  if (f?.moderna) L = L.filter((c) => !c.tcg_sets?.release_date || c.tcg_sets.release_date >= '2010-12-01')
  // Si solo quedan primeras (se pidió además un ilustrador), valen ellas antes que nada.
  if (f?.id === 'alternativa') L = soloAlternativas(L).length ? soloAlternativas(L) : L
  return L
}

// Las palabras que eran de quien la dibuja, y no del nombre.
export function ilustradorDicho(resto, cartas) {
  if (!cartas.length) return null
  const suyas = resto.split(' ').filter((w) => w && cartas.every((c) => normalizeSearch(c.illustrator || '').includes(w)) && !cartas.every((c) => normalizeSearch(nombresDeCartaParaBuscar(c)).includes(w)))
  if (!suyas.length) return null
  const quienes = [...new Set(cartas.map((c) => c.illustrator))]
  return { tipo: 'ilustrador', valor: quienes[0], rotulo: quienes.length === 1 ? quienes[0] : suyas.join(' '), dicho: suyas.join(' ') }
}

// ENTRE CARTAS QUE YA SE TIENEN A MANO (tu colección, tu stock, un álbum): lo mismo, sin preguntar a la base.
let leido = { texto: null, P: null }
export function casaConLoEscrito(carta, escrito) {
  const texto = juntar(normalizeSearch(escrito).replace(/["«»“”]/g, ' '))
  if (!texto) return true
  if (!carta) return false
  const s = carta.tcg_sets || {}
  const todo = normalizeSearch(`${nombresDeCartaParaBuscar(carta)} ${s.name || ''} ${s.name_en || ''} ${s.tcg_online_code || ''} ${carta.illustrator || ''}`)
  const palabra = (w) => {
    // «ex» o «v» sueltas, como palabra: dentro de otra están en medio catálogo.
    if (w.length < 3 ? ` ${todo} `.includes(` ${w} `) : todo.includes(w)) return true
    const { numero, prefijo } = partirBusqueda(w)
    if (!numero) return false
    const m = normalizeSearch(carta.local_id || '').match(/^([a-z]*)[ -]?0*(\d+)$/)
    return (Boolean(m) && Number(m[2]) === Number(numero) && (!prefijo || m[1].startsWith(prefijo))) || (!prefijo && (carta.dex_ids || []).includes(Number(numero)))
  }
  if (todo.includes(texto) || texto.split(' ').every(palabra)) return true
  if (leido.texto !== texto) leido = { texto, P: leerPistas(texto) }
  const { resto, pistas } = leido.P
  return pistas.length > 0 && resto.split(' ').filter(Boolean).every(palabra) && pistas.every((p) => {
    if (p.tipo === 'familia') return rarezasDe(p.valor, carta.market).includes(suRareza(carta)) && (!familiaDe(p.valor).moderna || !s.release_date || s.release_date >= '2010-12-01')
    if (p.tipo === 'energia') return (carta.types || []).includes(p.valor)
    if (p.tipo === 'anio') return String(s.release_date || '').startsWith(String(p.valor))
    return carta.market === 'JP'
  })
}
