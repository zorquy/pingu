// Lo que llega de «Compartir» desde otra app (tanda 1685): una foto se mira y un enlace de PokeDoc se abre. Va en App.js.
import { useEffect } from 'react'
import { AppState } from 'react-native'
import * as Compartir from 'expo-sharing'
import { File, Paths } from 'expo-file-system'

// `clearSharedPayloads` borra también la foto: antes se copia a lo que el móvil puede tirar cuando quiera.
const guardar = (u) => { const f = new File(Paths.cache, 'compartida.jpg'); if (f.exists) f.delete(); new File(u).copy(f); return `${f.uri}?${Date.now()}` }

export function LoCompartido({ nav, ir }) {
  useEffect(() => {
    if (!Compartir.getSharedPayloads) return
    let va = false; const olvidar = () => { try { Compartir.clearSharedPayloads() } catch {} }
    const mirar = async () => {
      if (va || !nav.isReady()) return; va = true
      try {
        if (!Compartir.getSharedPayloads().length) return
        const L = await Compartir.getResolvedSharedPayloadsAsync(), foto = L.find((x) => /^image\//.test(x.contentMimeType || x.mimeType || '') && x.contentUri), enlace = L.map((x) => String(x.value || '').match(/https:\/\/(?:www\.)?pokedoc\.es\/\S*/)?.[0]).find(Boolean)
        const copia = foto && guardar(foto.contentUri); olvidar()
        if (copia) nav.navigate('FotoCompartida', { foto: copia }); else if (enlace) ir(enlace)
      } catch { olvidar() } finally { va = false }
    }
    const k = setTimeout(mirar, 250), s = AppState.addEventListener('change', (e) => e === 'active' && setTimeout(mirar, 120))
    return () => { clearTimeout(k); s.remove() }
  }, [nav, ir])
  return null
}
