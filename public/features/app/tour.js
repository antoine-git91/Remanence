// Visite guidée : quelques écrans à la première connexion, puis depuis l'Aide.
// Les captures (données inventées) se refont avec tests/captures_visite.py.
import { fetchJson } from "../../js/data/api.js";
import { preferences } from "./preferences.js";

const SLIDES = [
  ["ajouter", "Ajoute tes œuvres", "Touche + : cherche un titre, photographie une couverture ou toute une étagère, ou saisis à la main."],
  ["suivre", "Suis ta lecture", "Sur la fiche, mets à jour ta page. Une fois terminée, note l'œuvre. Tes impressions gardent ce qui t'a marqué."],
  ["coach", "Parle avec le coach", "Il débat avec toi et t'aide quand tu bloques, sans dévoiler la suite. Il peut se tromper."],
  ["proposer", "Découvre la suite", "Dans À découvrir, « Me proposer » s'appuie sur tes notes et impressions."],
];

const modal = document.getElementById("modal-tour");
const el = (id) => document.getElementById(`tour-${id}`);
let index = 0;

function show(i) {
  index = Math.max(0, Math.min(SLIDES.length - 1, i));
  const [image, title, text] = SLIDES[index];
  el("img").src = `/img/visite-${image}.webp`;
  el("img").alt = `Capture : ${title}`;
  el("title").textContent = title;
  el("text").textContent = text;
  el("dots").innerHTML = SLIDES.map((_, n) => `<span${n === index ? ' class="on"' : ""}></span>`).join("");
  el("prev").style.visibility = index ? "visible" : "hidden";
  el("next").textContent = index === SLIDES.length - 1 ? "C'est parti" : "Suivant";
}

el("next").addEventListener("click", () => (index === SLIDES.length - 1 ? modal.close() : show(index + 1)));
el("prev").addEventListener("click", () => show(index - 1));
el("skip").addEventListener("click", () => modal.close());

// Glisser le doigt fait aussi défiler.
let startX = null;
modal.addEventListener("touchstart", (e) => (startX = e.touches[0].clientX), { passive: true });
modal.addEventListener("touchend", (e) => {
  const moved = e.changedTouches[0].clientX - (startX ?? e.changedTouches[0].clientX);
  if (Math.abs(moved) > 50) show(index + (moved < 0 ? 1 : -1));
});

export function showTour() {
  show(0);
  modal.showModal();
}

// Seulement si le serveur dit qu'elle n'a pas été vue ; se termine quand elle est fermée.
export function firstTour() {
  if (preferences.tour !== "non") return Promise.resolve();
  return new Promise((resolve) => {
    modal.addEventListener(
      "close",
      () => {
        preferences.tour = "oui";
        fetchJson("/api/settings", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ key: "tour", value: "oui" }) }).catch(() => {});
        resolve();
      },
      { once: true }
    );
    showTour();
  });
}
