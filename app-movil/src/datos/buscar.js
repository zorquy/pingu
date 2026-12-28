// Buscar cartas: las mismas reglas que la web (números, expansiones, rarezas y parecidos).
import { useEffect, useState } from 'react'
import { keepPreviousData, useQuery } from '@tanstack/react-query'
import { usarSets } from './coleccion'
import * as B from '../../../js/buscar-cartas.js'

export function usarRetardo(v, ms = 220) { const [x, setX] = useState(v); useEffect(() => { const t = setTimeout(() => setX(v), ms); return () => clearTimeout(t) }, [v, ms]); return x }
// `version`: la que se ha escrito («charizard metal»); se enseña solo esa.
// `idioma`: la pantalla enseña los dos catálogos, así que «pikachu japonés» cambia al otro.
export function usarBusqueda(texto, market = 'WEST', limite = 40, { idioma = false } = {}) {
  const t = usarRetardo(texto.trim())
  const { sets } = usarSets(market)
  const { data, isPending, isFetching, isError, refetch } = useQuery({ queryKey: ['buscar-cartas', market, t.toLowerCase(), limite, idioma], enabled: t.length > 1, staleTime: 10 * 60_000, placeholderData: keepPreviousData, queryFn: async () => { const r = await B.buscarComoEnCartas(t, limite, { market, sets, idioma, columnas: B.TODAS }); return { lista: r.lista || [], version: r.version || null, pistas: r.pistas || null, parecidas: Boolean(r.parecidas) } } })
  return { data: data?.lista, pistas: data?.pistas || null, version: data?.version || null, parecidas: Boolean(data?.parecidas), isPending, isFetching, isError, refetch }
}
