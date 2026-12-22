// El <h1> que repite lo que ya dice la barra («Creadores» y debajo «Creadores»)
// se queda para el lector de pantalla. Pura, para probarla sin página.
export function repiteElTitulo(h1, titulo) {
  const limpio = (x) => String(x || '').toLowerCase().replace(/\s+/g, ' ').trim().replace(/^(el|la|los|las) /, '')
  return Boolean(limpio(titulo)) && limpio(h1).split(' de ')[0] === limpio(titulo)
}
