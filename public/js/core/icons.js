// Icônes vectorielles au trait, définies dans index.html (<symbol id="i-…">). Elles prennent la couleur du texte.
export const icon = (name, lead = false) => `<svg class="ico${lead ? " ico--lead" : ""}" aria-hidden="true"><use href="#i-${name}"></use></svg>`;

// Remplace le contenu d'un élément par une icône suivie, au besoin, d'un texte.
export function setIcon(element, name, text = "") {
  element.innerHTML = icon(name, Boolean(text));
  if (text) element.append(" ", text);
  return element;
}
