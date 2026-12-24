// Pasar de tu cuenta a la de tu tienda sin cerrar sesión. Sale al tocar tu foto (en la tienda) y en
// Ajustes (en la de una persona).
import { useEffect, useState } from 'react'
import { View } from 'react-native'
import { useNavigation } from '@react-navigation/native'
import { M, usarAcento, usarTema } from '../base/tema'
import { usarSesion } from '../base/sesion'
import { cambiarA, cuentas } from '../base/cuentas'
import { avisar } from '../base/avisar'
import { Avatar } from '../piezas/base'
import { Hoja } from '../piezas/Hoja'
import { Icono } from '../piezas/Icono'
import { Texto } from '../piezas/Texto'
import { Toque } from '../piezas/Toque'

export function CambiarDeCuenta({ abierta, cerrar }) {
  const t = usarTema(); const a = usarAcento('Tienda'); const nav = useNavigation(); const { sesion, perfil } = usarSesion(); const [L, setL] = useState([]); const [va, setVa] = useState(null)
  useEffect(() => { if (abierta) cuentas().then((x) => { const yo = sesion?.user?.id; setL(x.sort((p, q) => (q.id === yo) - (p.id === yo))) }) }, [abierta])
  const ir = (n) => { cerrar(); setTimeout(() => nav.navigate(n), 200) }
  const poner = async (c) => { if (c.id === sesion?.user?.id) return cerrar(); setVa(c.id); try { await cambiarA(c); cerrar() } catch (e) { avisar(e.message, 'error'); cuentas().then(setL) } finally { setVa(null) } }
  const Linea = ({ icono, x, onPress }) => <Toque vibra="toque" hunde={0.985} onPress={onPress} estilo={{ flexDirection: 'row', alignItems: 'center', gap: 14, minHeight: 60, paddingHorizontal: 13 }}><View style={{ width: 48, alignItems: 'center' }}><Icono nombre={icono} color="medio" /></View><Texto tipo="fuerte">{x}</Texto></Toque>
  return <Hoja abierta={abierta} alCerrar={cerrar} titulo="Tus cuentas"><View style={{ paddingHorizontal: M, gap: 10 }}>
    {L.map((c) => { const si = c.id === sesion?.user?.id, p = si && perfil ? perfil : c; return <Toque key={c.id} vibra="toque" accessibilityState={{ selected: si }} onPress={() => poner(c)} estilo={{ flexDirection: 'row', alignItems: 'center', gap: 14, padding: 13, borderRadius: 24, backgroundColor: si ? `${a.color}29` : t.caja, borderWidth: 2, borderColor: si ? a.color : 'transparent', opacity: va && va !== c.id ? 0.5 : 1 }}><Avatar perfil={{ id: c.id, display_name: p.display_name || c.nombre || c.correo, avatar_url: p.avatar_url }} tamano={48} /><View style={{ flex: 1, gap: 2 }}><Texto tipo="fuerte" numberOfLines={1}>{p.display_name || c.nombre || c.correo}</Texto><Texto tipo="chico" color="medio" numberOfLines={1}>{va === c.id ? 'Cambiando…' : c.tipo === 'tienda' ? 'Tu tienda' : 'Tu cuenta personal'}</Texto></View>{si && <Icono nombre="check" color={a.color} />}</Toque> })}
    <View><Linea icono="plus" x="Entrar con otra cuenta" onPress={() => ir('Entrar')} /><Linea icono="settings" x="Ajustes" onPress={() => ir('Ajustes')} /></View>
  </View></Hoja>
}
