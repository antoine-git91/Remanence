// Affiche ou couverture en grand. Une loupe posée sur une vignette ne choisit rien, elle montre.
import { icon } from "../js/core/icons.js";
import { escapeHtml } from "../js/core/utils.js";

export function zoom(src, alt = "") {
  if (!src) return;
  const large = document.getElementById("zoom-img");
  // Les vignettes TMDb sont petites : on demande la grande.
  large.src = src.replace("/t/p/w92/", "/t/p/w500/");
  large.alt = alt;
  document.getElementById("modal-zoom").showModal();
}

export const loupe = (src) =>
  src ? `<button type="button" class="loupe" data-zoom="${escapeHtml(src)}" aria-label="Agrandir l'image">${icon("zoom")}</button>` : "";

document.addEventListener(
  "click",
  (e) => {
    const target = e.target.closest?.("[data-zoom]");
    if (!target) return;
    e.preventDefault();
    e.stopPropagation();
    zoom(target.dataset.zoom);
  },
  true
);
