// Pedir y guardar: lo último que viste sale al momento (del disco) y lo nuevo entra por detrás.
import { QueryClient } from '@tanstack/react-query'
import { createAsyncStoragePersister } from '@tanstack/query-async-storage-persister'
import Almacen from 'expo-sqlite/kv-store'
import { PAQUETE } from './version'

const DIA = 864e5
export const cliente = new QueryClient({
  defaultOptions: { queries: { staleTime: 60_000, gcTime: 14 * DIA, retry: 1, networkMode: 'offlineFirst', refetchOnWindowFocus: false } },
})
// Los Map y los Set de los módulos de la web también se guardan.
const aTexto = (d) => JSON.stringify(d, (_, v) => (v instanceof Map ? { $m: [...v] } : v instanceof Set ? { $s: [...v] } : v))
const deTexto = (s) => JSON.parse(s, (_, v) => (v?.$m ? new Map(v.$m) : v?.$s ? new Set(v.$s) : v))
export const persistir = {
  persister: createAsyncStoragePersister({ storage: Almacen, key: 'pd-datos', throttleTime: 3000, serialize: aTexto, deserialize: deTexto }),
  maxAge: 14 * DIA,
  buster: String(PAQUETE),
  dehydrateOptions: { shouldDehydrateQuery: (q) => q.state.status === 'success' && q.meta?.guardar !== false },
}
export const lanzar = ({ data, error }) => { if (error) throw error; return data }
if (__DEV__) globalThis.__cliente = cliente // para las pruebas
