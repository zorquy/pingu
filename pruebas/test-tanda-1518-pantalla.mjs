// Tanda 1518 — «Tu 2026», compartir (PINGU eligió lo recomendado: la imagen
// con el marco de redes, los euros ESCONDIDOS con un interruptor y el enlace
// público SOLO si lo activas al compartir).
//   · lo puro: la foto pública sin euros (y con ellos si se encienden), las
//     filas de la imagen y el texto; los interruptores de la hoja empiezan
//     apagados (o como ya estaban);
//   · en las historias, «Compartir mi 2026» abre la hoja con la imagen y los
//     dos interruptores; «Con euros» y «Mi enlace público» se encienden, el
//     enlace guarda la foto (sin euros si no los enseñas) y va en el texto;
//   · /tu-2026/<usuario>: el año de otra persona con su voz («Su Pokémon»),
//     sin euros, y la invitación a ver el tuyo; si no es público, lo dice;
//   · la migración contra PostgreSQL: se lee todo el mundo y se escribe solo
//     lo tuyo.
import { chromium, sembrar, BASE } from './fixtures-app.mjs'
import { readFileSync } from 'fs'
import { spawnSync } from 'child_process'

const RAIZ = process.env.PD_RAIZ || '/home/user/pingu'
let fails = 0
const check = (l, ok, extra = '') => {
  if (!ok) fails++
  console.log(`${ok ? '  ok ' : '  FALLA '} ${l}${extra ? ' — ' + String(extra).slice(0, 300) : ''}`)
}

const R = {
  anio: 2026, cartas: 5, porMes: [0, 0, 1, 0, 0, 0, 0, 3, 0, 0, 0, 1], mesTop: 7, setDelMes: '151',
  pokemon: { nombre: 'Charizard', dex: 6, cartas: 3 }, energia: { nombre: 'Fuego', letra: 'R', pct: 80, siguientes: [] },
  forma: { nombre: 'Cazatesoros', icono: 'gem', frase: 'Vas a por las que brillan.', rasgos: ['Tres especiales'] },
  masCara: { carta: { id: 'sv3pt5-199', set_id: 'sv3pt5', local_id: '199', name: 'Charizard ex', image_path: 'x/y', extra: 'no va' }, fecha: '2026-08-20T10:00:00Z', precio: 90 },
  valor: { desde: 100, desdeDia: '2026-01-02', hoy: 300, pct: 200 }, mesSubida: 7, extra: { retos: 3, guias: 2 },
  portada: [{ id: 'sv3pt5-199', set_id: 'sv3pt5', local_id: '199', name: 'Charizard ex', image_path: 'x/y' }],
}

console.log('\n── Lo puro ──')
{
  const t = await import(`${RAIZ}/js/tu-anio-puro.js`)
  const sin = t.resumenPublico(R)
  check('la foto pública, sin euros: ni precio ni valor', sin.masCara.precio === null && sin.valor === null && sin.mesSubida === null && sin.euros === false && !JSON.stringify(sin).includes('300'))
  check('  …y la carta, con lo justo para su escaneo', !('extra' in sin.masCara.carta) && sin.masCara.carta.image_path === 'x/y')
  const con = t.resumenPublico(R, { euros: true })
  check('con euros encendidos, el precio y el valor', con.masCara.precio === 90 && con.valor.hoy === 300 && con.euros === true)
  check('las filas de la imagen: cuatro sin euros, seis con ellos', t.filasDeImagen(R).length === 4 && t.filasDeImagen(R, { euros: true }).length === 6 && !t.filasDeImagen(R).some((f) => /€/.test(f.grande + f.pequeno)))
  const texto = t.textoDeCompartir(R, { enlace: 'https://pokedoc.es/tu-2026/ash' })
  check('el texto: sin euros, con tu enlace y «¿Y el tuyo?»', !/€|%/.test(texto) && /tu-2026\/ash/.test(texto) && /¿Y el tuyo\?/.test(texto), texto)
  check('  …y con euros, el porcentaje', /\+200 %/.test(t.textoDeCompartir(R, { euros: true })))
  check('la dirección pública', t.rutaPublica('Ash Ketchum') === '/tu-2026/Ash%20Ketchum')
  const { eleccionInicial } = await import(`${RAIZ}/js/compartir-hoja.js`)
  const e = eleccionInicial({ interruptores: [{ id: 'euros' }, { id: 'enlace', inicial: true }] }, { euros: true })
  check('los interruptores: apagados aunque se recordaran, o como ya estaban', e.euros === false && e.enlace === true, JSON.stringify(e))
}

