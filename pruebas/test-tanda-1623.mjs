// Tanda 1623 — Los cimientos de la app, repasados: actualizaciones que sobreviven a
// un cambio de página, ficheros que se comprueban, una versión que no arranca se
// descarta, abrir desde un enlace una sola vez, «atrás» que sí se va al fondo,
// direcciones con punto y lo que la app no lleva dentro.
import { chromium, devices } from '/opt/node22/lib/node_modules/playwright/index.mjs'
import { createHash, webcrypto } from 'node:crypto'
import { execFileSync } from 'node:child_process'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'

const BASE = process.env.PD_BASE || 'http://localhost:8892'
const RAIZ = process.env.PD_RAIZ || '/home/user/pingu'
let fails = 0
const check = (l, ok, extra = '') => {
  if (!ok) fails++
  console.log(`${ok ? '  ok ' : '  FALLA '} ${l}${extra ? ' — ' + String(extra).slice(0, 400) : ''}`)
}
const act = await import(`${RAIZ}/js/app-actualizar.js`)
const app = await import(`${RAIZ}/js/app-nativa.js`)
const { FUERA } = await import(`${RAIZ}/app-nativa/empaquetar.mjs`)
const { rutasDeNetlify, resolverRuta } = await import(`${RAIZ}/herramientas/rutas-netlify.mjs`)

console.log('— Las direcciones')
const rutas = rutasDeNetlify(fs.readFileSync(`${RAIZ}/netlify.toml`, 'utf8'))
const existe = (p) => !/^\/(descargas|admin)\//.test(p) && fs.existsSync(path.join(RAIZ, p))
check('un nombre con punto no es un fichero (/usuario/ana.garcia)', resolverRuta('/usuario/ana.garcia', rutas, existe) === '/usuario.html')
check('lo que no va dentro (PDF, RSS) sale a la red', resolverRuta('/descargas/pokedoc-para-tiendas.pdf', rutas, existe)?.red && resolverRuta('/rss.xml', rutas, existe)?.red)
check('un fichero que va dentro, de dentro', resolverRuta('/js/app.js', rutas, existe) === '/js/app.js')
check('/admin, PDF y zip se abren en el navegador; una pantalla no', app.vaEnElNavegador('/admin/index.html') && app.vaEnElNavegador('/a/b.pdf') && !app.vaEnElNavegador('/administradores') && !app.vaEnElNavegador('/carta/x'))
check('lo que no va dentro es la misma lista al empaquetar y al bajar', JSON.stringify(FUERA.map((x) => '/' + x + (/\.\w+$/.test(x) ? '' : '/'))) === JSON.stringify(act.NO_VA_DENTRO), JSON.stringify([FUERA, act.NO_VA_DENTRO]))

