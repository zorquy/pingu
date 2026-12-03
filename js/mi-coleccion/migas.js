export function migasHtml(pasos) {
  const escapar = (t) =>
    String(t ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;')
  const lista = (pasos || []).filter((p) => p?.texto)
  const trozos = []
  lista.forEach((paso, i) => {
    if (paso.id) {
      trozos.push(`<button type="button" class="mc-miga" id="${escapar(paso.id)}"><span class="mc-miga-flecha" aria-hidden="true"></span>${escapar(paso.texto)}</button>`)
    } else {
      trozos.push(`<span class="mc-miga-aqui" aria-current="page">${escapar(paso.texto)}</span>`)
    }
    if (i < lista.length - 1) trozos.push('<span class="mc-miga-sep" aria-hidden="true">›</span>')
  })
  if (!trozos.length) return ''
  return `<nav class="mc-migas" aria-label="Dónde estás">${trozos.join('')}</nav>`
}
