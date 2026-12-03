export const RELLENOS_TCGDEX = [
  {
    clave: 'mep-tcgdex',
    mercado: 'WEST',
    set: { ids: ['mep'], codigo: 'MEP', nombre: 'MEP Black Star Promos' },
    tcgdex: 'mep',
    cadaDias: 7,
    rehacerDesde: '2026-11-01T16:30:00Z',
    motivo: 'TCGGO no tiene las MEP más nuevas (la 90 de Mega Darkrai y otras)',
  },
]

export function rellenoDeSet(set, mercado = 'WEST') {
  if (!set) return null
  const id = String(set.id || '').toLowerCase()
  const codigo = String(set.tcg_online_code || '').toLowerCase()
  return RELLENOS_TCGDEX.find((r) => r.mercado === mercado && (
    (r.set.ids || []).some((x) => String(x).toLowerCase() === id) ||
    (codigo && String(r.set.codigo || '').toLowerCase() === codigo)
  )) || null
}

export function textoDeRelleno(r) {
  if (!r) return 'No ha contestado.'
  if (!r.ok) return `No se ha podido: ${r.error || 'sin motivo'}.`
  if (r.saltado) return `No se ha hecho nada: ${r.saltado}.`
  const h = r.hecho || {}
  const partes = [`TCGdex tiene ${h.suyas ?? '?'} cartas de este set y aquí había ${h.teniamos ?? '?'}.`]
  if (!h.faltaban) partes.push('No falta ninguna por número.')
  else partes.push(`Faltaban ${h.faltaban}; ${h.escritas === h.faltaban ? 'escritas todas' : `escritas ${h.escritas}`}${h.numeros ? ` (${h.numeros})` : ''}.`)
  if (h.escritas) partes.push(`${h.conCardmarket} con su id de Cardmarket${h.sinFoto ? `, ${h.sinFoto} sin foto en TCGdex` : ''}.`)
  if (h.conFicha) partes.push(`Con su ficha de respaldo: ${h.conFicha}.`)
  if (h.avisoTcgdex) partes.push(`TCGdex no contestó (${h.avisoTcgdex}): se ha usado lo de respaldo.`)
  if (h.versiones?.error) partes.push(`Las versiones no se han podido escribir: ${h.versiones.error}.`)
  else if (h.versiones?.creadas?.length) partes.push(`Versiones creadas: ${h.versiones.creadas.join(', ')}.`)
  else if (h.versiones) partes.push('Las versiones ya estaban.')
  if (h.versiones?.sinCarta?.length) partes.push(`Versiones sin su carta en el set: ${h.versiones.sinCarta.join(', ')}.`)
  if (h.enOtroSet?.length) partes.push(`Saltadas porque ya están en otro set: ${h.enOtroSet.map((x) => `${x.numero} (${x.id} en «${x.set}»)`).join(', ')}.`)
  if (h.escritas || h.versiones?.creadas?.length) partes.push(r.web?.ok ? 'La web ya las enseña.' : 'La web puede tardar hasta diez minutos en enseñarlas.')
  return partes.join(' ')
}
