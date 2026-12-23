// Las piezas de un torneo: el reloj en su anillo, una mesa, la chapa y el marcador.
import { useEffect, useState } from 'react'
import { View } from 'react-native'
import Svg, { Circle } from 'react-native-svg'
import { M, usarTema } from '../base/tema'
import { Texto } from './Texto'
import { Toque } from './Toque'
import { Icono } from './Icono'
import { Avatar, nombreDe } from './base'
import { ESTADO_MESA, estadoDeMesa, ganaDe } from '../datos/torneo-reglas'

export const VERDE = '#22a06b', ORO = '#e4b44a', AMBAR = '#f0a940'
export function Anillo({ tam, pct, color, grueso = 12, fondo, children }) { const r = tam / 2 - grueso / 2, v = 2 * Math.PI * r; return <View style={{ width: tam, height: tam, alignItems: 'center', justifyContent: 'center' }}><Svg width={tam} height={tam} style={{ position: 'absolute', transform: [{ rotate: '-90deg' }] }}><Circle cx={tam / 2} cy={tam / 2} r={r} stroke={fondo} strokeWidth={grueso} fill="none" />{pct > 0.003 && <Circle cx={tam / 2} cy={tam / 2} r={r} stroke={color} strokeWidth={grueso} fill="none" strokeLinecap="round" strokeDasharray={`${v * Math.min(1, pct)} ${v}`} />}</Svg>{children}</View> }
// Los segundos, solo donde se ven: el resto de la pantalla no se repinta.
export function usarReloj(hasta) { const [a, setA] = useState(Date.now()); useEffect(() => { if (!hasta) return; const x = setInterval(() => setA(Date.now()), 1000); return () => clearInterval(x) }, [hasta]); return hasta ? new Date(hasta).getTime() - a : null }
export const mmss = (ms) => { const n = Math.max(0, Math.floor(Math.abs(ms) / 1000)); return `${Math.floor(n / 60)}:${String(n % 60).padStart(2, '0')}` }
export function RelojGrande({ ronda, minutos, tam = 176, grueso = 11, letra = 46, claro }) {
  const t = usarTema(); const q = usarReloj(ronda?.status === 'active' ? ronda.ends_at : null)
  if (!ronda?.ends_at || ronda.status !== 'active') return null
  const fin = q <= 0, color = fin ? '#ff8080' : q < 3e5 ? AMBAR : claro ? '#fff' : VERDE
  return <Anillo tam={tam} pct={fin ? 1 : q / (minutos * 6e4)} color={color} fondo={claro ? 'rgba(255,255,255,.18)' : t.cajaAlta} grueso={grueso}><Texto tipo="cifra" color={claro ? '#fff' : 'texto'} estilo={{ fontSize: letra, lineHeight: letra * 1.1, fontVariant: ['tabular-nums'] }}>{fin ? '0:00' : mmss(q)}</Texto><Texto tipo="nota" color={claro ? '#cfc3f3' : 'medio'}>{fin ? 'se acabó' : 'quedan'}</Texto></Anillo>
}
export const RelojTexto = ({ ronda, tipo = 'fuerte', color }) => { const q = usarReloj(ronda?.status === 'active' ? ronda.ends_at : null); return q == null ? null : <Texto tipo={tipo} color={q <= 0 ? 'mal' : color || (q < 3e5 ? 'ambar' : 'texto')} estilo={{ fontVariant: ['tabular-nums'] }}>{q <= 0 ? 'Tiempo' : mmss(q)}</Texto> }
export const Chapa = ({ texto, color, icono, children }) => <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, height: 30, paddingHorizontal: 11, borderRadius: 15, backgroundColor: `${color}2b` }}>{icono && <Icono nombre={icono} tamano={15} color={color} />}{children || <Texto tipo="nota" color={color} estilo={{ fontFamily: 'Inter_700Bold' }}>{texto}</Texto>}</View>
export const Caja = ({ children, estilo }) => { const t = usarTema(); return <View style={[{ marginHorizontal: M, borderRadius: 24, padding: 16, backgroundColor: t.caja }, estilo]}>{children}</View> }
export function Mesa({ d, r, m, de, ancho, yo, aviso, onPress }) {
  const t = usarTema(); const e = estadoDeMesa(d, r, m), [c, x] = ESTADO_MESA[e], g = ganaDe(d, m), mia = [m.player_a_id, m.player_b_id].includes(yo)
  const lado = (id, k) => <View style={{ flex: 1, alignItems: 'center', gap: 5, opacity: g && g !== k ? 0.45 : 1 }}>{id ? <Avatar perfil={de.get(id)} tamano={42} aro={g === k ? ORO : undefined} /> : <View style={{ width: 42, height: 42, borderRadius: 21, borderWidth: 2, borderStyle: 'dashed', borderColor: t.tenue }} />}<Texto tipo="nota" numberOfLines={1} estilo={{ fontFamily: 'Inter_600SemiBold' }}>{id ? (id === yo ? 'Tú' : nombreDe(de.get(id))) : 'Libre'}</Texto></View>
  return <Toque disabled={!onPress} onPress={onPress} accessibilityLabel={`Mesa ${m.table_number}, ${x}`} estilo={{ width: ancho, borderRadius: 22, padding: 12, gap: 10, backgroundColor: t.caja, borderWidth: 2, borderColor: aviso ? AMBAR : mia ? '#9d7bf5' : e === 'raro' ? c : 'transparent' }}><View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}><View style={{ minWidth: 28, height: 28, paddingHorizontal: 6, borderRadius: 10, alignItems: 'center', justifyContent: 'center', backgroundColor: aviso ? AMBAR : c }}><Texto tipo="chico" color={aviso ? '#2a1a04' : '#fff'} estilo={{ fontFamily: 'Inter_700Bold' }}>{m.table_number}</Texto></View><Texto tipo="nota" color={aviso ? AMBAR : c} numberOfLines={1} estilo={{ flex: 1, fontFamily: 'Inter_600SemiBold' }}>{aviso || (mia && e !== 'fin' ? 'Tu mesa' : x)}</Texto></View><View style={{ flexDirection: 'row' }}>{lado(m.player_a_id, 'a')}{lado(m.player_b_id, 'b')}</View></Toque>
}
