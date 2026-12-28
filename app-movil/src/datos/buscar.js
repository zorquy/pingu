// Buscar cartas: las mismas reglas que la web (números, expansiones, rarezas y parecidos).
import { useEffect, useState } from 'react'
import { keepPreviousData, useQuery } from '@tanstack/react-query'
import { usarSets } from './coleccion'
import * as B from '../../../js/buscar-cartas.js'

export function usarRetardo(v, ms = 220) { const [x, setX] = useState(v); useEffect(() => { const t = setTimeout(() => setX(v), ms); return () => clearTimeout(t) }, [v, ms]); return x }
// `version`: la que se ha escrito («charizard metal»); se enseña solo esa.
export function usarBusqueda(texto, market = 'WEST', limite = 40) {
  const t = usarRetardo(texto.trim())
  const { sets } = usarSets(market)
  const { data, isPending, isFetching, isError, refetch } = useQuery({ queryKey: ['buscar-cartas', market, t.toLowerCase(), limite], enabled: t.length > 1, staleTime: 10 * 60_000, placeholderData: keepPreviousData, queryFn: async () => { const r = await B.buscarComoEnCartas(t, limite, { market, sets }); return { lista: r.lista || [], version: r.version || null } } })
  return { data: data?.lista, version: data?.version || null, isPending, isFetching, isError, refetch }
}
