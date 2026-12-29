({ css, j, n, R, S, C, ult, pc }) => {
  const st = document.createElement('style'); st.textContent = css; document.head.append(st)
  const T = { carta: '¿Qué carta es?', caro: '¿Más caro o más barato?', silueta: '¿Quién es ese Pokémon?', ordena: 'Ordena por precio', expansion: '¿De qué expansión es?', parejas: 'Parejas' }
  const t = document.querySelector('.bm-cab-titulo small'); if (t && !pc) { t.textContent = T[j]; t.style.cssText = 'text-transform:none;font:600 18px var(--font-display);letter-spacing:0;color:var(--text)' }
  if (/F$/.test(n)) {
    if (j === 'carta' && !pc) { const f = document.querySelector('.rj-final'); const g = document.createElement('div'); g.style.cssText = 'display:grid;gap:4px'; g.innerHTML = ult.map((x) => `<div style="display:flex;gap:4px">${x.p.map((e) => `<i style="width:34px;height:12px;border-radius:4px;background:${{ si: '#34d399', casi: '#fbbf24', no: 'var(--border)' }[e]}"></i>`).join('')}</div>`).join(''); (f.querySelector('.rj-final-titulo') || f.firstElementChild).after(g) }
    if (j === 'parejas') document.querySelector('#paMesa')?.remove()
    return
  }
  const rx = (r) => { const d = document.createElement('div'); d.className = 'rx'; d.innerHTML = `<b>${r[0]}</b><span>${r[1]}</span>`; return d }
  const sec = document.querySelector('main > section')
  if (j === 'carta') {
    const lis = S.map((d) => { const c = C[d.id]; return `<li class="${{ bien: 'bien', pista: 'pis', cerrada: 'cer' }[d.estado]}"><span>${d.estado === 'bien' ? '✓ ' : ''}${d.rotulo}</span><b>${d.texto}</b></li>` }).join('')
    if (pc) { document.querySelector('#cdPistas').outerHTML = `<ul class="dx">${lis}</ul>`; document.querySelector('.cd-acciones').after(rx(R)); document.querySelectorAll('.cd-casilla').forEach((x) => { if (x.textContent === 'sm') x.textContent = 'Sol y Luna' }); document.querySelectorAll('.cd-casilla').forEach((x) => { if (x.firstChild?.nodeValue === 'sv') x.firstChild.nodeValue = 'Escarlata y Púrpura' }); return }
    const foto = document.querySelector('.cd-recorte'); foto.style.cssText = 'width:min(100%,calc((100dvh - 402px)*.716));margin:0'; const ac = document.querySelector('.cd-acciones'); ac.style.margin = 0
    document.querySelector('.cd-gastados').remove(); sec.innerHTML = ''; sec.append(ac); const s = document.createElement('div'); s.className = 'sx'; s.innerHTML = Array.from({ length: 6 }, (_, i) => `<div><i class="${i === ult.length ? 'ya' : ''}" ${ult[i] ? `style="background-image:url(${ult[i].foto})"` : ''}></i><p>${ult[i] ? ult[i].p.map((x) => `<s class="${x}"></s>`).join('') : ''}</p></div>`).join(''); sec.append(s)
    const h = document.createElement('div'); h.className = 'hueco'; h.append(foto); sec.append(h, rx(R)); sec.insertAdjacentHTML('beforeend', `<ul class="dx">${lis}</ul>`); return
  }
  const donde = { caro: '.mcr-acciones', silueta: '.qe-opciones', ordena: '.op-acciones', expansion: '.qx-lado', parejas: '.pa-mesa' }[j]; const e = document.querySelector(donde)
  if (pc && (j === 'expansion')) e.prepend(rx(R)); else if (pc && j === 'silueta') { const w = document.createElement('div'); w.style.cssText = 'display:grid;gap:16px'; e.before(w); w.append(rx(R), e) } else e.before(rx(R))
}
