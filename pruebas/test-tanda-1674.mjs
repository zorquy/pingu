// Tanda 1674 — Bloquear y reportar (web del móvil, PC y app), borrar la cuenta en la app y el perfil que
// se ensanchaba en el móvil. La SQL contra PostgreSQL; la web, con el doble de Supabase.
import { spawnSync } from 'node:child_process'
import { existsSync, readFileSync } from 'node:fs'
import { chromium, contexto, BASE } from './fixtures-app.mjs'
const REPO = process.env.PD_RAIZ || '/home/user/pingu'
let fails = 0
const check = (l, ok, extra = '') => { if (!ok) fails++; console.log(`${ok ? '  ok ' : '  FALLA '} ${l}${extra ? ' — ' + String(extra).slice(0, 300) : ''}`) }

console.log('── 1. La SQL ──')
const PG = ['-h', '/var/tmp', '-p', '5433', '-U', 'postgres', '-v', 'ON_ERROR_STOP=1', '-q']
const psql = (a) => spawnSync('psql', [...PG, ...a], { encoding: 'utf8', timeout: 60000 })
const BD = 'prueba_1674', U = (n) => `00000000-0000-0000-0000-0000000000${String(n).padStart(2, '0')}`
const q = (s, uid) => { const r = psql(['-At', '-d', BD, '-c', (uid ? `set prueba.uid = '${uid}'; set role authenticated; ` : '') + s]); return { ok: r.status === 0, out: (r.stdout || '').trim(), err: (r.stderr || '').trim() } }
const mig = readFileSync(`${REPO}/supabase-migration-1674-bloquear.sql`, 'utf8')
check('sin tablas temporales', !/create\s+temp/i.test(mig))
if (psql(['-c', 'select 1']).status === 0) {
  psql(['-c', `drop database if exists ${BD}`]); psql(['-c', `create database ${BD}`])
  const r = psql(['-d', BD, '-c', `do $$ begin create role anon; exception when duplicate_object then null; end $$; do $$ begin create role authenticated; exception when duplicate_object then null; end $$;
    grant usage on schema public to anon, authenticated; create schema if not exists auth; grant usage on schema auth to anon, authenticated;
    create or replace function auth.uid() returns uuid language sql stable as $f$ select nullif(current_setting('prueba.uid', true), '')::uuid $f$;
    create table auth.users (id uuid primary key); insert into auth.users values ('${U(1)}'), ('${U(2)}'), ('${U(3)}');
    create table user_follows (follower_id uuid, following_id uuid); create table conversation_participants (conversation_id int, user_id uuid);
    create table private_messages (id serial, conversation_id int, sender_id uuid, body text); create table trade_offers (id serial, de uuid, para uuid);
    grant all on all tables in schema public to authenticated; grant all on all sequences in schema public to authenticated;
    insert into user_follows values ('${U(1)}','${U(2)}'), ('${U(2)}','${U(1)}'), ('${U(3)}','${U(2)}');
    insert into conversation_participants values (1,'${U(1)}'), (1,'${U(2)}'), (2,'${U(1)}'), (2,'${U(3)}');`])
  check('el andamio carga', r.status === 0, r.stderr)
  const S = mig.replace(/^--.*$/gm, '').split(/;\s*\n(?=\s*(?:create|alter|grant|revoke|drop|notify|$))/i).map((x) => x.trim()).filter(Boolean)
  let bien = true
  for (let v = 0; v < 2; v++) for (const s of S) { const x = psql(['-d', BD, '-c', s]); if (x.status) { bien = false; console.log(s.slice(0, 90), x.stderr) } }
  check(`entra sentencia a sentencia (${S.length}) y otra vez encima`, bien && S.length > 15)
  const men = (de, c) => q(`insert into private_messages (conversation_id, sender_id, body) values (${c}, '${de}', 'x')`, de)
  check('antes, se escriben', men(U(1), 1).ok && men(U(2), 1).ok)
  check('Misty bloquea a Brock', q(`insert into user_blocks (user_id, bloqueado) values ('${U(1)}','${U(2)}')`, U(1)).ok)
  check('  …no puede bloquear en nombre de otra, ni a sí misma', !q(`insert into user_blocks (user_id, bloqueado) values ('${U(3)}','${U(2)}')`, U(1)).ok && !q(`insert into user_blocks (user_id, bloqueado) values ('${U(1)}','${U(1)}')`, U(1)).ok)
  const a = men(U(2), 1), b = men(U(1), 1)
  check('  …ninguno puede escribir al otro', !a.ok && !b.ok && /No puedes escribir/.test(a.err), a.err)
  check('  …ni proponerle un cambio, en los dos sentidos', !q(`insert into trade_offers (de, para) values ('${U(2)}','${U(1)}')`, U(2)).ok && !q(`insert into trade_offers (de, para) values ('${U(1)}','${U(2)}')`, U(1)).ok)
  check('  …con los demás, todo igual', men(U(1), 2).ok && q(`insert into trade_offers (de, para) values ('${U(3)}','${U(2)}')`, U(3)).ok)
  check('  …dejan de seguirse, y Gary sigue siguiendo a Brock', q('select count(*) from user_follows').out === '1')
  check('  …Brock no puede saberlo: ni leyendo la tabla ni con la función', q('select count(*) from user_blocks', U(2)).out === '0' && !q(`select hay_bloqueo('${U(1)}','${U(2)}')`, U(2)).ok)
  check('  …ni quitarlo', q(`delete from user_blocks`, U(2)).ok && q('select count(*) from user_blocks').out === '1')
  check('al desbloquear, vuelven a escribirse', q(`delete from user_blocks where bloqueado = '${U(2)}'`, U(1)).ok && men(U(2), 1).ok)
  psql(['-c', `drop database ${BD}`])
} else check('PostgreSQL está arrancado', false)

