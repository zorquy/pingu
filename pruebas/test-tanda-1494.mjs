// Tanda 1494 — El pago de un trato: «Ya te he pagado» y a dónde pagar (PINGU,
// comprando por correo: «a mí solo me sale el botón de cartas recibidas, no me
// sale el botón de he pagado, ni a dónde puedo pagar»).
//   1. Lo puro: quién paga y cuánto (dinero + envío en una venta), cuándo le
//      toca pagar, cuándo a quien cobra le toca decir cómo, y las frases.
//   2. La tarjeta: quien compra ve «Págale 57,06 €» y «Ya te he pagado», con o
//      sin Bizum; quien vende, sin Bizum ni PayPal elegido, «¿Cómo te paga?»;
//      ya pagado, cada uno lo suyo. La ayuda ya no promete «Ya lo he enviado».
//   3. La migración contra PostgreSQL: cambio_pagado y cambio_cobro_poner con
//      p_como (y la de dos argumentos fuera).
import { chromium } from '/opt/node22/lib/node_modules/playwright/index.mjs'
import { readFileSync } from 'node:fs'
import { spawnSync } from 'node:child_process'

let fails = 0
const check = (l, ok, extra = '') => {
  if (!ok) fails++
  console.log(`${ok ? '  ok ' : '  FALLA '} ${l}${extra ? ' — ' + String(extra).slice(0, 300) : ''}`)
}
const RAIZ = process.env.RAIZ || process.env.PD_RAIZ || '/home/user/pingu'
const BASE = process.env.PD_BASE || 'http://localhost:8892'
const P = await import(`${RAIZ}/js/cambio-propuesta-puro.js`)

// La de PINGU: Eva le vende dos cartas (50 €), por correo ordinario (7,06 €),
// sin Bizum ni PayPal elegido. PINGU (pingu-1) es «para»: paga.
const base = () => ({
  id: 'of-1', de: 'eva-1', para: 'pingu-1', estado: 'aceptada', envio: 'correo', envio_tipo: 'normal', envio_precio: 7.06,
  dinero: 50, dinero_paga: 'para', dinero_como: null, recibido_de_at: null, recibido_para_at: null,
  enviado_de_at: null, enviado_para_at: null, seguimiento_de: null, seguimiento_para: null, pagado_de_at: null, pagado_para_at: null,
  items: [{ quien: 'eva-1', card_id: 'sv8-238', cantidad: 1, precio: 30 }, { quien: 'eva-1', card_id: 'sv2-269', cantidad: 1, precio: 20 }],
  direcciones: { 'pingu-1': { nombre: 'Pingu', calle: 'Av. Libertad 3', cp: '41002', ciudad: 'Sevilla' } },
  cobros: {},
})

