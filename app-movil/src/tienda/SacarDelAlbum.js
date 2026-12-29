// «SÁCALA DEL ÁLBUM» (1746): al vender, dónde está la carta para ir a cogerla. En el Mostrador sale debajo del cobro; en
// una reserva recogida o un pedido entregado, en una hoja (`avisarSacar`), que se pinta en las secciones de la tienda.
import { useEffect, useState } from 'react'
import { View } from 'react-native'
import { M, Seccion, usarTema } from '../base/tema'
import { Hoja } from '../piezas/Hoja'
import { Boton } from '../piezas/base'
import { Icono } from '../piezas/Icono'
import { Texto } from '../piezas/Texto'
import { Toque } from '../piezas/Toque'
import { textoDeLugar } from '../../../js/tienda-albumes-puro.js'
import { usarSitios } from './albumes-datos'
import { PaginaPequena } from './LibroDeTienda'
import { Dibujo, nombreDeLinea } from './piezas'

const Sitio = ({ s, estilo }) => <View style={[{ flexDirection: 'row', alignItems: 'center', gap: 12 }, estilo]}><Dibujo x={s} ancho={44} /><View style={{ flex: 1, gap: 2 }}><Texto tipo="fuerte" numberOfLines={1}>{s.album}</Texto><Texto tipo="chico">{textoDeLugar(s.posicion, s.rejilla)}</Texto><Texto tipo="nota" color="medio" numberOfLines={1}>{nombreDeLinea(s)}{s.quedan > 0 ? ` · ${s.quedan === 1 ? 'queda 1' : `quedan ${s.quedan}`}` : ''}</Texto></View><PaginaPequena posicion={s.posicion} rejilla={s.rejilla} /></View>
const Lista = ({ L }) => { const t = usarTema(); return <View style={{ paddingHorizontal: M }}>{L.map((s, i) => <Sitio key={s.stock_id} s={s} estilo={{ paddingVertical: 12, borderTopWidth: i ? 1 : 0, borderColor: t.raya }} />)}</View> }

// La tarjeta del final de una venta. Con varias, la primera y un toque para ver el resto.
export function SacarDelAlbum({ ids }) {
  const t = usarTema(); const L = usarSitios(ids).data || []; const [ve, setVe] = useState(false); if (!L.length) return null
  return <><Toque hunde={0.98} disabled={L.length === 1} onPress={() => setVe(true)} estilo={{ alignSelf: 'stretch', borderRadius: 26, padding: 14, gap: 12, backgroundColor: t.caja }}><View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}><Icono nombre="book" tamano={20} color="medio" /><Texto tipo="fuerte" estilo={{ flex: 1 }}>{L.length === 1 ? 'Sácala del álbum' : `Saca ${L.length} del álbum`}</Texto>{L.length > 1 && <><Texto tipo="chico" color="medio">Ver todas</Texto><Icono nombre="chevronRight" tamano={17} color="medio" /></>}</View><Sitio s={L[0]} /></Toque>
    <Hoja abierta={ve} alCerrar={() => setVe(false)} titulo={`Saca ${L.length} del álbum`}><Lista L={L} /></Hoja></>
}

let decir = null
export const avisarSacar = (ids) => { const L = (ids || []).filter(Boolean); if (L.length) decir?.(L) }
export function HojaDeSacar() {
  const [ids, setIds] = useState([]); const [abierta, setAbierta] = useState(false); const q = usarSitios(ids); const L = q.data || []
  useEffect(() => { decir = (x) => { setIds(x); setAbierta(true) }; return () => { decir = null } }, [])
  // Lo que no está en ningún álbum no abre nada.
  return <Seccion value="Tienda"><Hoja abierta={abierta && L.length > 0} alCerrar={() => setAbierta(false)} titulo={L.length === 1 ? 'Sácala del álbum' : `Saca ${L.length} del álbum`} pie={<Boton texto="Hecho" onPress={() => setAbierta(false)} />}><Lista L={L} /></Hoja></Seccion>
}
