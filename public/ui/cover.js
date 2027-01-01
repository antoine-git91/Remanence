// La couverture d'une œuvre : son image, ou le même remplacement partout (l'icône film ou livre).
// `cls` donne la taille, celle de l'endroit où elle s'affiche ; cover.css donne l'allure du remplacement.
const attr = (text) => String(text).replace(/&/g, "&amp;").replace(/"/g, "&quot;").replace(/</g, "&lt;");

export const noCover = (universe, cls = "") =>
  `<span class="${cls} cover" aria-hidden="true"><svg class="ico" aria-hidden="true"><use href="#i-${universe === "film" ? "film" : "book"}"></use></svg></span>`;

export function cover(src, { universe, cls = "", alt = "", lazy = false } = {}) {
  if (!src) return noCover(universe, cls);
  return `<img${cls ? ` class="${cls}"` : ""} src="${attr(src)}" alt="${attr(alt)}"${lazy ? ' loading="lazy"' : ""} data-cover-of="${universe === "film" ? "film" : "livre"}" />`;
}

// Une image qui ne charge pas prend le même remplacement.
document.addEventListener(
  "error",
  (e) => {
    const img = e.target;
    if (img.tagName === "IMG" && img.dataset.coverOf) img.outerHTML = noCover(img.dataset.coverOf, img.className);
  },
  true
);