console.log('— Android: qué versión bajada se sirve (Capa.java con Java a secas) y las direcciones')
{
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'pd-capa-'))
  const jd = `${RAIZ}/app-nativa/android/app/src/main/java/es/pokedoc/app`
  for (const f of ['Capa', 'RutasTabla']) fs.writeFileSync(path.join(dir, `${f}.java`), fs.readFileSync(`${jd}/${f}.java`, 'utf8').replace(/^package [^;]+;/m, ''))
  const lista = rutas.map((r) => `new String[]{${JSON.stringify(r.de)}, ${r.red ? 'null' : JSON.stringify(r.a)}}`).join(',')
  const casos = ['/usuario/ana.garcia', '/rss.xml', '/js/app.js', '/foro', '/no-existe', '/no-existe.png', '/sprite/25']
  fs.writeFileSync(path.join(dir, 'P.java'), `import java.io.*;import java.util.*;public class P{
    static File d; static void w(String n,String t)throws Exception{File f=new File(d,n);f.getParentFile().mkdirs();try(FileWriter x=new FileWriter(f)){x.write(t);}}
    static String e(String app,boolean a){File c=new Capa(d,app).elegir(a);return c==null?"DENTRO":c.getName();}
    public static void main(String[] a)throws Exception{ d=new File(a[0]); String v="aaaaaaaaaaaa";
      System.out.println("nada "+e("app1",true));
      w("actual.txt",v);w(v+"/base.txt","app1");
      System.out.println("buenabase "+e("app1",false));
      System.out.println("arranques "+e("app1",true)+" "+e("app1",true)+" "+e("app1",true)+" "+e("app1",true)+" mala="+new File(d,"mala.txt").isFile()+" actual="+new File(d,"actual.txt").isFile());
      w("actual.txt",v);w("buena.txt",v);
      System.out.println("buena "+e("app1",true)+" "+e("app1",true)+" "+e("app1",true)+" "+e("app1",true)+" "+e("app1",true));
      System.out.println("otraapp "+e("app2",true)+" actual="+new File(d,"actual.txt").isFile());
      w("actual.txt","../../x");System.out.println("rara "+e("app1",true));
      RutasTabla t=new RutasTabla(Arrays.asList(new String[][]{${lista}}), p->!p.startsWith("/descargas")&&new File(a[1],p).isFile());
      for(String p:new String[]{${casos.map((c) => JSON.stringify(c)).join(',')}}) System.out.println("ruta "+p+" "+t.resolver(p)); } }`)
  try {
    execFileSync('javac', ['-d', dir, ...['Capa', 'RutasTabla', 'P'].map((f) => path.join(dir, `${f}.java`))], { stdio: 'pipe' })
    const s = execFileSync('java', ['-cp', dir, 'P', path.join(dir, 'pd-web'), RAIZ], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] })
    const l = Object.fromEntries(s.trim().split('\n').filter((x) => !x.startsWith('ruta')).map((x) => [x.split(' ')[0], x.slice(x.indexOf(' ') + 1)]))
    const v = 'aaaaaaaaaaaa'
    check('sin nada bajado, lo de dentro', l.nada === 'DENTRO', l.nada)
    check('una bajada para esta app, esa', l.buenabase === v, l.buenabase)
    check('tres arranques sin llegar a «buena»: al cuarto, lo de dentro y queda descartada', l.arranques === `${v} ${v} ${v} DENTRO mala=true actual=false`, l.arranques)
    check('una que ya arrancó no cuenta intentos', l.buena === Array(5).fill(v).join(' '), l.buena)
    check('con una app más nueva instalada, no se sirve la bajada para la de antes', l.otraapp === 'DENTRO actual=false', l.otraapp)
    check('una versión con rutas raras no entra', l.rara === 'DENTRO', l.rara)
    const mal = s.trim().split('\n').filter((x) => x.startsWith('ruta')).filter((x) => { const [, p, d] = x.split(' '); const js = resolverRuta(p, rutas, (q) => !q.startsWith('/descargas') && fs.existsSync(path.join(RAIZ, q)) && fs.statSync(path.join(RAIZ, q)).isFile()); return (js?.red ? 'null' : js) !== d })
    check('las direcciones, igual en Java que en JS', mal.length === 0, mal.join(' | '))
  } catch (e) { check('Java compila y corre', false, String(e.stderr || e)) }
  fs.rmSync(dir, { recursive: true, force: true })
}