console.log('── 2. En la web ──')
const browser = await chromium.launch()
const P = (id, n) => ({ id, username: n.toLowerCase(), display_name: n, created_at: '2026-01-01T00:00:00Z', achievements: [], total_xp: 900 })
const filas = { user_blocks: [], content_reports: [], conversations: [{ id: 'cv', created_at: '2026-12-01T10:00:00Z' }], conversation_participants: [{ conversation_id: 'cv', user_id: 'user-1', last_read_at: '2026-12-01T10:00:00Z', fijada_at: null, archivada_at: null }, { conversation_id: 'cv', user_id: 'user-2', last_read_at: '2026-12-01T10:00:00Z', fijada_at: null, archivada_at: null }], private_messages: [{ id: 'm1', conversation_id: 'cv', sender_id: 'user-2', body: '¡Hola!', adjuntos: [], deleted_at: null, created_at: '2026-12-01T10:00:00Z' }] }
const tabla = (p, t) => p.evaluate(async (x) => { const { supabase } = await import('/js/supabase.js'); return (await supabase.from(x).select('*')).data }, t)
const una = async (movil) => {
  const lado = movil ? 'móvil' : 'PC'
  const ctx = await contexto(browser, movil, 'user-1')
  await ctx.addInitScript((f) => { window.__FAKE_FILAS__ = { ...(window.__FAKE_FILAS__ || {}), ...f } }, filas)
  const errores = []; const p = await ctx.newPage(); p.on('pageerror', (e) => errores.push(e.message))
  await p.goto(`${BASE}/usuario.html?id=user-2`, { waitUntil: 'domcontentloaded' })
  await p.waitForSelector('#btnMasPersona:not(.hidden)', { timeout: 9000 }).catch(() => {})
  await p.waitForTimeout(700)
  await p.click('#btnMasPersona'); await p.waitForSelector('.pm[open]'); await p.waitForTimeout(400)
  const c = await p.evaluate(() => { const r = document.querySelector('.pm').getBoundingClientRect(); return { filas: [...document.querySelectorAll('.pm-fila b')].map((x) => x.textContent), dentro: r.left >= 0 && r.right <= innerWidth && r.bottom <= innerHeight + 1, abajo: Math.abs(r.bottom - innerHeight) < 2, ancho: Math.round(r.width), alto: Math.min(...[...document.querySelectorAll('.pm-fila')].map((x) => x.offsetHeight)) } })
  check(`${lado}: el «⋯» abre Compartir, Reportar y Bloquear, dentro de la pantalla`, c.filas.join() === 'Compartir perfil,Reportar,Bloquear' && c.dentro && c.alto >= 44 && c.abajo === movil, JSON.stringify(c))
  await p.click('[data-pm="reportar"]'); await p.check('[value="estafa"]'); await p.fill('#pmDetalle', 'No me ha mandado la carta'); await p.click('.pm [type="submit"]'); await p.waitForTimeout(500)
  const R = (await tabla(p, 'content_reports')).at(-1)
  check(`${lado}: el reporte llega con su motivo y la persona`, R?.content_type === 'user' && R.content_id === 'user-2' && /^Estafa.*: No me ha mandado/.test(R.reason), JSON.stringify(R))
  await p.click('#btnMasPersona'); await p.click('[data-pm="bloquear"]'); await p.click('[data-pm="si"]'); await p.waitForTimeout(700)
  const v = await p.evaluate(() => ({ aviso: document.getElementById('avisoBloqueo')?.textContent || '', ve: ['btnFollowToggle', 'btnMessageUser', 'btnProponerCambio'].filter((x) => document.getElementById(x)?.offsetParent) }))
  check(`${lado}: al bloquear, lo dice y no ofrece ni seguir, ni escribir, ni proponer`, /Tienes bloqueada/.test(v.aviso) && !v.ve.length && (await tabla(p, 'user_blocks')).length === 1, JSON.stringify(v))
  await p.click('#btnDesbloquear'); await p.waitForTimeout(500)
  check(`${lado}: «Desbloquear» lo deja como estaba`, !(await p.$('#avisoBloqueo')) && (await tabla(p, 'user_blocks')).length === 0 && await p.isVisible('#btnFollowToggle'))
  await p.goto(`${BASE}/mensajes.html?c=cv`, { waitUntil: 'domcontentloaded' }); await p.waitForSelector('#msgMas', { timeout: 9000 }); await p.waitForTimeout(900)
  await p.click('#msgMas'); await p.click('[data-poner="persona"]'); await p.click('[data-pm="bloquear"]'); await p.click('[data-pm="si"]'); await p.waitForTimeout(700)
  check(`${lado}: en la conversación, en vez de escribir, «Desbloquear»`, !(await p.isVisible('#msgCompositor')) && await p.isVisible('#msgBloqueo button'))
  await p.click('#msgBloqueo button'); await p.waitForTimeout(400)
  check(`${lado}: …y al quitarlo vuelve la caja`, await p.isVisible('#msgCompositor') && !(await p.$('#msgBloqueo')))
  check(`${lado}: sin errores`, !errores.length, errores.join(' | '))
  await ctx.close()
}
await Promise.all([una(true), una(false)])
{
  const ctx = await contexto(browser, true, 'user-1'); await ctx.addInitScript(() => { window.__SIN_TABLAS__ = ['user_blocks'] })
  const p = await ctx.newPage(); await p.goto(`${BASE}/usuario.html?id=user-2`, { waitUntil: 'domcontentloaded' }); await p.waitForSelector('#btnMasPersona:not(.hidden)', { timeout: 9000 }); await p.click('#btnMasPersona'); await p.waitForSelector('.pm-fila')
  check('sin la migración, no ofrece bloquear (reportar sí)', (await p.$$eval('.pm-fila b', (L) => L.map((x) => x.textContent))).join() === 'Compartir perfil,Reportar')
  await ctx.close()
}
await browser.close()

