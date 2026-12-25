// LO QUE QUEDA POR ENVIAR va APARTE de lo último que viste (1695). Iba en la misma caché, y esa caché se tira en cada
// versión nueva y al cambiar de cuenta: lo que alguien había apuntado sin cobertura se iba con ella, sin decirlo.
// Aquí se queda hasta que se envía. Qué entra y qué sale, en base/pendientes-reglas.js.
import Almacen from 'expo-sqlite/kv-store'
import { hydrate, onlineManager } from '@tanstack/react-query'
import { avisar } from './avisar'
import { cliente, deTexto } from './datos'
import { idDe, paraReponer, rescatar, trasCambiar } from './pendientes-reglas'

const CLAVE = 'pd-pendientes'
const leer = () => { try { return JSON.parse(Almacen.getItemSync(CLAVE) || 'null') } catch { return null } }
// En el momento y sin esperar: si se cierra la app justo después de apuntar algo, ya está.
const escribir = (g) => { try { Almacen.setItemSync(CLAVE, JSON.stringify(g)) } catch {} }
let G = leer()
if (!G) { try { const b = Almacen.getItemSync('pd-datos'); G = b?.includes('"isPaused":true') ? rescatar(deTexto(b)) : {} } catch { G = {} } escribir(G) }

// Solo lo que sabe enviarse solo (tiene su función apuntada con `setMutationDefaults`).
const dura = (m) => { const k = m?.options?.mutationKey; return Boolean(k && cliente.getMutationDefaults(k)?.mutationFn) }
// Sin el `context`: lleva la colección entera de antes, y al volver ya no sirve.
const enTexto = (m) => ({ mutationKey: m.options.mutationKey, ...(m.options.scope && { scope: m.options.scope }), state: { ...m.state, context: undefined } })
cliente.getMutationCache().subscribe((e) => {
  if (e.type === 'removed' || !dura(e.mutation)) return
  const n = trasCambiar(G, e.mutation, enTexto); if (n !== G) { G = n; escribir(G) }
})

const CORTADO = { tienda: 'Una venta se cortó al enviarla: mira en Caja si está', mensaje: 'Un mensaje se cortó al enviarlo: mira si está en la conversación' }
export function reponer(yo) {
  if (!yo) return
  const r = paraReponer(G, yo, new Set(cliente.getMutationCache().getAll().map(idDe).filter(Boolean)))
  if (r.cortadas.length) { G = { ...G }; for (const x of r.cortadas) delete G[x.id]; escribir(G); avisar(CORTADO[r.cortadas[0].m.mutationKey?.[0]] || 'Algo se cortó al enviarlo: mira si está en tu colección', 'error') }
  if (!r.poner.length) return
  hydrate(cliente, { mutations: r.poner, queries: [] })
  if (onlineManager.isOnline()) cliente.resumePausedMutations()
}
