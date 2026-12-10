// Tanda 1493 — «Reta a un amigo» y el protector para los dos (PINGU: «el
// bloque 2, atraer a que tus amigos entren jugando… para adelante»).
//   1. Lo puro: el enlace, lo que trae la dirección, quién gana y las frases.
//   2. El botón sale al acabar (no en una partida libre) y en los seis retos.
//   3. En pantalla: retar abre el enlace con tu marcador; llegar retado pinta
//      el aviso, apunta el padrino y al acabar sale el cara a cara.
//   4. La migración contra PostgreSQL: el premio una vez, por los dos caminos,
//      con tope, sin campanita a quien la apagó y sin tumbar el reto.
//   5. La web ya no quita un protector regalado al ganar el de la semana.
import { chromium } from '/opt/node22/lib/node_modules/playwright/index.mjs'
import { readFileSync } from 'node:fs'
import { spawnSync } from 'node:child_process'
import { numeroDelDia } from '/home/user/pingu/js/reto-compartir.js'
import { instalarRetos } from './retos-falsos.mjs'

let fails = 0
const check = (l, ok, extra = '') => {
  if (!ok) fails++
  console.log(`${ok ? '  ok ' : '  FALLA '} ${l}${extra ? ' — ' + String(extra).slice(0, 300) : ''}`)
}
const RAIZ = process.env.RAIZ || process.env.PD_RAIZ || '/home/user/pingu'
const BASE = process.env.PD_BASE || 'http://localhost:8892'
const R = await import(`${RAIZ}/js/reta-puro.js`)
const UI = await import(`${RAIZ}/js/retos-ui.js`)
const hoy = new Date().toISOString().slice(0, 10)

console.log('\n── 1. Lo puro ──')
{
  const e = R.enlaceDeReta({ ruta: '/mas-caro', usuario: 'ana', p: 4, cuenta: '4/5', dia: '2026-11-29' })
  check('el enlace lleva al MISMO reto con usuario, marcador, cómo se lee y el día', e === 'https://pokedoc.es/mas-caro?reta=ana&p=4&c=4%2F5&d=2026-11-29', e)
  check('  …sin acertar, «x»; sin usuario (sin cuenta), vacío', R.enlaceDeReta({ ruta: '/quien-es', p: null, cuenta: 'X/3', dia: '2026-11-29' }) === 'https://pokedoc.es/quien-es?reta=&p=x&c=X%2F3&d=2026-11-29')
  check('  …un usuario raro no viaja', /reta=&/.test(R.enlaceDeReta({ ruta: '/parejas', usuario: 'a b<', p: 9, cuenta: '9 mov.', dia: '2026-11-29' })))
  const r = R.retaDeLaDireccion('?reta=ana&p=4&c=4%2F5&d=2026-11-29')
  check('la dirección se lee', r.usuario === 'ana' && r.p === 4 && r.cuenta === '4/5' && r.dia === '2026-11-29', JSON.stringify(r))
  check('  …sin ?reta no es un reto; lo raro se queda en null', R.retaDeLaDireccion('?p=4') === null && JSON.stringify(R.retaDeLaDireccion('?reta=<x>&p=abc&c=<b>&d=ayer')) === JSON.stringify({ usuario: null, p: null, cuenta: null, dia: null }))
  check('duelo: aciertos, más es mejor (Más caro 4 > 3)', R.duelo('caro', 4, 3) === 'ganas' && R.duelo('caro', 3, 4) === 'pierdes' && R.duelo('expansion', 2, 2) === 'empate')
  check('  …intentos y movimientos, menos es mejor (Quién es 1 < 2, Parejas 9 < 12)', R.duelo('silueta', 1, 2) === 'ganas' && R.duelo('parejas', 12, 9) === 'pierdes' && R.duelo('carta', 3, 4) === 'ganas')
  check('  …no acertar pierde contra cualquiera y empata con otro fallo', R.duelo('carta', null, 6) === 'pierdes' && R.duelo('ordena', 5, null) === 'ganas' && R.duelo('silueta', null, null) === 'empate')
  check('cada reto de RETOS sabe si gana más o menos', ['carta', 'caro', 'ordena', 'expansion', 'silueta', 'parejas'].every((j) => ['mas', 'menos'].includes(R.MEJOR[j])))
  check('la llegada: con marcador de HOY, el cara a cara; si no, la invitación', R.fraseDeLlegada({ usuario: 'ana', cuenta: '4/5', dia: hoy }, { hoy, nombre: 'Ana', titulo: 'X' }) === 'Ana ha hecho 4/5 hoy. ¿Le ganas?' && R.fraseDeLlegada({ usuario: 'ana', cuenta: '4/5', dia: '2000-01-01' }, { hoy, titulo: '¿Más caro o más barato?' }) === 'ana te reta a «¿Más caro o más barato?». ¿Le ganas?' && R.fraseDeLlegada({ usuario: null }, { hoy, titulo: 'Parejas' }) === 'Te han retado a «Parejas». ¿Le ganas?')
  check('el texto del enlace dice tu marcador y que se juega sin cuenta', R.textoDeReta({ titulo: 'Parejas', cuenta: '9 mov.' }) === 'He hecho 9 mov. en «Parejas» de PokeDoc. ¿Me ganas? Es el mismo reto para los dos y se juega sin cuenta.')
}