console.log('── 3. Que nada fijo se vaya de la pantalla ──')
const css = readFileSync(`${REPO}/css/perfil-cambios.css`, 'utf8')
check('la fila de cartas del perfil se queda lo suyo (`relative`)', /\.pc-rejilla\.pc-tira \{\s*position: relative;/.test(css))

console.log('── 4. La app ──')
const app = (f) => readFileSync(`${REPO}/app-movil/src/${f}`, 'utf8')
check('el «⋯» está en el perfil, en la conversación y en el foro', ['Persona', 'Mensajes', 'Tema'].every((f) => app(`pantallas/${f}.js`).includes('<MasDePersona')))
check('borrar la cuenta se hace en la app, y con el nombre escrito', /cuenta_borrar_ya/.test(app('piezas/TuCuenta.js')) && !app('pantallas/Cuenta.js').includes("ver=borrar'") && /toLowerCase\(\) !== usuario/.test(app('piezas/TuCuenta.js')))
check('entrar con Apple, solo en el iPhone y con su botón', /APPLE = Platform.OS === 'ios'/.test(app('base/sesion.js')) && /AppleAuthenticationButton /.test(app('piezas/TuCuenta.js')) && JSON.parse(readFileSync(`${REPO}/app-movil/app.json`)).expo.ios.usesAppleSignIn === true)
check('la primera pantalla lleva la mascota, no un dibujo oficial', app('pantallas/Cuenta.js').includes('mascota-saluda') && existsSync(`${REPO}/app-movil/recursos/mascota-saluda.webp`))
console.log(fails ? `\n${fails} FALLOS` : '\nTODO BIEN'); process.exit(fails ? 1 : 0)
