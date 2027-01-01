// La PINTURA de un correo: la plantilla, los textos de cada tipo y el
// enlace seguro. Sin red, sin proveedores y sin nada de Node — solo
// cadenas.
//
// Vive en `js/` y no en `netlify/lib/` desde la tanda 350, por lo mismo
// que `carta-nucleo.js`: /admin enseña una VISTA PREVIA de cada correo
// que mandamos, y para eso el navegador tiene que poder pintar
// exactamente lo que pinta el servidor. Dos copias de una plantilla se
// separan, y la del correo no la ve nadie hasta que sale mal en la
// bandeja de alguien.
//
// `netlify/lib/email.mjs` lo reexporta, así que la función de envío
// sigue pidiéndoselo a donde siempre.

export function escapeHtml(texto) {
  return String(texto ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;')
}

// Un asunto de correo es una CABECERA. Un salto de línea dentro de una
// cabecera permite colar otras (Bcc:, Reply-To:...). El texto viene ya
// limpio de la base, pero esto es la segunda cerradura: si algún día
// alguien encola desde otro sitio, aquí no pasa.
export function sanitizeHeader(texto, maxLargo = 200) {
  // Se filtra por punto de código en vez de con un rango en la expresión
  // regular: un rango de caracteres de control escrito literalmente es
  // ilegible y fácil de romper sin darse cuenta al editar el fichero.
  const limpio = Array.from(String(texto ?? ''))
    .map((c) => (c.codePointAt(0) < 32 || c.codePointAt(0) === 127 ? ' ' : c))
    .join('')
  return limpio.replace(/\s+/g, ' ').trim().slice(0, maxLargo)
}

// El enlace que se guarda en la cola es del propio sitio. Se comprueba
// que lo siga siendo antes de convertirlo en URL: sin esto, un
// `//evil.example` o un `javascript:` acabarían en un correo firmado con
// tu dominio, que es phishing con tu propia reputación.
export function safePath(link) {
  const s = String(link ?? '')
  if (!s.startsWith('/')) return null
  if (s.startsWith('//')) return null
  if (Array.from(s).some((c) => c.codePointAt(0) < 32 || c.codePointAt(0) === 127)) return null
  if (/\s/.test(s)) return null
  return s
}

// El enlace del correo, ya absoluto — o null si no se puede usar.
//
// ── El fallo que arregla (tanda 249) ──
//
// Aquí solo se aceptaban RUTAS («/tema/12»), y quien encola los avisos de
// torneo —el barredor— guarda URLs ENTERAS, porque la misma cadena le
// sirve para el push, que las necesita así. safePath decía que no, y el
// `?:` de debajo se caía a `base`: TODOS los correos de torneo llevaban
// a la portada de pokedoc.es. Ocho tipos de aviso, meses, y el correo
// parecía correcto — el botón estaba, solo que iba a otro sitio.
//
// Ahora se aceptan las dos formas, y una URL absoluta SOLO si es de
// nuestro propio dominio: una de fuera es exactamente lo que safePath
// existe para frenar.
//
// Y cuando el enlace no vale, se devuelve null y el correo sale SIN
// botón. Mandar a la portada era peor que no mandar a ningún sitio: se
// leía como si funcionara.
export function absoluteUrl(siteUrl, path) {
  const base = String(siteUrl || '').replace(/\/+$/, '')
  const s = String(path ?? '').trim()
  if (!s) return null

  const ruta = safePath(s)
  if (ruta) return base ? `${base}${ruta}` : null

  // ¿Una URL absoluta nuestra?
  if (!base) return null
  try {
    const suya = new URL(s)
    if (suya.protocol !== 'http:' && suya.protocol !== 'https:') return null
    if (suya.origin !== new URL(base).origin) return null
    return suya.href
  } catch {
    return null
  }
}

// ────────────────────────────────────────────────────────────
// Qué dice cada tipo de correo
// ────────────────────────────────────────────────────────────
//
// Hasta la tanda 249 todos los correos acababan igual: un botón que
// ponía «Verlo en PokeDoc» y un pie que decía «alguien se ha dirigido a
// ti». En un aviso de que empieza tu ronda no se ha dirigido a ti nadie,
// y «verlo» no dice qué vas a ver.
//
// Cada tipo trae ahora su verbo y su motivo. El motivo importa más de lo
// que parece: un correo que explica POR QUÉ te ha llegado se denuncia
// como spam mucho menos que uno que no lo explica.
//
// Las claves son las mismas de EMAIL_TYPES (js/notifications.js) y de
// baja-correo.mjs. Un tipo que falte aquí no rompe nada — cae al
// genérico de abajo — pero sale más soso de lo que podría.
export const TEXTOS_POR_TIPO = {
  private_message: { cta: 'Leer el mensaje', pie: 'Recibes este correo porque alguien te ha escrito por privado en PokeDoc.' },
  comment_reply: { cta: 'Ver la respuesta', pie: 'Recibes este correo porque han respondido a un comentario tuyo.' },
  forum_reply: { cta: 'Leer el tema', pie: 'Recibes este correo porque sigues este tema del foro.' },
  forum_mention: { cta: 'Ver la mención', pie: 'Recibes este correo porque te han mencionado en el foro.' },
  new_follower: { cta: 'Ver su perfil', pie: 'Recibes este correo porque alguien ha empezado a seguirte.' },
  guide_submitted: { cta: 'Revisar la guía', pie: 'Recibes este correo porque eres del equipo de PokeDoc.' },
  collab_application: { cta: 'Ver la solicitud', pie: 'Recibes este correo porque eres del equipo de PokeDoc.' },
  guide_approved: { cta: 'Ver tu guía publicada', pie: 'Recibes este correo porque escribiste esta guía.' },
  guide_rejected: { cta: 'Abrir la guía en el editor', pie: 'Recibes este correo porque escribiste esta guía.' },

  // El resumen tiene plantilla propia, pero su verbo y su motivo salen
  // de aquí como los demás: escritos en dos sitios se separan, y /admin
  // enseñaría un botón que el correo no tiene (tanda 350).
  weekly_digest: { cta: 'Ver el foro', pie: 'Recibes este correo una vez por semana porque tienes activado el resumen semanal en tu perfil.' },

  // Torneos. El verbo cambia bastante entre unos y otros y eso es la
  // gracia: «ir a tu mesa» cuando estás jugando no es lo mismo que «ver
  // el torneo» cuando aún falta.
  torneo_apertura: { cta: 'Ver el torneo', pie: 'Recibes este correo porque avisamos de los torneos nuevos de PokeDoc.' },
  torneo_recordatorio: { cta: 'Ir al torneo', pie: 'Recibes este correo porque estás inscrito en este torneo.' },
  torneo_cancelado: { cta: 'Ver los torneos', pie: 'Recibes este correo porque estabas inscrito en este torneo.' },
  torneo_plaza: { cta: 'Confirmar tu plaza', pie: 'Recibes este correo porque estabas en la lista de espera de este torneo.' },
  torneo_ronda: { cta: 'Ir a tu mesa', pie: 'Recibes este correo porque estás jugando este torneo.' },
  torneo_partida: { cta: 'Ir a tu mesa', pie: 'Recibes este correo porque estás jugando este torneo.' },
  torneo_final: { cta: 'Ver la clasificación', pie: 'Recibes este correo porque has jugado este torneo.' },
  torneo_juez: { cta: 'Atender la llamada', pie: 'Recibes este correo porque eres juez u organizador de este torneo.' },
  torneo_aviso: { cta: 'Ver el torneo', pie: 'Recibes este correo porque estás inscrito en este torneo.' },
  torneo_jornada: { cta: 'Ver la liga', pie: 'Recibes este correo porque estás inscrito en esta liga.' },

  // El ciclo (1491–1493): bienvenida, su recordatorio, la vuelta y el mes.
  bienvenida: { cta: 'Jugar el reto de hoy', pie: 'Recibes este correo porque acabas de crear tu cuenta en PokeDoc.' },
  bienvenida_racha: { cta: 'Jugar el reto de hoy', pie: 'Recibes este correo porque creaste tu cuenta hace unos días. Solo te lo mandamos una vez.' },
  vuelve: { cta: 'Volver a PokeDoc', pie: 'Recibes este correo porque llevas unas semanas sin entrar. Como mucho, uno cada dos meses.' },
  tu_mes: { cta: 'Ver mi colección', pie: 'Recibes este correo una vez al mes porque tienes tu colección en PokeDoc.' },
  // Tu año (1522): una vez, el 15 de diciembre (lo encola la base con pg_cron).
  tu_anio: { cta: 'Ver mi 2026', pie: 'Recibes este correo una vez al año porque has apuntado cartas en PokeDoc este año.' },

  // Tiendas (1067): van a un email sin cuenta, desde tienda-decidir.
  tienda_aceptada: { cta: 'Crear la cuenta de la tienda', pie: 'Recibes este correo porque pediste acceso para tu tienda en PokeDoc.' },
  tienda_rechazada: { cta: 'Ir a PokeDoc', pie: 'Recibes este correo porque pediste acceso para tu tienda en PokeDoc.' },
  // 1602: el equipo quita un post de un creador (quitar_post_de_creador).
  album_foto_quitada: { cta: 'Ver las normas', pie: 'Recibes este correo porque el equipo ha quitado una imagen de un álbum tuyo.' },
  creador_post_quitado: { cta: 'Ver qué cuenta', pie: 'Recibes este correo porque el equipo ha quitado un post de tu perfil de creador.' },
}

// ── De qué va este correo, de un vistazo (tanda 350) ──
//
// Todos los correos se leían igual: cabecera azul, título, cita, botón.
// En una bandeja con veinte cosas eso es un bloque gris más. La etiqueta
// dice en una palabra de qué va —Foro, Torneo, Guía— antes de leer el
// asunto, y el color la separa del resto.
//
// Sin imágenes, que los clientes de correo las bloquean: es una celda
// con fondo y texto, que se ve en todos.
export const FAMILIAS = {
  foro: { etiqueta: 'Foro', color: '#1e5175', fondo: '#e7eff5' },
  social: { etiqueta: 'Comunidad', color: '#5b21b6', fondo: '#ede9fe' },
  guias: { etiqueta: 'Guías', color: '#166534', fondo: '#dcfce7' },
  torneos: { etiqueta: 'Torneo', color: '#9a3412', fondo: '#ffedd5' },
  resumen: { etiqueta: 'Resumen semanal', color: '#1e5175', fondo: '#e7eff5' },
  tiendas: { etiqueta: 'Tiendas', color: '#0e7490', fondo: '#e0f2f6' },
}

export const FAMILIA_POR_TIPO = {
  private_message: 'social',
  comment_reply: 'guias',
  forum_reply: 'foro',
  forum_mention: 'foro',
  new_follower: 'social',
  guide_submitted: 'guias',
  collab_application: 'social',
  guide_approved: 'guias',
  guide_rejected: 'guias',
  weekly_digest: 'resumen',
  bienvenida: 'resumen',
  bienvenida_racha: 'resumen',
  vuelve: 'resumen',
  tu_mes: 'resumen',
  tu_anio: 'resumen',
  torneo_apertura: 'torneos',
  torneo_recordatorio: 'torneos',
  torneo_cancelado: 'torneos',
  torneo_plaza: 'torneos',
  torneo_ronda: 'torneos',
  torneo_partida: 'torneos',
  torneo_final: 'torneos',
  torneo_juez: 'torneos',
  torneo_aviso: 'torneos',
  torneo_jornada: 'torneos',
  tienda_aceptada: 'tiendas',
  tienda_rechazada: 'tiendas',
  creador_post_quitado: 'social',
  album_foto_quitada: 'social',
}

export function familiaDeTipo(tipo) {
  return FAMILIAS[FAMILIA_POR_TIPO[tipo]] || null
}

const CTA_GENERICO = 'Verlo en PokeDoc'
const PIE_GENERICO = 'Recibes este correo porque alguien se ha dirigido a ti en PokeDoc.'

export function textosDeTipo(tipo, propio = null) {
  const t = TEXTOS_POR_TIPO[tipo] || {}
  const p = limpiarPropio(propio)
  return { cta: p.cta || t.cta || CTA_GENERICO, pie: p.pie || t.pie || PIE_GENERICO }
}

// ── Los textos que cambia el equipo (tanda 1122) ──
//
// Desde /admin → Correos se puede cambiar, por tipo, el asunto, un texto
// encima de la cita, el botón y el motivo del pie (tabla `correo_textos`).
// Lo que se deja vacío es lo de siempre. El asunto de cada aviso lo escribe
// quien lo encola («Ibai te ha enviado un mensaje»), así que el propio es una
// PLANTILLA: `{asunto}` es ese, y sin `{asunto}` se sustituye entero.
export const HUECO_ASUNTO = '{asunto}'

export function limpiarPropio(propio) {
  const t = (x, n) => String(x ?? '').replace(/\s+/g, ' ').trim().slice(0, n)
  return { asunto: t(propio?.asunto, 200), intro: t(propio?.intro, 600), cta: t(propio?.cta, 60), pie: t(propio?.pie, 300) }
}

export function asuntoConPropio(asunto, propio) {
  const plantilla = limpiarPropio(propio).asunto
  return plantilla ? plantilla.split(HUECO_ASUNTO).join(asunto) : asunto
}

// ────────────────────────────────────────────────────────────
// La plantilla
// ────────────────────────────────────────────────────────────
//
// Tres cosas que no son capricho y que la versión anterior no tenía:
//
//  · TABLAS, no divs. El Outlook de Windows pinta con el motor de Word,
//    que se salta `max-width`: la tarjeta de 520 px salía a pantalla
//    completa y el correo se leía como un documento, no como un aviso.
//  · PREHEADER. La línea que la bandeja enseña al lado del asunto. Sin
//    él, Gmail la rellenaba con lo primero del cuerpo — que era la
//    palabra «PokeDoc» — y se desperdiciaba el único trozo de texto que
//    decide si alguien abre el correo o no.
//  · Colores declarados en TODO. Los clientes en modo oscuro invierten lo
//    que no tiene fondo puesto, y una cabecera navy con el texto también
//    invertido se queda ilegible.
//
// Sin imágenes, y no por ahorrar: los clientes de correo las bloquean por
// defecto, así que un logotipo en <img> es un hueco roto en la mitad de
// las bandejas. La marca se pinta con texto y color. (El resumen semanal sí
// las lleva desde la 1488, PINGU: «pocas imágenes»: cada una con su `alt` y
// lo que dicen, también en texto.)
const FUENTE = "-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Helvetica,Arial,sans-serif"

// La etiqueta de familia, como celda de tabla: un <span> con fondo se lo
// come el Outlook de Windows, que pinta con el motor de Word.
function etiquetaHtml(tipo) {
  const f = familiaDeTipo(tipo)
  if (!f) return ''
  return `<tr>
        <td style="padding:22px 28px 0;">
          <table role="presentation" cellpadding="0" cellspacing="0" border="0"><tr>
            <td style="background-color:${f.fondo};border-radius:999px;padding:5px 12px;font-family:${FUENTE};font-size:12px;font-weight:700;letter-spacing:0.3px;text-transform:uppercase;color:${f.color};">${escapeHtml(f.etiqueta)}</td>
          </tr></table>
        </td>
      </tr>`
}

// El botón, y DEBAJO la misma dirección en claro.
//
// «Hay algunos que el botón no funciona» (PINGU). Un botón es un enlace
// con fondo, y hay clientes —correo corporativo, modo texto, alguna app
// de Android— que se comen el fondo o el enlace entero. Con la dirección
// escrita al lado siempre hay por dónde entrar, y además se VE adónde
// lleva antes de pulsar, que es lo que distingue un correo de confianza
// de uno que parece phishing.
function botonHtml(url, texto) {
  if (!url) return ''
  return `<tr>
        <td style="padding:0 28px 8px;">
          <table role="presentation" cellpadding="0" cellspacing="0" border="0"><tr>
            <td style="background-color:#1e5175;border-radius:8px;">
              <a href="${escapeHtml(url)}" style="display:inline-block;padding:13px 24px;color:#ffffff;text-decoration:none;font-family:${FUENTE};font-weight:700;font-size:15px;">${escapeHtml(texto)}</a>
            </td>
          </tr></table>
        </td>
      </tr>
      <tr>
        <td style="padding:0 28px 22px;font-family:${FUENTE};font-size:12px;line-height:1.5;color:#6b7280;">
          Si el botón no te funciona, copia esta dirección:<br />
          <a href="${escapeHtml(url)}" style="color:#1e5175;text-decoration:underline;word-break:break-all;">${escapeHtml(url)}</a>
        </td>
      </tr>`
}

function cabeceraHtml() {
  return `<tr>
        <td style="background:#1e5175;padding:18px 28px;border-radius:12px 12px 0 0;">
          <span style="font-family:${FUENTE};font-size:18px;font-weight:700;color:#ffffff;letter-spacing:-0.2px;">Poke</span><span style="font-family:${FUENTE};font-size:18px;font-weight:700;color:#8fc4e0;letter-spacing:-0.2px;">Doc</span>
        </td>
      </tr>`
}

function pieHtml(pie, unsubscribeUrl, siteUrl) {
  const ajustes = absoluteUrl(siteUrl, '/perfil.html')
  return `<tr>
        <td style="padding:0 28px 26px;">
          <div style="border-top:1px solid #e5e7eb;padding-top:16px;font-family:${FUENTE};font-size:12px;line-height:1.6;color:#6b7280;">
            ${escapeHtml(pie)}<br />
            ${ajustes ? `<a href="${escapeHtml(ajustes)}" style="color:#6b7280;text-decoration:underline;">Elegir qué avisos quieres</a>` : ''}${ajustes && unsubscribeUrl ? ' · ' : ''}${unsubscribeUrl ? `<a href="${escapeHtml(unsubscribeUrl)}" style="color:#6b7280;text-decoration:underline;">Dejar de recibir estos</a>` : ''}
          </div>
        </td>
      </tr>`
}

// El preheader va oculto y seguido de espacios invisibles: sin ellos, el
// cliente sigue rellenando con lo que venga detrás hasta completar su
// línea, y se cuela el principio del cuerpo.
function preheaderHtml(texto) {
  if (!texto) return ''
  return `<div style="display:none;max-height:0;overflow:hidden;mso-hide:all;opacity:0;color:transparent;height:0;width:0;">${escapeHtml(texto)}${'&#8199;&#65279;&#847; '.repeat(30)}</div>`
}

// `ancho`: 520 para un aviso; el resumen semanal, 600 (1488), que lleva fotos.
function envoltorio({ preheader, contenido, ancho = 520 }) {
  return `<!doctype html>
<html lang="es">
<head>
<meta charset="utf-8" />
<meta name="viewport" content="width=device-width,initial-scale=1" />
<meta name="color-scheme" content="light" />
<meta name="supported-color-schemes" content="light" />
<title>PokeDoc</title>
</head>
<body style="margin:0;padding:0;background-color:#f4f6f8;">
${preheaderHtml(preheader)}
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="background-color:#f4f6f8;">
  <tr>
    <td align="center" style="padding:24px 12px;">
      <table role="presentation" width="${ancho}" cellpadding="0" cellspacing="0" border="0" style="width:100%;max-width:${ancho}px;background-color:#ffffff;border-radius:12px;">
${contenido}
      </table>
    </td>
  </tr>
</table>
</body></html>`
}

// UN aviso: de qué va, qué se ha dicho, y un botón para ir a ello.
//
// `tipo` es lo que elige el verbo del botón y el motivo del pie. `cta`
// permite forzar el verbo desde fuera (lo usa el resumen semanal).
export function renderEmail({ subject, preview, link, siteUrl, unsubscribeUrl, tipo = null, cta = null, propio = null }) {
  const asunto = sanitizeHeader(asuntoConPropio(sanitizeHeader(subject), propio))
  const url = absoluteUrl(siteUrl, link)
  const { cta: verbo, pie } = textosDeTipo(tipo, propio)
  // El botón del equipo manda sobre el que fuerza quien llama.
  const boton = limpiarPropio(propio).cta || cta || verbo
  const intro = limpiarPropio(propio).intro
  const cita = preview ? String(preview).replace(/\s+/g, ' ').trim() : ''

  const bajaTexto = unsubscribeUrl ? `\n\nPara dejar de recibir estos correos: ${unsubscribeUrl}` : ''
  const text =
    `${asunto}\n\n` +
    (intro ? `${intro}\n\n` : '') +
    (cita ? `«${cita}»\n\n` : '') +
    (url ? `${boton}: ${url}\n\n` : '') +
    pie +
    bajaTexto

  const contenido = `${cabeceraHtml()}
      ${etiquetaHtml(tipo)}
      <tr>
        <td style="padding:${familiaDeTipo(tipo) ? '12px' : '26px'} 28px 0;">
          <h1 style="margin:0 0 14px;font-family:${FUENTE};font-size:21px;line-height:1.35;font-weight:700;color:#111827;">${escapeHtml(asunto)}</h1>
          ${intro ? `<p style="margin:0 0 16px;font-family:${FUENTE};font-size:15px;line-height:1.55;color:#374151;">${escapeHtml(intro)}</p>` : ''}
        </td>
      </tr>
      ${
        cita
          ? `<tr>
        <td style="padding:0 28px 20px;">
          <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="background-color:#f4f6f8;border-radius:8px;">
            <tr><td style="padding:14px 16px;border-left:3px solid #1e5175;border-radius:8px;font-family:${FUENTE};font-size:15px;line-height:1.55;color:#374151;">${escapeHtml(cita)}</td></tr>
          </table>
        </td>
      </tr>`
          : ''
      }
      ${botonHtml(url, boton)}
      ${pieHtml(pie, unsubscribeUrl, siteUrl)}`

  // El preheader es la cita si la hay; si no, el verbo del botón, que al
  // menos dice qué se puede hacer.
  return { subject: asunto, html: envoltorio({ preheader: cita || boton, contenido }), text }
}

// ────────────────────────────────────────────────────────────
// El resumen semanal, con forma propia
// ────────────────────────────────────────────────────────────
//
// La plantilla genérica de arriba está pensada para UN aviso: asunto,
// una línea citada y un botón. El resumen semanal es una LISTA — varios
// temas, cada uno con su enlace — y metido en la cita genérica salía
// como un bloque de texto sin saltos ni enlaces. Aquí cada tema es un
// enlace directo, la guía nueva va con el suyo, y el pie dice la verdad
// («una vez por semana») en vez del genérico «alguien se ha dirigido a
// ti».
// «Tu semana» (821): el valor de tu colección y lo que te han contestado.
// Solo lo que se sabe: sin foto de hace una semana, no hay «cambio».
export function lineasDeTuSemana(tu) {
  const lineas = []
  if (!tu) return lineas
  const eur = (n) => `${Number(n).toLocaleString('es-ES', { minimumFractionDigits: 2, maximumFractionDigits: 2 })} €`
  if (Number.isFinite(tu.valor)) {
    const cambio = Number.isFinite(tu.cambio) && tu.cambio !== 0 ? ` (${tu.cambio > 0 ? '+' : '−'}${eur(Math.abs(tu.cambio))} en la semana)` : ''
    lineas.push({ texto: `Tu colección vale ${eur(tu.valor)}${cambio}`, ruta: '/mi-coleccion' })
  }
  if (tu.respuestas > 0) lineas.push({ texto: `${tu.respuestas} ${tu.respuestas === 1 ? 'mensaje nuevo' : 'mensajes nuevos'} en temas que sigues`, ruta: '/foro' })
  // Lo de la 1322 (P6): cruces, tus jornadas y eventos de esta semana, tu racha.
  if (tu.cruces > 0) lineas.push({ texto: `${tu.cruces} ${tu.cruces === 1 ? 'cruce nuevo' : 'cruces nuevos'}: gente que da cartas de tu «La quiero»`, ruta: '/mi-coleccion?ver=cambios' })
  for (const j of (tu.jornadas || []).slice(0, 3)) lineas.push({ texto: `${j.torneo} · Jornada ${j.n}, ${diaDeLaSemana(j.fecha)}`, ruta: `/torneo?id=${encodeURIComponent(j.id)}` })
  for (const e of (tu.eventos || []).slice(0, 3)) lineas.push({ texto: `${e.nombre}, ${diaDeLaSemana(e.empieza)}: vas`, ruta: `/eventos/${encodeURIComponent(e.slug)}` })
  if (tu.racha >= 3) lineas.push({ texto: `Llevas ${tu.racha} días de racha en los retos: no la pierdas`, ruta: '/retos' })
  return lineas
}

// «el jueves 19» (hora de Madrid).
function diaDeLaSemana(f) {
  const d = new Date(f)
  return Number.isNaN(d.getTime()) ? 'esta semana' : `el ${d.toLocaleDateString('es-ES', { weekday: 'long', day: 'numeric', timeZone: 'Europe/Madrid' })}`
}

// ── El resumen, visual (tanda 1488, PINGU: «es mucho texto, pocas imágenes…
// podríamos meter la mascota por ahí haciendo algo tipo GIF») ──
// La mascota de cartero en la cabecera (un GIF sacado del modelo 3D de la web,
// en /assets/correo/), tu semana en losas, la noticia con su portada, las tres
// cartas que más suben con su foto, el lanzamiento, el foro, la guía y el
// reto. Las imágenes SÍ van ahora (PINGU lo pidió): cada una con su `alt` y
// todo lo que dicen también en texto, para quien las tenga bloqueadas.
const GIF_CABECERA = '/assets/correo/mascota-entregar.gif'
const GIF_RETO = '/assets/correo/mascota-pensar.gif'
// Con el punto de los miles a mano: en es-ES `toLocaleString` no lo pone a
// 1235, y el Node de Netlify no tiene `useGrouping: 'always'`.
const eurosDe = (n) => `${String(Math.round(Number(n) || 0)).replace(/\B(?=(\d{3})+(?!\d))/g, '.')} €`

// El asunto, con lo más llamativo de la semana (1488, la D3): lo tuyo que más
// tira (lo que sube tu colección, tus cruces o tu racha) y lo que sale o la
// noticia. Sin nada de eso, el de siempre.
export function asuntoDelResumen({ tu = null, lanzamientos = [], noticias = [] } = {}) {
  let tuyo = ''
  if (tu && Number(tu.cambio) >= 1) tuyo = `Tu colección sube ${eurosDe(tu.cambio)}`
  else if (tu && tu.cruces > 0) tuyo = `${tu.cruces} ${tu.cruces === 1 ? 'cruce nuevo' : 'cruces nuevos'} para ti`
  else if (tu && tu.racha >= 3) tuyo = `Llevas ${tu.racha} días de racha`
  const nuevo = lanzamientos?.[0]?.nombre ? `sale ${lanzamientos[0].nombre}` : noticias?.[0]?.titulo ? String(noticias[0].titulo) : ''
  if (tuyo && nuevo) return `${tuyo} · y ${lanzamientos?.[0]?.nombre ? nuevo : `${nuevo.charAt(0).toLowerCase()}${nuevo.slice(1)}`}`
  if (tuyo) return tuyo
  if (lanzamientos?.[0]?.nombre) return `Esta semana sale ${lanzamientos[0].nombre}`
  if (nuevo) return nuevo
  return tu ? 'Tu semana en PokeDoc' : 'Lo mejor de PokeDoc esta semana'
}

// Una dirección de imagen que el correo puede pedir: entera, o de la web.
const imagenDe = (siteUrl, url) => {
  const u = String(url || '').trim()
  if (/^https:\/\//.test(u)) return u
  return u.startsWith('/') ? absoluteUrl(siteUrl, u) : null
}

export function renderResumenSemanal({ temas = [], guia = null, noticias = [], lanzamientos = [], suben = [], semana = null, tu = null, siteUrl, unsubscribeUrl, propio = null }) {
  const asunto = sanitizeHeader(asuntoConPropio(asuntoDelResumen({ tu: lineasDeTuSemana(tu).length ? tu : null, lanzamientos, noticias }), propio))
  const { cta: verbo, pie } = textosDeTipo('weekly_digest', propio)
  const urlForo = absoluteUrl(siteUrl, '/foro')
  const F = FUENTE
  const temasF = temas.map((t) => ({ titulo: sanitizeHeader(t.titulo, 160), url: absoluteUrl(siteUrl, `/tema/${encodeURIComponent(String(t.id ?? ''))}`), mensajes: Number(t.mensajes) || 0 }))
  const guiaF = guia ? { titulo: sanitizeHeader(guia.titulo, 160), url: absoluteUrl(siteUrl, `/guia/${encodeURIComponent(String(guia.slug ?? ''))}`), portada: imagenDe(siteUrl, guia.portada), minutos: Number(guia.minutos) || 0 } : null
  const noticiasF = (noticias || []).map((n) => ({ titulo: sanitizeHeader(n.titulo, 160), url: absoluteUrl(siteUrl, `/noticias/${encodeURIComponent(String(n.slug ?? ''))}`), portada: imagenDe(siteUrl, n.portada) }))
  const lanzF = (lanzamientos || []).map((x) => ({ titulo: sanitizeHeader(x.nombre, 160), url: absoluteUrl(siteUrl, '/lanzamientos'), fecha: String(x.fecha || '').slice(0, 10) }))
  const subenF = (suben || []).filter((x) => x?.imagen && /^https:\/\//.test(x.imagen)).slice(0, 3).map((x) => ({ nombre: sanitizeHeader(x.nombre, 60), url: absoluteUrl(siteUrl, x.ruta || '/cartas'), imagen: x.imagen, pct: Math.round(Number(x.pct) || 0) }))
  const lineas = lineasDeTuSemana(tu)
  const diaBonito = (f) => { const d = new Date(`${f}T12:00:00Z`); return Number.isNaN(d.getTime()) ? '' : d.toLocaleDateString('es-ES', { weekday: 'long', day: 'numeric', month: 'long', timeZone: 'UTC' }) }
  const diaCorto = (f) => { const d = new Date(`${f}T12:00:00Z`); return Number.isNaN(d.getTime()) ? null : { n: d.getUTCDate(), dia: d.toLocaleDateString('es-ES', { weekday: 'short', timeZone: 'UTC' }).replace('.', '') } }
  const rango = semana?.desde && semana?.hasta ? (() => { const a = new Date(`${semana.desde}T12:00:00Z`); const z = new Date(`${semana.hasta}T12:00:00Z`); const m = (d) => d.toLocaleDateString('es-ES', { month: 'long', timeZone: 'UTC' }); return Number.isNaN(a) || Number.isNaN(z) ? '' : a.getUTCMonth() === z.getUTCMonth() ? `Del ${a.getUTCDate()} al ${z.getUTCDate()} de ${m(z)}` : `Del ${a.getUTCDate()} de ${m(a)} al ${z.getUTCDate()} de ${m(z)}` })() : ''

  // ── El texto plano, con todo ──
  const bajaTexto = unsubscribeUrl ? `\n\nPara dejar de recibir estos correos: ${unsubscribeUrl}` : ''
  const text =
    `${asunto}\n\n` +
    (lineas.length ? lineas.map((l) => `· ${l.texto}\n  ${absoluteUrl(siteUrl, l.ruta)}`).join('\n') + '\n' : '') +
    (noticiasF.length ? noticiasF.map((n) => `· Noticia: ${n.titulo}\n  ${n.url}`).join('\n') + '\n' : '') +
    (subenF.length ? subenF.map((x) => `· Sube: ${x.nombre} (+${x.pct} %)\n  ${x.url}`).join('\n') + '\n' : '') +
    (lanzF.length ? lanzF.map((x) => `· Sale el ${diaBonito(x.fecha)}: ${x.titulo}\n  ${x.url}`).join('\n') + '\n' : '') +
    temasF.map((f) => `· ${f.titulo} (${f.mensajes} ${f.mensajes === 1 ? 'mensaje' : 'mensajes'} esta semana)\n  ${f.url}`).join('\n') +
    (guiaF ? `\n· Guía nueva: ${guiaF.titulo}\n  ${guiaF.url}` : '') +
    `\n· Los retos de hoy: ${absoluteUrl(siteUrl, '/retos')}` +
    (urlForo ? `\n\n${verbo}: ${urlForo}\n\n` : '\n\n') +
    pie +
    bajaTexto

  // ── Las piezas ──
  const rotulo = (t) => `<tr><td style="padding:22px 24px 8px;font-family:${F};font-size:11px;font-weight:800;letter-spacing:1px;text-transform:uppercase;color:#5b6f7c;">${escapeHtml(t)}</td></tr>`
  const gif = absoluteUrl(siteUrl, GIF_CABECERA)
  const cabecera = `<tr>
        <td style="background-color:#1e5175;border-radius:12px 12px 0 0;padding:20px 0 0 24px;">
          <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0"><tr>
            <td valign="top" style="padding:0 8px 20px 0;">
              <span style="font-family:${F};font-size:20px;font-weight:800;color:#ffffff;">Poke</span><span style="font-family:${F};font-size:20px;font-weight:800;color:#8fc4e0;">Doc</span>
              <h1 style="margin:14px 0 6px;font-family:${F};font-size:26px;line-height:1.15;font-weight:800;color:#ffffff;">${escapeHtml(lineas.length ? 'Tu semana en PokeDoc' : 'La semana en PokeDoc')}</h1>
              <p style="margin:0;font-family:${F};font-size:14px;line-height:1.45;color:#c9dbe8;">${escapeHtml(rango ? `${rango} · lo tuyo, lo nuevo y lo que más se mueve` : 'Lo tuyo, lo nuevo y lo que más se mueve')}</p>
            </td>
            ${gif ? `<td width="150" valign="bottom" style="width:150px;padding:0;"><img src="${escapeHtml(gif)}" width="150" height="175" alt="La mascota de PokeDoc, de cartero, con tu semana" style="display:block;width:150px;height:175px;border:0;" /></td>` : ''}
          </tr></table>
        </td>
      </tr>`

  // Tu semana en losas: valor, racha, respuestas y cruces (lo que haya).
  const losas = []
  if (tu && Number.isFinite(tu.valor)) {
    const c = Number(tu.cambio)
    losas.push({ cifra: eurosDe(tu.valor), extra: Number.isFinite(c) && Math.round(c) !== 0 ? `${c > 0 ? '+' : '−'}${eurosDe(Math.abs(c))}` : '', extraColor: c > 0 ? '#0f7f55' : '#b42318', texto: 'tu colección', ruta: '/mi-coleccion' })
  }
  if (tu?.racha >= 3) losas.push({ cifra: String(tu.racha), texto: 'días de racha', ruta: '/retos' })
  if (tu?.respuestas > 0) losas.push({ cifra: String(tu.respuestas), texto: tu.respuestas === 1 ? 'respuesta en temas que sigues' : 'respuestas en temas que sigues', ruta: '/foro' })
  if (tu?.cruces > 0) losas.push({ cifra: String(tu.cruces), texto: tu.cruces === 1 ? 'cruce nuevo' : 'cruces nuevos', ruta: '/mi-coleccion?ver=cambios' })
  const otrasTuyas = lineas.filter((l) => !/^(Tu colección vale|Llevas \d+ días|\d+ mensajes? nuevos?|\d+ cruces? nuevos?)/.test(l.texto))
  const bloqueTu = losas.length || otrasTuyas.length ? `${rotulo('Tu semana')}
      ${losas.length ? `<tr><td style="padding:0 16px;">
          <table role="presentation" width="100%" cellpadding="0" cellspacing="8" border="0" style="border-collapse:separate;border-spacing:8px 0;"><tr>
            ${losas.map((l) => `<td width="${Math.floor(100 / losas.length)}%" valign="top" align="center" style="background-color:#e7eff5;border-radius:12px;padding:12px 8px;">
              <a href="${escapeHtml(absoluteUrl(siteUrl, l.ruta))}" style="display:block;text-decoration:none;text-align:center;font-family:${F};">
                <span style="display:block;font-size:20px;font-weight:800;color:#0d1b2a;line-height:1.2;">${escapeHtml(l.cifra)}</span>
                ${l.extra ? `<span style="display:block;font-size:12px;font-weight:700;color:${l.extraColor};">${escapeHtml(l.extra)}</span>` : ''}
                <span style="display:block;font-size:12px;color:#5b6f7c;line-height:1.3;">${escapeHtml(l.texto)}</span>
              </a>
            </td>`).join('')}
          </tr></table>
        </td></tr>` : ''}
      ${otrasTuyas.map((l) => `<tr><td style="padding:10px 24px 0;font-family:${F};font-size:14px;"><a href="${escapeHtml(absoluteUrl(siteUrl, l.ruta))}" style="color:#1e5175;font-weight:700;text-decoration:none;">${escapeHtml(l.texto)}</a></td></tr>`).join('')}` : ''

  // La noticia, con su portada; las demás, en fila con la suya pequeña.
  const [noti, ...masNotis] = noticiasF
  const bloqueNoticias = noti ? `${rotulo('La noticia de la semana')}
      <tr><td style="padding:0 24px;">
        <a href="${escapeHtml(noti.url)}" style="display:block;text-decoration:none;">
          ${noti.portada ? `<img src="${escapeHtml(noti.portada)}" width="552" alt="" style="display:block;width:100%;max-width:552px;height:auto;border:0;border-radius:12px 12px 0 0;" />` : ''}
          <span style="display:block;background-color:#0d1b2a;border-radius:${noti.portada ? '0 0 12px 12px' : '12px'};padding:12px 16px;font-family:${F};">
            <span style="display:block;font-size:11px;font-weight:800;letter-spacing:1px;text-transform:uppercase;color:#8fc4e0;">Noticia</span>
            <span style="display:block;font-size:19px;font-weight:800;line-height:1.25;color:#ffffff;">${escapeHtml(noti.titulo)}</span>
          </span>
        </a>
      </td></tr>
      ${masNotis.map((n) => `<tr><td style="padding:10px 24px 0;">
        <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0"><tr>
          ${n.portada ? `<td width="88" valign="middle" style="width:88px;padding-right:12px;"><a href="${escapeHtml(n.url)}"><img src="${escapeHtml(n.portada)}" width="88" height="60" alt="" style="display:block;width:88px;height:60px;object-fit:cover;border:0;border-radius:8px;" /></a></td>` : ''}
          <td valign="middle" style="font-family:${F};font-size:15px;line-height:1.35;"><a href="${escapeHtml(n.url)}" style="color:#0d1b2a;font-weight:700;text-decoration:none;">${escapeHtml(n.titulo)}</a></td>
        </tr></table>
      </td></tr>`).join('')}` : ''

  // Las tres que más suben, con su foto.
  const bloqueSuben = subenF.length === 3 ? `${rotulo('Lo que más sube')}
      <tr><td style="padding:0 18px;">
        <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0"><tr>
          ${subenF.map((x) => `<td width="33%" valign="top" align="center" style="padding:0 6px;font-family:${F};">
            <a href="${escapeHtml(x.url)}" style="text-decoration:none;"><img src="${escapeHtml(x.imagen)}" width="172" alt="${escapeHtml(x.nombre)}" style="display:block;width:100%;max-width:172px;height:auto;border:0;border-radius:8px;" />
            <span style="display:block;margin-top:6px;font-size:13px;font-weight:700;color:#0d1b2a;">${escapeHtml(x.nombre)}</span>
            <span style="display:block;font-size:13px;font-weight:800;color:#0f7f55;">+${x.pct} %</span></a>
          </td>`).join('')}
        </tr></table>
      </td></tr>` : ''

  const bloqueLanz = lanzF.length ? `${rotulo('Sale esta semana')}
      ${lanzF.map((x) => { const d = diaCorto(x.fecha); return `<tr><td style="padding:0 24px 8px;">
        <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="border:1px solid #e3e9ee;border-radius:12px;"><tr>
          ${d ? `<td width="56" align="center" valign="middle" style="width:56px;padding:10px 0 10px 10px;"><span style="display:block;background-color:#e7eff5;border-radius:10px;padding:6px 0;font-family:${F};"><span style="display:block;font-size:22px;font-weight:800;line-height:1;color:#0d1b2a;">${d.n}</span><span style="display:block;font-size:11px;font-weight:700;text-transform:uppercase;color:#5b6f7c;">${escapeHtml(d.dia)}</span></span></td>` : ''}
          <td valign="middle" style="padding:10px 12px;font-family:${F};"><a href="${escapeHtml(x.url)}" style="color:#0d1b2a;font-size:15px;font-weight:800;text-decoration:none;">${escapeHtml(x.titulo)}</a><br /><span style="font-size:13px;color:#5b6f7c;">Sale el ${escapeHtml(diaBonito(x.fecha))}, con su lista y lo que vale cada carta</span></td>
        </tr></table>
      </td></tr>` }).join('')}` : ''

  const colores = ['#e8763a', '#2a6b96', '#0f7f55', '#c62a5c']
  const bloqueForo = temasF.length ? `${rotulo('Lo más hablado en el foro')}
      ${temasF.map((t, i) => `<tr><td style="padding:0 24px;">
        <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="border-top:${i ? '1px solid #e3e9ee' : '0'};"><tr>
          <td width="32" valign="middle" style="width:32px;padding:8px 10px 8px 0;"><span style="display:block;width:32px;height:32px;line-height:32px;border-radius:16px;background-color:${colores[i % colores.length]};color:#ffffff;text-align:center;font-family:${F};font-size:13px;font-weight:800;">${escapeHtml((t.titulo.match(/[\p{L}\p{N}]/u) || ['·'])[0].toUpperCase())}</span></td>
          <td valign="middle" style="padding:8px 0;font-family:${F};font-size:14px;line-height:1.35;"><a href="${escapeHtml(t.url)}" style="color:#0d1b2a;font-weight:700;text-decoration:none;">${escapeHtml(t.titulo)}</a></td>
          <td width="40" align="right" valign="middle" style="padding:8px 0 8px 8px;font-family:${F};"><span style="display:inline-block;background-color:#e7eff5;border-radius:999px;padding:1px 8px;font-size:12px;font-weight:700;color:#5b6f7c;">${t.mensajes}</span></td>
        </tr></table>
      </td></tr>`).join('')}
      ${urlForo ? `<tr><td style="padding:10px 24px 0;">
        <table role="presentation" cellpadding="0" cellspacing="0" border="0"><tr><td style="background-color:#e7eff5;border-radius:999px;"><a href="${escapeHtml(urlForo)}" style="display:inline-block;padding:9px 16px;color:#1e5175;text-decoration:none;font-family:${F};font-weight:700;font-size:14px;">${escapeHtml(verbo)}</a></td></tr></table>
      </td></tr>` : ''}` : ''

  const bloqueGuia = guiaF ? `${rotulo('Guía nueva')}
      <tr><td style="padding:0 24px;">
        <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0"><tr>
          ${guiaF.portada ? `<td width="120" valign="middle" style="width:120px;padding-right:14px;"><a href="${escapeHtml(guiaF.url)}"><img src="${escapeHtml(guiaF.portada)}" width="120" height="84" alt="" style="display:block;width:120px;height:84px;object-fit:cover;border:0;border-radius:10px;" /></a></td>` : ''}
          <td valign="middle" style="font-family:${F};"><a href="${escapeHtml(guiaF.url)}" style="color:#0d1b2a;font-size:15px;font-weight:800;line-height:1.35;text-decoration:none;">${escapeHtml(guiaF.titulo)}</a>${guiaF.minutos ? `<br /><span style="font-size:13px;color:#5b6f7c;">${guiaF.minutos} min de lectura</span>` : ''}</td>
        </tr></table>
      </td></tr>` : ''

  const gifReto = absoluteUrl(siteUrl, GIF_RETO)
  const urlRetos = absoluteUrl(siteUrl, '/retos')
  const bloqueReto = `<tr><td style="padding:22px 24px 0;">
        <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="background-color:#f1edff;border-radius:14px;"><tr>
          <td valign="middle" style="padding:16px;font-family:${F};">
            <span style="display:block;font-size:18px;font-weight:800;color:#5f43d9;">Los retos de hoy</span>
            <span style="display:block;margin:4px 0 12px;font-size:14px;line-height:1.45;color:#5b6f7c;">${escapeHtml(tu?.racha >= 3 ? `Seis retos nuevos cada día. Llevas ${tu.racha} días de racha: no la pierdas.` : 'Seis retos nuevos cada día: cartas, precios, siluetas y parejas.')}</span>
            <table role="presentation" cellpadding="0" cellspacing="0" border="0"><tr><td style="background-color:#1e5175;border-radius:999px;"><a href="${escapeHtml(urlRetos)}" style="display:inline-block;padding:10px 18px;color:#ffffff;text-decoration:none;font-family:${F};font-weight:700;font-size:14px;">Jugar el de hoy</a></td></tr></table>
          </td>
          ${gifReto ? `<td width="110" valign="bottom" style="width:110px;padding:8px 8px 0 0;"><img src="${escapeHtml(gifReto)}" width="110" height="128" alt="" style="display:block;width:110px;height:128px;border:0;" /></td>` : ''}
        </tr></table>
      </td></tr>`

  const pieF = `<tr>
        <td style="padding:22px 24px 24px;">
          <div style="border-top:1px solid #e3e9ee;padding-top:16px;font-family:${F};font-size:12px;line-height:1.6;color:#6b7280;">
            ${escapeHtml(pie)}<br />
            ${(() => { const ajustes = absoluteUrl(siteUrl, '/perfil.html'); return `${ajustes ? `<a href="${escapeHtml(ajustes)}" style="color:#6b7280;text-decoration:underline;">Elegir qué avisos quieres</a>` : ''}${ajustes && unsubscribeUrl ? ' · ' : ''}${unsubscribeUrl ? `<a href="${escapeHtml(unsubscribeUrl)}" style="color:#6b7280;text-decoration:underline;">Dejar de recibir estos</a>` : ''}` })()}
          </div>
        </td>
      </tr>`

  const contenido = `${cabecera}
      ${bloqueTu}
      ${bloqueNoticias}
      ${bloqueSuben}
      ${bloqueLanz}
      ${bloqueForo}
      ${bloqueGuia}
      ${bloqueReto}
      ${pieF}`

  // El preheader: lo primero que haya, como antes.
  const cabezas = [...lineas.map((l) => ({ titulo: l.texto })), ...noticiasF, ...lanzF, ...temasF]
  const preheader = cabezas.length ? `${cabezas[0].titulo}${cabezas.length > 1 ? ` y ${cabezas.length - 1} más` : ''}` : 'El resumen de la semana en PokeDoc.'

  return { subject: asunto, html: envoltorio({ preheader, contenido, ancho: 600 }), text }
}

// ────────────────────────────────────────────────────────────
// Los correos del CICLO (tandas 1491–1493, PINGU con la propuesta «Más gente
// en PokeDoc»: «el bloque 1 de correos con la misma pinta que el de los
// lunes, para adelante»)
// ────────────────────────────────────────────────────────────
//
// La bienvenida al crear la cuenta (y su «tu primera racha» a los tres días
// si no ha vuelto), «Te echamos de menos» a las tres semanas sin entrar y «Tu
// mes en cartas» el día 1. Los encola netlify/functions/correos-ciclo.mjs con
// su contenido en JSON en `preview`, como el resumen; aquí se pintan con las
// mismas piezas que él: la mascota animada en la cabecera, losas, cartas con
// su foto y un botón. Lo que dicen las imágenes va también en texto.
const GIF_CICLO = {
  bienvenida: '/assets/correo/mascota-saludar.gif',
  bienvenida_racha: '/assets/correo/mascota-saludar.gif',
  vuelve: '/assets/correo/mascota-triste.gif',
  tu_mes: '/assets/correo/mascota-bailar.gif',
  tu_anio: '/assets/correo/mascota-bailar.gif',
}
// La cabecera de «Tu mes» va en el oro de Colección (el GIF se sacó sobre él).
const FONDO_CICLO = { tu_mes: '#6b4404', tu_anio: '#6b4404' }
const MESES = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre']
export const nombreDeMes = (mes) => MESES[Number(String(mes || '').slice(5, 7)) - 1] || ''
const pctTexto = (n) => `${n > 0 ? '+' : n < 0 ? '−' : ''}${Math.abs(Math.round(Number(n) || 0))} %`
const nombreCorto = (n) => sanitizeHeader(n, 40)

function cabeceraCiclo({ siteUrl, tipo, titulo, sub }) {
  const F = FUENTE
  const gif = absoluteUrl(siteUrl, GIF_CICLO[tipo])
  return `<tr>
        <td style="background-color:${FONDO_CICLO[tipo] || '#1e5175'};border-radius:12px 12px 0 0;padding:20px 0 0 24px;">
          <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0"><tr>
            <td valign="top" style="padding:0 8px 20px 0;">
              <span style="font-family:${F};font-size:20px;font-weight:800;color:#ffffff;">Poke</span><span style="font-family:${F};font-size:20px;font-weight:800;color:#8fc4e0;">Doc</span>
              <h1 style="margin:14px 0 6px;font-family:${F};font-size:26px;line-height:1.15;font-weight:800;color:#ffffff;">${escapeHtml(titulo)}</h1>
              <p style="margin:0;font-family:${F};font-size:14px;line-height:1.45;color:#e2ebf2;">${escapeHtml(sub)}</p>
            </td>
            ${gif ? `<td width="150" valign="bottom" style="width:150px;padding:0;"><img src="${escapeHtml(gif)}" width="150" height="192" alt="La mascota de PokeDoc" style="display:block;width:150px;height:192px;border:0;" /></td>` : ''}
          </tr></table>
        </td>
      </tr>`
}
const rotuloCiclo = (t) => `<tr><td style="padding:22px 24px 8px;font-family:${FUENTE};font-size:11px;font-weight:800;letter-spacing:1px;text-transform:uppercase;color:#5b6f7c;">${escapeHtml(t)}</td></tr>`

function losasCiclo(siteUrl, losas) {
  if (!losas.length) return ''
  return `<tr><td style="padding:16px 16px 0;">
          <table role="presentation" width="100%" cellpadding="0" cellspacing="8" border="0" style="border-collapse:separate;border-spacing:8px 0;"><tr>
            ${losas.map((l) => `<td width="${Math.floor(100 / losas.length)}%" valign="top" align="center" style="background-color:#e7eff5;border-radius:12px;padding:12px 8px;">
              <a href="${escapeHtml(absoluteUrl(siteUrl, l.ruta) || '')}" style="display:block;text-decoration:none;text-align:center;font-family:${FUENTE};">
                <span style="display:block;font-size:22px;font-weight:800;color:${l.color || '#0d1b2a'};line-height:1.2;">${escapeHtml(l.cifra)}</span>
                <span style="display:block;font-size:12px;color:#5b6f7c;line-height:1.3;">${escapeHtml(l.texto)}</span>
              </a>
            </td>`).join('')}
          </tr></table>
        </td></tr>`
}

// Hasta tres cartas con su foto (PNG: el Outlook de escritorio no pinta WebP).
function cartasCiclo(siteUrl, cartas) {
  const buenas = (cartas || []).filter((c) => c?.imagen && /^https:\/\//.test(c.imagen)).slice(0, 3)
  if (!buenas.length) return ''
  return `<tr><td style="padding:0 18px;">
        <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0"><tr>
          ${buenas.map((c) => `<td width="33%" valign="top" align="center" style="padding:0 6px;font-family:${FUENTE};">
            <a href="${escapeHtml(absoluteUrl(siteUrl, c.ruta || '/cartas') || '')}" style="text-decoration:none;"><img src="${escapeHtml(c.imagen)}" width="172" alt="${escapeHtml(nombreCorto(c.nombre))}" style="display:block;width:100%;max-width:172px;height:auto;border:0;border-radius:8px;" />
            <span style="display:block;margin-top:6px;font-size:13px;font-weight:700;color:#0d1b2a;">${escapeHtml(nombreCorto(c.nombre))}</span>
            ${Number.isFinite(Number(c.pct)) && Number(c.pct) !== 0 ? `<span style="display:block;font-size:13px;font-weight:800;color:${Number(c.pct) < 0 ? '#0f7f55' : '#0f7f55'};">${escapeHtml(pctTexto(c.pct))}</span>` : ''}</a>
          </td>`).join('')}
          ${buenas.length < 3 ? '<td width="' + (33 * (3 - buenas.length)) + '%"></td>' : ''}
        </tr></table>
      </td></tr>`
}

function pasosCiclo(siteUrl, pasos) {
  return pasos.map((p) => `<tr><td style="padding:0 24px 8px;">
        <a href="${escapeHtml(absoluteUrl(siteUrl, p.ruta) || '')}" style="display:block;text-decoration:none;">
        <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="background-color:#e7eff5;border-radius:12px;"><tr>
          <td width="44" valign="middle" style="width:44px;padding:12px 0 12px 12px;"><span style="display:block;width:36px;height:36px;line-height:36px;border-radius:10px;background-color:${p.color};color:#ffffff;text-align:center;font-family:${FUENTE};font-size:16px;font-weight:800;">${escapeHtml(p.n)}</span></td>
          <td valign="middle" style="padding:12px;font-family:${FUENTE};"><span style="display:block;font-size:15px;font-weight:800;color:#0d1b2a;">${escapeHtml(p.titulo)}</span><span style="display:block;font-size:13px;line-height:1.4;color:#5b6f7c;">${escapeHtml(p.texto)}</span></td>
        </tr></table></a>
      </td></tr>`).join('')
}

function botonCiclo(url, texto) {
  if (!url) return ''
  return `<tr><td align="center" style="padding:22px 24px 4px;">
        <table role="presentation" cellpadding="0" cellspacing="0" border="0"><tr><td style="background-color:#1e5175;border-radius:999px;"><a href="${escapeHtml(url)}" style="display:inline-block;padding:13px 28px;color:#ffffff;text-decoration:none;font-family:${FUENTE};font-weight:700;font-size:15px;">${escapeHtml(texto)}</a></td></tr></table>
      </td></tr>
      <tr><td align="center" style="padding:6px 24px 0;font-family:${FUENTE};font-size:12px;line-height:1.5;color:#6b7280;">Si el botón no te funciona: <a href="${escapeHtml(url)}" style="color:#1e5175;text-decoration:underline;word-break:break-all;">${escapeHtml(url)}</a></td></tr>`
}

function pieCiclo(pie, unsubscribeUrl, siteUrl) {
  const ajustes = absoluteUrl(siteUrl, '/perfil.html')
  return `<tr>
        <td style="padding:22px 24px 24px;">
          <div style="border-top:1px solid #e3e9ee;padding-top:16px;font-family:${FUENTE};font-size:12px;line-height:1.6;color:#6b7280;">
            ${escapeHtml(pie)}<br />
            ${ajustes ? `<a href="${escapeHtml(ajustes)}" style="color:#6b7280;text-decoration:underline;">Elegir qué avisos quieres</a>` : ''}${ajustes && unsubscribeUrl ? ' · ' : ''}${unsubscribeUrl ? `<a href="${escapeHtml(unsubscribeUrl)}" style="color:#6b7280;text-decoration:underline;">Dejar de recibir estos</a>` : ''}
          </div>
        </td>
      </tr>`
}

function textoCiclo({ asunto, lineas, url, verbo, pie, unsubscribeUrl }) {
  return `${asunto}\n\n${lineas.filter(Boolean).map((l) => `· ${l}`).join('\n')}\n\n${url ? `${verbo}: ${url}\n\n` : ''}${pie}${unsubscribeUrl ? `\n\nPara dejar de recibir estos correos: ${unsubscribeUrl}` : ''}`
}

// ── 1491: la bienvenida y «tu primera racha» ──
export const asuntoDeBienvenida = (nombre) => (nombre ? `Te damos la bienvenida a PokeDoc, ${nombreCorto(nombre)}` : 'Te damos la bienvenida a PokeDoc')
export const asuntoDeRacha = (nombre) => (nombre ? `${nombreCorto(nombre)}, tu primera racha te espera` : 'Tu primera racha te espera')

// Los tres pasos del primer día: lo que más engancha de cada sección.
export const PASOS_DE_BIENVENIDA = [
  { n: '1', color: '#0f7f55', titulo: 'Juega el reto de hoy', texto: 'Seis retos nuevos cada día: dos minutos y sumas tu primera XP.', ruta: '/retos' },
  { n: '2', color: '#9a5f06', titulo: 'Apunta tus cartas', texto: 'Escanéalas con el móvil y mira cuánto vale tu colección.', ruta: '/mi-coleccion' },
  { n: '3', color: '#5f43d9', titulo: 'Aprende o mejora', texto: 'Guías y cursos jugables, desde cero hasta torneo.', ruta: '/aprender' },
]

export function renderBienvenida({ nombre = '', siteUrl, unsubscribeUrl, propio = null }) {
  const tipo = 'bienvenida'
  const asunto = sanitizeHeader(asuntoConPropio(asuntoDeBienvenida(nombre), propio))
  const { cta: verbo, pie } = textosDeTipo(tipo, propio)
  const url = absoluteUrl(siteUrl, '/retos')
  const intro = limpiarPropio(propio).intro
  const contenido = `${cabeceraCiclo({ siteUrl, tipo, titulo: '¡Ya eres de los nuestros!', sub: 'Tres cosas para tu primer día en PokeDoc' })}
      ${intro ? `<tr><td style="padding:20px 24px 0;font-family:${FUENTE};font-size:15px;line-height:1.55;color:#374151;">${escapeHtml(intro)}</td></tr>` : ''}
      ${rotuloCiclo('Para empezar')}
      ${pasosCiclo(siteUrl, PASOS_DE_BIENVENIDA)}
      ${botonCiclo(url, verbo)}
      ${pieCiclo(pie, unsubscribeUrl, siteUrl)}`
  const text = textoCiclo({ asunto, lineas: PASOS_DE_BIENVENIDA.map((p) => `${p.titulo}: ${absoluteUrl(siteUrl, p.ruta)}`), url, verbo, pie, unsubscribeUrl })
  return { subject: asunto, html: envoltorio({ preheader: 'Tres cosas para tu primer día: el reto, tus cartas y aprender a jugar.', contenido, ancho: 600 }), text }
}

export function renderRacha({ nombre = '', siteUrl, unsubscribeUrl, propio = null }) {
  const tipo = 'bienvenida_racha'
  const asunto = sanitizeHeader(asuntoConPropio(asuntoDeRacha(nombre), propio))
  const { cta: verbo, pie } = textosDeTipo(tipo, propio)
  const url = absoluteUrl(siteUrl, '/retos')
  const intro = limpiarPropio(propio).intro || 'Cada día que entras suma a tu racha, y cada semana seguida te da un protector para no perderla. El mejor motivo para entrar: seis retos nuevos cada día, de adivinar la carta, el precio o el Pokémon.'
  const contenido = `${cabeceraCiclo({ siteUrl, tipo, titulo: 'Tu primera racha te espera', sub: 'Cada día que entras cuenta' })}
      <tr><td style="padding:20px 24px 0;font-family:${FUENTE};font-size:15px;line-height:1.55;color:#374151;">${escapeHtml(intro)}</td></tr>
      ${pasosCiclo(siteUrl, [PASOS_DE_BIENVENIDA[0]])}
      ${botonCiclo(url, verbo)}
      ${pieCiclo(pie, unsubscribeUrl, siteUrl)}`
  const text = textoCiclo({ asunto, lineas: [intro], url, verbo, pie, unsubscribeUrl })
  return { subject: asunto, html: envoltorio({ preheader: 'Cada día que entras suma, y hoy hay seis retos nuevos.', contenido, ancho: 600 }), text }
}

// ── 1492: «Te echamos de menos» ──
// Lo TUYO primero (lo que ha subido tu colección, los deseos que han bajado);
// lo nuevo de la web después. Quien encola no lo manda sin algo tuyo.
export function asuntoDeVuelta({ cambio = 0, bajadas = [] } = {}) {
  if (Number(cambio) >= 1) return `Tu colección ha subido ${eurosDe(cambio)} mientras no estabas`
  const n = (bajadas || []).length
  if (n === 1) return 'Una carta de tu lista ha bajado de precio'
  if (n > 1) return `${n} cartas de tu lista han bajado de precio`
  return 'Te echamos de menos en PokeDoc'
}

export function renderVuelve({ cambio = null, valor = null, bajadas = [], guias = 0, guia = null, lanzamiento = null, siteUrl, unsubscribeUrl, propio = null }) {
  const tipo = 'vuelve'
  const asunto = sanitizeHeader(asuntoConPropio(asuntoDeVuelta({ cambio, bajadas }), propio))
  const { cta: verbo, pie } = textosDeTipo(tipo, propio)
  const url = absoluteUrl(siteUrl, '/')
  const losas = []
  if (Number(cambio) >= 1) losas.push({ cifra: `+${eurosDe(cambio)}`, color: '#0f7f55', texto: Number(valor) > 0 ? `tu colección (${eurosDe(valor)})` : 'tu colección', ruta: '/mi-coleccion' })
  if (bajadas.length) losas.push({ cifra: String(bajadas.length), texto: bajadas.length === 1 ? 'deseo ha bajado' : 'deseos han bajado', ruta: '/mi-coleccion?ver=mercado' })
  const nuevo = []
  if (Number(guias) > 0) nuevo.push({ texto: guia?.titulo ? `${guias === 1 ? 'Guía nueva' : `${guias} guías nuevas`}: ${sanitizeHeader(guia.titulo, 120)}${guias > 1 ? ' y más' : ''}` : `${guias} ${guias === 1 ? 'guía nueva' : 'guías nuevas'}`, ruta: guia?.slug ? `/guia/${encodeURIComponent(guia.slug)}` : '/aprender' })
  if (lanzamiento?.nombre) nuevo.push({ texto: `Sale pronto: ${sanitizeHeader(lanzamiento.nombre, 80)}`, ruta: '/lanzamientos' })
  const intro = limpiarPropio(propio).intro
  const contenido = `${cabeceraCiclo({ siteUrl, tipo, titulo: 'Te echamos de menos', sub: 'Esto ha pasado desde tu última visita' })}
      ${intro ? `<tr><td style="padding:20px 24px 0;font-family:${FUENTE};font-size:15px;line-height:1.55;color:#374151;">${escapeHtml(intro)}</td></tr>` : ''}
      ${losasCiclo(siteUrl, losas)}
      ${bajadas.length ? `${rotuloCiclo('Han bajado de tu lista')}${cartasCiclo(siteUrl, bajadas)}` : ''}
      ${nuevo.length ? `${rotuloCiclo('Lo nuevo en PokeDoc')}${nuevo.map((l) => `<tr><td style="padding:0 24px 8px;font-family:${FUENTE};font-size:14px;"><a href="${escapeHtml(absoluteUrl(siteUrl, l.ruta) || '')}" style="color:#1e5175;font-weight:700;text-decoration:none;">${escapeHtml(l.texto)}</a></td></tr>`).join('')}` : ''}
      ${botonCiclo(url, verbo)}
      ${pieCiclo(pie, unsubscribeUrl, siteUrl)}`
  const lineas = [
    Number(cambio) >= 1 ? `Tu colección ha subido ${eurosDe(cambio)}${Number(valor) > 0 ? ` y vale ${eurosDe(valor)}` : ''}` : null,
    ...bajadas.map((c) => `Ha bajado ${pctTexto(c.pct)}: ${nombreCorto(c.nombre)}`),
    ...nuevo.map((l) => l.texto),
  ]
  const text = textoCiclo({ asunto, lineas, url, verbo, pie, unsubscribeUrl })
  return { subject: asunto, html: envoltorio({ preheader: lineas.filter(Boolean)[0] || 'Esto ha pasado desde tu última visita.', contenido, ancho: 600 }), text }
}

// ── 1493: «Tu mes en cartas» ──
export function asuntoDelMes({ mes = '', valor = 0, nuevas = 0 } = {}) {
  const m = nombreDeMes(mes)
  const partes = [Number(valor) > 0 ? eurosDe(valor) : null, Number(nuevas) > 0 ? `${nuevas} ${nuevas === 1 ? 'carta nueva' : 'cartas nuevas'}` : null].filter(Boolean)
  return partes.length ? `Tu ${m}: ${partes.join(' y ')}` : `Tu ${m} en cartas`
}

export function renderTuMes({ mes = '', valor = 0, cambio = null, pct = null, nuevas = 0, estrella = null, expansion = null, siteUrl, unsubscribeUrl, propio = null }) {
  const tipo = 'tu_mes'
  const asunto = sanitizeHeader(asuntoConPropio(asuntoDelMes({ mes, valor, nuevas }), propio))
  const { cta: verbo, pie } = textosDeTipo(tipo, propio)
  const url = absoluteUrl(siteUrl, '/mi-coleccion')
  const m = nombreDeMes(mes)
  const losas = [{ cifra: eurosDe(valor), texto: Number.isFinite(Number(pct)) && pct !== null && Number(pct) !== 0 ? `${pctTexto(pct)} este mes` : 'tu colección', color: Number(pct) > 0 ? '#0d1b2a' : '#0d1b2a', ruta: '/mi-coleccion' }]
  if (Number(nuevas) > 0) losas.push({ cifra: String(nuevas), texto: nuevas === 1 ? 'carta nueva' : 'cartas nuevas', ruta: '/mi-coleccion' })
  const est = estrella?.imagen && /^https:\/\//.test(estrella.imagen) ? estrella : null
  const bloqueEstrella = est ? `${rotuloCiclo('Tu estrella del mes')}
      <tr><td style="padding:0 24px;">
        <a href="${escapeHtml(absoluteUrl(siteUrl, est.ruta || '/mi-coleccion') || '')}" style="display:block;text-decoration:none;">
        <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="background-color:#fbf4e6;border-radius:12px;"><tr>
          <td width="110" valign="middle" style="width:110px;padding:12px;"><img src="${escapeHtml(est.imagen)}" width="98" alt="${escapeHtml(nombreCorto(est.nombre))}" style="display:block;width:98px;height:auto;border:0;border-radius:6px;" /></td>
          <td valign="middle" style="padding:12px 12px 12px 0;font-family:${FUENTE};">
            <span style="display:block;font-size:16px;font-weight:800;color:#0d1b2a;line-height:1.25;">${escapeHtml(nombreCorto(est.nombre))}</span>
            <span style="display:block;font-size:26px;font-weight:800;color:#0f7f55;">${escapeHtml(pctTexto(est.pct))}</span>
            <span style="display:block;font-size:13px;color:#5b6f7c;">la que más sube de tu colección${Number(est.precio) > 0 ? ` · ${eurosDe(est.precio)}` : ''}</span>
          </td>
        </tr></table></a>
      </td></tr>` : ''
  const exp = expansion?.nombre && Number(expansion.total) > 0 ? expansion : null
  const pctExp = exp ? Math.min(100, Math.round((Number(exp.tengo) / Number(exp.total)) * 100)) : 0
  const bloqueExp = exp ? `${rotuloCiclo('Tu expansión más avanzada')}
      <tr><td style="padding:0 24px;font-family:${FUENTE};">
        <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0"><tr>
          <td style="font-size:15px;font-weight:800;color:#0d1b2a;">${escapeHtml(sanitizeHeader(exp.nombre, 80))}</td>
          <td align="right" style="font-size:13px;color:#5b6f7c;">${pctExp} % · ${Number(exp.tengo)} de ${Number(exp.total)}</td>
        </tr></table>
        <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="margin-top:8px;background-color:#e3e9ee;border-radius:5px;"><tr>
          <td width="${pctExp}%" style="width:${pctExp}%;height:10px;line-height:10px;font-size:0;background-color:#9a5f06;border-radius:5px;">&nbsp;</td>
          ${pctExp < 100 ? `<td style="height:10px;line-height:10px;font-size:0;">&nbsp;</td>` : ''}
        </tr></table>
      </td></tr>` : ''
  const intro = limpiarPropio(propio).intro
  const contenido = `${cabeceraCiclo({ siteUrl, tipo, titulo: `Tu ${m} en cartas`, sub: 'Lo que ha pasado en tu colección este mes' })}
      ${intro ? `<tr><td style="padding:20px 24px 0;font-family:${FUENTE};font-size:15px;line-height:1.55;color:#374151;">${escapeHtml(intro)}</td></tr>` : ''}
      ${losasCiclo(siteUrl, losas)}
      ${bloqueEstrella}
      ${bloqueExp}
      ${botonCiclo(url, verbo)}
      ${pieCiclo(pie, unsubscribeUrl, siteUrl)}`
  const lineas = [
    `Tu colección vale ${eurosDe(valor)}${Number.isFinite(Number(cambio)) && cambio !== null && Math.round(Number(cambio)) !== 0 ? ` (${Number(cambio) > 0 ? '+' : '−'}${eurosDe(Math.abs(cambio))} este mes)` : ''}`,
    Number(nuevas) > 0 ? `${nuevas} ${nuevas === 1 ? 'carta nueva' : 'cartas nuevas'}` : null,
    est ? `Tu estrella del mes: ${nombreCorto(est.nombre)}, ${pctTexto(est.pct)}` : null,
    exp ? `${exp.nombre}: ${exp.tengo} de ${exp.total} (${pctExp} %)` : null,
  ]
  const text = textoCiclo({ asunto, lineas, url, verbo, pie, unsubscribeUrl })
  return { subject: asunto, html: envoltorio({ preheader: lineas.filter(Boolean).slice(0, 2).join(' · '), contenido, ancho: 600 }), text }
}

// ── 1522: «Tu 2026 en PokeDoc ya está aquí» (el 15 de diciembre) ──
// Lo encola la base (`tu_anio_avisar`, supabase-migration-1522) con
// `{ nombre, cartas, anio }`: las cifras de verdad están en las historias.
export const asuntoDeTuAnio = ({ nombre = '', anio = 2026 } = {}) => (nombre ? `${nombreCorto(nombre)}, tu ${anio} en PokeDoc ya está aquí` : `Tu ${anio} en PokeDoc ya está aquí`)

export function renderTuAnio({ nombre = '', cartas = 0, anio = 2026, siteUrl, unsubscribeUrl, propio = null }) {
  const tipo = 'tu_anio'
  const asunto = sanitizeHeader(asuntoConPropio(asuntoDeTuAnio({ nombre, anio }), propio))
  const { cta: verbo, pie } = textosDeTipo(tipo, propio)
  const url = absoluteUrl(siteUrl, '/tu-2026?ver=1')
  const n = Number(cartas) || 0
  const losas = [
    n > 0 ? { cifra: String(n), texto: n === 1 ? 'carta este año' : 'cartas este año', ruta: '/tu-2026?ver=1' } : null,
    { cifra: 'Tu Pokémon', texto: 'el que más has juntado', ruta: '/tu-2026?ver=1' },
    { cifra: 'Tu forma', texto: 'de coleccionar', ruta: '/tu-2026?ver=1' },
  ].filter(Boolean)
  const intro = limpiarPropio(propio).intro || 'Tus cartas del año, tu carta más cara, tu Pokémon, tu energía y tu forma de coleccionar, contados en historias. Y al final, una imagen para compartir.'
  const contenido = `${cabeceraCiclo({ siteUrl, tipo, titulo: `Tu ${anio} en PokeDoc`, sub: 'Tu año en cartas, en historias' })}
      <tr><td style="padding:20px 24px 0;font-family:${FUENTE};font-size:15px;line-height:1.55;color:#374151;">${escapeHtml(intro)}</td></tr>
      ${losasCiclo(siteUrl, losas)}
      ${botonCiclo(url, verbo)}
      ${pieCiclo(pie, unsubscribeUrl, siteUrl)}`
  const lineas = [n > 0 ? `${n} ${n === 1 ? 'carta' : 'cartas'} este año` : null, 'Tu Pokémon, tu energía y tu forma de coleccionar', 'Y cómo vas frente a toda la comunidad']
  const text = textoCiclo({ asunto, lineas, url, verbo, pie, unsubscribeUrl })
  return { subject: asunto, html: envoltorio({ preheader: lineas.filter(Boolean).slice(0, 2).join(' · '), contenido, ancho: 600 }), text }
}

// Qué pinta cada tipo del ciclo, con su JSON de `preview`.
const PINTA_CICLO = { bienvenida: renderBienvenida, bienvenida_racha: renderRacha, vuelve: renderVuelve, tu_mes: renderTuMes, tu_anio: renderTuAnio }
export const TIPOS_DEL_CICLO = Object.keys(PINTA_CICLO)

// Cada fila de la cola con su pintura. El resumen semanal guarda en
// `preview` un JSON con los temas y la guía (lo encola
// resumen-semanal.mjs); si no parsea — filas antiguas de antes de este
// cambio — cae a la plantilla genérica de siempre y el correo sale
// igual que salía.
// `textos`: los propios del equipo por tipo (`correo_textos`, 1122), o nada.
export function renderFilaDeCola(fila, { siteUrl, unsubscribeUrl, textos = null }) {
  const propio = textos?.[fila?.type] || null
  if (fila?.type === 'weekly_digest') {
    try {
      const carga = JSON.parse(fila.preview)
      if (carga && Array.isArray(carga.temas)) {
        return renderResumenSemanal({ temas: carga.temas, guia: carga.guia || null, noticias: carga.noticias || [], lanzamientos: carga.lanzamientos || [], suben: carga.suben || [], semana: carga.semana || null, tu: carga.tu || null, siteUrl, unsubscribeUrl, propio })
      }
    } catch {}
  }
  // Los del ciclo (1491–1493): su JSON; si no parsea, el genérico.
  if (PINTA_CICLO[fila?.type]) {
    try {
      const carga = JSON.parse(fila.preview)
      if (carga && typeof carga === 'object') return PINTA_CICLO[fila.type]({ ...carga, siteUrl, unsubscribeUrl, propio })
    } catch {}
  }
  return renderEmail({ subject: fila.subject, preview: fila.preview, link: fila.link, siteUrl, unsubscribeUrl, tipo: fila.type, propio })
}

// ────────────────────────────────────────────────────────────
// Todos los correos que mandamos (tanda 350)
// ────────────────────────────────────────────────────────────
//
// «Quiero ver todos los correos que mandamos» (PINGU). Hasta ahora la
// única forma de ver uno era esperar a que te tocara — y así es como se
// vive meses con un botón que lleva a otro sitio.
//
// Esta tabla es la lista, con un ejemplo realista de cada uno: la usa
// /admin → Correos para pintar la vista previa con ESTA MISMA plantilla,
// y la prueba para comprobar que todos tienen enlace, verbo y motivo.
//
// `donde` dice QUIÉN lo encola, que es lo que hace falta saber para
// cambiarlo. Y el enlace de cada ejemplo es el de verdad, con la misma
// forma que escribe quien lo encola: si aquí se ve roto, está roto.
export const EJEMPLOS_DE_CORREO = [
  {
    type: 'private_message',
    donde: 'Disparador de la base (supabase-migration-correo-avisos.sql)',
    subject: 'Ibai te ha enviado un mensaje',
    preview: '¿Te vendría bien jugar la ronda el jueves por la tarde?',
    link: '/mensajes.html?c=6f1d2c0a-1111-2222-3333-444455556666',
  },
  {
    type: 'comment_reply',
    donde: 'Disparador de la base (supabase-migration-correo-avisos.sql)',
    subject: 'Ibai ha respondido a tu comentario',
    preview: 'A mí me pasó lo mismo con la carta de la promo, revisa la marca.',
    link: '/guia/como-leer-una-carta',
  },
  {
    type: 'forum_reply',
    donde: 'Disparador de la base (supabase-migration-correo-foro.sql)',
    subject: 'Ibai ha respondido en «Mazos de Ceruledge en Mega Evolución»',
    preview: 'Yo probaría con dos Buddy-Buddy Poffin antes que con tres.',
    link: '/tema/128',
  },
  {
    type: 'forum_mention',
    donde: 'Disparador de la base (supabase-migration-correo-foro.sql)',
    subject: 'Ibai te ha mencionado en «Dudas del reglamento»',
    preview: '@pingu esto lo sabías tú, ¿no?',
    link: '/tema/131',
  },
  {
    type: 'new_follower',
    donde: 'Disparador de la base (supabase-migration-correo-seguidores.sql)',
    subject: 'Ibai ha empezado a seguirte',
    preview: 'Ya tienes 12 seguidores en PokeDoc.',
    link: '/usuario/ibai',
  },
  {
    type: 'guide_submitted',
    donde: 'Disparador de la base (supabase-migration-aviso-guia-revision.sql)',
    subject: 'Guía nueva para revisar: «Cómo montar tu primer mazo»',
    preview: 'La ha enviado Ibai y está esperando revisión.',
    link: '/admin/',
  },
  {
    type: 'guide_approved',
    donde: 'Disparador de la base (supabase-migration-aviso-guia-revision.sql)',
    subject: 'Tu guía «Cómo montar tu primer mazo» ya está publicada',
    preview: 'Ya se puede leer en PokeDoc.',
    link: '/guia/como-montar-tu-primer-mazo',
  },
  {
    type: 'guide_rejected',
    donde: 'Disparador de la base (supabase-migration-aviso-guia-revision.sql)',
    subject: 'Tu guía «Cómo montar tu primer mazo» necesita cambios',
    preview: 'Falta explicar la regla de las cartas de energía especial.',
    link: '/editor-guia.html?id=8c2a1b40-5555-6666-7777-888899990000',
  },
  {
    type: 'collab_application',
    donde: 'Disparador de la base (supabase-migration-colabora.sql)',
    subject: 'Alguien quiere colaborar en PokeDoc',
    preview: 'Ibai se ha ofrecido para echar una mano. Su solicitud está en /admin.',
    link: '/admin/',
  },
  {
    type: 'torneo_recordatorio',
    donde: 'El barredor (netlify/functions/torneos-barredor.mjs)',
    subject: 'Tu torneo empieza en una hora: Pachanga de inauguración',
    preview: 'Acuérdate de hacer el check-in cuando abra.',
    link: '/torneo?slug=pachanga-de-inauguracion',
  },
  {
    type: 'torneo_ronda',
    donde: 'El barredor (netlify/functions/torneos-barredor.mjs)',
    subject: 'Empieza la ronda 2 — mesa 4 contra Ibai',
    preview: 'Tienes 50 minutos para jugar y reportar el resultado.',
    link: '/torneo?slug=pachanga-de-inauguracion',
  },
  {
    type: 'torneo_partida',
    donde: 'El barredor (netlify/functions/torneos-barredor.mjs)',
    subject: 'Tu rival ha reportado el resultado de la mesa 4',
    preview: 'Dice que has ganado 2-1. Confírmalo o avisa al juez.',
    link: '/torneo?slug=pachanga-de-inauguracion',
  },
  {
    type: 'torneo_plaza',
    donde: 'El barredor (netlify/functions/torneos-barredor.mjs)',
    subject: 'Tienes plaza en Pachanga de inauguración',
    preview: 'Se ha caído alguien y la lista de espera te ha dado sitio.',
    link: '/torneo?slug=pachanga-de-inauguracion',
  },
  {
    type: 'torneo_cancelado',
    donde: 'El barredor (netlify/functions/torneos-barredor.mjs)',
    subject: 'Se ha cancelado Pachanga de inauguración',
    preview: 'No hubo jugadores suficientes. Tu inscripción se ha anulado.',
    link: '/torneos.html',
  },
  {
    type: 'torneo_final',
    donde: 'El barredor (netlify/functions/torneos-barredor.mjs)',
    subject: 'Pachanga de inauguración ha terminado',
    preview: 'Has quedado 3º de 16. Ya puedes ver la clasificación final.',
    link: '/torneo?slug=pachanga-de-inauguracion',
  },
  {
    type: 'torneo_juez',
    donde: 'El barredor (netlify/functions/torneos-barredor.mjs)',
    subject: 'Llamada de juez en la mesa 4',
    preview: 'Ibai ha pedido un juez en Pachanga de inauguración.',
    link: '/torneo?slug=pachanga-de-inauguracion',
  },
  {
    // El tablón del torneo (878): un aviso del organizador a los inscritos.
    type: 'torneo_aviso',
    donde: 'torneos_tablon_escribir (supabase-migration-878-tablon-torneo.sql)',
    subject: 'Aviso del torneo — Liga FDN',
    preview: 'La ronda 2 empieza a las 19:30; id yendo a vuestras mesas.',
    link: '/torneo?slug=liga-fdn',
  },
  {
    type: 'torneo_jornada',
    donde: 'ligas-jornadas (netlify/functions/ligas-jornadas.mjs, 1302)',
    subject: 'Mañana, Jornada 6 de la Liga FDN',
    preview: 'Jueves 13 a las 19:00. Aún no has mandado tu lista.',
    link: '/torneo?slug=liga-fdn',
  },
  {
    // Las tiendas (1067): a un email sin cuenta, al decidir en /admin.
    type: 'tienda_aceptada',
    donde: 'Al aceptar en /admin → Tiendas (netlify/functions/tienda-decidir.mjs)',
    subject: 'El Rincón del Entrenador ya puede entrar en PokeDoc',
    preview: 'Hola, Ane: hemos aceptado a El Rincón del Entrenador. Crea la cuenta de la tienda desde el botón: sirve una vez, con este email, durante 14 días.',
    link: '/alta-tienda?i=6f1d2c0a-1111-2222-3333-444455556666',
  },
  {
    type: 'tienda_rechazada',
    donde: 'Al rechazar en /admin → Tiendas (netlify/functions/tienda-decidir.mjs)',
    subject: 'Tu solicitud de tienda en PokeDoc',
    preview: 'Hola, Ane: gracias por querer traer El Rincón del Entrenador a PokeDoc. De momento no podemos abrir más tiendas; te escribiremos cuando abramos.',
    link: '/',
  },
  {
    type: 'creador_post_quitado',
    donde: 'Al quitar un post desde el perfil de un creador (quitar_post_de_creador, migración 1602)',
    subject: 'Hemos quitado un post de tu perfil',
    preview: '«Abro una caja de 36 sobres» no es un post con PokeDoc: en tu perfil van los posts donde sale la web, sus datos o una mención.',
    link: '/creadores/unete#cuenta',
  },
  {
    type: 'weekly_digest',
    donde: 'Función programada (netlify/functions/resumen-semanal.mjs), lunes 08:10 UTC',
    subject: 'Lo mejor de PokeDoc esta semana',
    link: '/foro',
    // El semanal guarda el contenido ESTRUCTURADO en `preview`: la
    // plantilla del resumen lo lee de ahí. El ejemplo lleva el mismo
    // JSON que encola la función.
    preview: JSON.stringify({
      noticias: [{ titulo: 'Reveladas las cartas del 30 aniversario', slug: 'cartas-30-aniversario', portada: '/assets/images/og-default.png' }],
      temas: [
        { id: 128, titulo: 'Mazos de Ceruledge en Mega Evolución', mensajes: 24 },
        { id: 131, titulo: 'Dudas del reglamento', mensajes: 11 },
      ],
      guia: { titulo: 'Cómo montar tu primer mazo', slug: 'como-montar-tu-primer-mazo', minutos: 8 },
      // Las tres que más suben (1488), con su foto en PNG.
      suben: [
        { nombre: 'Charizard ex', ruta: '/carta/sv03.5-199', imagen: 'https://assets.tcgdex.net/en/sv/sv03.5/199/low.png', pct: 38 },
        { nombre: 'Umbreon ex', ruta: '/carta/sv08.5-161', imagen: 'https://assets.tcgdex.net/en/sv/sv08.5/161/low.png', pct: 21 },
        { nombre: 'Charizard ex', ruta: '/carta/sv04.5-234', imagen: 'https://assets.tcgdex.net/en/sv/sv04.5/234/low.png', pct: 17 },
      ],
      lanzamientos: [{ nombre: 'Ascended Heroes', fecha: '2026-11-28' }],
      semana: { desde: '2026-11-20', hasta: '2026-11-26' },
    }),
  },
  // El ciclo (1491–1493): los encola correos-ciclo.mjs con su JSON en `preview`.
  {
    type: 'bienvenida',
    donde: 'Función programada (netlify/functions/correos-ciclo.mjs), cada hora: al crear la cuenta',
    subject: 'Te damos la bienvenida a PokeDoc, Ana',
    link: '/retos',
    preview: JSON.stringify({ nombre: 'Ana' }),
  },
  {
    type: 'bienvenida_racha',
    donde: 'Función programada (netlify/functions/correos-ciclo.mjs): a los tres días, si no ha vuelto',
    subject: 'Ana, tu primera racha te espera',
    link: '/retos',
    preview: JSON.stringify({ nombre: 'Ana' }),
  },
  {
    type: 'vuelve',
    donde: 'Función programada (netlify/functions/correos-ciclo.mjs): a las tres semanas sin entrar, uno cada 60 días',
    subject: 'Tu colección ha subido 18 € mientras no estabas',
    link: '/',
    preview: JSON.stringify({
      cambio: 18.4,
      valor: 531.6,
      bajadas: [
        { nombre: 'Umbreon ex', ruta: '/carta/sv08.5-161', imagen: 'https://assets.tcgdex.net/en/sv/sv08.5/161/low.png', pct: -12 },
        { nombre: 'Charizard ex', ruta: '/carta/sv04.5-234', imagen: 'https://assets.tcgdex.net/en/sv/sv04.5/234/low.png', pct: -8 },
      ],
      guias: 2,
      guia: { titulo: 'Cómo montar tu primer mazo', slug: 'como-montar-tu-primer-mazo' },
      lanzamiento: { nombre: 'Ascended Heroes' },
    }),
  },
  {
    type: 'tu_mes',
    donde: 'Función programada (netlify/functions/correos-ciclo.mjs): los días 1 a 5 de cada mes',
    subject: 'Tu noviembre: 1.284 € y 47 cartas nuevas',
    link: '/mi-coleccion',
    preview: JSON.stringify({
      mes: '2026-11',
      valor: 1284,
      cambio: 72,
      pct: 6,
      nuevas: 47,
      estrella: { nombre: 'Charizard ex', ruta: '/carta/sv03.5-199', imagen: 'https://assets.tcgdex.net/en/sv/sv03.5/199/low.png', pct: 32, precio: 118 },
      expansion: { nombre: 'Mega Evolución', tengo: 154, total: 188 },
    }),
  },
  {
    type: 'tu_anio',
    donde: 'La base (pg_cron, supabase-migration-1522): del 15 al 21 de diciembre, una vez a quien ha apuntado cartas este año',
    subject: 'Lauyks, tu 2026 en PokeDoc ya está aquí',
    link: '/tu-2026?ver=1',
    preview: JSON.stringify({ nombre: 'Lauyks', cartas: 214, anio: 2026 }),
  },
]
