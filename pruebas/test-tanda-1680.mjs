// 1679/1680: lo que la web hace, la app también. Se toca la app de ordenador (WEB = carpeta de `expo export -p web`)
// con una cuenta inventada y se mira lo que manda a la base; nada sale de aquí.
import fs from 'node:fs'
import { spawnSync } from 'node:child_process'
import { sinDefinir } from '../herramientas/app-movil/sin-definir.mjs'
const R = process.env.PD_RAIZ || '/home/user/pingu', A = `${R}/app-movil/src/`, WEB = process.env.WEB
let mal = 0
const ok = (que, si, extra = '') => { console.log(si ? '✅' : '❌', que, si ? '' : String(extra).slice(0, 700)); if (!si) mal++ }
const lee = (f) => fs.readFileSync(A + f, 'utf8')
const S = sinDefinir(); ok('ningún nombre sin importar en toda la app', !S.length, S.join(' · '))
const carta = lee('piezas/DeLaCarta.js') + lee('pantallas/Carta.js') + lee('pantallas/Producto.js')
ok('las banderas llevan a Cardmarket, sin botón de Cardmarket', /enCardmarket\(/.test(carta) && !/(texto|titulo)="(Ver en )?Cardmarket"/.test(carta) && /TCGplayer/.test(carta))
ok('lo que lleva precio o nota va en su línea, sin sumarse a otra', /l\.notas \|\| l\.valor_manual \|\| l\.precio_compra != null/.test(lee('datos/coleccion.js')))
ok('un mensaje del foro con fotos o formato no se corrige aquí: se perderían', /sencillo\(mio\.body_html\)/.test(lee('pantallas/Tema.js')))
ok('las fotos privadas de los mensajes no se guardan en el móvil', /createSignedUrls/.test(lee('datos/adjuntos.js')) && /meta: \{ guardar: false \}/.test(lee('datos/adjuntos.js')))

const en = lee('enlaces.js'); ok('el enlace a un producto sellado lo abre, tengas o no una tienda', en.indexOf("q.get('producto')") > 0 && en.indexOf("q.get('producto')") < en.indexOf('if (tienda) {'))

if (WEB && fs.existsSync(`${WEB}/index.html`)) {
  const N = '__nav.navigate', guia = process.env.GUIA || 'que-coleccionar-en-pokemon-tcg-9-formas-de-hacer-tu-coleccion-82si'
  const r = spawnSync('node', [new URL('../herramientas/app-movil/webcap.mjs', import.meta.url).pathname,
    `copia@@js:${N}('MisCartas')@@3500@@xy:70,330@@3500@@Toca para editarla@@1500@@Gradeada@@700@@Guardar@@1500`,
    `foro@@js:${N}('Tema',{id:'mio-tema'})@@2500@@=Opciones de tu mensaje@@900@@Corregir@@700@@escribe:!!@@=Enviar@@1200`,
    `guia@@js:${N}('Guia',{slug:'${guia}'})@@4500@@baja20000@@1500@@Me sirve@@900@@comentarios@@1200@@xy:120,740@@escribe:Gracias@@=Publicar@@1200`,
    `carta@@js:${N}('Conversacion',{id:'c1'})@@2500@@=Mandar una foto o una carta@@800@@Una carta@@2500@@xy:180,300@@1500`,
    `oferta@@js:${N}('Conversacion',{id:'c1'})@@3000@@Aceptar@@1200`,
  ], { encoding: 'utf8', env: { ...process.env, APUNTA: '1' }, timeout: 115000 })
  const L = r.stdout.split('\n').filter((x) => x.startsWith('MANDA ')).map((x) => { const [, n, m, t, ...c] = x.split(' '); let cuerpo = c.join(' '); try { cuerpo = JSON.parse(cuerpo) } catch {} return { n, m, t, c: Array.isArray(cuerpo) ? cuerpo[0] : cuerpo } })
  if (process.env.VER) console.log(r.stdout.slice(0, 5000), r.stderr.slice(0, 800))
  const hay = (n, m, t) => L.filter((x) => x.n === n && x.m === m && x.t === t)
  const c = hay('copia', 'PATCH', 'user_collection')[0]?.c; ok('una copia pasa a gradeada, con su casa y su nota', /^[A-Z]+ \d/.test(c?.gradeo || ''), JSON.stringify(L.filter((x) => x.n === 'copia')))
  const f = hay('foro', 'PATCH', 'forum_posts')[0]?.c; ok('corregir tu mensaje manda el texto escapado, con sus saltos', /&amp;/.test(f?.body_html) && /<br>/.test(f?.body_html) && /!!/.test(f?.body_html), JSON.stringify(f))
  ok('«Me sirve» y un comentario', hay('guia', 'POST', 'guide_helpful').length === 1 && hay('guia', 'POST', 'guide_comments')[0]?.c.body === 'Gracias', JSON.stringify(L.filter((x) => x.n === 'guia')))
  const k = hay('carta', 'POST', 'private_messages')[0]?.c; ok('mandar una carta: con su idioma, su estado y su precio', k?.adjuntos?.[0]?.tipo === 'carta' && k.adjuntos[0].card_id && k.adjuntos[0].idioma && k.adjuntos[0].estado, JSON.stringify(k))
  const o = hay('oferta', 'POST', 'rpc/tienda_oferta_responder')[0]?.c; ok('aceptar la oferta de la tienda desde el hilo', o?.p_accion === 'aceptar' && o.p_oferta === 'of1', JSON.stringify(L.filter((x) => x.n === 'oferta')))
  ok('sin errores', !/no está|is not defined|is not a function/.test(r.stdout), r.stdout.split('\n').filter((x) => /!!|no está|is not/.test(x)).join(' ').slice(0, 600))
} else console.log('·  sin WEB: la parte de tocar no se prueba')
console.log(mal ? `FALLAN ${mal}` : 'TODO BIEN'); process.exit(mal ? 1 : 0)