const b = await chromium.launch()
async function abrir(ruta, { sesion = 'user-1', filas = null } = {}) {
  const ctx = await b.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true, locale: 'es-ES', serviceWorkers: 'block', reducedMotion: 'reduce' })
  await ctx.addInitScript(sembrar, sesion)
  if (filas) await ctx.addInitScript((f) => { window.__FAKE_FILAS__ = f }, filas)
  await ctx.route(/api\.tcgdex\.net|\/\.netlify\/functions\//, (r) => r.fulfill({ status: 200, contentType: 'application/json', body: '{}' }))
  const page = await ctx.newPage()
  const errores = []
  page.on('pageerror', (e) => errores.push(e.message))
  await page.goto(`${BASE}${ruta}`, { waitUntil: 'domcontentloaded' })
  await page.waitForTimeout(3500)
  return { ctx, page, errores }
}
const escrituras = (page) => page.evaluate(() => JSON.parse(sessionStorage.getItem('__escrituras__') || '[]').filter((e) => e.tabla === 'tu_anio_publico'))

console.log('\n── Compartir desde las historias ──')
{
  const { ctx, page, errores } = await abrir('/tu-anio.html?probar=1')
  await page.click('[data-ta-ver]')
  await page.waitForTimeout(400)
  for (let i = 0; i < 12; i++) {
    if (await page.$('.ta-historias [data-ta-compartir]')) break
    await page.keyboard.press('ArrowRight')
    await page.waitForTimeout(200)
  }
  const boton = await page.$('.ta-historias [data-ta-compartir]')
  check('la última historia lleva «Compartir mi 2026», a la vista', !!boton && (await boton.isVisible()))
  await boton?.click()
  await page.waitForTimeout(2500)
  const hoja = await page.evaluate(() => {
    const d = document.querySelector('dialog[open] .ch-caja')?.closest('dialog')
    if (!d) return null
    return { titulo: d.querySelector('.ch-titulo')?.textContent, botones: [...d.querySelectorAll('[data-ch-interruptor]')].map((x) => `${x.dataset.chInterruptor}:${x.getAttribute('aria-pressed')}`), imagen: !!d.querySelector('#chPrevia img') }
  })
  check('la hoja de compartir, con la imagen dibujada', hoja?.titulo === 'Compartir tu 2026' && hoja.imagen, JSON.stringify(hoja))
  const tiene = hoja?.botones.join() || ''
  check('  …y sus interruptores, apagados', /enlace:false/.test(tiene) && (!/euros/.test(tiene) || /euros:false/.test(tiene)), tiene)
  if (/euros/.test(tiene)) {
    await page.click('[data-ch-interruptor="euros"]')
    await page.waitForTimeout(800)
    check('«Con euros» se enciende', (await page.getAttribute('[data-ch-interruptor="euros"]', 'aria-pressed')) === 'true')
    await page.click('[data-ch-interruptor="euros"]')
    await page.waitForTimeout(600)
  }
  await page.click('[data-ch-interruptor="enlace"]')
  await page.waitForTimeout(1200)
  check('«Mi enlace público» se enciende', (await page.getAttribute('[data-ch-interruptor="enlace"]', 'aria-pressed')) === 'true')
  const w = await escrituras(page)
  const fila = w.at(-1)?.filas?.[0] || w.at(-1)?.filas
  check('  …y guarda la foto de tu año, sin euros', w.length >= 1 && fila?.user_id === 'user-1' && fila?.resumen?.euros === false && !fila.resumen.valor, JSON.stringify(w).slice(0, 300))
  await page.click('[data-ch-red="x"]')
  await page.waitForTimeout(1200)
  const tx = await page.textContent('#chTextoX')
  check('  …y el texto lleva tu dirección', /pokedoc\.es\/tu-2026\/Ash/.test(tx), tx)
  await page.click('[data-ch-interruptor="enlace"]')
  await page.waitForTimeout(1000)
  check('apagarlo la borra', (await escrituras(page)).some((e) => e.tipo === 'delete') && (await page.getAttribute('[data-ch-interruptor="enlace"]', 'aria-pressed')) === 'false')
  check('sin errores', !errores.length, errores.join(' | '))
  await ctx.close()
}

