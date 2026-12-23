// Solo para mirar la app en el ordenador: el almacén del móvil, con el del navegador.
const G = globalThis.localStorage
const A = { getItem: async (k) => G.getItem(k), setItem: async (k, v) => { try { G.setItem(k, v) } catch {} }, removeItem: async (k) => G.removeItem(k), getItemSync: (k) => G.getItem(k) }
export default A
