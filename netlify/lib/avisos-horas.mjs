// EL SILENCIO DE NOCHE (tanda 1705): de 23 a 9 de España solo suena lo que no puede esperar. Lo demás espera sin marcar y sale a
// las nueve. La misma cuenta está en la base (`aviso_suena_ya`): si cambia una, cambia la otra. Lo vigila la prueba 1705.
const HORA = new Intl.DateTimeFormat('en-GB', { timeZone: 'Europe/Madrid', hour: '2-digit', hourCycle: 'h23' })
export const horaEnEspana = (t) => Number(HORA.format(new Date(t)))
export const esDeNoche = (t = Date.now()) => { const h = horaEnEspana(t); return h < 9 || h > 22 }
export const noEspera = (tipo) => /^torneo_/.test(tipo || '') && !['torneo_apertura', 'torneo_final'].includes(tipo)
// Lo mismo, para pedirlo a la base.
export const FILTRO_DE_NOCHE = '&type=like.torneo_*&type=not.in.(torneo_apertura,torneo_final)'

// Lo que ha esperado de noche no llega de golpe: a quien le tocan más de tres, uno que las cuenta. De día, tal cual.
export function juntarLosDeLaNoche(avisos) {
  const deNoche = new Map()
  for (const a of avisos) if (esDeNoche(a.created_at) && !noEspera(a.type)) deNoche.set(a.recipient_id, [...(deNoche.get(a.recipient_id) || []), a])
  const juntos = new Set(), salen = []
  for (const [quien, L] of deNoche) {
    if (L.length <= 3) continue
    for (const a of L) juntos.add(a.id)
    salen.push({ ...L.at(-1), type: 'junto', title: `${L.length} cosas nuevas en PokeDoc`, body: [...new Set(L.map((a) => a.title))].slice(0, 3).join(' · '), link: '/avisos', recipient_id: quien })
  }
  return [...avisos.filter((a) => !juntos.has(a.id)), ...salen]
}