console.log('\n── El enlace público de otra persona ──')
const PUBLICO = { user_id: 'user-2', anio: 2026, resumen: { ...(await import(`${RAIZ}/js/tu-anio-puro.js`)).resumenPublico(R) } }
for (const sesion of ['none', 'user-1']) {
  const quien = sesion === 'none' ? 'sin cuenta' : 'con cuenta'
  const { ctx, page, errores } = await abrir('/tu-2026/Misty?probar=1', { sesion, filas: { tu_anio_publico: [PUBLICO] } })
  const m = await page.evaluate(() => ({ estado: document.querySelector('#taEntrada')?.dataset.estado, texto: document.querySelector('#taEntrada')?.textContent.replace(/\s+/g, ' '), enlaces: [...document.querySelectorAll('#taEntrada a')].map((a) => a.getAttribute('href')) }))
  check(`${quien}: el año de Misty, con su resumen (y su voz)`, m.estado === 'ajeno' && /El 2026 de Misty/.test(m.texto) && /Charizard su Pokémon/.test(m.texto), JSON.stringify(m))
  check(`${quien}: sin un euro`, !/€/.test(m.texto))
  check(`${quien}: la invitación a ver el tuyo`, sesion === 'none' ? m.enlaces.some((h) => /registro=1/.test(h)) : m.enlaces.includes('/tu-2026?ver=1'), JSON.stringify(m.enlaces))
  await page.click('[data-ta-ver]')
  await page.waitForTimeout(400)
  const textos = []
  for (let i = 0; i < 12; i++) {
    const t = await page.$eval('.ta-historias .ta-cuerpo', (e) => ({ tipo: e.dataset.tipo, texto: e.textContent.replace(/\s+/g, ' ') })).catch(() => null)
    if (!t) break
    textos.push(t)
    if (t.tipo === 'final') break
    await page.keyboard.press('ArrowRight')
    await page.waitForTimeout(200)
  }
  const todo = textos.map((t) => t.texto).join(' ')
  check(`${quien}: sus historias, con su voz`, /Su Pokémon del año/.test(todo) && !/Tu Pokémon/.test(todo) && !textos.some((t) => t.tipo === 'valor'), textos.map((t) => t.tipo).join())
  check(`${quien}: y sin compartir lo de otra persona`, !(await page.$('.ta-historias [data-ta-compartir]')))
  check(`${quien}: sin errores`, !errores.length, errores.join(' | '))
  await ctx.close()
}
{
  const { ctx, page, errores } = await abrir('/tu-2026/Brock?probar=1')
  check('si no es público, lo dice (y lleva al tuyo)', (await page.$eval('#taEntrada', (e) => e.dataset.estado)) === 'no-publico')
  check('sin errores', !errores.length, errores.join(' | '))
  await ctx.close()
}
await b.close()

