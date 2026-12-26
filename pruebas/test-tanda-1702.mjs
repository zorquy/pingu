// 1702: entrar con Google desde la app pasa por pokedoc.es, y si la web no contesta va directo.
import { readFileSync } from 'node:fs'
const R = process.env.PD_RAIZ || '/home/user/pingu', S = readFileSync(`${R}/app-movil/src/base/sesion.js`, 'utf8')
let fails = 0; const check = (q, ok) => { console.log(ok ? '✅' : '❌ FALLA', q); if (!ok) fails++ }
const f = S.match(/export async function porNuestraPuerta[\s\S]+?\n\}/)[0].replace('export ', '')
const con = (fetch) => new Function('fetch', 'WEB', `${f}; return porNuestraPuerta`)(fetch, 'https://pokedoc.es')
const U = 'https://x.supabase.co/auth/v1/authorize?provider=google&redirect_to=es.pokedoc.app%3A%2F%2Fauth&code_challenge=a-b_c&code_challenge_method=s256&prompt=select_account'
check('con la web viva, por pokedoc.es y con la consulta entera', await con(async () => ({ ok: true }))(U) === 'https://pokedoc.es/entrar-google' + U.slice(U.indexOf('?')))
check('sin la web, directo', await con(async () => { throw new Error('x') })(U) === U && await con(async () => ({ ok: false }))(U) === U)
check('si tarda, directo', await con(() => new Promise(() => {}))(U) === U)
const T = readFileSync(`${R}/netlify.toml`, 'utf8')
check('la redirección existe y va a Supabase', /from = "\/entrar-google"\s+to = "https:\/\/zqamujmfavwrsqlgbead\.supabase\.co\/auth\/v1\/authorize"\s+status = 302/.test(T))
check('la app la usa', /openAuthSessionAsync\(await porNuestraPuerta\(data\.url\), VUELTA\)/.test(S))
console.log(fails ? `\n❌ ${fails} FALLAN` : '\n✅ TODO BIEN'); process.exit(fails ? 1 : 0)
