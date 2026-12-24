// Tocar un aviso, en la campana o en el móvil (tanda 1690): abre lo que dice, y lo pide otra vez, que lo guardado es de
// antes de que pasara. Si no lleva a ningún sitio, se lee entero en la pantalla de Avisos.
import { cliente } from '../base/datos'
import { abrirEnlace, destino, pantallaDeAviso } from '../enlaces'

const DE_PANTALLA = { Trato: [['tratos']], 'Colección': [['tratos'], ['cruces']], Conversacion: [['hilo'], ['conversaciones']] }
const refrescar = ([n, d]) => { for (const queryKey of DE_PANTALLA[n] || (n === 'Tema' ? [['tema', d.id]] : n === 'Torneo' ? [['torneo', d.slug]] : [])) cliente.invalidateQueries({ queryKey }) }

export function abrirAviso(nav, x) {
  const p = pantallaDeAviso(x)
  if (p) { refrescar(p); return nav.navigate(...destino(p[0] === 'Tema' && p[1].mensaje === 'ultimo' ? ['Tema', { ...p[1], cuando: x.created_at }] : p)) }
  // Los suyos de la web (el panel del equipo, el alta de una tienda) siguen en la web.
  if (x.link && !/^\/avisos/.test(x.link)) return abrirEnlace(nav, x.link)
  return nav.navigate('Avisos', x.title && !x.link ? { aviso: null, titulo: x.title, texto: x.body } : undefined)
}