console.log('\n── La migración, contra PostgreSQL ──')
{
  const PG = ['-h', '/var/tmp', '-p', '5433', '-U', 'postgres', '-v', 'ON_ERROR_STOP=1', '-q']
  const psql = (args) => spawnSync('psql', [...PG, ...args], { encoding: 'utf8', timeout: 60000 })
  const BD = 'prueba_1518'
  const mig = readFileSync(`${RAIZ}/supabase-migration-1518-tu-anio-publico.sql`, 'utf8')
  check('sin tablas temporales ni comillas en los comentarios', !/create\s+temp(orary)?\s+table/i.test(mig) && !/--[^\n]*['"«»]/.test(mig))
  const hay = psql(['-c', 'select 1'])
  check('hay un PostgreSQL en /var/tmp:5433', hay.status === 0, hay.stderr)
  if (hay.status === 0) {
    psql(['-c', `drop database if exists ${BD}`]); psql(['-c', `create database ${BD}`])
    const A = '00000000-0000-0000-0000-0000000000a1', X = '00000000-0000-0000-0000-0000000000f1'
    const base = psql(['-d', BD, '-c', `do $$ begin create role anon; exception when duplicate_object then null; end $$;
      do $$ begin create role authenticated; exception when duplicate_object then null; end $$;
      create schema auth;
      create table auth.users (id uuid primary key);
      create function auth.uid() returns uuid language sql stable as $f$ select nullif(current_setting('prueba.uid', true), '')::uuid $f$;
      insert into auth.users values ('${A}'), ('${X}');
      grant usage on schema public, auth to anon, authenticated;
      grant execute on function auth.uid() to anon, authenticated;`])
    check('la base de prueba', base.status === 0, base.stderr)
    const una = psql(['-d', BD, '-f', `${RAIZ}/supabase-migration-1518-tu-anio-publico.sql`])
    const dos = psql(['-d', BD, '-f', `${RAIZ}/supabase-migration-1518-tu-anio-publico.sql`])
    check('la migración entra, y otra vez (re-ejecutable)', una.status === 0 && dos.status === 0, una.stderr + dos.stderr)
    const como = (rol, uid, sql) => psql(['-At', '-d', BD, '-c', `begin; set local role ${rol}; select set_config('prueba.uid', '${uid}', true); ${sql}; commit;`])
    const pon = como('authenticated', A, `insert into public.tu_anio_publico (user_id, anio, resumen) values ('${A}', 2026, '{"cartas": 5}')`)
    check('lo tuyo se guarda', pon.status === 0, pon.stderr)
    const ajeno = como('authenticated', X, `insert into public.tu_anio_publico (user_id, anio, resumen) values ('${A}', 2027, '{"cartas": 1}')`)
    check('lo de otra persona, no', ajeno.status !== 0)
    const lee = como('anon', '', 'select resumen->>\'cartas\' from public.tu_anio_publico')
    check('se lee sin cuenta', lee.status === 0 && /5/.test(lee.stdout), lee.stderr + lee.stdout)
    const borraOtro = como('authenticated', X, `delete from public.tu_anio_publico where user_id = '${A}' returning 1`)
    check('nadie borra lo tuyo', borraOtro.status === 0 && !/1/.test(borraOtro.stdout.replace(/^\s+|\s+$/g, '').split('\n').filter((l) => l === '1').join()), borraOtro.stdout)
    const borra = como('authenticated', A, `delete from public.tu_anio_publico where user_id = '${A}' returning 1`)
    check('tú sí lo borras', borra.status === 0 && /^1$/m.test(borra.stdout), borra.stdout + borra.stderr)
    const enorme = como('authenticated', A, `insert into public.tu_anio_publico (user_id, anio, resumen) values ('${A}', 2026, jsonb_build_object('x', repeat(md5(random()::text), 2000)))`)
    check('un resumen enorme no entra', enorme.status !== 0)
    psql(['-c', `drop database if exists ${BD}`])
  }
}

console.log(fails ? `\n${fails} FALLAN` : '\nTodo bien')
process.exit(fails ? 1 : 0)
