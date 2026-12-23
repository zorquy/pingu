// Tu colección y el catálogo, con las mismas funciones que la web (js/mi-coleccion/datos.js).
import { useMemo } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import * as D from '../../../js/mi-coleccion/datos.js'
import { setsDelCatalogo, olvidarSets } from '../../../js/sets-catalogo.js'
import { esDelTCG, idsDeColeccion, nombreDeSet, plegarHermanos } from '../../../js/catalogo-series.js'
import { urlDeLogo } from '../../../js/carta-ruta.js'
import { valorDe, valorDeLinea } from '../../../js/cardmarket.js'
import { anadirDeseo, borrarDeseo, deseosDe } from '../../../js/mi-coleccion/cambios.js'
import { erasDeEstanteria } from '../../../js/mi-coleccion/estanteria.js'
import { supabase } from '../base/supabase'
import { avisar } from '../base/avisar'
import { usarYo } from '../base/sesion'

const HORA = 36e5
export const logosDe = (s) => [s.market === 'WEST' ? s.logo_scrydex : s.logo_tcggo, s.logo_tcggo, s.logo_scrydex, urlDeLogo(s.logo_path, s.market)].filter(Boolean)
export function usarSets(mercado = 'WEST') {
  const q = useQuery({ queryKey: ['sets', mercado], staleTime: 6 * HORA, queryFn: () => { olvidarSets(); return setsDelCatalogo(mercado) } })
  const sets = useMemo(() => plegarHermanos((q.data || []).filter(esDelTCG).map((s) => ({ ...s }))), [q.data])
  // Las eras y su orden, los mismos que en la web (con lo que se coloca a mano en /admin).
  const aMano = useQuery({ queryKey: ['eras', mercado], staleTime: 6 * HORA, queryFn: async () => { const { data } = await supabase.from('tcg_eras').select('id,nombre,orden,grupo').eq('market', mercado); return data || [] } })
  const eras = useMemo(() => erasDeEstanteria(sets, new Map((aMano.data || []).map((e) => [e.id, e]))), [sets, aMano.data])
  return { ...q, sets, eras }
}
export const nombreSet = nombreDeSet
export function usarCartasDeSet(id, mercado = 'WEST') {
  return useQuery({ queryKey: ['set', mercado, id], staleTime: 12 * HORA, enabled: Boolean(id), queryFn: async () => {
    const hijos = idsDeColeccion(id)
    const ids = [...new Set([id, ...hijos])]
    const r = await D.cartasDeSetsDesdeLaCdn(ids, mercado)
    const L = r?.cartas || (await D.cartasDeSets(ids, mercado))
    return [...L].sort((a, b) => String(a.set_id).localeCompare(String(b.set_id)) || String(a.local_id).localeCompare(String(b.local_id), 'es', { numeric: true }))
  } })
}
// ── Lo tuyo ──
export function usarLineas() {
  const yo = usarYo()
  return useQuery({ queryKey: ['lineas', yo], enabled: Boolean(yo), queryFn: () => D.lineasDeTodo(yo) })
}
export function usarCuantas() {
  const { data } = usarLineas()
  return useMemo(() => { const m = new Map(); for (const l of data || []) { const k = D.claveDeCarta(l.card_id, l.market); m.set(k, (m.get(k) || 0) + (Number(l.cantidad) || 1)) } return m }, [data])
}
export function usarValor() {
  const yo = usarYo()
  const historia = useQuery({ queryKey: ['valor', yo], enabled: Boolean(yo), queryFn: () => D.valorHistorico(yo) })
  const ahora = useQuery({ queryKey: ['valor-ahora', yo], enabled: Boolean(yo), queryFn: () => D.valorComoElPanel(yo) })
  const puntos = useMemo(() => {
    const L = (historia.data || []).map((f) => ({ dia: f.dia, valor: Number(f.valor) || 0 }))
    const hoy = new Date().toISOString().slice(0, 10)
    if (ahora.data?.lineas) { if (L.at(-1)?.dia === hoy) L[L.length - 1] = { dia: hoy, valor: ahora.data.total }; else L.push({ dia: hoy, valor: ahora.data.total }) }
    return L
  }, [historia.data, ahora.data])
  return { puntos, ultima: historia.data?.at(-1), total: puntos.at(-1)?.valor ?? null, vacia: ahora.data && !ahora.data.lineas, cargando: historia.isPending && Boolean(yo), refetch: () => Promise.all([historia.refetch(), ahora.refetch()]) }
}
export const cambioDesde = (puntos, dias) => {
  if (puntos.length < 2) return null
  const corte = new Date(Date.now() - dias * 864e5).toISOString().slice(0, 10)
  const a = puntos.find((p) => p.dia >= corte) || puntos[0], b = puntos.at(-1)
  return a === b ? null : { euros: b.valor - a.valor, pct: a.valor ? ((b.valor - a.valor) / a.valor) * 100 : null }
}
// Las cartas que más valen de las tuyas.
export function usarMejores(n = 12) {
  const { data: lineas } = usarLineas()
  const yo = usarYo()
  return useQuery({ queryKey: ['mejores', yo, lineas?.length, n], enabled: Boolean(lineas?.length), queryFn: async () => {
    const precios = await D.preciosGuardados(lineas.map((l) => l.card_id))
    const L = lineas.map((l) => ({ l, valor: valorDeLinea({ ...l, cantidad: 1 }, D.precioDeLinea(l, precios, new Map())) || 0 })).sort((a, b) => b.valor - a.valor).slice(0, n)
    const cartas = await D.cartasPorClaves(L.map((x) => x.l))
    return L.map((x) => ({ ...x, carta: cartas.get(D.claveDeLineaEnMercado(x.l)) })).filter((x) => x.carta)
  } })
}
export function usarPrecioDeCarta(id) {
  return useQuery({ queryKey: ['precio', id], enabled: Boolean(id), staleTime: 10 * 60_000, queryFn: () => D.preciosGuardados([id]) })
}
export const valorDeCopia = (linea, precios) => valorDe(D.precioDeLinea(linea, precios || new Map(), new Map()), linea.idioma)
export function usarDeseos() {
  const yo = usarYo()
  return useQuery({ queryKey: ['deseos', yo], enabled: Boolean(yo), queryFn: () => deseosDe(yo) })
}
// Guardar es al momento: la pantalla cambia ya y, si el servidor dice que no, vuelve a como estaba.
function usarCambio(clave, hacer, pintar, dicho) {
  const yo = usarYo()
  const qc = useQueryClient()
  const k = [clave, yo]
  return useMutation({
    mutationFn: (v) => hacer(v, yo),
    onMutate: async (v) => { await qc.cancelQueries({ queryKey: k }); const antes = qc.getQueryData(k); qc.setQueryData(k, (L) => pintar(L || [], v, yo)); return { antes } },
    onError: (e, _, c) => { qc.setQueryData(k, c?.antes); avisar(e.message || 'No se ha podido guardar', 'error') },
    onSuccess: (r, v) => { const d = typeof dicho === 'function' ? dicho(v, r) : dicho; if (d) avisar(d) },
    onSettled: () => { qc.invalidateQueries({ queryKey: k }); qc.invalidateQueries({ queryKey: ['valor-ahora', yo] }) },
  })
}
export const usarAnadir = () => usarCambio('lineas', ({ carta, ...l }, yo) => D.anadir(yo, l, carta.market || 'WEST'),
  (L, { carta, ...l }, yo) => { const i = L.findIndex((x) => x.card_id === l.card_id && x.idioma === l.idioma && x.estado === l.estado && (x.variante || 'normal') === (l.variante || 'normal') && !x.gradeo); return i >= 0 ? L.map((x, n) => (n === i ? { ...x, cantidad: x.cantidad + l.cantidad } : x)) : [{ id: `nueva-${Date.now()}`, user_id: yo, market: carta.market || 'WEST', created_at: new Date().toISOString(), ...l }, ...L] }, 'En tu colección')
export const usarCambiarLinea = () => usarCambio('lineas', ({ id, ...c }) => (c.cantidad === 0 ? D.borrar(id) : D.actualizar(id, c)), (L, { id, ...c }) => (c.cantidad === 0 ? L.filter((x) => x.id !== id) : L.map((x) => (x.id === id ? { ...x, ...c } : x))))
export const usarQuiero = () => usarCambio('deseos', ({ carta, deseo, idioma }, yo) => (deseo ? borrarDeseo(deseo.id) : anadirDeseo({ user_id: yo, card_id: carta.id, idioma: idioma || null })), (L, { carta, deseo }, yo) => (deseo ? L.filter((d) => d.id !== deseo.id) : [{ id: `nuevo-${Date.now()}`, user_id: yo, card_id: carta.id, created_at: new Date().toISOString() }, ...L]), ({ deseo }) => (deseo ? 'Quitada de Quiero' : 'En Quiero'))
