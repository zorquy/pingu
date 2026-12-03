import { listaDeMazoGuardado } from './partidas-mazos.js'
import { deducirIconos, dexesDeNombre } from './torneos/arquetipos.js'
import { spriteDeCarta, spriteDeObjeto, urlDeSprite, atributosDeRespaldo } from './torneos/sprites-pokemon.js'
import { escapeHtml } from './html.js'

export function spritesDeMazoGuardado(cards, filaDe) {
  const lista = listaDeMazoGuardado(cards, filaDe)
  return lista.pokemon.length ? deducirIconos(lista).map((i) => spriteDeCarta(i.nombre)).filter(Boolean) : []
}

export function dexesDeMazoGuardado(cards, filaDe) {
  const lista = listaDeMazoGuardado(cards, filaDe)
  if (!lista.pokemon.length) return []
  return deducirIconos(lista).map((i) => dexesDeNombre(i.nombre)[0]).filter(Boolean).slice(0, 2)
}

export function spritesHtml(urls, clase, tam = 96) {
  return urls.map((u) => `<img class="${clase}" src="${escapeHtml(u)}" alt="" width="${tam}" height="${tam}" loading="lazy"${atributosDeRespaldo(u)} />`).join('')
}

export function spritesDeNombreDeMazo(nombre) {
  const urls = dexesDeNombre(nombre || '').slice(0, 2).map(urlDeSprite).filter(Boolean)
  if (urls.length) return urls
  const objeto = spriteDeObjeto(nombre || '')
  return objeto ? [objeto] : []
}