console.log('\n── 1. Lo puro ──')
{
  const o = base()
  check('quien paga y cuánto: 50 € más el envío (7,06 €) = 57,06 €', P.quienPaga(o) === 'pingu-1' && P.loQuePaga(o, 'pingu-1') === 57.06 && P.loQuePaga(o, 'eva-1') === 0)
  check('a quien compra le toca pagar; a quien vende, no', P.faltaPagar(o, 'pingu-1') && !P.faltaPagar(o, 'eva-1'))
  const est = P.estadoDe(o, 'pingu-1', 'Eva')
  check('su estado: «Te toca: págale 57,06 € a Eva y pulsa «Ya te he pagado»»', est.tono === 'toca' && est.frase === 'Te toca: págale 57,06 € a Eva y pulsa «Ya te he pagado».', est.frase)
  check('sin Bizum ni PayPal elegido, a quien vende le toca decir cómo cobrar', P.faltaComoCobrar(o, 'eva-1') && P.estadoDe(o, 'eva-1', 'Pingu').frase === 'Te toca: dile a Pingu cómo te paga (Bizum o PayPal).', P.estadoDe(o, 'eva-1', 'Pingu').frase)
  const conCobro = { ...base(), cobros: { 'eva-1': { como: 'bizum', dato: '600112233' } } }
  // Desde la 1496 quien vende espera el pago y lo comprueba antes de mandarlo.
  check('con su Bizum puesto, quien vende espera a que le pague', /^Pingu tiene que pagarte 57,06 €/.test(P.estadoDe(conCobro, 'eva-1', 'Pingu').frase) && P.estadoDe(conCobro, 'eva-1', 'Pingu').tono === 'espera', P.estadoDe(conCobro, 'eva-1', 'Pingu').frase)
  const pagado = { ...conCobro, pagado_para_at: '2026-11-30T10:00:00Z' }
  check('pagado: ya no le toca pagar, y a quien vende le dice que compruebe y mande', !P.faltaPagar(pagado, 'pingu-1') && /^Pingu dice que ya te ha pagado 57,06 €\..*«Dinero recibido»; luego se lo mandas/.test(P.estadoDe(pagado, 'eva-1', 'Pingu').frase), P.estadoDe(pagado, 'eva-1', 'Pingu').frase)
  check('  …y a quien compra, esperar lo suyo', !/págale/.test(P.estadoDe(pagado, 'pingu-1', 'Eva').frase))
  check('en mano no hay «pagar y decirlo» (se paga al quedar)', !P.faltaPagar({ ...base(), envio_tipo: 'mano' }, 'pingu-1') && !P.faltaComoCobrar({ ...base(), envio_tipo: 'mano' }, 'eva-1'))
  check('sin la migración (sin la columna) no se pide nada nuevo', !P.faltaPagar((({ pagado_de_at, pagado_para_at, ...x }) => x)(base()), 'pingu-1'))
  check('un cambio con dinero: paga quien lo apuntó, sin envío si los dos mandan', (() => { const c = { ...base(), dinero: 10, dinero_paga: 'de', items: [{ quien: 'eva-1' }, { quien: 'pingu-1' }] }; return P.loQuePaga(c, 'eva-1') === 10 && P.loQuePaga(c, 'pingu-1') === 0 })())
  const A = await import(`${RAIZ}/js/cambio-ayuda.js`)
  const t = A.pasosDeAyuda({ tipo: 'compro', correo: true, nombre: 'Eva' })[2].texto
  check('la ayuda de una compra por correo dice «Ya te he pagado» (no «Ya lo he enviado»)', /Ya te he pagado/.test(t) && !/Ya lo he enviado/.test(t), t)
  const M = await import(`${RAIZ}/js/mensajes-puro.js`)
  check('el aviso en la conversación se reconoce («Pagado»)', M.propuestaDe({ body: 'Ya te he pagado 57,06 €. Cuando te llegue, confírmalo.' })?.titulo === 'Pagado')
}

console.log('\n── 2. La tarjeta ──')
const browser = await chromium.launch()
const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, serviceWorkers: 'block' })
await ctx.addInitScript(() => { window.__FAKE_SESSION__ = 'pingu-1' })
await ctx.route(/assets\.tcgdex\.net|jsdelivr|githubusercontent/, (r) => r.fulfill({ status: 200, contentType: 'image/svg+xml', body: '<svg xmlns="http://www.w3.org/2000/svg"/>' }))
const page = await ctx.newPage()
const errores = []
// Importar el módulo a pelo (sin la huella de versión de la página) arranca otro
// app.js, y su cambio de tema aborta una transición: es de la prueba, no de la web.
page.on('pageerror', (e) => { if (!/ViewTransition/.test(String(e))) errores.push(String(e).slice(0, 200)) })
await page.goto(`${BASE}/sobre.html`, { waitUntil: 'domcontentloaded' })
await page.waitForTimeout(1500)
const pintar = (o, yo, otro) => page.evaluate(async ([o, yo, otro]) => {
  const { tarjetaHtml } = await import('/js/cambio-propuesta.js')
  const d = document.createElement('div')
  d.className = 'cp-caja'
  d.innerHTML = tarjetaHtml(o, { yo, otro, cartaDe: () => null, misCobros: { bizum: '611223344' } })
  document.getElementById('prueba1494')?.remove()
  d.id = 'prueba1494'
  document.body.append(d)
  const vis = (el) => el && !el.closest('[hidden]')
  return {
    texto: d.innerText.replace(/\s+/g, ' '),
    // Lo que solo informa va plegado en «Detalles» desde la 1534.
    detalles: (d.querySelector('.cp-t-detalles-cuerpo')?.textContent || '').replace(/\s+/g, ' '),
    botones: [...d.querySelectorAll('button')].filter(vis).map((b) => b.textContent.trim()),
    campos: [...d.querySelectorAll('[data-cp-cobro]')].map((x) => `${x.dataset.cpCobro}:${x.hidden ? 'oculto' : 'visible'}`),
  }
}, [o, yo, otro])
const EVA = { id: 'eva-1', username: 'eva', display_name: 'Eva' }
const PINGU = { id: 'pingu-1', username: 'pingu', display_name: 'Pingu' }
{
  const r = await pintar(base(), 'pingu-1', EVA)
  check('compra sin Bizum ni PayPal: «Págale 57,06 €» y que Eva aún no ha dicho cómo', /Págale 57,06 €/.test(r.texto) && /Eva todavía no ha dicho cómo cobrar/.test(r.texto), r.texto.slice(0, 400))
  check('  …con «Ya te he pagado» y «Cartas recibidas»', r.botones.includes('Ya te he pagado') && r.botones.includes('Cartas recibidas'), JSON.stringify(r.botones))
  const v = await pintar(base(), 'eva-1', PINGU)
  check('quien vende: «¿Cómo te paga Pingu?» con Bizum (con su número guardado) o PayPal', /¿Cómo te paga Pingu\?/.test(v.texto) && v.campos.join() === 'bizum:visible,paypal:oculto' && v.botones.includes('Poner cómo te paga') && v.botones.includes('Bizum') && v.botones.includes('PayPal'), JSON.stringify(v))
  // Desde la 1496, «Ya lo he enviado» sale cuando ha comprobado el pago.
  check('  …con «Dinero recibido» y todavía sin «Ya lo he enviado»', !v.botones.includes('Ya lo he enviado') && v.botones.includes('Dinero recibido'), JSON.stringify(v.botones))
  const conBizum = { ...base(), dinero_como: 'bizum', cobros: { 'eva-1': { como: 'bizum', dato: '600112233' } } }
  const c = await pintar(conBizum, 'pingu-1', EVA)
  check('con su Bizum: «Págale 57,06 € por Bizum», el número, Copiar y «Ya te he pagado»', /Págale 57,06 € por Bizum/.test(c.texto) && /600 11 22 33/.test(c.texto) && c.botones.includes('Copiar') && c.botones.includes('Ya te he pagado'), c.texto.slice(0, 300))
  const pagado = { ...conBizum, pagado_para_at: '2026-11-30T10:00:00Z' }
  const p = await pintar(pagado, 'pingu-1', EVA)
  check('ya pagado: «Pagado · 57,06 €» (en «Detalles»), sin el botón', /Pagado · 57,06 €/.test(p.detalles) && !p.botones.includes('Ya te he pagado'), p.texto.slice(0, 300))
  const pv = await pintar(pagado, 'eva-1', PINGU)
  check('  …y quien vende lee que ya le ha pagado, con «Dinero recibido»', /Pingu dice que ya te ha pagado/.test(pv.texto) && pv.botones.includes('Dinero recibido'), pv.texto.slice(0, 400))
  const mano = await pintar({ ...base(), envio_tipo: 'mano' }, 'pingu-1', EVA)
  check('en mano no sale ni «Págale» ni el botón', !/Págale/.test(mano.texto) && !mano.botones.includes('Ya te he pagado'))
  check('sin errores', errores.length === 0, errores.join(' | '))
}
await browser.close()

