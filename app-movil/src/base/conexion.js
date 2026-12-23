// Sin cobertura. Lo que ya se vio sigue ahí (base/datos.js lo guarda en el móvil) y lo que se
// apunta en la colección espera su turno: sale en la pantalla ya, y se envía al volver la señal.
import { useSyncExternalStore } from 'react'
import * as Red from 'expo-network'
import { onlineManager, useMutationState } from '@tanstack/react-query'

const hay = (r) => r?.isConnected !== false && r?.isInternetReachable !== false
onlineManager.setEventListener((poner) => {
  Red.getNetworkStateAsync().then((r) => poner(hay(r)), () => {})
  const s = Red.addNetworkStateListener((r) => poner(hay(r)))
  return () => s.remove()
})
export const usarHayRed = () => useSyncExternalStore((f) => onlineManager.subscribe(f), () => onlineManager.isOnline())
export const usarPorEnviar = () => useMutationState({ filters: { predicate: (m) => m.state.isPaused } }).length
