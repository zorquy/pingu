import { icon } from '../icons.js'

export const ICONOS_COLECCION = {
  pokedex: (size) =>
    icon(
      '<rect x="3" y="3" width="18" height="18" rx="4"></rect>' +
        '<circle cx="8.5" cy="8.5" r="2.3"></circle>' +
        '<path d="M14 8.5h.01"></path>' +
        '<path d="M7.5 15.5h9"></path>',
      size
    ),
  sliders: (size) =>
    icon(
      '<path d="M4 6h10M18 6h2M4 12h4M12 12h8M4 18h12M20 18h0"></path>' +
        '<circle cx="16" cy="6" r="2"></circle>' +
        '<circle cx="10" cy="12" r="2"></circle>' +
        '<circle cx="18" cy="18" r="2"></circle>',
      size
    ),
  // «La quiero» (751). Lo usan también /carta y la hoja «Tú».
  corazon: (size) =>
    icon('<path d="M20.8 4.6a5.5 5.5 0 0 0-7.8 0L12 5.7l-1-1.1a5.5 5.5 0 0 0-7.8 7.8l1 1.1L12 21.2l7.8-7.8 1-1.1a5.5 5.5 0 0 0 0-7.8z"></path>', size),
}
