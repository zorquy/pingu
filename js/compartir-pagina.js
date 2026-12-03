import { destinoCompartido } from './compartir-puro.js'

const p = new URLSearchParams(window.location.search)
window.location.replace(destinoCompartido({ url: p.get('url') || '', text: p.get('text') || '', title: p.get('title') || '' }))
