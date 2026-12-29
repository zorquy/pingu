// Tu colección y el catálogo, con las mismas funciones que la web (js/mi-coleccion/datos.js).
import { useMemo } from 'react'
import { onlineManager, useMutation, useQuery } from '@tanstack/react-query'
import { cliente } from '../base/datos'
import * as D from '../../../js/mi-coleccion/datos.js'
import { setsDelCatalogo, olvidarSets } from '../../../js/sets-catalogo.js'
import { esDelTCG, idsDeColeccion, nombreDeCarta, nombreDeSet, plegarHermanos } from '../../../js/catalogo-series.js'
import { urlDeLogo } from '../../../js/carta-ruta.js'
import { valorDe, valorDeLinea } from '../../../js/cardmarket.js'
import { anadirDeseo, borrarDeseo, deseosDe, tacharCumplidos } from '../../../js/mi-coleccion/cambios.js'
import { erasDeEstanteria } from '../../../js/mi-coleccion/estanteria.js'
import { valorParaElPanel } from '../../../js/productos-valor.js'
import { supabase } from '../base/supabase'
import { avisar } from '../base/avisar'
import { deVerdad, esDeRed } from '../base/red'
import { volar } from '../base/escena'
import { mirarLogros } from '../base/logros'
import { usarSesion, usarYo } from '../base/sesion'

