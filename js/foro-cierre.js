// CERRAR UN TEMA CON SU MOTIVO, y avisar a quien va a anunciar una venta de fuera (1734). Lo usan la web y la app.
// `nota`: lo que lee quien entra en el tema cerrado. La lista es la misma que el CHECK de la base (`cierre`).
export const MOTIVOS = [
  { id: 'venta', nombre: 'Venta fuera de PokeDoc', nota: 'En el foro no se anuncian ventas de fuera. Para vender o cambiar cartas están los Cambios.', icono: 'arrowLeftRight' },
  { id: 'spam', nombre: 'Spam o publicidad', nota: 'Era publicidad, y eso no va en el foro.', icono: 'flag' },
  { id: 'repetido', nombre: 'Está repetido', nota: 'Ya había otro tema igual.', icono: 'cards' },
  { id: 'resuelto', nombre: 'Ya está resuelto', nota: 'Lo que se preguntaba ya tiene respuesta.', icono: 'check' },
  { id: null, nombre: 'Sin decir por qué', nota: 'Ya no se puede responder.', icono: 'lock' },
]
export const motivoDe = (tema) => MOTIVOS.find((m) => m.id === (tema?.cierre || null)) || MOTIVOS[MOTIVOS.length - 1]
export const A_CAMBIOS = '/mi-coleccion?ver=mercado'

// Solo las páginas de venta de segunda mano. Se AVISA, no se impide: «¿es de fiar esta de Wallapop?» es una buena pregunta.
export const hablaDeVenderFuera = (texto) => /wallapop|vinted|milanuncios|todocolecci[oó]n|\bebay\b/i.test(String(texto || ''))
export const AVISO_VENTA = { titulo: '¿Vendes o cambias cartas?', texto: 'Ponlas en Cambios, que ahí las ve quien las busca. Los anuncios de fuera se cierran; si solo preguntas algo, sigue.', boton: 'Ir a Cambios' }

// Mientras la base no tenga la columna (SQL 1734), se cierra igual y el motivo se pierde.
export async function cerrarTemas(db, ids, motivo) {
  const mandar = (c) => db.from('forum_threads').update(c).in('id', ids).select('id')
  const r = await mandar({ is_locked: true, cierre: motivo })
  return r.error && ['42703', 'PGRST204'].includes(r.error.code) ? mandar({ is_locked: true }) : r
}
