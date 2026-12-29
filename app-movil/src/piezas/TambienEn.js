// Lo buscado, en el otro catálogo (1740): su bandera, cuántas y las primeras con su foto y su precio. Tocar una la abre;
// tocar el título cambia de catálogo. Va detrás de los resultados: aquí buscas en uno, y esto dice que hay más.
import { View } from 'react-native'
import { useQuery } from '@tanstack/react-query'
import { M } from '../base/tema'
import { preciosGuardados } from '../../../js/mi-coleccion/datos.js'
import { precioRealDe } from '../datos/precio'
import { CartaConPrecio } from '../pantallas/Coleccion'
import { ContextoDeElegir } from './eleccion'
import { Bandera } from './Bandera'
import { Deslizable } from './Deslizable'
import { Icono } from './Icono'
import { Texto } from './Texto'
import { Toque } from './Toque'
import { Vecinas } from './abrir'

export function TambienEn({ market, L, n, ancho, ir }) {
  const en = market === 'JP' ? 'japonés' : 'occidental', ids = L.map((c) => c.id)
  const precios = useQuery({ queryKey: ['precios', ids.join()], enabled: ids.length > 0, queryFn: () => preciosGuardados(ids) })
  // Fuera de «elegir varias»: lo elegido es de la lista de arriba, y estas no están en ella.
  return <ContextoDeElegir.Provider value={null}><View style={{ marginTop: 24 }}>
    <Toque accessibilityLabel={`Ver ${n === 1 ? 'la carta' : `las ${n} cartas`} en ${en}`} vibra="toque" onPress={ir} estilo={{ flexDirection: 'row', alignItems: 'center', gap: 10, paddingHorizontal: M, height: 48 }}><Bandera idioma={market === 'JP' ? 'ja' : 'occ'} ancho={28} /><Texto tipo="fuerte" estilo={{ flex: 1 }}>También en {en}</Texto><Texto tipo="chico" color="medio">{n}</Texto><Icono nombre="chevronRight" tamano={18} color="medio" /></Toque>
    <Vecinas L={L}><Deslizable contentContainerStyle={{ gap: 10, paddingHorizontal: M, paddingTop: 4 }}>{L.map((c) => <CartaConPrecio key={`${c.id}|${c.market}`} carta={c} ancho={ancho} precio={precioRealDe(precios.data, c)} debajo={`${c.tcg_sets?.tcg_online_code || c.set_id.toUpperCase()} · ${c.local_id}`} />)}</Deslizable></Vecinas>
  </View></ContextoDeElegir.Provider>
}