console.log('\n── 3. La migración, contra PostgreSQL ──')
const PG = ['-h', '/var/tmp', '-p', '5433', '-U', 'postgres', '-v', 'ON_ERROR_STOP=1', '-q']
const psql = (args) => spawnSync('psql', [...PG, ...args], { encoding: 'utf8', timeout: 60000 })
const BD = 'prueba_1494'
const q = (s) => { const r = psql(['-At', '-d', BD, '-c', s]); return { ok: r.status === 0, out: (r.stdout || '').trim(), err: (r.stderr || '').trim() } }
const mig = readFileSync(`${RAIZ}/supabase-migration-1494-cambio-pagado.sql`, 'utf8')
check('sin tablas temporales ni comillas en los comentarios', !/create\s+temp(orary)?\s+table/i.test(mig) && !/--[^\n]*['"«»]/.test(mig))
const hay = psql(['-c', 'select 1'])
check('hay un PostgreSQL en /var/tmp:5433 (si no: pg_ctl -D /var/tmp/pg364 -o "-p 5433 -k /var/tmp" start)', hay.status === 0, hay.stderr)
if (hay.status === 0) {
  psql(['-c', `drop database if exists ${BD}`]); psql(['-c', `create database ${BD}`])
  const E = '00000000-0000-0000-0000-0000000000e1', G = '00000000-0000-0000-0000-0000000000a1', X = '00000000-0000-0000-0000-0000000000f1'
  const O = '00000000-0000-0000-0000-000000000001', O2 = '00000000-0000-0000-0000-000000000002'
  const r = psql(['-d', BD, '-c', `do $$ begin create role anon; exception when duplicate_object then null; end $$;
    do $$ begin create role authenticated; exception when duplicate_object then null; end $$;
    create schema auth;
    create function auth.uid() returns uuid language sql stable as $f$ select nullif(current_setting('prueba.uid', true), '')::uuid $f$;
    create table trade_offers (id uuid primary key, de uuid, para uuid, estado text, envio text, envio_tipo text, envio_precio numeric, dinero numeric, dinero_paga text, dinero_como text, recibido_de_at timestamptz, recibido_para_at timestamptz, updated_at timestamptz, conversacion uuid);
    create table trade_offer_items (oferta uuid, quien uuid);
    create table trade_offer_cobros (oferta uuid, quien uuid, como text, dato text, created_at timestamptz default now(), primary key (oferta, quien));
    create table avisos_log (oferta uuid, de uuid, para uuid, tipo text, titulo text, texto text);
    create function cambio_avisar(p_oferta uuid, p_de uuid, p_para uuid, p_tipo text, p_titulo text, p_texto text) returns void language sql as $f$ insert into avisos_log values (p_oferta, p_de, p_para, p_tipo, p_titulo, p_texto) $f$;
    create function cambio_quien_cobra(p_oferta uuid) returns uuid language sql stable as $f$ select case when coalesce(o.dinero, 0) > 0 and o.dinero_paga = 'de' then o.para when coalesce(o.dinero, 0) > 0 and o.dinero_paga = 'para' then o.de end from trade_offers o where o.id = p_oferta $f$;
    create function cambio_cobro_poner(p_oferta uuid, p_dato text) returns void language sql as $f$ select null $f$;
    insert into trade_offers values ('${O}', '${E}', '${G}', 'aceptada', 'correo', 'normal', 7.06, 50, 'para', null, null, null, now(), null),
                                    ('${O2}', '${E}', '${G}', 'aceptada', 'correo', 'mano', 0, 50, 'para', null, null, null, now(), null);
    insert into trade_offer_items values ('${O}', '${E}'), ('${O}', '${E}'), ('${O2}', '${E}');`])
  check('el andamio carga', r.status === 0, r.stderr)
  const sentencias = mig.split(/;\s*\n(?=(?:create|alter|do|grant|revoke|drop|notify|--|\s*$))/i).map((x) => x.trim()).filter((x) => x && !/^(--[^\n]*\n?)+$/.test(x))
  let todas = true
  for (let v = 0; v < 2; v++) for (const st of sentencias) { const x = psql(['-d', BD, '-c', st.endsWith(';') ? st : st + ';']); if (x.status !== 0) { todas = false; console.log(x.stderr) } }
  check('la 1494 entra sentencia a sentencia, y otra vez encima', todas, sentencias.length)
  check('cambio_cobro_poner queda UNA (la de dos argumentos fuera)', q(`select count(*) from pg_proc where proname = 'cambio_cobro_poner'`).out === '1')
  const como = (uid, sql) => q(`set prueba.uid = '${uid}'; ${sql}`)
  check('quien vende no puede decir que ha pagado', !como(E, `select cambio_pagado('${O}')`).ok)
  const pg = como(G, `select (cambio_pagado('${O}')).pagado_para_at is not null`)
  check('quien compra dice que ha pagado: su columna y el aviso «Ya te he pagado 57,06 €»', /t$/.test(pg.out) && q(`select texto from avisos_log where tipo = 'cambio_pagado'`).out === 'Ya te he pagado 57,06 €. Cuando te llegue, confírmalo.', pg.err || q(`select texto from avisos_log`).out)
  check('  …en mano no (se paga al quedar)', !como(G, `select cambio_pagado('${O2}')`).ok)
  check('  …y alguien de fuera tampoco', !como(X, `select cambio_pagado('${O}')`).ok)
  const cp = como(E, `select cambio_cobro_poner('${O}', '600 11 22 33', 'bizum')`)
  check('quien vende elige Bizum ya aceptado: el trato pasa a Bizum y se guarda su número', cp.ok && q(`select dinero_como from trade_offers where id = '${O}'`).out === 'bizum' && q(`select como || ':' || dato from trade_offer_cobros where oferta = '${O}'`).out === 'bizum:600112233' && q(`select count(*) from avisos_log where tipo = 'cambio_cobro'`).out === '1', cp.err)
  check('  …quien compra no puede ponerlo', !como(G, `select cambio_cobro_poner('${O}', 'yo@paypal.com', 'paypal')`).ok)
  check('  …sin p_como en un trato sin Bizum ni PayPal, como antes: no', !como(E, `select cambio_cobro_poner('${O2}', '600112233')`).ok)
  check('  …y con el Bizum ya elegido, p_como no lo cambia', como(E, `select cambio_cobro_poner('${O}', 'a@b.es', 'paypal')`).ok === false)
  check('cambio_pagado no la llama anon', !q(`set role anon; select cambio_pagado('${O}')`).ok)
  psql(['-c', `drop database if exists ${BD}`])
}

console.log(fails ? `\n❌ ${fails} FALLOS` : '\n✅ TODO BIEN')
process.exit(fails ? 1 : 0)
