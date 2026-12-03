export function rachaVisible(p, hoy = new Date()) {
  const n = Number(p?.current_streak) || 0
  const ayer = new Date(hoy.getTime() - 86400e3).toISOString().slice(0, 10)
  return n >= 2 && String(p?.last_active_date || '') >= ayer ? n : 0
}
