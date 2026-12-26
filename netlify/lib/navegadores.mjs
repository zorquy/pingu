// LOS AVISOS DEL NAVEGADOR (1705, salido de `enviar-push`): los mismos `envios` que recibe `aIphones`, a cada navegador de esa gente.
// `mandar(suscripcion, cuerpo)` es `webpush.sendNotification` con las claves ya puestas. Nunca lanza.
export async function aNavegadores({ rest, clave, mandar, envios, sitio = 'https://pokedoc.es', ahora = new Date() }) {
  const r = { enviados: 0, caducadas: 0, fallidos: 0, suscripciones: 0, ultimoError: null }
  const ids = [...new Set((envios || []).map((x) => x.user_id).filter(Boolean))]
  if (!ids.length) return r
  const porUsuario = new Map()
  for (const s of (await rest(`push_subscriptions?user_id=in.(${ids.join(',')})&select=endpoint,user_id,p256dh,auth`, clave)) || []) {
    porUsuario.set(s.user_id, [...(porUsuario.get(s.user_id) || []), s]); r.suscripciones++
  }
  const pares = envios.flatMap((x) => (porUsuario.get(x.user_id) || []).map((s) => [s, x])), muertas = new Set()
  for (let i = 0; i < pares.length; i += 40) {
    await Promise.all(pares.slice(i, i + 40).map(async ([s, x]) => {
      try {
        await mandar({ endpoint: s.endpoint, keys: { p256dh: s.p256dh, auth: s.auth } }, JSON.stringify({
          title: x.titulo || 'PokeDoc', body: x.texto || '', link: new URL(x.link || '/', sitio).href, tag: x.hilo || x.tipo || 'pokedoc',
          ...(x.foto && { foto: x.foto }), ...(x.tipo === 'mensaje' && { suena: true }),
        }))
        r.enviados++
      } catch (e) {
        // 404/410: esa suscripción murió (permiso retirado, navegador reinstalado) y se quita. Lo demás se apunta, que es como se
        // ve que no llegan; no se reintenta, que un aviso viejo molesta más que ayuda.
        if (e?.statusCode === 404 || e?.statusCode === 410) return void muertas.add(s.endpoint)
        r.fallidos++
        r.ultimoError = { fecha: ahora.toISOString(), motivo: `${e?.statusCode || ''} ${String(e?.body || e?.message || e).slice(0, 200)}`.trim() }
      }
    }))
  }
  for (const e of muertas) await rest(`push_subscriptions?endpoint=eq.${encodeURIComponent(e)}`, clave, { method: 'DELETE' }).catch(() => {})
  r.caducadas = muertas.size
  return r
}
