// Las señas de una copia con iconos, como `senasHtml` en la web: bandera, estado (o su gradeo) y versión. En la foto,
// una Good y una Excellent son iguales: van siempre que se enseñe una copia de alguien (1691).
import { Image } from 'expo-image'
import { View } from 'react-native'
import { SvgXml } from 'react-native-svg'
import { usarTema } from '../base/tema'
import { deLaWeb } from './base'
import { Bandera } from './Bandera'
import { Chapa } from './dinero'
import { dibujoDeVersion, iconoDeVersion } from '../../../js/mi-coleccion/iconos-version.js'
import { nombreDeVariante } from '../../../js/mi-coleccion/variantes.js'
import { senasDe } from '../../../js/mi-coleccion/borrador-cruce.js'

export function Version({ id, tamano = 17 }) {
  const t = usarTema(); if (!id || id === 'normal') return null
  const d = dibujoDeVersion(id)
  return <View accessible accessibilityLabel={nombreDeVariante(id)}>{d.tipo === 'bola' ? <Image source={deLaWeb(`/assets/versiones/${d.clave}.png`)} style={{ width: tamano, height: tamano }} contentFit="contain" cachePolicy="memory-disk" /> : <SvgXml xml={iconoDeVersion(id, tamano)} width={tamano} height={tamano} color={t.medio} />}</View>
}
export const Senas = ({ x, estilo }) => <View accessible accessibilityLabel={senasDe(x)} style={[{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 4 }, estilo]}><Bandera idioma={x.idioma} ancho={18} /><Chapa estado={x.estado || 'NM'} gradeo={x.gradeo} /><Version id={x.variante} tamano={16} /></View>
