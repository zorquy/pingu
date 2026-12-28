// La clasificación entera (1718): los diez primeros, tu puesto y si quieres salir con tu nombre.
import { useLayoutEffect, useState } from 'react'
import { ScrollView, Switch, View } from 'react-native'
import { M, Seccion, usarTema } from '../base/tema'
import { usarSesion } from '../base/sesion'
import { avisar } from '../base/avisar'
import { Tirar } from '../piezas/Tirar'
import { Texto } from '../piezas/Texto'
import { Toque } from '../piezas/Toque'
import { Icono } from '../piezas/Icono'
import { Avatar, Fallo, Siluetas, nombreDe } from '../piezas/base'
import { num } from '../piezas/bloques'
import { CajaDeRetos, NadieAun, ORO, Podio, SemanaOMes, TuPuesto } from '../piezas/RetosDeTodos'
import { salirConMiNombre, usarClasificacion, usarGenteDeHoy } from '../datos/retos-de-todos'

export default function Clasificacion({ route, navigation }) {
  const t = usarTema(); const { perfil } = usarSesion(); const [periodo, poner] = useState(route.params?.periodo === 'mes' ? 'mes' : 'semana')
  const q = usarClasificacion(periodo), gente = usarGenteDeHoy(); const d = q.data, L = d?.ranking || []
  // El interruptor se queda donde lo pones; solo vuelve si la base dice que no.
  const [puesto, setPuesto] = useState(null); const salgo = puesto ?? !gente.data?.oculto
  const cambiar = async (si) => { setPuesto(si); try { await salirConMiNombre(perfil.id, si) } catch { setPuesto(!si); avisar('No se ha podido cambiar', 'error') } }
  useLayoutEffect(() => navigation.setOptions({ title: '' }), [])
  const dentro = L.some((x) => x.tu)
  return <Seccion value="Aprender"><ScrollView contentContainerStyle={{ paddingBottom: 60 }} refreshControl={<Tirar onRefresh={q.refetch} />}>
    <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginHorizontal: M }}><Texto tipo="grande">Clasificación</Texto><SemanaOMes periodo={periodo} poner={poner} /></View>
    {q.isError && !d ? <Fallo reintentar={q.refetch} /> : !d ? <View style={{ marginTop: 22 }}><Siluetas n={7} /></View> : <>
      <CajaDeRetos estilo={{ marginTop: 16, ...(L.length ? { paddingBottom: 0, overflow: 'hidden' } : null) }}>{L.length ? <Podio L={L} /> : <NadieAun periodo={periodo} />}</CajaDeRetos>
      {(L.length > 3 || (perfil && !dentro)) && <CajaDeRetos estilo={{ marginTop: 14, gap: 2 }}>
        {L.slice(3).map((x) => <Toque key={x.puesto} disabled={!x.username} hunde={0.985} onPress={() => navigation.navigate('Persona', { username: x.username, perfil: x })} estilo={{ flexDirection: 'row', alignItems: 'center', gap: 12, height: 50, borderRadius: 16, marginHorizontal: -8, paddingHorizontal: 8, backgroundColor: x.tu ? `${ORO}2b` : 'transparent' }}><Texto tipo="fuerte" color="medio" estilo={{ minWidth: 26 }}>{x.puesto}</Texto><Avatar perfil={x} tamano={34} /><Texto tipo="fuerte" numberOfLines={1} estilo={{ flex: 1 }}>{x.tu ? 'Tú' : nombreDe(x)}</Texto><Texto color="medio">{num(x.xp)} XP</Texto></Toque>)}
        {!dentro && <View style={{ marginTop: L.length > 3 ? 8 : 0 }}><TuPuesto tu={d.tu} periodo={periodo} /></View>}
      </CajaDeRetos>}
      {perfil && gente.data && <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12, marginHorizontal: M, marginTop: 14, padding: 16, borderRadius: 22, backgroundColor: t.caja }}><Icono nombre="eye" tamano={21} color="medio" /><View style={{ flex: 1 }}><Texto tipo="fuerte">Salir con mi nombre</Texto><Texto tipo="chico" color="medio">{salgo ? 'Los demás ven tu puesto' : 'Cuentas igual, sin nombre'}</Texto></View><Switch value={salgo} onValueChange={cambiar} accessibilityLabel="Salir con mi nombre" trackColor={{ true: '#34b67f', false: t.cajaAlta }} thumbColor="#fff" /></View>}
    </>}
  </ScrollView></Seccion>
}
