// Glisser passe d'un état à l'autre sur la liste, et de Portrait à Bilan dans le profil.
import { state } from "../../js/core/state.js";

const VIEWS = ["a_voir", "en_cours", "termine"];
const tabs = document.querySelector(".subtabs");
const main = document.querySelector("main");
const grid = () => document.getElementById("works-grid");

// Ce qu'on fait glisser selon l'écran : l'onglet actif, leur nombre, le bloc qui bouge et la façon d'en changer.
function strip() {
  if (!state.page) {
    return {
      at: VIEWS.indexOf(state.view),
      count: VIEWS.length,
      node: grid,
      go: (next) => tabs.querySelector(`[data-view="${VIEWS[next]}"]`).click(),
      mark: place,
    };
  }
  if (state.page !== "profile") return null;
  const buttons = [...document.querySelectorAll(".profile-tabs button")];
  const shown = () => document.querySelector('#stats-panel > [data-panel^="profil-"]:not(.hidden)');
  return { at: buttons.findIndex((b) => b.getAttribute("aria-selected") === "true"), count: buttons.length, node: shown, go: (next) => buttons[next].click(), mark: () => {} };
}
let drag = null;
let swallow = false;

// Le repère sous l'onglet actif : 0, 1 ou 2, et les positions entre les deux pendant le geste.
export const place = (position) => tabs.style.setProperty("--pos", String(position));

const scrollsSideways = (node) => {
  for (; node && node !== main; node = node.parentElement) {
    if (node.scrollWidth > node.clientWidth + 1 && /auto|scroll/.test(getComputedStyle(node).overflowX)) return true;
  }
  return false;
};

main.addEventListener("pointerdown", (e) => {
  swallow = false;
  if (e.pointerType !== "touch" || !e.isPrimary || !strip() || document.querySelector("dialog[open]") || document.body.classList.contains("selecting")) return;
  // Les bords restent au geste « retour » du téléphone.
  if (e.clientX < 24 || e.clientX > innerWidth - 24 || scrollsSideways(e.target)) return;
  drag = { ...strip(), id: e.pointerId, x: e.clientX, y: e.clientY, dx: 0, on: false };
});

main.addEventListener("pointermove", (e) => {
  if (!drag || e.pointerId !== drag.id) return;
  const dx = e.clientX - drag.x;
  const dy = e.clientY - drag.y;
  if (!drag.on) {
    if (Math.abs(dy) > 12 && Math.abs(dy) > Math.abs(dx)) return void (drag = null);
    if (Math.abs(dx) < 12 || Math.abs(dx) < Math.abs(dy) * 1.3) return;
    drag.on = true;
    main.setPointerCapture(e.pointerId);
    tabs.classList.add("subtabs--drag");
    drag.moving = drag.node();
  }
  // Au bout de la série, la liste résiste.
  const next = drag.at - Math.sign(dx);
  drag.dx = next < 0 || next >= drag.count ? dx / 4 : dx;
  drag.moving.style.translate = `${drag.dx}px 0`;
  drag.mark(Math.min(drag.count - 1, Math.max(0, drag.at - drag.dx / innerWidth)));
});

function release(e) {
  if (!drag || e.pointerId !== drag.id) return;
  const { on, dx, at, count, moving, node, go: change, mark } = drag;
  drag = null;
  if (!on) return;
  tabs.classList.remove("subtabs--drag");
  const next = at - Math.sign(dx);
  const go = e.type === "pointerup" && Math.abs(dx) > Math.min(90, innerWidth / 4) && next >= 0 && next < count;
  moving.style.translate = "";
  if (!go) {
    mark(at);
    moving.animate([{ translate: `${dx}px 0` }, { translate: "0 0" }], { duration: 180, easing: "ease-out" });
    swallow = true;
    return;
  }
  turn(dx, node, () => change(next));
  // Après, sinon le clic qui change d'onglet serait avalé avec celui du doigt relevé.
  swallow = true;
}
main.addEventListener("pointerup", release);
main.addEventListener("pointercancel", release);

// La liste quittée continue sa course pendant que la suivante arrive, collée à elle : on tire une seule bande.
function turn(dx, node, change) {
  if (matchMedia("(prefers-reduced-motion: reduce)").matches) return change();
  const old = node();
  const box = old.getBoundingClientRect();
  const ghost = old.cloneNode(true);
  for (const node of [ghost, ...ghost.querySelectorAll("[id]")]) node.removeAttribute("id");
  ghost.setAttribute("aria-hidden", "true");
  Object.assign(ghost.style, { position: "fixed", top: `${box.top}px`, left: `${box.left}px`, width: `${box.width}px`, margin: "0", pointerEvents: "none" });
  change();
  // Le nouvel écran est repéré avant d'ajouter la copie, qui lui ressemble assez pour être prise pour lui.
  const next = node();
  old.after(ghost);
  const step = Math.sign(dx) * innerWidth;
  const timing = { duration: 240, easing: "ease-out" };
  ghost.animate([{ translate: `${dx}px 0` }, { translate: `${step}px 0` }], { ...timing, fill: "forwards" }).finished.then(() => ghost.remove());
  next.animate([{ translate: `${dx - step}px 0` }, { translate: "0 0" }], timing);
}
// Le doigt relevé après un glissement n'ouvre pas la carte.
main.addEventListener(
  "click",
  (e) => {
    if (!swallow) return;
    swallow = false;
    e.stopPropagation();
    e.preventDefault();
  },
  true
);
