// La campanita de los avisos del equipo que no sale al pulsar «Publicar»
// (y, desde la 1498, los tratos parados cinco días: `cambios_recordar()`)
// (tanda 1260): los PROGRAMADOS cuando les llega la hora, y el «se acaba
// pronto» cuando a uno con «Recordar» le faltan menos de 30 horas. Desde la
// 1415, también la víspera de un evento (`eventos_vispera`). Lo hace
// entero `avisos_al_dia()` en la base (y, desde la 1429, `tiendas_planes_al_dia()`:
// la prueba de las tiendas a punto de acabar) (una llamada, solo entre las 10 y las
// 22 de Madrid, y cada aviso una vez: se marca antes de avisar). No pide nada
// a nadie de fuera, así que cada hora no cuesta nada.
//
// Lo que pasa se apunta en el estado (`scrydex_estado`, clave
// `avisos_al_dia`, en PASADAS): un error que solo vuelve en la respuesta no
// lo lee nadie (la 655).
//
// VARIABLES DE ENTORNO: SUPABASE_SERVICE_ROLE_KEY (obligatoria).
const SUPABASE_URL = 'https://zqamujmfavwrsqlgbead.supabase.co'
export const CLAVE_ESTADO = 'avisos_al_dia'

export async function procesar({ env = process.env, fetchImpl = fetch, ahora = new Date() } = {}) {
  const clave = env.SUPABASE_SERVICE_ROLE_KEY
  if (!clave) return { ok: false, error: 'Falta SUPABASE_SERVICE_ROLE_KEY' }
  const cabeceras = { apikey: clave, authorization: `Bearer ${clave}`, 'content-type': 'application/json' }
  const apuntar = (valor) =>
    fetchImpl(`${SUPABASE_URL}/rest/v1/scrydex_estado`, {
      method: 'POST',
      headers: { ...cabeceras, prefer: 'resolution=merge-duplicates,return=minimal' },
      body: JSON.stringify([{ clave: CLAVE_ESTADO, valor: { ...valor, ultimaPasada: ahora.toISOString() }, updated_at: ahora.toISOString() }]),
    }).catch(() => {})
  // La víspera de un evento (1415): quien va y tiene algo allí (cartas de su
  // La quiero o gente que busca las suyas) se entera la tarde antes. La base
  // decide la hora (de 18 a 21 de Madrid) y avisa una vez; aquí solo se llama.
  // Sin su migración no es un error: es «todavía no».
  const laVispera = async () => {
    try {
      const r = await fetchImpl(`${SUPABASE_URL}/rest/v1/rpc/eventos_vispera`, { method: 'POST', headers: cabeceras, body: '{}' })
      const t = await r.text()
      if (!r.ok) return /PGRST202|Could not find/.test(t) ? 'falta ejecutar supabase-migration-1415-evento-cruces.sql' : `Supabase ${r.status}: ${t.slice(0, 160)}`
      const v = Number(JSON.parse(t))
      return Number.isFinite(v) ? v : 0
    } catch (e) {
      return String(e?.message || e).slice(0, 160)
    }
  }
  // La prueba de las tiendas (1429): a 7 días de acabar y el día que acaba.
  // Igual que la víspera: la base decide y avisa una vez; sin la migración, «todavía no».
  const losPlanes = async () => {
    try {
      const r = await fetchImpl(`${SUPABASE_URL}/rest/v1/rpc/tiendas_planes_al_dia`, { method: 'POST', headers: cabeceras, body: '{}' })
      const t = await r.text()
      if (!r.ok) return /PGRST202|Could not find/.test(t) ? 'falta ejecutar supabase-migration-1429-planes-de-tienda.sql' : `Supabase ${r.status}: ${t.slice(0, 160)}`
      const v = Number(JSON.parse(t))
      return Number.isFinite(v) ? v : 0
    } catch (e) {
      return String(e?.message || e).slice(0, 160)
    }
  }
  // Los tratos parados (1498): a los cinco días sin moverse, un aviso a quien
  // todavía no lo ha cerrado. Igual: la base decide y avisa una vez por parada.
  const losParados = async () => {
    try {
      const r = await fetchImpl(`${SUPABASE_URL}/rest/v1/rpc/cambios_recordar`, { method: 'POST', headers: cabeceras, body: '{}' })
      const t = await r.text()
      if (!r.ok) return /PGRST202|Could not find/.test(t) ? 'falta ejecutar supabase-migration-1498-cambio-toque.sql' : `Supabase ${r.status}: ${t.slice(0, 160)}`
      const v = Number(JSON.parse(t))
      return Number.isFinite(v) ? v : 0
    } catch (e) {
      return String(e?.message || e).slice(0, 160)
    }
  }
  // Las valoraciones (1750): el recordatorio de los tres días y lo que se destapa a los catorce.
  const lasValoraciones = async () => {
    try {
      const r = await fetchImpl(`${SUPABASE_URL}/rest/v1/rpc/valoraciones_al_dia`, { method: 'POST', headers: cabeceras, body: '{}' })
      const t = await r.text()
      if (!r.ok) return /PGRST202|Could not find/.test(t) ? 'falta ejecutar supabase-migration-1750-valoraciones.sql' : `Supabase ${r.status}: ${t.slice(0, 160)}`
      const v = Number(JSON.parse(t))
      return Number.isFinite(v) ? v : 0
    } catch (e) {
      return String(e?.message || e).slice(0, 160)
    }
  }
  // Los que te hacen volver (1706): con algo tuyo y uno al día. La base elige a quién le toca a esta hora, de cincuenta en cincuenta; se
  // para cuando no queda nadie o a los quince segundos, y lo que falte sale en la pasada siguiente.
  const losDeVolver = async () => {
    const t = { mirados: 0, avisados: 0 }, fin = Date.now() + 15000
    try {
      for (let i = 0; i < 40 && Date.now() < fin; i++) {
        const r = await fetchImpl(`${SUPABASE_URL}/rest/v1/rpc/avisos_para_volver`, { method: 'POST', headers: cabeceras, body: '{}' })
        const x = await r.text()
        if (!r.ok) return /PGRST202|Could not find/.test(x) ? 'falta ejecutar supabase-migration-1706-avisos-para-volver.sql' : `Supabase ${r.status}: ${x.slice(0, 160)}`
        const v = JSON.parse(x) || {}
        t.mirados += Number(v.mirados) || 0; t.avisados += Number(v.avisados) || 0
        if (v.fallos) { t.fallos = (t.fallos || 0) + v.fallos; t.error = v.error }
        if (!((Number(v.mirados) || 0) >= 50)) break
      }
      return t
    } catch (e) {
      return String(e?.message || e).slice(0, 160)
    }
  }
  try {
    const res = await fetchImpl(`${SUPABASE_URL}/rest/v1/rpc/avisos_al_dia`, { method: 'POST', headers: cabeceras, body: '{}' })
    const texto = await res.text()
    if (!res.ok) {
      // Sin la migración no es un fallo que gritar cada hora: es «todavía no».
      if (/PGRST202|Could not find/.test(texto)) {
        await apuntar({ hecho: true, saltado: 'falta ejecutar supabase-migration-1260-avisos.sql' })
        return { ok: true, saltado: 'falta ejecutar supabase-migration-1260-avisos.sql' }
      }
      const error = `Supabase ${res.status}: ${texto.slice(0, 200)}`
      await apuntar({ ultimoError: { error, fecha: ahora.toISOString() } })
      return { ok: false, error }
    }
    const n = Number(JSON.parse(texto))
    const avisadas = Number.isFinite(n) ? n : 0
    const vispera = await laVispera()
    const planes = await losPlanes()
    const parados = await losParados()
    const valoraciones = await lasValoraciones()
    const volver = await losDeVolver()
    await apuntar({ hecho: true, avisadas, vispera, planes, parados, valoraciones, volver })
    return { ok: true, avisadas, vispera, planes, parados, valoraciones, volver }
  } catch (e) {
    const error = String(e?.message || e)
    await apuntar({ ultimoError: { error, fecha: ahora.toISOString() } })
    return { ok: false, error }
  }
}

export default async function handler() {
  const r = await procesar()
  if (!r.ok) console.warn('avisos-recordatorio:', JSON.stringify(r).slice(0, 400))
  return new Response(JSON.stringify(r), { status: 200, headers: { 'content-type': 'application/json' } })
}

// Cada hora, en el minuto 7 (no en punto: ahí se pelea todo el mundo).
export const config = { schedule: '7 * * * *' }
