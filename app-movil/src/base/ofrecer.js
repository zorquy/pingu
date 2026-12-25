// Pedir los avisos cuando se entiende para qué (1696): te acabas de apuntar a un torneo, de escribir a alguien, de pedir
// algo. Al abrir la app por primera vez no, que tapaba lo que habías venido a ver. Lo escucha <OfrecerAvisos/>.
let oye = null
export const alOfrecer = (f) => { oye = f; return () => { oye = null } }
export const ofrecerAvisos = (por) => oye?.(por)
