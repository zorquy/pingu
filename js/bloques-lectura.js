
import { escapeHtml } from './app.js'
import { parseBBCode } from './bbcode.js'
import { sanitizeRichText } from './richtext-format.js'

export function renderReferenceBlock(block, headings = []) {
  switch (block.type) {
    case 'richtext': {
      const clean = sanitizeRichText(block.html || '')
      if (typeof DOMParser === 'undefined') return clean
      const doc = new DOMParser().parseFromString(clean, 'text/html')
      doc.querySelectorAll('h2, h3').forEach((h) => {
        const id = `section-${headings.length}`
        h.id = id
        headings.push({ id, text: h.textContent, nivel: h.tagName === 'H3' ? 3 : 2 })
      })
      return doc.body.innerHTML
    }
    case 'heading': {
      const id = `section-${headings.length}`
      headings.push({ id, text: block.text, nivel: 2 })
      return `<h2 id="${id}">${escapeHtml(block.text || '')}</h2>`
    }
    case 'paragraph':
      return `<p>${parseBBCode(block.text || '')}</p>`
    case 'image':
      return block.url ? `<img loading="lazy" src="${block.url}" alt="${escapeHtml(block.caption || '')}" onerror="this.style.display='none'">` : ''
    case 'list':
      return `<ul>${(block.items || []).map((i) => `<li>${escapeHtml(i)}</li>`).join('')}</ul>`
    case 'highlight':
      return `<div class="block-highlight">${parseBBCode(block.text || '')}</div>`
    default:
      return ''
  }
}

export function renderReferenceBlocksHtml(blocks, headings = []) {
  return (blocks || []).map((b) => renderReferenceBlock(b, headings)).join('')
}

