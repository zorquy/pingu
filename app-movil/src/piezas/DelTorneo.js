// Lo que cuenta quien lo organiza (1720): su último aviso, los premios, y entrar en uno que pide código.
import { useState } from 'react'
import { View } from 'react-native'
import { useNavigation } from '@react-navigation/native'
import { useQuery } from '@tanstack/react-query'
import { M, usarTema } from '../base/tema'
import { lanzar } from '../base/datos'
import { supabase } from '../base/supabase'
import { Texto } from './Texto'
import { Toque } from './Toque'
import { Icono } from './Icono'
import { Hoja } from './Hoja'
import { Avatar, Fila, Tramo, nombreDe } from './base'
import { AMBAR, ORO } from './torneo'
import { avisoPegado } from '../../../js/torneos/tablon-pegado.js'
import { podioDePremios, premiosDeTorneo } from '../../../js/torneos/comun.js'
import { haceCuanto } from '../../../js/foro-comun.js'

// Los avisos escritos a mano. Lo que apunta el torneo solo («Mesa 3 cerrada») ya se ve en sus pantallas.
const usarAvisosDelTorneo = (T, vivo) => useQuery({ queryKey: ['torneo-tablon', T?.id], enabled: Boolean(T?.id), staleTime: 3e4, refetchInterval: vivo ? 45_000 : false, queryFn: async () => lanzar(await supabase.from('tournament_updates').select('id, author_id, kind, body, created_at').eq('tournament_id', T.id).eq('kind', 'aviso').order('created_at', { ascending: false }).limit(20)) })
export function AvisoDelTorneo({ T, de }) {
  const t = usarTema(); const vivo = T && !['finished', 'cancelled'].includes(T.status); const L = usarAvisosDelTorneo(T, vivo).data || []; const [abierta, setAbierta] = useState(false)
  if (!L.length || !vivo) return null
  const x = L[0], nuevo = Boolean(avisoPegado(L)), quien = (a) => (de?.get(a.author_id) ? `${nombreDe(de.get(a.author_id))}, ` : '') + haceCuanto(a.created_at)
  return <><Toque hunde={0.985} onPress={() => setAbierta(true)} accessibilityLabel={`Aviso: ${x.body}`} estilo={{ flexDirection: 'row', alignItems: 'center', gap: 13, marginHorizontal: M, padding: 14, borderRadius: 22, backgroundColor: nuevo ? `${AMBAR}2b` : t.caja }}><View style={{ width: 44, height: 44, borderRadius: 22, alignItems: 'center', justifyContent: 'center', backgroundColor: nuevo ? AMBAR : t.cajaAlta }}><Icono nombre="bell" tamano={22} color={nuevo ? '#2a1a04' : 'medio'} /></View><View style={{ flex: 1 }}><Texto tipo="fuerte" numberOfLines={2}>{x.body}</Texto><Texto tipo="chico" color="medio">{quien(x)}</Texto></View>{L.length > 1 && <Texto tipo="chico" color="medio">{L.length - 1} más</Texto>}<Icono nombre="chevronRight" tamano={18} color="medio" /></Toque>
    <Hoja abierta={abierta} alCerrar={() => setAbierta(false)} titulo="Avisos"><View style={{ gap: 18, paddingHorizontal: M, paddingBottom: 12 }}>{L.map((a) => <View key={a.id} style={{ flexDirection: 'row', gap: 12 }}>{de?.get(a.author_id) && <Avatar perfil={de.get(a.author_id)} tamano={36} />}<View style={{ flex: 1, gap: 2 }}><Texto>{a.body}</Texto><Texto tipo="chico" color="medio">{quien(a)}</Texto></View></View>)}</View></Hoja></>
}

export function Premios({ T }) {
  const t = usarTema(); const L = premiosDeTorneo(T), tres = podioDePremios(L), resto = tres ? L.slice(3) : L
  if (!L.length) return null
  return <View><Tramo titulo="Premios" />
    {tres && <View style={{ flexDirection: 'row', gap: 10, marginHorizontal: M, alignItems: 'flex-end' }}>{[[1, '#c3ced6', 132], [0, ORO, 160], [2, '#c98a55', 116]].map(([i, c, h]) => <View key={i} style={{ flex: 1, minHeight: h, borderRadius: 22, padding: 10, alignItems: 'center', justifyContent: 'center', gap: 5, backgroundColor: t.caja, borderTopWidth: 5, borderColor: c }}><Icono nombre="trophy" tamano={i ? 28 : 38} color={c} /><Texto tipo="titulo">{i + 1}.º</Texto><Texto tipo="chico" color="medio" centro>{tres[i].premio}</Texto></View>)}</View>}
    {resto.length > 0 && <View style={{ marginHorizontal: M, marginTop: tres ? 14 : 0, gap: 12 }}>{resto.map((p, i) => <View key={i} style={{ flexDirection: 'row', gap: 12, alignItems: 'center' }}><Icono nombre="gift" tamano={20} color="medio" /><Texto estilo={{ flex: 1 }}><Texto tipo="fuerte">{p.puesto}</Texto>  {p.premio}</Texto></View>)}</View>}
  </View>
}

// Uno solo que lo pida: se abre ya con su hoja. Si hay varios, primero se dice cuál.
export function TengoUnCodigo({ L }) {
  const nav = useNavigation(); const [abierta, setAbierta] = useState(false)
  if (!L.length) return null
  const ir = (x) => { setAbierta(false); nav.navigate('Torneo', { slug: x.slug, previa: x, apuntarme: true }) }
  return <><Toque hunde={0.985} onPress={() => (L.length === 1 ? ir(L[0]) : setAbierta(true))} accessibilityLabel="Tengo un código" estilo={{ flexDirection: 'row', alignItems: 'center', gap: 13, marginHorizontal: M, marginTop: 4, marginBottom: 14, height: 60, borderRadius: 20, paddingHorizontal: 16, borderWidth: 2, borderStyle: 'dashed', borderColor: '#9d7bf580' }}><Icono nombre="lock" tamano={23} color="#9d7bf5" /><Texto tipo="fuerte" estilo={{ flex: 1 }}>Tengo un código</Texto><Icono nombre="chevronRight" tamano={18} color="medio" /></Toque>
    <Hoja abierta={abierta} alCerrar={() => setAbierta(false)} titulo="¿De qué torneo?">{L.map((x) => <Fila key={x.id} titulo={x.name} debajo={new Date(x.start_at).toLocaleString('es-ES', { weekday: 'long', day: 'numeric', month: 'long', hour: '2-digit', minute: '2-digit' })} izquierda={<Icono nombre="lock" color="#9d7bf5" />} onPress={() => ir(x)} />)}</Hoja></>
}
