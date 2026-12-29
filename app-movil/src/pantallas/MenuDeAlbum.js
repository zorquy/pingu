// Mantener pulsado un álbum, o su ⋯: editarlo, enseñarlo o borrarlo sin tener que entrar (1739). Lo mismo que el ⋯ de la
// web (js/mi-coleccion/albumes.js); la hoja de editar y el borrado son los de dentro del álbum, no otros.
import { Share } from 'react-native'
import { WEB } from '../base/arranque'
import { ALTO, Levantada, Opciones, usarLevantada } from '../piezas/Levantada'
import { Tapa, usarCambiarAlbum } from './Album'

export function MenuDeAlbum({ x, desde, abrir, editar, cerrar }) {
  const L = usarLevantada(cerrar), { fuera } = L
  const { guardar, borrar } = usarCambiarAlbum(x.id)
  const O = [
    ['edit', 'Editar', () => fuera(editar)],
    ['eye', x.is_public ? 'Hacerlo privado' : 'Que lo vea cualquiera', () => { guardar({ is_public: !x.is_public }, x.is_public ? 'Ya solo lo ves tú' : 'Ya lo ve cualquiera'); fuera() }],
    // El enlace de uno privado no abre nada: no se ofrece.
    x.is_public && ['share', 'Compartir', () => fuera(() => Share.share({ message: `${x.nombre}, mi álbum en PokeDoc: ${WEB}/mi-coleccion?album=${x.id}` }).catch(() => {}))],
    ['trash', 'Borrar', () => fuera(() => borrar(x)), 'mal'],
  ].filter(Boolean)
  return <Levantada L={L} desde={desde} proporcion={1 / 1.26} radio={0.055} mh={O.length * ALTO + 12} nombre={`Abrir ${x.nombre}`} alTocar={() => fuera(abrir)} foto={(W) => <Tapa x={x} ancho={W} tres={x.tres} portada={x.cubierta} />}><Opciones O={O} /></Levantada>
}
