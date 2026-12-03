const ARTES = 6
export function arteDe(algo) {
  const clave = String(algo?.slug || algo?.id || algo || '')
  let suma = 0
  for (let i = 0; i < clave.length; i++) suma = (suma * 31 + clave.charCodeAt(i)) % 100000
  return (suma % ARTES) + 1
}
