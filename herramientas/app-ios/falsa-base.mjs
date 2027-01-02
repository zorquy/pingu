// La base para mirar la app de iPhone en el simulador: lo privado, inventado (datos.mjs); lo público, de la base
// real, leído como un visitante. Nada que escriba sale de aquí.
import http from 'node:http'
import fs from 'node:fs'
import * as DE_PERSONA from './datos.mjs'
import * as DE_TIENDA from '../app-movil/tienda-datos.mjs'
let { PRIVADO, SESION, RPC } = DE_PERSONA
const REAL = 'https://zqamujmfavwrsqlgbead.supabase.co'
// La app de prueba lleva la clave «x» (preparar.mjs): a la de verdad se le pide con la pública, la que va en la app. Con
// la «x» contestaba 401 y todo lo público salía «No ha llegado».
const CLAVE = /sb_publishable_[\w-]+/.exec(fs.readFileSync(new URL('./preparar.mjs', import.meta.url), 'utf8'))[0]
let ruta = ''
const CUBO = new Map(), ALBUM = {}
http.createServer(async (q, r) => {
  const u = new URL(q.url, REAL), trozos = []; for await (const t of q) trozos.push(t)
  const cuerpo = Buffer.concat(trozos), lee = /^(GET|HEAD)$/.test(q.method)
  const json = (x, cab = {}, c = 200) => { r.writeHead(c, { 'content-type': 'application/json', ...cab }); r.end(JSON.stringify(x)) }
  try {
    if (u.pathname === '/abre') { ruta = u.searchParams.get('r'); return json({}) }
    if (u.pathname === '/anota') { console.log('REG>', u.searchParams.get('t')); return json({}) }
    if (u.pathname === '/ruta') { const x = ruta; ruta = ''; r.writeHead(200, { 'content-type': 'text/plain' }); return r.end(x) }
    // /modo?m=tienda: la misma cuenta pasa a ser una tienda (1677).
    if (u.pathname === '/modo') { ({ PRIVADO, SESION, RPC } = u.searchParams.get('m') === 'tienda' ? DE_TIENDA : DE_PERSONA); return json({}) }
    if (u.pathname.startsWith('/cartas/')) { const f = '/tmp/cartas/' + u.pathname.slice(8).replace(/[^\w.-]/g, ''); r.writeHead(200, { 'content-type': 'image/jpeg' }); return r.end(fs.readFileSync(f)) }
    if (u.pathname.startsWith('/auth')) return json(u.pathname.includes('token') ? SESION : SESION.user)
    // Las fotos que se suben (1766): en memoria, para verlas puestas.
    if (u.pathname.startsWith('/storage/v1/object/')) {
      const f = decodeURIComponent(u.pathname.slice(19)).replace(/^(public|sign|authenticated)\//, '')
      if (f.startsWith('list/')) return json([...CUBO.keys()].filter((k) => k.startsWith(f.slice(5) + '/')).map((k) => ({ name: k.split('/').at(-1), id: k, created_at: new Date().toISOString(), metadata: {} })))
      if (lee) { const x = CUBO.get(f); if (!x) return json({ message: 'no está' }, {}, 404); r.writeHead(200, { 'content-type': 'image/jpeg' }); return r.end(x) }
      console.log('REG> CUBO', q.method, f.replace(/[0-9a-f-]{36}/g, '…'), cuerpo.length, q.headers['content-type'])
      if (q.method === 'DELETE') return json([])
      const ini = cuerpo.indexOf(Buffer.from([0xff, 0xd8, 0xff])); CUBO.set(f, ini > 0 ? cuerpo.subarray(ini) : cuerpo); return json({ Key: f, Id: 'x' })
    }
    // Lo que se guarda de un álbum se queda, para ver la imagen en su página.
    const tabla = u.pathname.split('/rest/v1/')[1] || ''
    if (tabla === 'user_albums' && q.method === 'PATCH') { const c = JSON.parse(cuerpo.toString() || '{}'); Object.assign(ALBUM, c); console.log('REG> ALBUM', JSON.stringify(c).replace(/[0-9a-f-]{36}/g, '…').slice(0, 300)) }
    if (tabla === 'user_albums' && PRIVADO.user_albums) { const uno = /pgrst\.object/.test(q.headers.accept || ''), L = PRIVADO.user_albums(u, { method: () => 'GET', headers: () => q.headers, postData: () => '' }).map((x) => ({ fondos: {}, paginas: 3, ...x, ...(x.id === 'a1' ? { cartas: (x.cartas || []).slice(0, 4), ...ALBUM } : {}) })); return json(uno ? L[0] ?? null : L, { 'content-range': `0-${L.length}/${L.length}` }) }
    if (tabla.startsWith('rpc/')) { const f = RPC[tabla.slice(4)]; if (f) return json(f(JSON.parse(cuerpo.toString() || '{}'))) }
    else if (tabla && PRIVADO[tabla]) {
      const uno = /pgrst\.object/.test(q.headers.accept || ''), pet = { method: () => q.method, headers: () => q.headers, postData: () => cuerpo.toString() }
      const L = PRIVADO[tabla](u, pet)
      if (L) { if (!lee) return json(uno ? { id: 'nuevo' } : [], {}, 201); return json(uno ? L[0] ?? null : L, { 'content-range': `0-${L.length}/${L.length}` }) }
    }
    if (!lee && !tabla.startsWith('rpc/')) return json([], {}, 201)
    const cab = Object.fromEntries(['apikey', 'accept', 'content-type', 'prefer', 'range', 'range-unit', 'accept-profile'].filter((k) => q.headers[k]).map((k) => [k, q.headers[k]]))
    cab.apikey = CLAVE
    const x = await fetch(REAL + q.url, { method: q.method, headers: cab, body: lee ? undefined : cuerpo })
    const h = {}; for (const k of ['content-type', 'content-range']) if (x.headers.get(k)) h[k] = x.headers.get(k)
    r.writeHead(x.status, h); r.end(Buffer.from(await x.arrayBuffer()))
  } catch (e) { console.log('!!', q.method, q.url.slice(0, 160), e.message); json({ message: String(e.message) }, {}, 500) }
}).listen(8899, '127.0.0.1', () => console.log('falsa base en 8899'))
