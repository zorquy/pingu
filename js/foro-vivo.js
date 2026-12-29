// LO ÚLTIMO QUE SE HA DICHO en cada tema del foro (1736, PINGU: «los temas del foro no se ven muy
// apetecibles para clicar»). «Presentación» tres veces no dice de qué se habla: se enseña la frase,
// quién la dice y la foto si la hay. Lo comparten la portada, el índice del foro y la app, así que
// aquí no se toca la página: la conexión la pone quien llama.

const ENTIDADES = { nbsp: ' ', amp: '&', lt: '<', gt: '>', quot: '"', apos: "'" }

// Qué dice un mensaje, en una línea. Sin lo que cita (ya lo dijo otro) ni lo que esconde (un
// desplegable es para quien quiera abrirlo: solo su título). Si solo lleva una foto o una carta, se dice. Puro.
export function queDice(html, largo = 180) {
  const h = String(html || '')
    .replace(/<blockquote\b[\s\S]*?<\/blockquote>/gi, ' ')
    .replace(/<details\b[^>]*>\s*(?:<summary\b[^>]*>([\s\S]*?)<\/summary>)?[\s\S]*?<\/details>/gi, ' $1 ')
  const foto = h.match(/<img\b[^>]*\bsrc="(https:\/\/[^"]+|\/[^"]+)"/i)?.[1]?.replace(/&amp;/g, '&') || null
  let dice = h
    .replace(/<figcaption\b[\s\S]*?<\/figcaption>/gi, ' ')
    .replace(/<\/(p|li|h\d|div)>|<br\s*\/?>/gi, ' ')
    .replace(/<[^>]*>/g, '')
    .replace(/&#(\d+);/g, (_, n) => String.fromCodePoint(Math.min(Number(n), 0x10ffff)))
    .replace(/&(\w+);/g, (m, n) => ENTIDADES[n] ?? m)
    .replace(/\s+/g, ' ')
    .trim()
  if (dice.length > largo) dice = `${dice.slice(0, largo).replace(/\s+\S*$/, '')}…`
  if (!dice) dice = foto ? 'Ha puesto una foto' : /<tcg\b/i.test(h) ? 'Ha puesto una carta' : /<yt\b/i.test(h) ? 'Ha puesto un vídeo' : ''
  return { dice, foto }
}

// Lo último de un tema: su mensaje más nuevo de alguien que no tengas bloqueado. Sin mensajes (o si
// no han llegado) se queda en quién escribió, que es lo que se enseñaba antes. Puro.
export function dichoDe(tema, bloqueados = null) {
  const vale = (id) => !id || !bloqueados?.has?.(id)
  const m = (tema?.ultimos || []).find((x) => vale(x.author_id))
  if (m) return { autor: m.author_id, cuando: m.created_at, ...queDice(m.body_html) }
  return { autor: [tema?.last_post_author_id, tema?.author_id].find((x) => x && vale(x)) || null, cuando: tema?.last_post_at, dice: '', foto: null }
}

export const respuestas = (tema) => Math.max(0, (tema?.post_count || 1) - 1)
export const cuantasRespuestas = (tema) => { const n = respuestas(tema); return n === 0 ? 'Sin respuestas' : n === 1 ? '1 respuesta' : `${n} respuestas` }

// Los temas de esos foros, del último que se movió hacia atrás, cada uno con su `dicho`. Los cerrados
// no salen salvo que se pidan: en ellos no se puede entrar a hablar. Sin `foros`, los de todos los que
// se ven, en una sola consulta. `con` la retoca.
export async function temasConLoUltimo(db, { foros, limite = 6, cerrados = false, bloqueados = null, con = (q) => q }) {
  const columnas = 'id, title, prefix, post_count, created_at, last_post_at, author_id, last_post_author_id, board_id, is_locked, is_pinned, solved_post_id, de_pokedoc, ultimos:forum_posts!thread_id(body_html, author_id, created_at)'
  const T = db.from('forum_threads')
  let q = foros ? T.select(columnas).in('board_id', foros) : T.select(`${columnas}, foro:forum_boards!inner(is_hidden)`).eq('foro.is_hidden', false)
  if (!cerrados) q = q.eq('is_locked', false)
  const { data, error } = await con(q)
    .is('ultimos.oculto_spam_at', null)
    .order('last_post_at', { ascending: false })
    .order('created_at', { referencedTable: 'ultimos', ascending: false })
    .limit(bloqueados?.size ? 5 : 1, { referencedTable: 'ultimos' })
    .limit(limite)
  if (error) throw error
  return (data || []).map(({ ultimos, foro, ...t }) => ({ ...t, dicho: dichoDe({ ...t, ultimos }, bloqueados) }))
}