const HORA = 36e5
export const logosDe = (s) => [s.market === 'WEST' ? s.logo_scrydex : s.logo_tcggo, s.logo_tcggo, s.logo_scrydex, urlDeLogo(s.logo_path, s.market)].filter(Boolean)
export function usarSets(mercado = 'WEST') {
  const q = useQuery({ queryKey: ['sets', mercado], staleTime: 6 * HORA, queryFn: () => { olvidarSets(); return deVerdad(() => setsDelCatalogo(mercado), (L) => L.length < 60) /* sin base solo salen los que van escritos (McDonald's) */ } })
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
  // Las cartas y, aparte, el producto sellado: la cifra grande es la suma, como en la web (1692). La historia es solo de cartas.
  const caja = useQuery({ queryKey: ['valor-sellado', yo], enabled: Boolean(yo), queryFn: async () => (await valorParaElPanel(yo)) || { total: 0, unidades: 0 } })
  const puntos = useMemo(() => {
    const L = (historia.data || []).map((f) => ({ dia: f.dia, valor: Number(f.valor) || 0 }))
    const hoy = new Date().toISOString().slice(0, 10)
    if (ahora.data?.lineas) { if (L.at(-1)?.dia === hoy) L[L.length - 1] = { dia: hoy, valor: ahora.data.total }; else L.push({ dia: hoy, valor: ahora.data.total }) }
    return L
  }, [historia.data, ahora.data])
  const sellado = Number(caja.data?.total) || 0, cartas = puntos.at(-1)?.valor ?? (ahora.data && !ahora.data.lineas ? 0 : null)
  return { puntos, ultima: historia.data?.at(-1), cartas, sellado, total: cartas == null || caja.isLoading ? null : cartas + sellado, vacia: ahora.data && !ahora.data.lineas && !caja.isLoading && !caja.data?.unidades, cargando: historia.isPending && Boolean(yo), fallo: (historia.isError || ahora.isError) && cartas == null, refetch: () => Promise.all([historia.refetch(), ahora.refetch(), caja.refetch()]) }
}
// Desde la última foto de hace esos días, como en la web. `entero`: si la historia no llega tan atrás, no se dice.
export const cambioDesde = (puntos, dias, entero) => {
  if (puntos.length < 2) return null
  const corte = new Date(Date.now() - dias * 864e5).toISOString().slice(0, 10)
  const antes = puntos.findLast((p) => p.dia <= corte), a = antes || puntos[0], b = puntos.at(-1)
  return a === b || (entero && !antes) ? null : { euros: b.valor - a.valor, pct: a.valor ? ((b.valor - a.valor) / a.valor) * 100 : null }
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
// Lo que vale UNA de las tuyas: tu valor si lo has puesto, el de su nota si está gradeada, y si no el del mercado.
export const valorDeUna = (l, precios) => valorDeLinea({ ...l, cantidad: 1 }, D.precioDeLinea(l, precios || new Map(), new Map())) || null
export const valorDeCopia = (linea, precios) => valorDe(D.precioDeLinea(linea, precios || new Map(), new Map()), linea.idioma)
export function usarDeseos() {
  const yo = usarYo()
  return useQuery({ queryKey: ['deseos', yo], enabled: Boolean(yo), queryFn: () => deseosDe(yo) })
}
// Guardar es al momento: la pantalla cambia ya y, si el servidor dice que no, vuelve a como estaba.
// Sin cobertura se queda en cola (base/conexion.js) y sale al volver, aunque se haya cerrado la app:
// por eso cada cambio se apunta entero en `HACER`, sin nada de la pantalla. Van de uno en uno.
const reales = new Map() // de la fila que se pintó antes de guardarse, la suya de verdad
const real = (id) => reales.get(id) || id
const HACER = {
  anadir: ['lineas', async ({ carta, _yo, _id, _vuela, ...l }) => {
    // Con lo que pagaste, tu valor o una nota no se junta con otra igual: se perdería al sumarla.
    let r
    if (l.notas || l.valor_manual || l.precio_compra != null) { r = await D.crearLinea({ user_id: _yo, market: carta.market || 'WEST', ...l }); tacharCumplidos(_yo, [r]).catch(() => {}) } else r = await D.anadir(_yo, l, carta.market || 'WEST')
    if (r?.id) reales.set(_id, r.id); return r }],
  cambiar: ['lineas', ({ id, _yo, _id, ...c }) => (c.cantidad === 0 ? D.borrar(real(id)) : D.actualizar(real(id), c))],
  separar: ['lineas', async ({ linea, _yo, _id }) => { const r = await D.separarUna(_yo, { ...linea, id: real(linea.id) }); if (r?.nueva) reales.set(_id, r.nueva.id); return r }],
  quiero: ['deseos', async ({ carta, deseo, idioma, _yo, _id }) => { if (deseo) return borrarDeseo(real(deseo.id)); const r = await anadirDeseo({ user_id: _yo, card_id: carta.id, idioma: idioma || null }); if (r?.id) reales.set(_id, r.id); return r }],
}
const releer = (clave, yo) => { cliente.invalidateQueries({ queryKey: [clave, yo] }); cliente.invalidateQueries({ queryKey: ['valor-ahora', yo] }) }
for (const [que, [clave, mutationFn]] of Object.entries(HACER)) cliente.setMutationDefaults(['coleccion', que], {
  mutationFn, scope: { id: 'coleccion' }, networkMode: 'online',
  // Vuelve la señal a medias y la primera petición se cae: se insiste un poco antes de darlo por perdido.
  retry: (n, e) => n < 3 && esDeRed(e), retryDelay: (n) => 2000 * 2 ** n,
  // Lo que se envía después de cerrar y abrir la app no tiene pantalla que lo diga: lo dice esto.
  onError: (e, v) => avisar(`No ha entrado${v.carta?.name ? `: ${nombreDeCarta(v.carta)}` : ' un cambio de tu colección'}. Prueba otra vez.`, 'error'),
  onSettled: (_, __, v) => releer(clave, v._yo) })
let cuenta = 0
function usarCambio(que, pintar, dicho) {
  const yo = usarYo()
  const k = [HACER[que][0], yo]
  const m = useMutation({
    mutationKey: ['coleccion', que],
    onMutate: async (v) => { await cliente.cancelQueries({ queryKey: k }); const antes = cliente.getQueryData(k); cliente.setQueryData(k, (L) => pintar(L || [], v, yo)); if (!onlineManager.isOnline()) avisar('Apuntado: se envía al volver la señal'); return { antes } },
    onError: (e, _, c) => { cliente.setQueryData(k, c?.antes); avisar(e.message || 'No se ha podido guardar', 'error') },
    onSuccess: (r, v) => { const d = typeof dicho === 'function' ? dicho(v, r) : dicho; if (d) avisar(d) },
  })
  return { ...m, mutate: (v, o) => m.mutate({ ...v, _yo: yo, _id: `nueva-${Date.now()}-${++cuenta}` }, o) }
}
export const usarAnadir = () => usarCambio('anadir',
  (L, { carta, _yo, _id, _vuela, ...l }, yo) => { const i = L.findIndex((x) => x.card_id === l.card_id && x.idioma === l.idioma && x.estado === l.estado && (x.variante || 'normal') === (l.variante || 'normal') && (x.gradeo || null) === (l.gradeo || null) && !l.notas && !l.valor_manual && !l.precio_compra); return i >= 0 ? L.map((x, n) => (n === i ? { ...x, cantidad: x.cantidad + l.cantidad } : x)) : [{ id: _id, user_id: yo, market: carta.market || 'WEST', created_at: new Date().toISOString(), ...l }, ...L] }, (v) => (v._vuela ? null : 'En tu colección'))
// Añadir viéndola volar: `desde` es dónde está la carta en la pantalla.
export function usarAnadirVolando() {
  const m = usarAnadir(); const { data } = usarLineas(); const yo = usarYo(); const { releer: releerPerfil } = usarSesion()
  return (v, desde) => { const antes = (data || []).reduce((n, l) => n + (Number(l.cantidad) || 1), 0); m.mutate({ ...v, _vuela: true }); volar({ carta: v.carta, desde, antes, cuantas: v.cantidad || 1 }); mirarLogros(yo, { coleccion: { cartas: new Set([...(data || []).map((l) => l.card_id), v.card_id]).size } }, releerPerfil); import('./logros-de-coleccion').then((m) => m.mirarLogrosDeColeccion(yo, releerPerfil, 7000)) }
}
export const usarCambiarLinea = () => usarCambio('cambiar', (L, { id, _yo, _id, ...c }) => (c.cantidad === 0 ? L.filter((x) => x.id !== id) : L.map((x) => (x.id === id ? { ...x, ...c } : x))))
// «Separar una copia»: de una línea con varias, una pasa a la suya para poder cambiarla sola.
export const usarSepararLinea = () => usarCambio('separar', (L, { linea, _id }) => L.flatMap((x) => (x.id === linea.id ? [{ ...x, cantidad: x.cantidad - 1, cambio: Math.min(x.cambio || 0, x.cantidad - 1) }, { ...x, id: _id, cantidad: 1, cambio: 0 }] : [x])))
export const usarQuiero = () => usarCambio('quiero', (L, { carta, deseo, _id }, yo) => (deseo ? L.filter((d) => d.id !== deseo.id) : [{ id: _id, user_id: yo, card_id: carta.id, created_at: new Date().toISOString() }, ...L]), ({ deseo }) => (deseo ? 'Quitada de Quiero' : 'En Quiero'))
