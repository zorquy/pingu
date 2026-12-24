// Un creador cuelga un post donde sale PokeDoc (js/perfil-creador.js): el enlace, un título y cómo
// sale. La portada la trae la web del propio post; si no la hay, se elige una foto.
import { useEffect, useState } from 'react'
import { TextInput, View } from 'react-native'
import { File } from 'expo-file-system'
import { Image } from 'expo-image'
import * as Portapapeles from 'expo-clipboard'
import { ImageManipulator, SaveFormat } from 'expo-image-manipulator'
import { LETRA, M, usarAcento, usarTema } from '../base/tema'
import { supabase } from '../base/supabase'
import { avisar } from '../base/avisar'
import { Boton } from './base'
import { elegirFoto } from './foto'
import { Hoja } from './Hoja'
import { Icono } from './Icono'
import { Texto } from './Texto'
import { Toque, vibrar } from './Toque'
import { COMO, avisarDePost, segundosDe } from '../../../js/perfil-creador.js'
import { ENLACE_DE_POST } from '../../../js/perfil-redes.js'
import { redDePost } from '../../../js/portada-post.js'

async function subir(yo, uri) {
  const c = ImageManipulator.manipulate(uri); c.resize({ width: 800 }); const r = await (await c.renderAsync()).saveAsync({ format: SaveFormat.JPEG, compress: 0.82 })
  const ruta = `${yo}/${Date.now()}.jpg`; const { error } = await supabase.storage.from('creadores').upload(ruta, await new File(r.uri).arrayBuffer(), { contentType: 'image/jpeg' }); if (error) throw error
  return supabase.storage.from('creadores').getPublicUrl(ruta).data.publicUrl
}
async function delPost(yo, enlace) {
  if (redDePost(enlace) === 'youtube') return null // YouTube ya da la suya por el enlace.
  const r = await fetch(`/.netlify/functions/portada-post?url=${encodeURIComponent(enlace)}`); const tipo = r.headers.get('content-type') || ''; if (!r.ok || !tipo.startsWith('image/')) return null
  const ruta = `${yo}/${Date.now()}.${tipo.includes('png') ? 'png' : tipo.includes('webp') ? 'webp' : 'jpg'}`; const { error } = await supabase.storage.from('creadores').upload(ruta, await r.arrayBuffer(), { contentType: tipo.split(';')[0] }); if (error) throw error
  return supabase.storage.from('creadores').getPublicUrl(ruta).data.publicUrl
}
export function ColgarPost({ abierta, cerrar, yo, hecho }) {
  const t = usarTema(); const a = usarAcento(); const [enlace, setEnlace] = useState(''); const [titulo, setTitulo] = useState(''); const [como, setComo] = useState(null); const [min, setMin] = useState(''); const [foto, setFoto] = useState(null); const [va, setVa] = useState(false)
  // Lo normal es venir de copiarlo: si en el portapapeles hay un post, ya sale puesto.
  useEffect(() => { if (!abierta) return; setTitulo(''); setComo(null); setMin(''); setFoto(null); setEnlace(''); Portapapeles.getStringAsync().then((x) => { if (ENLACE_DE_POST.test((x || '').trim())) setEnlace(x.trim()) }, () => {}) }, [abierta])
  const bien = ENLACE_DE_POST.test(enlace.trim()), seg = como === 'mencion' ? segundosDe(min) : null
  const colgar = async () => {
    if (Number.isNaN(seg)) return avisar('El minuto, así: 3:20', 'error'); setVa(true)
    try { const portada = foto ? await subir(yo, foto.uri) : await delPost(yo, enlace.trim()).catch(() => null); const { error } = await supabase.from('creador_posts').insert({ user_id: yo, enlace: enlace.trim(), titulo: titulo.trim(), portada, como, minuto: seg }); if (error) throw error; vibrar('bien'); avisar('Colgado', 'bien'); avisarDePost(yo, titulo.trim()).catch(() => {}); hecho(); cerrar() } catch { vibrar('mal'); avisar('No se ha podido colgar. Prueba otra vez.', 'error') } setVa(false)
  }
  const campo = { minHeight: 54, paddingHorizontal: 18, borderRadius: 20, fontSize: 16, fontFamily: LETRA.normal, color: t.texto, backgroundColor: t.caja }
  return <Hoja abierta={abierta} alCerrar={cerrar} titulo="Cuelga un post" pie={<Boton ancho texto={va ? 'Colgando…' : 'Colgar'} desactivado={va || !bien || !titulo.trim() || !como} onPress={colgar} />}><View style={{ paddingHorizontal: M, gap: 12 }}>
    <TextInput value={enlace} onChangeText={setEnlace} autoCapitalize="none" autoCorrect={false} keyboardType="url" placeholder="Pega el enlace del post" placeholderTextColor={t.medio} style={campo} />
    {!!enlace.trim() && !bien && <Texto tipo="chico" color="mal">Tiene que ser de Instagram, TikTok, YouTube o X</Texto>}
    <TextInput value={titulo} onChangeText={setTitulo} maxLength={120} placeholder="Título" placeholderTextColor={t.medio} style={campo} />
    <Texto tipo="fuerte" estilo={{ marginTop: 8 }}>¿Cómo sale PokeDoc?</Texto>
    <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 10 }}>{COMO.map((c) => { const si = como === c.id; return <Toque key={c.id} vibra="toque" accessibilityRole="radio" accessibilityState={{ selected: si }} onPress={() => setComo(c.id)} estilo={{ width: '48%', minHeight: 84, padding: 14, gap: 7, borderRadius: 20, borderWidth: 2, borderColor: si ? a.color : 'transparent', backgroundColor: t.caja }}><Icono nombre={c.icono} tamano={22} color={si ? 'texto' : 'medio'} /><Texto tipo="chico" estilo={{ fontFamily: LETRA.fuerte }}>{c.titulo}</Texto></Toque> })}</View>
    {como === 'mencion' && redDePost(enlace) === 'youtube' && <TextInput value={min} onChangeText={setMin} placeholder="¿En qué minuto? 3:20" placeholderTextColor={t.medio} style={campo} />}
    <Toque vibra="toque" onPress={async () => { const f = await elegirFoto([1, 1]); if (f) setFoto(f) }} estilo={{ flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 60, paddingHorizontal: 14, borderRadius: 20, backgroundColor: t.caja }}>{foto ? <Image source={foto.uri} style={{ width: 40, height: 40, borderRadius: 10 }} /> : <Icono nombre="image" color="medio" />}<Texto tipo="chico" estilo={{ flex: 1 }}>{foto ? 'Cambiar la portada' : 'La portada sale del post. ¿Otra?'}</Texto></Toque>
  </View></Hoja>
}
