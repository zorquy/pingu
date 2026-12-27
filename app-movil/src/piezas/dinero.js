// Precios que se leen y se escriben, y las chapas de estado y de gradeo. Las usan tus copias y la tienda.
import { useState } from 'react'
import { TextInput, View } from 'react-native'
import { LETRA, usarAcento, usarTema } from '../base/tema'
import { Texto } from './Texto'
import { Toque } from './Toque'
import { euros } from '../../../js/cardmarket.js'

// «1.150 €» y no «1.150,00 €»: se lee de lejos.
export const E = (n) => (n == null || !Number.isFinite(Number(n)) ? '—' : euros(Number(n)).replace(/,00(?=\D*$)/, ''))
export const num = (t) => { const v = String(t ?? '').trim().replace(/\s|€/g, '').replace(/\.(?=\d{3}(\D|$))/g, '').replace(',', '.'); return v === '' || !Number.isFinite(Number(v)) ? null : Number(v) }

// Los colores de Cardmarket para el estado, y el de cada casa para una gradeada.
const ESTADO = { MT: ['#0b7a70', '#fff'], NM: ['#22803d', '#fff'], EX: ['#66731a', '#fff'], GD: ['#e8b923', '#241a00'], LP: ['#ef7d1a', '#241000'], PL: ['#c2185b', '#fff'], PO: ['#b71c1c', '#fff'] }
export function Chapa({ estado, gradeo }) {
  const casa = String(gradeo || '').split(' ')[0]
  const [f, c] = gradeo ? (casa === 'PSA' ? ['#c8102e', '#fff'] : casa === 'CGC' ? ['#eef3f6', '#0d1b2a'] : ['#0c0f12', '#e9c46a']) : ESTADO[estado] || ['#33424f', '#fff']
  return gradeo || ESTADO[estado] ? <View style={{ height: 20, paddingHorizontal: 7, borderRadius: 6, justifyContent: 'center', backgroundColor: f }}><Texto tipo="nota" color={c} maxFontSizeMultiplier={1.1} estilo={{ fontFamily: LETRA.negrita, lineHeight: 15 }}>{gradeo || estado}</Texto></View> : null
}
export function Segmento({ opciones, elegida, alElegir, estilo, claro }) {
  const t = usarTema(); const a = usarAcento()
  return <View accessibilityRole="tablist" style={[{ flexDirection: 'row', padding: 4, borderRadius: 24, backgroundColor: claro ? 'rgba(0,0,0,.5)' : t.caja }, estilo]}>{opciones.map(([id, x]) => { const si = id === elegida; return <Toque key={id} accessibilityRole="tab" accessibilityState={{ selected: si }} vibra="toque" onPress={() => alElegir(id)} estilo={{ flex: 1, height: 40, borderRadius: 20, alignItems: 'center', justifyContent: 'center', backgroundColor: si ? a.color : 'transparent' }}><Texto tipo="chico" color={si ? a.tinta : claro ? '#fff' : 'texto'} estilo={{ fontFamily: LETRA.fuerte }}>{x}</Texto></Toque> })}</View>
}
// Un precio que se escribe. En grande y con el teclado de números; al dejarlo, se guarda.
export function CampoDePrecio({ valor, alCambiar, pista = '—', grande, foco, sufijo = '€', estilo, alAcabar, nombre = 'Precio' }) {
  const t = usarTema(); const [escrito, setEscrito] = useState(null)
  const texto = escrito ?? (valor == null ? '' : (Number.isInteger(Number(valor)) ? String(valor) : Number(valor).toFixed(2)).replace('.', ','))
  const [tam, alto] = grande ? [42, 50] : [18, 24]
  return <View style={[{ flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 5 }, estilo]}>
    <TextInput accessibilityLabel={nombre} value={texto} placeholder={pista} placeholderTextColor={t.tenue} keyboardType="decimal-pad" selectTextOnFocus autoFocus={foco} maxLength={10} maxFontSizeMultiplier={1.2} onChangeText={(x) => { setEscrito(x); alCambiar?.(num(x)) }} onBlur={() => { setEscrito(null); alAcabar?.(num(texto)) }} style={{ width: Math.max(grande ? 74 : 46, (texto || pista).length * tam * 0.6 + 10), paddingVertical: 0, textAlign: 'right', color: t.texto, fontFamily: LETRA.titulo, fontSize: tam, lineHeight: alto, height: alto + 8, includeFontPadding: false }} />
    <Texto tipo={grande ? 'cifra' : 'titulo'}>{sufijo}</Texto>
  </View>
}
