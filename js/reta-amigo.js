// «Reta a un amigo» en pantalla (tanda 1493). Lo puro está en reta-puro.js.
// Tres piezas que usan los seis retos:
//   · `llegadaDeReta`: al abrir un reto con ?reta=, el aviso de arriba («Ana
//     ha hecho 4/5 hoy. ¿Le ganas?»); y se guarda para el final y como
//     padrino si crea la cuenta (lo consume onboarding.js, como /r/<usuario>).
//   · `caraACaraHtml`: al acabar, tu marcador contra el suyo.
//   · `engancharReta`: el botón «Retar a un amigo» (y «Devolverle el reto»):
//     el enlace por la hoja del móvil o, si no la hay, una ventana con Copiar
//     y WhatsApp.
// Va aparte de retos-ui.js porque ese lo baja la portada (home.js).
import { escapeHtml } from './html.js'
import { icons } from './icons.js'
import { enlaceDeReta, retaDeLaDireccion, duelo, TITULO_DEL_DUELO, textoDeReta, fraseDeLlegada } from './reta-puro.js'

const clave = (juego) => `pd-reta-${juego}`
function leer(juego) {
  try { return JSON.parse(sessionStorage.getItem(clave(juego)) || 'null') } catch { return null }
}
function guardar(juego, reta) {
  try { sessionStorage.setItem(clave(juego), JSON.stringify(reta)) } catch {}
}

export function llegadaDeReta({ juego, dia, titulo, antesDe }) {
  const reta = retaDeLaDireccion(location.search)
  if (!reta) return null
  guardar(juego, reta)
  // El padrino, si aún no hay otro apuntado: al crear la cuenta, quien te retó
  // te ha invitado (y los dos os lleváis el protector al jugar tu primer reto).
  if (reta.usuario) {
    try { if (!localStorage.getItem('pokedoc-referido')) localStorage.setItem('pokedoc-referido', reta.usuario) } catch {}
  }
  const caja = document.createElement('p')
  caja.className = 'rj-reta-llega'
  caja.setAttribute('role', 'note')
  const pintar = (nombre) => {
    caja.innerHTML = `${icons.users(18)}<span><b>${escapeHtml(fraseDeLlegada(reta, { hoy: dia, nombre, titulo }))}</b><small>Es el mismo reto para los dos, y se juega sin cuenta.</small></span>`
  }
  pintar(null)
  antesDe?.insertAdjacentElement('afterend', caja)
  // Su nombre de cara a la gente, si lo tiene (el usuario va en el enlace).
  if (reta.usuario) {
    import('./supabase.js')
      .then(({ supabase }) => supabase.from('user_profiles').select('display_name, username').ilike('username', reta.usuario).maybeSingle())
      .then(({ data }) => {
        const nombre = data?.display_name || data?.username || null
        if (!nombre) return
        guardar(juego, { ...reta, nombre })
        pintar(nombre)
      })
      .catch(() => {})
  }
  return reta
}

// El cara a cara del final; nada si no llegaste retado a ESTE día.
export function caraACaraHtml({ juego, dia, p, cuenta }) {
  const reta = leer(juego)
  if (!reta || !reta.cuenta || reta.dia !== dia) return ''
  const r = duelo(juego, p, reta.p)
  const nombre = reta.nombre || reta.usuario || 'Quien te retó'
  return `<div class="rj-duelo rj-duelo-${r}" aria-label="${escapeHtml(`Tú ${cuenta}, ${nombre} ${reta.cuenta}`)}">
    <div class="rj-duelo-lado${r === 'ganas' ? ' gana' : ''}"><b>${escapeHtml(cuenta)}</b><small>Tú</small></div>
    <em aria-hidden="true">VS</em>
    <div class="rj-duelo-lado${r === 'pierdes' ? ' gana' : ''}"><b>${escapeHtml(reta.cuenta)}</b><small>${escapeHtml(nombre)}</small></div>
    <p class="rj-duelo-titulo">${escapeHtml(TITULO_DEL_DUELO[r])}</p>
  </div>`
}

// El botón de retar (todos los `[data-reta]` de `raiz`).
export function engancharReta(raiz, { juego, ruta, dia, titulo, p, cuenta }) {
  for (const b of raiz?.querySelectorAll('[data-reta]') || []) {
    b.addEventListener('click', async () => {
      let usuario = null
      try {
        const { getSession, getProfile } = await import('./app.js')
        const s = await getSession()
        if (s?.user?.id) usuario = (await getProfile(s.user.id))?.username || null
      } catch {}
      const enlace = enlaceDeReta({ ruta, usuario, p, cuenta, dia, origen: location.origin })
      const texto = textoDeReta({ titulo, cuenta })
      if (navigator.share) {
        try {
          await navigator.share({ title: `Te reto a «${titulo}»`, text: texto, url: enlace })
          return
        } catch (e) {
          if (e?.name === 'AbortError') return
        }
      }
      abrirHoja({ enlace, texto, juego })
    })
  }
}

function abrirHoja({ enlace, texto }) {
  let d = document.getElementById('rjRetaHoja')
  if (!d) {
    d = document.createElement('dialog')
    d.id = 'rjRetaHoja'
    d.className = 'rj-reta-hoja'
    document.body.append(d)
    d.addEventListener('click', (e) => { if (e.target === d || e.target.closest('[data-cerrar]')) d.close() })
  }
  const wa = `https://wa.me/?text=${encodeURIComponent(`${texto}\n${enlace}`)}`
  d.innerHTML = `<div class="rj-reta-caja">
      <div class="rj-reta-cab"><h2>Reta a un amigo</h2><button type="button" class="rj-reta-cerrar" data-cerrar aria-label="Cerrar">${icons.x(18)}</button></div>
      <p class="subtext">Juega el mismo reto que tú, sin cuenta. Si se la crea con tu enlace, al jugar su primer reto os lleváis un protector de racha cada uno.</p>
      <div class="rj-reta-enlace"><input type="text" id="rjRetaEnlace" readonly value="${escapeHtml(enlace)}" aria-label="Tu enlace"><button type="button" class="btn-secondary" id="rjRetaCopiar">Copiar</button></div>
      <a class="btn-primary" href="${escapeHtml(wa)}" target="_blank" rel="noopener">Enviar por WhatsApp</a>
    </div>`
  d.querySelector('#rjRetaCopiar').addEventListener('click', async (e) => {
    const campo = d.querySelector('#rjRetaEnlace')
    try { await navigator.clipboard.writeText(`${texto}\n${enlace}`); e.target.textContent = 'Copiado' } catch { campo.select() }
  })
  if (!d.open) d.showModal()
}
