// «NO ERA ESTA»: la foto de esa carta, solo si quien escanea la manda, para que el escáner aprenda.
import { useEffect, useState } from 'react'
import { View } from 'react-native'
import { Image } from 'expo-image'
import { File } from 'expo-file-system'
import { randomUUID } from 'expo-crypto'
import { avisar } from '../base/avisar'
import { usarYo } from '../base/sesion'
import { M, usarTema } from '../base/tema'
import { PAQUETE } from '../base/version'
import { versionDeHuellas } from '../../modules/lector'
import { Boton } from '../piezas/base'
import { fotoDeEscaneo } from '../piezas/Camara'
import { Carta, PROPORCION } from '../piezas/Carta'
import { Deslizable } from '../piezas/Deslizable'
import { Hoja } from '../piezas/Hoja'
import { Texto } from '../piezas/Texto'
import { Toque } from '../piezas/Toque'
import { supabase } from '../../../js/supabase.js'
import { nombreDeCarta } from '../../../js/catalogo-series.js'

export function NoEraEsta({ f, alCerrar, buscar }) {
  const t = usarTema(); const yo = usarYo(); const [u, setU] = useState(null); const [buena, setBuena] = useState(null); const [va, setVa] = useState(false)
  useEffect(() => { if (f) { setU(f); setBuena(null) } }, [f])
  const v = f || u; const foto = v && (v.foto || fotoDeEscaneo(v.serie))
  const mandar = async () => {
    setVa(true)
    try {
      // Un nombre al azar: la foto no dice de quién es.
      const ruta = `${randomUUID()}.jpg`; const datos = await new File(foto).arrayBuffer()
      const a = await supabase.storage.from('escaner').upload(ruta, datos, { contentType: 'image/jpeg' }); if (a.error) throw a.error
      const b = await supabase.from('escaner_fallos').insert({ user_id: yo.id, dicha: v.carta.id, buena: buena?.id || null, leido: v.leido || null, foto: ruta, version: `${PAQUETE} ${versionDeHuellas()}` }); if (b.error) throw b.error
      avisar('Enviada. ¡Gracias!'); alCerrar()
    } catch { avisar('No se ha podido enviar', 'error') } finally { setVa(false) }
  }
  return <Hoja abierta={Boolean(f)} alCerrar={alCerrar} titulo="No era esta" pie={<View style={{ flexDirection: 'row', gap: 10 }}><Boton suave icono="search" texto="Buscarla" onPress={() => { alCerrar(); buscar() }} estilo={{ flex: 1 }} />{foto && yo && <Boton icono="send" texto={va ? 'Enviando…' : 'Enviar la foto'} desactivado={va} onPress={mandar} estilo={{ flex: 1.25 }} />}</View>}>{v && <View style={{ gap: 16 }}>
    <View style={{ flexDirection: 'row', gap: 16, paddingHorizontal: M, alignItems: 'center' }}>
      {foto ? <Image source={foto} style={{ width: 104, height: 104 / PROPORCION, borderRadius: 8, backgroundColor: t.caja }} contentFit="cover" /> : <Carta carta={v.carta} ancho={104} />}
      <Texto color="medio" estilo={{ flex: 1 }}>{foto && yo ? 'Mándanos esta foto y el escáner aprenderá. Solo se envía si pulsas el botón.' : 'Búscala por su nombre o su número.'}</Texto>
    </View>
    {v.otras?.length > 0 && <View style={{ gap: 9 }}><Texto tipo="chico" color="medio" estilo={{ paddingHorizontal: M }}>¿Era alguna de estas?</Texto><Deslizable contentContainerStyle={{ gap: 10, paddingHorizontal: M }}>{v.otras.map((c) => <Toque key={c.id} vibra="toque" accessibilityLabel={nombreDeCarta(c)} accessibilityState={{ selected: buena === c }} onPress={() => setBuena(buena === c ? null : c)} estilo={{ borderRadius: 9, borderWidth: 3, borderColor: buena === c ? '#e4b44a' : 'transparent' }}><Carta carta={c} ancho={84} /></Toque>)}</Deslizable></View>}
  </View>}</Hoja>
}