console.log('— La descarga (fingida, con su disco)')
const h12 = (t) => createHash('sha1').update(t).digest('hex').slice(0, 12)
function mundo({ antes = {}, despues, base = null, disco = {}, falla = () => null, versiones = null }) {
  const hu = (fich) => { const f = {}, p = {}; for (const [k, t] of Object.entries(fich)) (/\.(html|json)$/.test(k) ? p : f)[k] = h12(t); return { f, p, va: h12(JSON.stringify({ f, p })) } }
  const B = { ...hu(antes), t: base?.t ?? 100 }
  const N = { ...hu(despues), t: base?.tn ?? 200 }
  const m = { disco, N, B, bajadas: [], servida: base?.servida || B }
  let miradas = 0
  m.win = {
    atob: (s) => Buffer.from(s, 'base64').toString('latin1'), crypto: webcrypto,
    fetch: async (u) => ({ json: async () => (u.startsWith('/huellas-base') ? B : m.servida) }),
    Capacitor: { Plugins: {
      CapacitorHttp: { get: async ({ url }) => ({ data: url.includes('huellas-app') ? (versiones ? versiones[Math.min(miradas++, versiones.length - 1)] : N.va) : JSON.stringify(N) }) },
      Filesystem: {
        readFile: async ({ path: p, encoding }) => { if (!(p in disco)) throw new Error('no'); return { data: encoding ? disco[p] : Buffer.from(disco[p]).toString('base64') } },
        writeFile: async ({ path: p, data }) => { disco[p] = data },
        stat: async ({ path: p }) => { if (!(p in disco)) throw new Error('no'); return {} },
        mkdir: async () => {}, deleteFile: async ({ path: p }) => { delete disco[p] },
        copy: async ({ from, to }) => { if (!(from in disco)) throw new Error('no'); disco[to] = disco[from] },
        rename: async ({ from, to }) => { disco[to] = disco[from]; delete disco[from] },
        readdir: async () => ({ files: [...new Set(Object.keys(disco).map((k) => k.split('/')[1]))].map((name) => ({ name })) }),
        rmdir: async ({ path: p }) => { for (const k of Object.keys(disco)) if (k.startsWith(p + '/')) delete disco[k] },
        downloadFile: async ({ url, path: p }) => { const r = url.replace('https://pokedoc.es', ''); const f = falla(r, m); if (f instanceof Error) throw f; m.bajadas.push(r); disco[p] = f ?? despues[r] },
      },
    } },
  }
  return m
}
const HTML = (x) => `<html>${x}</html>`
{
  const antes = { '/js/a.js': 'a1', '/js/b.js': 'b1', '/index.html': HTML(1) }
  const despues = { '/js/a.js': 'a1', '/js/b.js': 'b2', '/js/c.js': 'c1', '/js/d.js': 'd1', '/js/e.js': 'e1', '/index.html': HTML(2) }
  // Se corta a mitad (el cambio de página): la siguiente sigue por donde iba.
  let n = 0
  const m = mundo({ antes, despues, falla: () => (++n > 2 ? new Error('cortada') : null) })
  const r1 = await act.buscarActualizacion({ win: m.win, ahoraMs: 1 })
  check('cortada a mitad: no se da por buena', !r1.hecho && r1.error && !('pd-web/actual.txt' in m.disco), JSON.stringify(r1))
  const primeras = m.bajadas.length
  n = -100
  const r2 = await act.buscarActualizacion({ win: m.win, ahoraMs: 2 })
  check('la siguiente vez sigue por los que faltan', r2.hecho && r2.estaban === primeras && m.bajadas.length === 5 && primeras === 2, JSON.stringify({ r2, bajadas: m.bajadas }))
  check('queda apuntada con la app sobre la que se bajó', m.disco['pd-web/actual.txt'] === m.N.va && m.disco[`pd-web/${m.N.va}/base.txt`] === m.B.va)
  check('sin restos a medio bajar', !Object.keys(m.disco).some((k) => /\.(js|html)\.\w+$/.test(k)), Object.keys(m.disco).join(' '))
}
{
  const m = mundo({ antes: { '/js/a.js': 'a1' }, despues: { '/js/a.js': 'a2', '/x.html': HTML(1) }, falla: (r) => (r === '/js/a.js' ? '<html>portal de la wifi</html>' : null) })
  const r = await act.buscarActualizacion({ win: m.win })
  check('un js que no cuadra con su huella no entra', !r.hecho && /no cuadra/.test(r.motivo) && !('pd-web/actual.txt' in m.disco), JSON.stringify(r))
}
{
  const m = mundo({ antes: { '/js/a.js': 'a1' }, despues: { '/js/a.js': 'a2' }, base: { t: 500, tn: 200 } })
  const r = await act.buscarActualizacion({ win: m.win })
  check('una app más nueva que lo publicado no baja lo viejo', r.motivo === 'la app es más nueva', JSON.stringify(r))
}
{
  const servida = { f: { '/js/a.js': h12('a2') }, p: {}, va: 'bbbbbbbbbbbb' }
  const disco = { 'pd-web/bbbbbbbbbbbb/js/a.js': 'a2', 'pd-web/cccccccccccc/js/a.js': 'vieja', 'pd-web/actual.txt': 'bbbbbbbbbbbb', 'pd-web/buena.txt': 'bbbbbbbbbbbb' }
  const m = mundo({ antes: { '/js/a.js': 'a1' }, despues: { '/js/a.js': 'a2', '/js/n.js': 'n1' }, base: { servida }, disco })
  const r = await act.buscarActualizacion({ win: m.win })
  check('lo que ya tenía bajado se copia; y la que se está sirviendo NO se borra', r.hecho && r.copiados === 1 && r.bajados === 1 && 'pd-web/bbbbbbbbbbbb/js/a.js' in disco, JSON.stringify(r))
  check('las viejas de verdad, fuera', !('pd-web/cccccccccccc/js/a.js' in disco) && 'pd-web/buena.txt' in disco)
}
{
  const m = mundo({ antes: { '/js/a.js': 'a1' }, despues: { '/js/a.js': 'a2' } })
  m.disco['pd-web/mala.txt'] = m.N.va
  check('la que no arrancó no se vuelve a bajar', (await act.buscarActualizacion({ win: m.win })).motivo === 'no arrancó')
  const m2 = mundo({ antes: { '/js/a.js': 'a1' }, despues: { '/js/a.js': 'a2' } })
  m2.win.Capacitor.Plugins.CapacitorHttp.get = ((g, i = 0) => async (o) => (o.url.includes('huellas-app') && ++i > 1 ? { data: 'ffffffffffff' } : g(o)))(m2.win.Capacitor.Plugins.CapacitorHttp.get)
  check('si se publica otra mientras se baja, no se apunta la vieja', (await act.buscarActualizacion({ win: m2.win })).motivo === 'a medias' && !('pd-web/actual.txt' in m2.disco))
}

