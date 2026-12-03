export function balanceDeCompra(lineas, valorDe) {
  const conPrecio = (lineas || []).filter((l) => Number(l?.precio_compra) > 0)
  let pagado = 0
  let valor = 0
  let copias = 0
  let sinValorar = 0
  for (const l of conPrecio) {
    const cuantas = Number(l.cantidad) || 1
    const v = Number(valorDe ? valorDe(l) : NaN)
    if (!Number.isFinite(v) || v <= 0) {
      sinValorar += cuantas
      continue
    }
    pagado += Number(l.precio_compra) * cuantas
    valor += v
    copias += cuantas
  }
  return {
    copias,
    lineas: conPrecio.length - 0,
    pagado,
    valor,
    diferencia: valor - pagado,
    sinValorar,
    hayBalance: copias > 0,
  }
}
