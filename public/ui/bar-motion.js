// En changeant d'onglet, la barre des filtres se replie ou se déplie, et la liste suit sans sauter.
const TIMING = { duration: 240, easing: "ease-out" };

const shown = (node) => node.getClientRects().length > 0;

// Une copie de ce qui disparaît, qui s'en va par le haut.
function leave(node, box) {
  const ghost = node.cloneNode(true);
  for (const part of [ghost, ...ghost.querySelectorAll("[id]")]) part.removeAttribute("id");
  ghost.setAttribute("aria-hidden", "true");
  Object.assign(ghost.style, { position: "fixed", top: `${box.top}px`, left: `${box.left}px`, width: `${box.width}px`, height: `${box.height}px`, margin: "0", pointerEvents: "none" });
  document.querySelector("main").append(ghost);
  ghost.animate([{ transform: "none", opacity: 1 }, { transform: `translateY(-${box.height}px)`, opacity: 0 }], { ...TIMING, fill: "forwards" }).finished.then(() => ghost.remove());
}

const enter = (node) => node.animate([{ transform: `translateY(-${node.offsetHeight}px)`, opacity: 0 }, { transform: "none", opacity: 1 }], TIMING);

export function settle(change) {
  if (matchMedia("(prefers-reduced-motion: reduce)").matches) return change();
  const bar = document.getElementById("filter-bar");
  const seg = document.getElementById("owned-seg");
  const grid = document.getElementById("works-grid");
  const before = [bar, seg].map((node) => ({ node, was: shown(node), box: node.getBoundingClientRect(), copy: node.cloneNode(true) }));
  const top = grid.getBoundingClientRect().top;
  change();
  // La barre entière si elle apparaît ou disparaît, sinon le seul choix « Chez moi ».
  const moved = before.find(({ node, was }) => shown(node) !== was);
  if (moved) {
    if (moved.was) leave(moved.copy, moved.box);
    else enter(moved.node);
  }
  const by = top - grid.getBoundingClientRect().top;
  // « transform » s'ajoute au glissement de côté, qui utilise « translate ».
  if (by) grid.animate([{ transform: `translateY(${by}px)` }, { transform: "none" }], TIMING);
}