console.log('— Abrir desde un enlace')
{
  const caja = {}
  const win = { sessionStorage: { getItem: (k) => caja[k] ?? null, setItem: (k, v) => { caja[k] = v } } }
  const u = 'https://pokedoc.es/foro/x'
  check('en frío llega por dos lados y se atiende una vez', app.hayQueAtender(u, { porAviso: false, win, ahoraMs: 1000 }) && !app.hayQueAtender(u, { porAviso: true, win, ahoraMs: 1500 }))
  check('en las pantallas siguientes, la pregunta ya no lleva a ningún lado', !app.hayQueAtender(u, { porAviso: false, win, ahoraMs: 90000 }))
  check('pero tocar otra vez el mismo enlace sí', app.hayQueAtender(u, { porAviso: true, win, ahoraMs: 90000 }))
}
const browser = await chromium.launch()
const d = devices['Pixel 7']
const ctx = await browser.newContext({ ...d, userAgent: d.userAgent + ' PokeDocApp/1.0', locale: 'es-ES', serviceWorkers: 'block' })
await ctx.addInitScript(() => {
  const oy = {}
  window.__APP__ = { oy, abiertos: [], minimiza: 0, splash: 0, cancelar: false }
  const ok = () => Promise.resolve({})
  window.Capacitor = { isNativePlatform: () => true, getPlatform: () => 'android', Plugins: {
    App: { addListener: (n, f) => { (oy[n] ||= []).push(f); return ok() }, getLaunchUrl: () => Promise.resolve({ url: 'https://pokedoc.es/novedades' }), minimizeApp: () => { window.__APP__.minimiza++; return ok() } },
    Browser: { open: (o) => { window.__APP__.abiertos.push(o.url); return ok() }, close: ok }, SystemBars: { setStyle: ok },
    SplashScreen: { hide: () => { window.__APP__.splash++; return ok() } },
    Filesystem: { writeFile: () => Promise.resolve({ uri: 'x' }), rmdir: ok, readFile: () => Promise.reject(new Error('no')) }, CapacitorHttp: { get: () => Promise.resolve({ data: '' }) },
    Share: { share: () => Promise.reject(new Error('Share canceled')) },
  } }
})
await ctx.route(/\/\.netlify\/functions\//, (r) => r.fulfill({ status: 200, contentType: 'application/json', body: '{}' }))
const page = await ctx.newPage()
await page.goto(`${BASE}/foro.html`, { waitUntil: 'domcontentloaded' })
await page.waitForURL(/novedades/, { timeout: 8000 }).catch(() => {})
check('la app abierta desde un enlace va a su página', /novedades/.test(page.url()), page.url())
check('la pantalla de arranque se quita al pintar, una vez', await page.evaluate(() => sessionStorage.getItem('pd-app-arrancada') === '1'))
await page.goto(`${BASE}/foro.html`, { waitUntil: 'domcontentloaded' })
await page.waitForTimeout(1800)
check('y luego deja moverse: no devuelve al enlace en cada pantalla', /foro/.test(page.url()), page.url())
const r = await page.evaluate(async () => {
  const A = window.__APP__
  const atras = (canGoBack) => A.oy.backButton.forEach((f) => f({ canGoBack }))
  history.pushState({}, '', location.href); history.pushState({}, '', location.href)
  atras(false)
  const min = A.minimiza
  const abrir = (href, mas = {}) => { const a = Object.assign(document.createElement('a'), { href }, mas); if (mas.download) a.setAttribute('download', mas.download); document.body.append(a); a.click() }
  abrir('/descargas/pokedoc-para-tiendas.pdf'); abrir('/admin/'); abrir('https://www.instagram.com/pokedoc_es', { target: '_blank' })
  const w = window.open('https://wa.me/?text=x', '_blank', 'noopener')
  const err = await navigator.share({ text: 'x' }).catch((e) => e.name)
  // Dos hojas abiertas: el atrás cierra la de encima, aunque vaya antes en el HTML.
  document.body.insertAdjacentHTML('beforeend', '<dialog id="d2">encima</dialog><dialog id="d1">debajo</dialog>')
  d1.showModal(); d2.showModal(); atras(true)
  return { min, abiertos: A.abiertos, w, err, d1: d1.open, d2: d2.open }
})
check('«atrás» en la primera pantalla: la app al fondo, aunque el historial tenga cosas por delante', r.min === 1)
check('PDF, /admin y fuera: en el navegador, con la dirección de la web', JSON.stringify(r.abiertos) === JSON.stringify(['https://pokedoc.es/descargas/pokedoc-para-tiendas.pdf', 'https://pokedoc.es/admin/', 'https://www.instagram.com/pokedoc_es', 'https://wa.me/?text=x']), JSON.stringify(r.abiertos))
check('cerrar la hoja de compartir es un AbortError', r.err === 'AbortError', r.err)
check('con dos hojas, atrás cierra la de encima', r.d1 === true && r.d2 === false, JSON.stringify(r))
await browser.close()
console.log(fails ? `\n${fails} FALLAN` : '\nTODO BIEN')
process.exit(fails ? 1 : 0)
