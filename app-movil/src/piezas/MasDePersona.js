// El «⋯» de una persona (1674): compartir, reportar y bloquear, en una hoja que va cambiando.
import { useEffect, useState } from 'react'
import { Share, TextInput, View } from 'react-native'
import { M, usarTema } from '../base/tema'
import { usarYo } from '../base/sesion'
import { avisar } from '../base/avisar'
import { WEB } from '../base/arranque'
import { bloquear, usarBloqueados } from '../datos/bloqueos'
import { MOTIVOS, reportar } from '../../../js/bloqueos.js'
import { Boton, Fila, nombreDe } from './base'
import { Hoja } from './Hoja'
import { Icono } from './Icono'
import { Texto } from './Texto'
import { Toque, vibrar } from './Toque'

// `reporte` es lo que se reporta: por defecto la persona; en el foro, ese mensaje. `soloReportar` va directa a los motivos.
export function MasDePersona({ abierta, cerrar, persona, compartir = true, reporte, soloReportar }) {
  const t = usarTema(); const yo = usarYo(); const B = usarBloqueados(); const bloqueada = B?.includes(persona?.id)
  const [paso, setPaso] = useState('menu'); const [motivo, setMotivo] = useState('acoso'); const [detalle, setDetalle] = useState(''); const [va, setVa] = useState(false)
  useEffect(() => { if (abierta) { setPaso(soloReportar ? 'reportar' : 'menu'); setMotivo('acoso'); setDetalle('') } }, [abierta, persona?.id])
  const hacer = async (f, dicho) => { setVa(true); try { await f(); vibrar('bien'); cerrar(); avisar(dicho) } catch { vibrar('mal'); avisar('No se ha podido. Prueba otra vez', 'error') } setVa(false) }
  const poner = (si) => hacer(() => bloquear(yo, persona.id, si), si ? `Has bloqueado a ${nombreDe(persona)}` : 'Desbloqueada')
  const pie = paso === 'reportar' ? <Boton texto={va ? 'Enviando…' : 'Enviar'} desactivado={va} onPress={() => hacer(() => reportar(yo, ...(reporte || ['user', persona.id]), motivo, detalle), 'Gracias, lo revisa el equipo')} />
    : paso === 'bloquear' ? <View style={{ flexDirection: 'row', gap: 10 }}><Boton suave texto="Atrás" onPress={() => setPaso('menu')} estilo={{ flex: 1 }} /><Boton texto="Bloquear" color="#d92d3a" tinta="#fff" desactivado={va} onPress={() => poner(true)} estilo={{ flex: 1 }} /></View> : null
  return <Hoja abierta={abierta} alCerrar={cerrar} titulo={paso === 'reportar' ? '¿Qué ha pasado?' : paso === 'bloquear' ? `¿Bloquear a ${nombreDe(persona)}?` : undefined} pie={pie}>
    {paso === 'menu' && <View>
      {compartir && <Fila titulo="Compartir perfil" izquierda={<Icono nombre="share" color="medio" />} onPress={() => { cerrar(); Share.share({ message: `${WEB}/usuario/${persona.username}` }) }} />}
      {Boolean(yo) && <Fila titulo="Reportar" debajo="Lo ve el equipo de PokeDoc" izquierda={<Icono nombre="flag" color="medio" />} onPress={() => setPaso('reportar')} />}
      {Boolean(yo) && B && (bloqueada ? <Fila titulo="Desbloquear" debajo="Volveréis a poder escribiros" izquierda={<Icono nombre="check" color="medio" />} onPress={() => poner(false)} />
        : <Fila titulo="Bloquear" debajo="No te podrá escribir ni proponer cambios" izquierda={<Icono nombre="ban" color="#f0525f" />} onPress={() => setPaso('bloquear')} />)}
    </View>}
    {paso === 'reportar' && <View style={{ paddingHorizontal: M, gap: 6 }}>
      {MOTIVOS.map(([k, x]) => { const si = motivo === k; return <Toque key={k} vibra="toque" accessibilityRole="radio" accessibilityState={{ selected: si }} onPress={() => setMotivo(k)} estilo={{ flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 50, paddingHorizontal: 16, borderRadius: 18, borderWidth: 2, borderColor: si ? t.texto : 'transparent', backgroundColor: t.caja }}><Texto estilo={{ flex: 1 }}>{x}</Texto>{si && <Icono nombre="check" tamano={20} />}</Toque> })}
      <TextInput value={detalle} onChangeText={setDetalle} multiline textAlignVertical="top" maxLength={800} placeholder="Cuéntanos más, si quieres" placeholderTextColor={t.medio} style={{ minHeight: 90, marginTop: 6, padding: 16, borderRadius: 18, fontSize: 16, color: t.texto, backgroundColor: t.caja }} />
    </View>}
    {paso === 'bloquear' && <Texto color="medio" estilo={{ paddingHorizontal: M }}>No podréis escribiros ni proponeros cambios, y dejáis de seguiros. En el foro, sus mensajes te saldrán plegados. No le avisamos.</Texto>}
  </Hoja>
}
// Donde iría lo que no se puede hacer con alguien bloqueado.
export function AvisoDeBloqueo({ persona, estilo }) {
  const t = usarTema(); const yo = usarYo()
  return <View style={[{ flexDirection: 'row', alignItems: 'center', gap: 10, paddingLeft: 16, paddingRight: 6, minHeight: 54, borderRadius: 20, backgroundColor: t.caja }, estilo]}><Icono nombre="ban" tamano={20} color="medio" /><Texto tipo="chico" estilo={{ flex: 1 }}>Tienes bloqueada a esta persona</Texto><Boton suave texto="Desbloquear" onPress={() => bloquear(yo, persona.id, false).catch(() => avisar('No se ha podido', 'error'))} /></View>
}
