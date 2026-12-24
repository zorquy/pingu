// METER CARTAS EN EL STOCK, o sacar las de un lote: el mismo sitio de elegir que al comprar. Al
// acabar, de un lote van a «Por poner»; las demás entran con el precio que digas de una vez.
import { useEffect, useState } from 'react'
import { View } from 'react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { HAY_LECTOR } from '../../modules/lector'
import { Seccion, usarTema } from '../base/tema'
import { usarYo } from '../base/sesion'
import { supabase } from '../base/supabase'
import { avisar } from '../base/avisar'
import { Hoja } from '../piezas/Hoja'
import { Texto } from '../piezas/Texto'
import { vibrar } from '../piezas/Toque'
import { Boton, Fila } from '../piezas/base'
import { Icono } from '../piezas/Icono'
import { precioSugerido } from '../../../js/tiendas-puro.js'
import { mensajeDe, releer } from './datos'
import { guardar, leerDe, paraLaBase, usarLineasDeCompra, valeDe } from './lineas'
import { Elegir } from './Mostrador'
import { Bola, E } from './piezas'

export default function EntrarStock({ route, navigation }) {
  const lote = route.params?.lote; const t = usarTema(); const s = useSafeAreaInsets(); const yo = usarYo(); const C = usarLineasDeCompra(100); const [entrada, setEntrada] = useState(() => (HAY_LECTOR ? leerDe('pd-mostrador-entrada', ['buscar', 'camara'], 'buscar') : 'buscar')); const [como, setComo] = useState(false); const [va, setVa] = useState(false)
  // Desde una expansión, con las que se han marcado ya puestas.
  useEffect(() => { for (const carta of route.params?.cartas || []) C.meter({ carta }) }, [])
  const poner = (x) => { setEntrada(x); guardar('pd-mostrador-entrada', x) }
  const desglosar = async () => { setVa(true); try { const r = await supabase.rpc('tienda_lote_desglosar', { p_lote: lote.id, p_lineas: paraLaBase(C.L, 100) }); if (r.error) throw r.error; releer(); vibrar('bien'); avisar('Lote desglosado: están en Por poner'); navigation.goBack() } catch (e) { vibrar('mal'); avisar(mensajeDe(e, 'No se ha podido desglosar'), 'error'); setVa(false) } }
  const meter = async (pct) => {
    setComo(false); setVa(true)
    const F = C.L.map((l) => { const v = valeDe(l), precio = pct == null || v == null ? null : precioSugerido(v, pct, 'centimo'); return { tienda_id: yo, market: l.market, ...(l.carta ? { card_id: l.carta.id, idioma: l.idioma, estado: l.gradeo ? 'NM' : l.estado, variante: l.variante, gradeo: l.gradeo || null } : { product_id: Number(l.product_id), idioma: l.idioma, estado: 'sellado', variante: 'normal', gradeo: null }), unidades: l.unidades, precio, valorado: v, por_poner: precio == null, visible: precio != null } })
    try { const r = await supabase.from('tienda_stock').insert(F).select('id'); if (r.error) throw r.error; releer(); vibrar('bien'); const sin = F.filter((x) => x.por_poner).length; avisar(`${F.length === 1 ? 'Dentro' : `${F.length} dentro`}${sin ? `. ${sin === 1 ? 'Una espera' : `${sin} esperan`} precio en Por poner` : ''}`); navigation.goBack() } catch (e) { vibrar('mal'); avisar(mensajeDe(e), 'error'); setVa(false) }
  }
  const camara = entrada === 'camara'; const vale = C.L.reduce((a, l) => a + (valeDe(l) || 0) * l.unidades, 0)
  return <Seccion value="Tienda"><View style={{ flex: 1, backgroundColor: t.fondo, paddingTop: camara ? 0 : s.top }}>
    <Elegir que="comprar" sellado={route.params?.sellado} C={C} pct={100} sinPagar entrada={entrada} ponerEntrada={poner} listo={() => (lote ? desglosar() : setComo(true))} textoListo={va ? 'Guardando…' : lote ? 'Terminar' : 'Meterlas'} iconoListo="check" />
    <View style={{ position: 'absolute', left: 12, right: 12, top: s.top + 6, flexDirection: 'row', alignItems: 'center', gap: 12 }}><Bola icono="x" nombre="Cerrar" fondo={camara ? 'rgba(0,0,0,.5)' : t.caja} color={camara ? '#fff' : t.texto} onPress={navigation.goBack} /><Texto tipo="titulo" numberOfLines={1} color={camara ? '#fff' : 'texto'} estilo={{ flex: 1 }}>{lote ? `Lote de ${E(lote.coste)}${lote.cartas ? ` · ${C.L.reduce((a, l) => a + l.unidades, 0)} de ${lote.cartas}` : ''}` : 'Meter en el stock'}</Texto></View>
    <Hoja abierta={como} alCerrar={() => setComo(false)} titulo="¿A qué precio?" pie={<Boton suave ancho texto="Sin precio: ya lo pondré" onPress={() => meter(null)} />}><View>{[[0, 'Como el mercado'], [-5, 'Un 5 % por debajo'], [10, 'Un 10 % por encima'], [20, 'Un 20 % por encima']].map(([k, x]) => <Fila key={k} titulo={x} debajo={vale > 0 ? `${E(vale * (1 + k / 100))} en total` : undefined} izquierda={<Icono nombre={k < 0 ? 'arrowDown' : k ? 'trendingUp' : 'target'} color="medio" />} derecha={<Icono nombre="chevronRight" tamano={18} color="tenue" />} onPress={() => meter(k)} />)}</View></Hoja>
  </View></Seccion>
}
