import { normalizeSearch } from '../texto.js'

export function entenderBusqueda(texto, sets = []) {
  let t = String(texto || '').trim()
  let total = null
  const fraccion = t.match(/(?:^|\s)#?(\d{1,4})\s*\/\s*(\d{1,4})(?=\s|$)/)
  if (fraccion) {
    total = Number(fraccion[2])
    t = `${t.slice(0, fraccion.index)} ${fraccion[1]} ${t.slice(fraccion.index + fraccion[0].length)}`
  }
  const palabras = t.split(/\s+/).filter(Boolean)
  const conNumero = palabras.some((p) => /^\d{1,4}$/.test(p))
  let codigo = null
  let porCodigo = null
  if (conNumero) {
    for (const p of palabras) {
      if (/^\d+$/.test(p)) continue
      const ids = sets.filter((s) => String(s.tcg_online_code || '').trim().toLowerCase() === p.toLowerCase()).map((s) => s.id)
      if (ids.length) {
        codigo = p
        porCodigo = ids
        break
      }
    }
  }
  const porTotal = total != null ? sets.filter((s) => Number(s.card_count_official) === total).map((s) => s.id) : null
  let setIds = null
  if (porCodigo && porTotal?.length) {
    const juntos = porCodigo.filter((id) => porTotal.includes(id))
    setIds = juntos.length ? juntos : porCodigo
  } else if (porCodigo) setIds = porCodigo
  else if (porTotal?.length) setIds = porTotal
  const resto = codigo ? palabras.filter((p) => p !== codigo) : palabras
  return { texto: resto.join(' '), setIds, codigo, total }
}

export function partirBusqueda(texto) {
  const palabras = String(texto || '').split(/\s+/).filter(Boolean)
  const esNumero = (p) => /^[a-z]{0,5}\d{1,4}$/i.test(p)
  const numeros = palabras.filter(esNumero)
  const nombre = palabras.filter((p) => !esNumero(p))
  const m = numeros.length ? numeros[0].match(/^([a-z]*)(\d+)$/i) : null
  return { nombre, numero: m ? m[2] : null, prefijo: m && m[1] ? m[1].toLowerCase() : null, soloNumero: numeros.length > 0 && nombre.length === 0 }
}

export function conPrefijoPegado(texto) {
  const t = String(texto || '')
  const pegado = t.replace(/(^|\s)([a-z]{1,5})\s+(\d{1,4})(?=\s|$)/i, '$1$2$3')
  return pegado !== t ? pegado : null
}

export function variantesDeNumero(n) {
  const limpio = String(n).replace(/^0+/, '') || '0'
  return [...new Set([limpio, limpio.padStart(2, '0'), limpio.padStart(3, '0'), String(n)])]
}

export function filtroDeNumero(numero, prefijo = null) {
  const limpio = String(numero).replace(/^0+/, '') || '0'
  const letras = prefijo ? String(prefijo).replace(/[^a-z]/gi, '') : '[a-z]*'
  if (prefijo) return `local_id.imatch.^${letras}[ -]?0*${limpio}`
  return [`local_id.imatch.^${letras}[ -]?0*${limpio}$`, `dex_ids.cs.{${Number(numero)}}`].join(',')
}

export function prefijoSuelto(texto) {
  const palabras = String(texto || '').trim().split(/\s+/).filter(Boolean)
  if (palabras.length < 2) return null
  const ultima = palabras[palabras.length - 1]
  if (!/^[a-z]{1,5}$/i.test(ultima)) return null
  return { texto: palabras.slice(0, -1).join(' '), filtro: `local_id.imatch.^${ultima.toLowerCase()}[a-z]*[ -]?\\d` }
}

export function llevaElNumero(localId, numero, prefijo = null) {
  const m = String(localId || '').match(/^([a-z]*)[ -]?0*(\d+)$/i)
  if (!m) return false
  const limpio = String(numero).replace(/^0+/, '') || '0'
  return m[2] === limpio && (!prefijo || m[1].toLowerCase() === String(prefijo).toLowerCase())
}

const palabrasDeSet = (s) => normalizeSearch(`${s.name || ''} ${s.name_en || ''}`).split(/\s+/).filter(Boolean)

export function expansionEnBusqueda(texto, sets = []) {
  const palabras = normalizeSearch(texto).split(/\s+/).filter(Boolean)
  if (palabras.length < 2 || !sets?.length) return null
  const indice = sets.map((s) => ({ id: s.id, palabras: palabrasDeSet(s), codigo: String(s.tcg_online_code || '').trim().toLowerCase() }))
  for (let k = Math.min(palabras.length - 1, 4); k >= 1; k--) {
    const cola = palabras.slice(-k)
    if (cola.some((p) => p.length < 2)) continue
    const setIds = indice
      .filter((s) => cola.every((p) => s.palabras.some((w) => w.startsWith(p))) || (k === 1 && s.codigo && s.codigo === cola[0]))
      .map((s) => s.id)
    if (setIds.length) return { texto: palabras.slice(0, -k).join(' '), setIds, expansion: cola.join(' '), corta: cola.some((p) => p.length < 3) }
  }
  return null
}

export function tocaProbarExpansion(leida, cuantas, limite) {
  if (!leida) return false
  if (cuantas === 0) return true
  return cuantas < limite && !leida.corta
}
