// Les petits mouvements : une carte qui s'en va, le choix qui remonte, la lueur sur ce qui vient d'arriver.
// Réglés ici et dans motion.css ; rien ici ne connaît les œuvres.
const still = () => window.matchMedia("(prefers-reduced-motion: reduce)").matches;
const wait = (ms) => new Promise((done) => setTimeout(done, ms));
const play = (element, frames, duration) =>
  element.animate(frames, { duration: still() ? 0 : duration, easing: "ease", fill: "forwards" }).finished;
const slide = (element) => play(element, { opacity: 0, transform: "translateX(-2rem)" }, 300);

// La carte reste un instant, le temps de lire « ajouté », puis glisse et se referme.
export async function leave(card) {
  card.style.pointerEvents = "none";
  await wait(800);
  await slide(card);
  card.style.overflow = "hidden";
  const gap = parseFloat(getComputedStyle(card.parentElement).rowGap) || 0;
  await play(card, [{ height: `${card.offsetHeight}px` }, { height: "0px", paddingTop: 0, paddingBottom: 0, borderWidth: 0, marginBottom: `${-gap}px` }], 250);
  card.remove();
}

// Entre plusieurs cartes : les autres s'en vont, celle choisie remonte à leur place.
export async function keepOnly(chosen) {
  const others = [...chosen.parentElement.children].filter((card) => card !== chosen);
  await Promise.all(others.map(slide));
  const from = chosen.getBoundingClientRect().top;
  others.forEach((card) => card.remove());
  const by = from - chosen.getBoundingClientRect().top;
  if (by) await play(chosen, [{ transform: `translateY(${by}px)` }, { transform: "none" }], 300);
}

// Ce qui vient d'être ajouté reçoit sa lueur dès qu'aucune fenêtre ne le cache. Repéré par `data-ids`.
const pending = new Set();
export const arrive = (id) => pending.add(String(id));

export function welcome() {
  if (!pending.size || document.querySelector("dialog[open]")) return;
  for (const id of pending) {
    const element = document.querySelector(`[data-ids~="${CSS.escape(id)}"]`);
    if (!element?.offsetParent) continue;
    pending.delete(id);
    element.classList.add("arrive");
    element.addEventListener("animationend", (e) => e.animationName === "motion-glow" && element.classList.remove("arrive"));
  }
}

document.addEventListener("close", () => requestAnimationFrame(welcome), true);