console.log('\n── 2. El botón ──')
{
  const con = UI.salidasHtml({ juego: 'caro', ruta: '/mas-caro', dia: hoy, compartirId: 'x', reta: true })
  check('al acabar: «Retar a un amigo» con su `data-reta`', /data-reta aria-label="Retar a un amigo">[\s\S]*Retar<\/span><\/button>/.test(con))
  check('  …no en una partida libre, ni sin pedirlo', !/data-reta/.test(UI.salidasHtml({ juego: 'caro', ruta: '/mas-caro', dia: hoy, libre: 3, reta: true })) && !/data-reta/.test(UI.salidasHtml({ juego: 'caro', ruta: '/mas-caro', dia: hoy })))
  for (const f of ['quien-es', 'carta-del-dia', 'mas-caro', 'ordena-precio', 'parejas', 'que-expansion']) {
    const s = readFileSync(`${RAIZ}/js/${f}-juego.js`, 'utf8')
    check(`${f}: botón, cara a cara, enganche y llegada`, /reta: true \}\)/.test(s) && /caraACaraHtml\(/.test(s) && /engancharReta\(/.test(s) && /llegadaDeReta\(/.test(s))
  }
  check('retos-ui (lo baja la portada) no importa reta-amigo', !/from '\.\/reta-amigo/.test(readFileSync(`${RAIZ}/js/retos-ui.js`, 'utf8')))
}

console.log('\n── 3. En pantalla ──')
const CARTAS = [5, 12, 3, 40, 7, 9].map((precio, i) => ({
  id: `sv8-${i + 1}`, market: 'WEST', set_id: 'sv8', local_id: String(i + 1), name: `Carta ${i + 1}`, name_es: `Carta ${i + 1}`,
  image_path: `sv/sv8/${i + 1}`, precio, tcg_sets: { name: 'Mega Evolution', name_en: 'Mega Evolution', tcg_online_code: 'MEG' },
}))
const CARTA_SVG = '<svg xmlns="http://www.w3.org/2000/svg" width="245" height="342"><rect width="245" height="342" fill="#c33"/></svg>'
const browser = await chromium.launch()
async function abrir({ ruta = '/mas-caro.html', share = false } = {}) {
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, hasTouch: true })
  await ctx.addInitScript((share) => {
    window.__FAKE_SESSION__ = 'none'
    if (share) navigator.share = async (d) => { window.__compartido = d; return true }
    else delete Navigator.prototype.share
    try { localStorage.setItem('pokedoc-instalar-no', String(Date.now())) } catch {}
  }, share)
  await instalarRetos(ctx, { caro: { dia: hoy, numero: numeroDelDia(hoy), cartas: CARTAS } })
  await ctx.route('**/assets.tcgdex.net/**', (r) => r.fulfill({ contentType: 'image/svg+xml', body: CARTA_SVG }))
  await ctx.route('**/.netlify/functions/imagen-carta**', (r) => r.fulfill({ contentType: 'image/svg+xml', body: CARTA_SVG }))
  const page = await ctx.newPage()
  const errores = []
  page.on('pageerror', (e) => errores.push(String(e).slice(0, 200)))
  await page.goto(`${BASE}${ruta}`, { waitUntil: 'domcontentloaded' })
  await page.waitForTimeout(1300)
  return { ctx, page, errores }
}
// 12>5 sí, 3<12 sí, 40>3 (se contesta «menos»: fallo), 7<40 sí, 9>7 sí → 4 de 5.
async function jugar(page) {
  for (const r of ['mas', 'menos', 'menos', 'menos', 'mas']) {
    await page.click(`#mcrAcciones button[data-respuesta="${r}"]`)
    await page.waitForTimeout(1700)
  }
}
{
  const { ctx, page, errores } = await abrir()
  await jugar(page)
  check('al acabar sale «Retar a un amigo»', (await page.locator('#mcrFinal [data-reta]').count()) === 1)
  await page.click('#mcrFinal [data-reta]')
  await page.waitForTimeout(800)
  const hoja = page.locator('#rjRetaHoja[open]')
  check('sin la hoja del móvil se abre la ventana, modal', (await hoja.count()) === 1 && (await hoja.evaluate((d) => d.matches(':modal'))))
  const enlace = await page.inputValue('#rjRetaEnlace').catch(() => '')
  check('  …con el enlace al mismo reto, tu 4/5 y el día (sin cuenta, sin usuario)', enlace === `${BASE}/mas-caro?reta=&p=4&c=4%2F5&d=${hoy}`, enlace)
  const wa = await page.locator('#rjRetaHoja a.btn-primary').getAttribute('href')
  check('  …y «Enviar por WhatsApp» con el texto y el enlace', /^https:\/\/wa\.me\/\?text=/.test(wa) && decodeURIComponent(wa).includes('He hecho 4/5 en «¿Más caro o más barato?»') && decodeURIComponent(wa).includes('p=4'))
  check('  …sin pasarse de ancho en el móvil', await page.evaluate(() => document.documentElement.scrollWidth <= 390))
  await page.click('#rjRetaHoja [data-cerrar]')
  check('  …y se cierra', (await page.locator('#rjRetaHoja[open]').count()) === 0)
  check('sin errores', errores.length === 0, errores.join(' | '))
  await ctx.close()
}
{
  const { ctx, page } = await abrir({ share: true })
  await jugar(page)
  await page.click('#mcrFinal [data-reta]')
  await page.waitForTimeout(600)
  const c = await page.evaluate(() => window.__compartido)
  check('con la hoja del móvil, se comparte por ella (texto y enlace)', /p=4/.test(c?.url || '') && /¿Me ganas\?/.test(c?.text || ''), JSON.stringify(c))
  await ctx.close()
}
{
  const { ctx, page, errores } = await abrir({ ruta: `/mas-caro.html?reta=ana&p=5&c=5%2F5&d=${hoy}` })
  const aviso = await page.locator('.rj-reta-llega').innerText().catch(() => '')
  check('llegar retado: el aviso de arriba con su marcador de hoy', /ana ha hecho 5\/5 hoy\. ¿Le ganas\?/.test(aviso) && /se juega sin cuenta/.test(aviso), aviso)
  check('  …y queda como padrino para cuando crees la cuenta', (await page.evaluate(() => localStorage.getItem('pokedoc-referido'))) === 'ana')
  await jugar(page)
  const duelo = await page.locator('#mcrFinal .rj-duelo').innerText().catch(() => '')
  check('al acabar, el cara a cara: tu 4/5 contra su 5/5, «Esta vez gana»', /4\/5[\s\S]*Tú[\s\S]*VS[\s\S]*5\/5[\s\S]*ana[\s\S]*Esta vez gana/.test(duelo), duelo)
  check('  …y «Retar a un amigo» para devolvérselo', (await page.locator('#mcrFinal [data-reta]').count()) === 1)
  check('  …y sin cuenta, «Guarda tu día» con su botón al registro', (await page.locator('#mcrFinal .rj-cuenta a[href*="registro=1"]').count()) === 1)
  check('  …sin errores ni desbordes', errores.length === 0 && (await page.evaluate(() => document.documentElement.scrollWidth <= 390)), errores.join(' | '))
  await ctx.close()
}
{
  const { ctx, page } = await abrir({ ruta: `/mas-caro.html?reta=ana&p=3&c=3%2F5&d=${hoy}` })
  await jugar(page)
  check('contra un 3/5, «¡Le has ganado!» y tu lado marcado', /¡Le has ganado!/.test(await page.locator('#mcrFinal .rj-duelo').innerText().catch(() => '')) && (await page.locator('#mcrFinal .rj-duelo-lado.gana small').innerText().catch(() => '')) === 'Tú')
  await ctx.close()
}
{
  const { ctx, page } = await abrir({ ruta: '/mas-caro.html?reta=ana&p=3&c=3%2F5&d=2000-01-01' })
  check('con un marcador de otro día: la invitación, sin cara a cara', /ana te reta a/.test(await page.locator('.rj-reta-llega').innerText().catch(() => '')))
  await jugar(page)
  check('  …y al acabar no hay duelo', (await page.locator('#mcrFinal .rj-duelo').count()) === 0)
  await ctx.close()
}
await browser.close()

