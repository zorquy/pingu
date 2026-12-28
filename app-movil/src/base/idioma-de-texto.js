// EN QUÉ IDIOMA ESTÁ UNA CARTA, por todo lo que se lee en ella (los ataques, las reglas) y no por
// cuatro palabras de la franja. Los lectores se comen espacios y tildes: por eso se buscan
// también dentro de una palabra larga y con una letra cambiada.
const V = {
  es: 'debilidad resistencia retirada evoluciona habilidad basico fase entrenador objeto partidario estadio energia lanza moneda cara sale dano daño ataque turno rival busca baraja cartas carta descarta puedes ponla ponlas unela unidas este tu tus los las del una con por hace mas cada durante jugar mano banca activo roba barajalas mostrar cualquier contadores proximo solo pokemon poder cuerpo puntos',
  en: 'weakness resistance retreat evolves ability basic stage trainer item supporter stadium energy flip coin heads tails damage attack turn opponent opponents search deck cards card discard may put attach attached this your you the and from with does each during play hand bench active draw shuffle reveal any counters next only power body points when into if put of to',
  fr: 'faiblesse resistance retraite evolution talent base niveau dresseur objet supporter stade energie lancez piece face degats attaque tour adversaire cherchez deck cartes carte defaussez pouvez placez attachez attachee ce votre vos les des une avec par inflige chaque pendant jouer main banc actif piochez melangez montrez marqueurs prochain seulement pouvoir vous est',
  de: 'schwache resistenz ruckzug entwickelt fahigkeit basis phase trainer item unterstutzung stadion energie wirf munze kopf schaden angriff zug gegner gegners durchsuche deck karten karte lege kannst dieses dein deine deinem deiner und aus mit fugt jedes wahrend spielen hand bank aktiven ziehe mische zeige marken nachsten nur kraft der die das den ein auf wenn du nicht',
  it: 'debolezza resistenza ritirata evolve abilita base fase allenatore strumento aiuto stadio energia lancia moneta testa danni attacco turno avversario cerca mazzo carte carta scarta puoi metti assegna assegnata questo tuo tue gli del una con infligge ogni durante giocare mano panchina attivo pesca rimischia mostra segnalini prossimo solo potere della nel il di se',
  pt: 'fraqueza resistencia recuo evolui habilidade basico estagio treinador item apoiador estadio energia jogue moeda cara dano ataque turno oponente procure baralho cartas carta descarte pode coloque ligue ligada este seu seus uma com causa cada durante jogar mao banco ativo compre embaralhe mostre contadores proximo somente poder voce do da ao nao',
}
const plano = (s) => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase()
const DE = new Map(); for (const [l, t] of Object.entries(V)) for (const w of new Set(plano(t).split(' '))) (DE.get(w) || DE.set(w, []).get(w)).push(l)
// Las que bastan solas para reconocer un idioma aunque vayan pegadas a otra.
const LARGAS = [...DE.keys()].filter((w) => w.length >= 6)
const una = (a, b) => { if (Math.abs(a.length - b.length) > 1) return false; let i = 0; while (i < a.length && a[i] === b[i]) i++; let j = 0; while (j < Math.min(a.length, b.length) - i && a.at(-1 - j) === b.at(-1 - j)) j++; return Math.max(a.length, b.length) - i - j <= 1 }
export function idiomaDeTexto(lineas) {
  const P = Object.fromEntries(Object.keys(V).map((l) => [l, 0])); const t = lineas.map((l) => l.texto).join(' ')
  const kana = (t.match(/[\u3040-\u30ff]/g) || []).length
  if (kana >= 4) P.ja = kana
  // Chino: caracteres chinos y ni un kana (un texto japonés de verdad no pasa de dos renglones sin alguno). Coreano: hangul.
  // El catálogo no tiene esas cartas, pero su edición es la asiática: el mismo dibujo y casi siempre el número de la japonesa.
  const han = (t.match(/[\u4e00-\u9fff]/g) || []).length, hangul = (t.match(/[\uac00-\ud7af]/g) || []).length
  if (han >= 8 && kana * 12 < han) P.zh = han / 2
  if (hangul >= 4) P.ko = hangul
  const T = plano(t).match(/[a-z]{2,}/g) || []
  for (const w of T) {
    let L = DE.get(w), k = w.length >= 6 ? 2 : w.length >= 4 ? 1 : 0.5
    if (!L && w.length >= 6) { const x = LARGAS.find((y) => una(w, y)); if (x) { L = DE.get(x); k = 1.5 } }
    if (L) { for (const l of L) P[l] += k / L.length ** 1.5; continue }
    if (w.length >= 10) for (const y of LARGAS) if (w.includes(y)) for (const l of DE.get(y)) P[l] += 1 / DE.get(y).length ** 1.5
  }
  // Las letras propias de cada uno.
  for (const [re, l, k] of [[/ñ|¿|¡/gi, 'es', 2], [/ß|ä|ü|ö/gi, 'de', 1], [/ç|ê|à|œ/gi, 'fr', 0.6], [/ã|õ/gi, 'pt', 1.5]]) P[l] += (t.match(re) || []).length * k
  return P
}
// Sumar otra lectura. La misma carta se lee varias veces: no vale el triple por leerla tres veces,
// así que de cada idioma cuenta su mejor lectura y un poco de las demás. El código impreso en las
// modernas («OBF ES») lo dice sin dudas.
export function sumarIdioma(P, Q, leido) {
  for (const l of Object.keys(Q)) { const a = P[l] || 0, b = Q[l] || 0; P[l] = Math.max(a, b) + 0.35 * Math.min(a, b) }
  if (leido?.codigo && leido.idioma && leido.idioma !== 'ja') P[leido.idioma] = (P[leido.idioma] || 0) + 4
}
