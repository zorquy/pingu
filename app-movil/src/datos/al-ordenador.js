// El móvil hace de escáner del ordenador (tanda 1687): cada carta que sale aquí se le cuenta. Da
// 'espera', 'va' o 'fin', o nada si el escáner es el de siempre.
import { useEffect, useRef, useState } from 'react'
import { supabase } from '../base/supabase'
import { EVENTO, codigoBueno, loQueCambia, temaDe } from '../../../js/mi-coleccion/escaner-puente.js'

const loSuyo = (f) => ({ id: String(f.id), card_id: f.carta.id, idioma: f.idioma, estado: f.estado, variante: f.variante, cantidad: f.cantidad })

export function usarElOrdenador(para, L, { quitar, hecha }) {
  const codigo = codigoBueno(para); const [estado, setEstado] = useState('espera')
  const canal = useRef(null), abierto = useRef(false), contado = useRef(new Map()), lista = useRef(L), hacer = useRef(null); lista.current = L; hacer.current = { quitar, hecha }
  // Sin el canal abierto no se manda: iría por otro camino y llegaría desordenado. Al contestar el ordenador se cuenta todo.
  const decir = (p) => abierto.current && canal.current?.send({ type: 'broadcast', event: EVENTO, payload: p })
  const contar = () => { const { envios, ahora } = loQueCambia(contado.current, lista.current.filter((f) => !f.hecha || contado.current.has(String(f.id))).map(loSuyo)); contado.current = ahora; envios.forEach(decir) }
  useEffect(() => {
    if (!codigo) return
    let va = false; contado.current = new Map(); setEstado('espera')
    const c = supabase.channel(temaDe(codigo), { config: { broadcast: { self: false } } })
    c.on('broadcast', { event: EVENTO }, ({ payload: p }) => {
      // Al contestar se le cuenta todo otra vez: si el ordenador se quedó sin red, así se pone al día.
      if (p?.t === 'ok') { va = true; setEstado('va'); contado.current = new Map(); contar() }
      else if (p?.t === 'fin') setEstado('fin')
      else if (p?.t === 'fuera') { contado.current.delete(String(p.id)); hacer.current.quitar(String(p.id)) }
      else if (p?.t === 'hecha') hacer.current.hecha(String(p.id))
    }).subscribe((s) => { abierto.current = s === 'SUBSCRIBED'; if (abierto.current) { va = false; decir({ t: 'hola' }) } })
    canal.current = c
    // El primer saludo puede llegar antes de que el ordenador escuche.
    const r = setInterval(() => va || decir({ t: 'hola' }), 2500)
    return () => { clearInterval(r); decir({ t: 'adios' }); abierto.current = false; canal.current = null; supabase.removeChannel(c) }
  }, [codigo]) // eslint-disable-line
  useEffect(() => { if (codigo && estado === 'va') contar() }, [L, codigo, estado]) // eslint-disable-line
  return codigo ? estado : null
}