console.log('\n── 4. La migración, contra PostgreSQL ──')
const PG = ['-h', '/var/tmp', '-p', '5433', '-U', 'postgres', '-v', 'ON_ERROR_STOP=1', '-q']
const psql = (args) => spawnSync('psql', [...PG, ...args], { encoding: 'utf8', timeout: 60000 })
const BD = 'prueba_1493'
const q = (s) => { const r = psql(['-At', '-d', BD, '-c', s]); return { ok: r.status === 0, out: (r.stdout || '').trim(), err: (r.stderr || '').trim() } }
const mig = readFileSync(`${RAIZ}/supabase-migration-1493-reta-premio.sql`, 'utf8')
check('la migración no usa tablas temporales ni comillas en los comentarios', !/create\s+temp(orary)?\s+table/i.test(mig) && !/--[^\n]*['"«»]/.test(mig))
check('  …ni «select … into» (el SQL Editor lo tomaría por una tabla nueva)', !/\bselect\b[^;]*\binto\s+v_/i.test(mig))
const hay = psql(['-c', 'select 1'])
check('hay un PostgreSQL en /var/tmp:5433 (si no: pg_ctl -D /var/tmp/pg364 -o "-p 5433 -k /var/tmp" start)', hay.status === 0, hay.stderr)
if (hay.status === 0) {
  psql(['-c', `drop database if exists ${BD}`]); psql(['-c', `create database ${BD}`])
  const U = (n) => `00000000-0000-0000-0000-0000000000${String(n).padStart(2, '0')}`
  const r = psql(['-d', BD, '-c', `do $$ begin create role anon; exception when duplicate_object then null; end $$;
    do $$ begin create role authenticated; exception when duplicate_object then null; end $$;
    create schema auth;
    create function auth.uid() returns uuid language sql stable as $f$ select nullif(current_setting('prueba.uid', true), '')::uuid $f$;
    grant usage on schema public, auth to anon, authenticated;
    grant execute on function auth.uid() to anon, authenticated;
    create table user_profiles (id uuid primary key, username text, display_name text, streak_shields integer not null default 0, notification_prefs_disabled text[] not null default '{}');
    create table user_privado (user_id uuid primary key, saved_guides uuid[], referred_by uuid, email_unsubscribe_token uuid, updated_at timestamptz);
    create table retos_resultados (user_id uuid, juego text, day date, aciertos integer, total integer, xp integer, created_at timestamptz default now());
    create table user_notifications (id serial, recipient_id uuid, type text, title text, body text, link text);
    insert into user_profiles (id, username, display_name, streak_shields) values ('${U(1)}', 'ana', 'Ana', 0), ('${U(2)}', 'bea', '', 1), ('${U(3)}', 'cris', 'Cris', 0), ('${U(4)}', 'dani', 'Dani', 3), ('${U(5)}', 'eva', 'Eva', 0);
    update user_profiles set notification_prefs_disabled = '{invitado_premio}' where id = '${U(5)}';
    insert into user_privado (user_id, referred_by) values ('${U(2)}', '${U(1)}'), ('${U(5)}', '${U(4)}');
    insert into user_privado (user_id) values ('${U(1)}'), ('${U(3)}'), ('${U(4)}');`])
  check('el andamio carga', r.status === 0, r.stderr)
  const sentencias = mig.split(/;\s*\n(?=(?:create|alter|do|grant|revoke|drop|--|\s*$))/i).map((x) => x.trim()).filter((x) => x && !/^(--[^\n]*\n?)+$/.test(x))
  let todas = true
  for (let v = 0; v < 2; v++) for (const st of sentencias) { const x = psql(['-d', BD, '-c', st.endsWith(';') ? st : st + ';']); if (x.status !== 0) { todas = false; console.log(x.stderr) } }
  check('la 1493 entra sentencia a sentencia, y otra vez encima', todas, sentencias.length)
  // A: Bea (invitada por Ana) guarda su primer reto.
  q(`insert into retos_resultados (user_id, juego, day) values ('${U(2)}', 'caro', current_date)`)
  check('primer reto de una invitada: un protector para cada una (Ana 0→1, Bea 1→2)', q(`select string_agg(username || '=' || streak_shields, ',' order by username) from user_profiles where id in ('${U(1)}', '${U(2)}')`).out === 'ana=1,bea=2')
  check('  …y su aviso en la campanita (Bea sin nombre de cara a la gente: su usuario)', q(`select count(*) from user_notifications where type = 'invitado_premio'`).out === '2' && /^bea ha jugado su primer reto/.test(q(`select body from user_notifications where recipient_id = '${U(1)}'`).out))
  q(`insert into retos_resultados (user_id, juego, day) values ('${U(2)}', 'silueta', current_date)`)
  check('  …una sola vez: el segundo reto no da más', q(`select streak_shields from user_profiles where id = '${U(1)}'`).out === '1' && q(`select count(*) from user_notifications`).out === '2')
  // B: Cris juega antes de tener padrino, y luego se lo apunta el onboarding.
  q(`insert into retos_resultados (user_id, juego, day) values ('${U(3)}', 'caro', current_date)`)
  check('jugar sin padrino no da nada', q(`select streak_shields from user_profiles where id = '${U(3)}'`).out === '0')
  const pp = q(`set prueba.uid = '${U(3)}'; select poner_padrino('${U(1)}')`)
  check('poner_padrino con el reto ya hecho: true, y el premio a los dos (Ana 1→2, Cris 0→1)', /t$/.test(pp.out) && q(`select string_agg(username || '=' || streak_shields, ',' order by username) from user_profiles where id in ('${U(1)}', '${U(3)}')`).out === 'ana=2,cris=1', pp.err || pp.out)
  check('  …y un segundo padrino no se pone (ni premia)', /f$/.test(q(`set prueba.uid = '${U(3)}'; select poner_padrino('${U(4)}')`).out) && q(`select streak_shields from user_profiles where id = '${U(4)}'`).out === '3')
  // C: Eva (invitada por Dani, que ya tiene 3) apagó el aviso.
  q(`insert into retos_resultados (user_id, juego, day) values ('${U(5)}', 'caro', current_date)`)
  check('con 3 protectores no se pasa de 3, y a quien apagó el aviso no le llega (pero sí el protector)', q(`select string_agg(username || '=' || streak_shields, ',' order by username) from user_profiles where id in ('${U(4)}', '${U(5)}')`).out === 'dani=3,eva=1' && q(`select count(*) from user_notifications where recipient_id = '${U(5)}'`).out === '0' && q(`select count(*) from user_notifications where recipient_id = '${U(4)}'`).out === '1')
  // D: nada de esto tumba el guardado de un reto.
  q(`update user_privado set premio_padrino_at = null where user_id = '${U(2)}'; alter table user_notifications rename to otra`)
  const tumba = q(`insert into retos_resultados (user_id, juego, day) values ('${U(2)}', 'parejas', current_date)`)
  check('si el premio falla, el reto se guarda igual (y no se marca dado a medias)', tumba.ok && q(`select count(*) from retos_resultados where user_id = '${U(2)}'`).out === '3' && q(`select premio_padrino_at is null from user_privado where user_id = '${U(2)}'`).out === 't', tumba.err)
  q('alter table otra rename to user_notifications')
  check('nadie de fuera llama a premio_de_padrino', !q(`set role authenticated; select premio_de_padrino('${U(2)}')`).ok)
  psql(['-c', `drop database if exists ${BD}`])
}

console.log('\n── 5. El protector regalado no se pierde ──')
{
  const g = readFileSync(`${RAIZ}/js/gamification.js`, 'utf8')
  check('ganar el de la semana con 3 te deja en 3 (antes, Math.min(…, 2) lo bajaba a 2)', /escudos = Math\.max\(escudos, Math\.min\(escudos \+ 1, 2\)\)/.test(g))
  const n = readFileSync(`${RAIZ}/js/notifications.js`, 'utf8')
  const p = readFileSync(`${RAIZ}/js/avisos-prefs.js`, 'utf8')
  check('el aviso del premio tiene su casilla y su fila en Ajustes', /invitado_premio: '/.test(n) && /'invitado_premio'/.test(p))
}

console.log(fails ? `\n❌ ${fails} FALLOS` : '\n✅ TODO BIEN')
process.exit(fails ? 1 : 0)
