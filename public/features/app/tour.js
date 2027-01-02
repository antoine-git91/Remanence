// Visite guidée : quatre écrans, proposés à la première connexion, puis depuis l'Aide.
// Les captures (données inventées) se refont avec tests/captures_visite.py.
import "./first-run-window.js";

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
  el("img").parentElement.classList.toggle("tour__phone--bottom", image === "suivre");
  el("count").textContent = `${index + 1} sur ${SLIDES.length}`;
  el("title").textContent = title;
  el("text").textContent = text;
  el("prev").style.display = index ? "" : "none";
  el("next").textContent = index === SLIDES.length - 1 ? "C'est parti" : "Suivant";
}

el("next").addEventListener("click", () => (index === SLIDES.length - 1 ? modal.close() : show(index + 1)));
el("prev").addEventListener("click", () => show(index - 1));
el("skip").addEventListener("click", () => modal.close());

// Glisser le doigt de côté fait aussi défiler ; vers le bas, la fenêtre se baisse.
let start = null;
modal.addEventListener("touchstart", (e) => (start = e.touches[0]), { passive: true });
modal.addEventListener("touchend", (e) => {
  if (!start) return;
  const dx = e.changedTouches[0].clientX - start.clientX;
  const dy = e.changedTouches[0].clientY - start.clientY;
  if (Math.abs(dx) > 50 && Math.abs(dx) > Math.abs(dy)) show(index + (dx < 0 ? 1 : -1));
});

// Se termine quand la visite est fermée.
export function showTour() {
  show(0);
  modal.showModal();
  return new Promise((resolve) => modal.addEventListener("close", resolve, { once: true }));
}
