// EL RECIBO, para quien compra: un QR que escanea y se lleva en su móvil, o se le manda. Nunca
// lleva lo que costó ni lo que se gana. La página que abre es /recibo (la pinta `recibo_publico`).
import { View } from 'react-native'
import Svg, { Path } from 'react-native-svg'
import { useQuery } from '@tanstack/react-query'
import { M, usarTema } from '../base/tema'
import { usarSesion } from '../base/sesion'
import { supabase } from '../base/supabase'
import { Boton } from '../piezas/base'
import { Hoja } from '../piezas/Hoja'
import { Texto } from '../piezas/Texto'
import { compartirTexto } from '../piezas/compartir'
import { matrizQR } from '../../../js/qr.js'
import { idiomaDe } from '../../../js/cardmarket.js'
import { E, PAGO, dia, hora, nombreDeLinea, setDeLinea } from './piezas'

export const enlaceDeRecibo = (ticket) => `https://pokedoc.es/recibo?t=${ticket}`
export function QR({ texto, tamano = 180, color = '#0d1b2a' }) { const q = matrizQR(texto), n = q.length; return <Svg width={tamano} height={tamano} viewBox={`0 0 ${n} ${n}`} accessibilityLabel="Código QR"><Path fill={color} d={q.map((f, y) => f.map((v, x) => (v ? `M${x} ${y}h1v1h-1z` : '')).join('')).join('')} /></Svg> }
const textoDe = (v, tienda) => { const total = v.filas.reduce((a, f) => a + f.unidades * Number(f.precio), 0); return [`${tienda} · recibo`, `${dia(v.el)}, ${hora(v.el)}`, '', ...v.filas.map((f) => `${f.unidades > 1 ? `${f.unidades} × ` : ''}${nombreDeLinea(f)} (${[setDeLinea(f), idiomaDe(f.idioma)?.nombre, f.product_id ? '' : f.gradeo || f.estado].filter(Boolean).join(', ')}) — ${E(f.unidades * Number(f.precio))}`), '', `Total: ${E(total)}${v.pago && PAGO[v.pago] ? ` (${PAGO[v.pago][1].toLowerCase()})` : ''}`].join('\n') }
export function Recibo({ venta, cerrar }) {
  const t = usarTema(); const { perfil } = usarSesion()
  // Sin la función en la base no hay página que abrir: queda mandarlo escrito.
  const q = useQuery({ queryKey: ['recibo', venta?.ticket], enabled: Boolean(venta?.ticket), meta: { guardar: false }, queryFn: async () => { const r = await supabase.rpc('recibo_publico', { p_ticket: venta.ticket }); return !r.error && Boolean(r.data) } })
  const total = venta ? venta.filas.reduce((a, f) => a + f.unidades * Number(f.precio), 0) : 0; const texto = venta ? textoDe(venta, perfil?.display_name || 'PokeDoc') : ''
  return <Hoja abierta={Boolean(venta)} alCerrar={cerrar} titulo="El recibo" pie={<Boton ancho icono="send" texto="Enviarlo" onPress={() => compartirTexto(q.data ? `${texto}\n\n${enlaceDeRecibo(venta.ticket)}` : texto)} />}>{venta && <View style={{ paddingHorizontal: M, gap: 14 }}>
    {q.data && <View style={{ alignSelf: 'center', alignItems: 'center', gap: 12, padding: 20, borderRadius: 28, backgroundColor: '#fff' }}><QR texto={enlaceDeRecibo(venta.ticket)} tamano={196} /><Texto tipo="fuerte" color="#0d1b2a">Que lo escanee y se lo lleva</Texto></View>}
    <View style={{ borderRadius: 22, backgroundColor: t.caja, padding: 16, gap: 10 }}>{venta.filas.map((f, i) => <View key={i} style={{ flexDirection: 'row', gap: 12 }}><Texto estilo={{ flex: 1 }} numberOfLines={2}>{f.unidades > 1 ? `${f.unidades} × ` : ''}{nombreDeLinea(f)}</Texto><Texto tipo="fuerte">{E(f.unidades * Number(f.precio))}</Texto></View>)}<View style={{ flexDirection: 'row', borderTopWidth: 1, borderColor: t.raya, paddingTop: 10 }}><Texto tipo="titulo" estilo={{ flex: 1 }}>Total</Texto><Texto tipo="titulo">{E(total)}</Texto></View></View>
  </View>}</Hoja>
}
