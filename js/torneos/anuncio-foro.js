function escapeHtml(texto) {
  return String(texto ?? '').replace(/[&<>"']/g, (c) => ({
    '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;',
  })[c])
}

// Sin tildes y en minúsculas, para comparar nombres escritos a mano.
function llano(texto) {
  return String(texto ?? '')
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .trim()
}

export function foroDeTorneos(foros) {
  const lista = foros || []
  const deJuego = (f) => llano(f.seccion) === 'juego'
  const deTorneos = (f) => llano(f.name).startsWith('torneo')
  return (
    lista.find((f) => deJuego(f) && deTorneos(f)) ||
    lista.find(deTorneos) ||
    lista.find(deJuego) ||
    lista[0] ||
    null
  )
}

export function ordenarForos(foros, secciones) {
  const orden = new Map((secciones || []).map((s, i) => [s.id, i]))
  const lista = foros || []
  const hijos = (padre) => lista.filter((f) => f.parent_id === padre.id)
  const raices = lista.filter((f) => !f.parent_id || !lista.some((p) => p.id === f.parent_id))

  return raices
    .slice()
    .sort((a, b) => (orden.get(a.section_id) ?? 99) - (orden.get(b.section_id) ?? 99))
    .flatMap((f) => [f, ...hijos(f)])
}

export function opcionesDeForos(foros, porDefecto) {
  const porSeccion = new Map()
  for (const f of foros || []) {
    if (!porSeccion.has(f.seccion)) porSeccion.set(f.seccion, [])
    porSeccion.get(f.seccion).push(f)
  }
  return [...porSeccion]
    .map(
      ([seccion, lista]) => `<optgroup label="${escapeHtml(seccion)}">${lista
        .map(
          (f) =>
            `<option value="${escapeHtml(f.id)}"${f.id === porDefecto?.id ? ' selected' : ''}>${
              f.parent_id ? '— ' : ''
            }${escapeHtml(f.name)}</option>`
        )
        .join('')}</optgroup>`
    )
    .join('')
}
