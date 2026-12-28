// Tocar un aviso, en la campana o en el móvil (tanda 1690): abre lo que dice, y lo pide otra vez, que lo guardado es de
// antes de que pasara. Si no lleva a ningún sitio, se lee entero en la pantalla de Avisos.
import { cliente } from '../base/datos'
import { destino, pantallaDeAviso } from '../enlaces'

const DE_PANTALLA = { Trato: [['tratos']], 'Colección': [['tratos'], ['cruces']], Conversacion: [['hilo'], ['conversaciones']] }
const refrescar = ([n, d]) => { for (const queryKey of DE_PANTALLA[n] || (n === 'Tema' ? [['tema', d.id]] : n === 'Torneo' ? [['torneo', d.slug]] : [])) cliente.invalidateQueries({ queryKey }) }

export function abrirAviso(nav, x) {
  const p = pantallaDeAviso(x)
  if (p) { refrescar(p); return nav.navigate(...destino(p[0] === 'Tema' && p[1].mensaje === 'ultimo' ? ['Tema', { ...p[1], cuando: x.created_at }] : p)) }
  // Lo que la app no tiene (el panel del equipo, el alta de una tienda) se lee entero AQUÍ, y a la web se va solo con su
  // botón: tocar un aviso nunca te saca de la app (1735).
  const fuera = x.link && !/^\/avisos/.test(x.link) ? x.link : null
  return nav.navigate('Avisos', x.title ? { aviso: null, titulo: x.title, texto: x.body, fuera } : undefined)
}
