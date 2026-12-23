// Un mazo del meta: cómo va, lo que lleva casi todo el mundo y las listas que han ganado.
import { useLayoutEffect, useState } from 'react'
import { ScrollView, View } from 'react-native'
import * as Portapapeles from 'expo-clipboard'
import { LinearGradient } from 'expo-linear-gradient'
import { useQuery } from '@tanstack/react-query'
import { M, Seccion, usarTema } from '../base/tema'
import { avisar } from '../base/avisar'
import { cliente } from '../base/datos'
import { guardarListaEnMisMazos } from '../../../js/guardar-lista.js'
import { Boton, Siluetas, Vacio } from '../piezas/base'
import { Cifras } from '../piezas/bloques'
import { Sprites } from '../piezas/Pokemon'
import { ListaVisual } from '../piezas/ListaVisual'
import { PestanasArriba } from '../piezas/PestanasArriba'
import { Hoja } from '../piezas/Hoja'
import { Icono } from '../piezas/Icono'
import { Texto } from '../piezas/Texto'
import { Toque, vibrar } from '../piezas/Toque'
import { listaMedia, listasDestacadas } from '../../../js/meta/datos.js'
import { partirListaMedia, puestoOrdinal, resultado, textoTcgLive, tendencia } from '../../../js/meta/nucleo.js'

const comoSecciones = (P, que) => Object.fromEntries(['pokemon', 'trainer', 'energy'].map((k) => [k, (P[k]?.[que] || []).map((f) => ({ ...f, name: f.nombre }))]))
export default function MazoMeta({ route, navigation }) {
  const { m, dias = 14, fuente = null } = route.params; const t = usarTema(); const [ver, setVer] = useState('media'); const [una, setUna] = useState(null)
  useLayoutEffect(() => navigation.setOptions({ title: '' }), [])
  const q = useQuery({ queryKey: ['mazo-meta', m.arquetipo, dias, fuente], staleTime: 36e5, queryFn: async () => { const [a, b] = await Promise.all([listaMedia(m.arquetipo, dias, fuente || null), listasDestacadas(m.arquetipo, dias, 12, fuente || null)]); return { P: partirListaMedia(a), n: a[0]?.listas || 0, L: b } } })
  const copiar = async (l) => { await Portapapeles.setStringAsync(textoTcgLive(l.lista)); vibrar('bien'); avisar('Copiada: pégala en TCG Live') }
  const aMisMazos = async (l) => { setUna(null); avisar('Guardando…'); try { const r = await guardarListaEnMisMazos({ lista: l.lista, nombre: `${m.nombre} — ${l.nombre_jugador || 'lista'}` }); if (r.entrar) return navigation.navigate('Entrar'); vibrar('bien'); cliente.invalidateQueries({ queryKey: ['mazos'] }); avisar(r.faltan ? `En tus mazos. Faltan ${r.faltan} que no están en el catálogo` : 'En tus mazos', 'success', { texto: 'Abrir', hacer: () => navigation.navigate('Mazo', { id: r.mazo.id }) }) } catch (e) { avisar(e.message || 'No se ha podido guardar', 'error') } }
  const sube = Number(m.cuota) - Number(m.cuota_anterior || m.cuota), d = q.data
  return <Seccion value="Jugar"><ScrollView stickyHeaderIndices={[1]} contentContainerStyle={{ paddingBottom: 60 }}>
    <View style={{ marginHorizontal: M, marginBottom: 12, borderRadius: 28, overflow: 'hidden', backgroundColor: t.caja, paddingBottom: 14 }}><LinearGradient colors={['#6d3fe0aa', `${t.caja}00`]} style={{ position: 'absolute', inset: 0 }} /><View style={{ flexDirection: 'row', justifyContent: 'center', height: 132, alignItems: 'center' }}><Sprites iconos={m.iconos} tamano={124} /></View><Texto tipo="grande" centro>{m.nombre}</Texto><Texto color={sube >= 0 ? 'bien' : 'mal'} centro tipo="fuerte">{Number(m.cuota).toLocaleString('es-ES', { maximumFractionDigits: 1 })} % de la gente {Math.abs(sube) >= 0.05 ? `${sube > 0 ? '▲' : '▼'} ${Math.abs(sube).toLocaleString('es-ES', { maximumFractionDigits: 1 })}` : ''}</Texto>
      <Cifras estilo={{ marginTop: 12, marginHorizontal: 10 }} datos={[[`${Math.round(m.porcentaje_victorias)} %`, 'gana', 'trophy'], [m.mazos, 'mazos', 'layers'], [m.top8, 'en top 8', 'medal']]} /></View>
    <View style={{ backgroundColor: t.fondo }}><PestanasArriba elegida={ver} alElegir={setVer} opciones={[{ id: 'media', texto: 'Lo que lleva', icono: 'layers' }, { id: 'opciones', texto: 'Para elegir', icono: 'sparkles' }, { id: 'listas', texto: 'Sus listas', icono: 'trophy' }]} /></View>
    <View style={{ paddingTop: 16 }}>{!d ? <Siluetas n={4} alto={120} /> : ver === 'listas' ? (d.L.length ? d.L.map((l, i) => <Toque key={i} hunde={0.985} onPress={() => setUna(l)} estilo={{ flexDirection: 'row', alignItems: 'center', gap: 13, marginHorizontal: M, marginBottom: 10, padding: 14, borderRadius: 22, backgroundColor: t.caja }}><View style={{ width: 46, height: 46, borderRadius: 23, alignItems: 'center', justifyContent: 'center', backgroundColor: ['#e4b44a', '#c3ced6', '#c98a55'][l.puesto - 1] || t.cajaAlta }}><Texto tipo="fuerte" color={l.puesto < 4 ? '#1a1204' : 'medio'}>{puestoOrdinal(l.puesto)}</Texto></View><View style={{ flex: 1 }}><Texto tipo="fuerte" numberOfLines={1}>{l.nombre_jugador || l.jugador}</Texto><Texto tipo="nota" color="medio" numberOfLines={1}>{l.torneo}</Texto></View><Texto tipo="chico" color="medio">{resultado(l.victorias, l.derrotas, l.empates)}</Texto><Icono nombre="chevronRight" tamano={18} color="tenue" /></Toque>) : <Vacio icono="trophy" titulo="Sin listas estos días" />)
      : <ListaVisual clave={`${m.arquetipo}|${dias}|${ver}`} parsed={comoSecciones(d.P, ver === 'media' ? 'nucleo' : 'opciones')} chapa={(l) => (ver === 'media' ? `×${Math.round(l.media)}` : `${Math.round(l.porcentaje)} %`)} />}</View>
  </ScrollView>
    <Hoja abierta={Boolean(una)} alCerrar={() => setUna(null)} titulo={una ? `${una.nombre_jugador || una.jugador} · ${puestoOrdinal(una.puesto)}` : ' '} pie={una && <View style={{ flexDirection: 'row', gap: 10 }}><Boton suave texto="Copiar" icono="copy" onPress={() => copiar(una)} estilo={{ flex: 1 }} /><Boton texto="A mis mazos" icono="plus" onPress={() => aMisMazos(una)} estilo={{ flex: 1.3 }} /></View>}>{una && <ListaVisual clave={`${una.torneo_id}|${una.jugador}`} parsed={una.lista} />}</Hoja></Seccion>
}
