// Tanda 1640 — Inicio en pantalla y media, el hilo sin cajas y las filas que se deslizan.
import { abrirApp, chromium } from './app-marco-fixture.mjs'
const RAIZ = process.env.PD_RAIZ || '/home/user/pingu'
let fails = 0
const ck = (l, ok, x = '') => { if (!ok) fails++; console.log(`${ok ? '  ok ' : '  FALLA '} ${l}${ok ? '' : ' — ' + String(typeof x === 'object' ? JSON.stringify(x) : x).slice(0, 400)}`) }
const { seHace } = await import(`${RAIZ}/js/app-filas.js`)
ck('un tercio de la fila basta; un poco, no', seHace(-140, 380) && !seHace(-60, 380) && !seHace(140, 380))
const b = await chromium.launch()
const DESLIZA = `const [sel, a] = arg; const f = d.querySelector(sel); const T = (t, x) => { const o = new w.Touch({ identifier: 1, target: f, clientX: x, clientY: 300 }); f.dispatchEvent(new w.TouchEvent(t, { bubbles: true, cancelable: true, touches: t === 'touchend' ? [] : [o], changedTouches: [o] })) }; T('touchstart', 360); T('touchmove', 340); T('touchmove', a); T('touchend', a)`
await Promise.all([
  (async () => {
    const p = await abrirApp(b, { quien: 'user-1', previo: () => localStorage.setItem('pd-app-suben', JSON.stringify({ de: 'user-1', en: Date.now(), cartas: [{ pct: 12, ficha: '<span class="mc-vistazo-ficha"><a class="mc-vistazo-carta" href="/carta/x-sv08-1"></a><b>1</b><small>Charizard</small></span>' }] })) })
    await p.espera("d.querySelector('.app-hoy-tira .hoy-ficha .app-hoy-arte') && d.querySelector('#foroVivo .pb-hilo') && d.querySelector('.app-suben b')"); await p.waitForTimeout(1500); await p.espera("d.querySelector('.app-suben b') && d.querySelector('.app-hoy-tira .hoy-ficha')")
    const m = await p.D("const v = (s) => [...d.querySelectorAll(s)].filter((x) => x.getBoundingClientRect().height > 2).length; const y = (s) => d.querySelector(s).getBoundingClientRect().top; return { fichas: v('.app-hoy-tira > .hoy-ficha'), fuera: v('.hoy-rejilla > .hoy-ficha'), dibujos: v('.app-hoy-tira .app-hoy-arte'), suben: d.querySelector('.app-suben b')?.textContent, foro: v('#foroVivo .pb-hilo'), resto: v('#homeActivity, #recientesSeccion, #masNoticiasSeccion, #retoSeccion, #noticiaPortadaSeccion'), orden: y('.hoy-valor') < y('.app-hoy-tira') && y('.app-hoy-tira') < y('.app-suben') && y('.app-suben') < y('#foroVivo'), ancho: d.documentElement.scrollWidth }")
    ck('la cifra, para hoy, las que suben y tres temas', m.fichas >= 4 && m.fuera === 0 && m.dibujos === m.fichas && m.suben === '+12 %' && m.foro === 3 && m.orden && m.ancho <= 412, m)
    ck('y nada más de la portada', m.resto === 0, m)
    await p.ir('/tema/tema-2'); await p.espera("d.querySelector('.foro-mensaje') && d.querySelector('#temaResponder form')")
    await p.D('w.scrollTo(0, 99999)'); await p.waitForTimeout(400)
    ck('responder, pegado abajo del todo', Math.abs(await p.D("return d.querySelector('#temaResponder').getBoundingClientRect().bottom - w.innerHeight")) < 2)
    ck('sin errores', !p.err.length, p.err)
  })(),
  (async () => {
    const p = await abrirApp(b, { quien: 'user-1', previo: () => {
      const h = (x) => new Date(Date.now() - x * 36e5).toISOString(), yo = window.__FAKE_SESSION__, F = window.__FAKE_FILAS__
      F.conversations = ['user-2', 'extra-3'].map((x, i) => ({ id: 'conv-' + i, created_at: h(400), updated_at: h(1), last_message_at: h(1) }))
      F.conversation_participants = ['user-2', 'extra-3'].flatMap((x, i) => [{ conversation_id: 'conv-' + i, user_id: yo, last_read_at: h(0.1) }, { conversation_id: 'conv-' + i, user_id: x, last_read_at: h(0.1) }])
      F.private_messages = ['user-2', 'extra-3'].map((x, i) => ({ id: 'p' + i, conversation_id: 'conv-' + i, sender_id: x, body: 'Hola', adjuntos: [], deleted_at: null, created_at: h(1 + i) }))
    } })
    await p.ir('/avisos'); await p.espera("d.querySelector('.nav-bell-item.unread')")
    await p.D(DESLIZA, ['.nav-bell-item.unread', 300]); await p.waitForTimeout(600)
    ck('un poco: el aviso sigue sin leer', await p.D("return !!d.querySelector('.nav-bell-item.unread') && !d.querySelector('.app-fila-fondo')"))
    await p.D(DESLIZA, ['.nav-bell-item.unread', 150]); await p.waitForTimeout(700)
    ck('del todo: leído, y sin irse a ninguna parte', await p.D("return !d.querySelector('.nav-bell-item.unread') && /avisos/.test(w.location.pathname)"))
    await p.ir('/mensajes'); await p.espera("d.querySelectorAll('.msg-fila').length > 1")
    const antes = await p.D("return [...d.querySelectorAll('.msg-fila')].filter((x) => x.offsetHeight).length")
    await p.D(DESLIZA, ['.msg-fila', 120]); await p.waitForTimeout(1000)
    const luego = await p.D("return { n: [...d.querySelectorAll('.msg-fila')].filter((x) => x.offsetHeight).length, dice: d.body.textContent.includes('Archivada. Vuelve sola') || window.top.document.body.textContent.includes('Archivada. Vuelve sola'), ruta: w.location.pathname }")
    ck('una conversación se archiva', luego.n === antes - 1 && /mensajes/.test(luego.ruta) && luego.dice, { antes, luego })
    ck('sin errores', !p.err.length, p.err)
  })(),
])
await b.close()
console.log(fails ? `\n❌ ${fails} fallos` : '\n✅ TODO BIEN')
process.exit(fails ? 1 : 0)
