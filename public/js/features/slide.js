// Glisser sur la liste passe d'un état à l'autre ; le repère des onglets suit le doigt.
import { state } from "../state.js";

const VIEWS = ["en_cours", "a_voir", "termine"];
const tabs = document.querySelector(".subtabs");
const main = document.querySelector("main");
const zone = () => [document.getElementById("works-grid")];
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
  if (e.pointerType !== "touch" || !e.isPrimary || state.page || document.querySelector("dialog[open]") || document.body.classList.contains("selecting")) return;
  // Les bords restent au geste « retour » du téléphone.
  if (e.clientX < 24 || e.clientX > innerWidth - 24 || scrollsSideways(e.target)) return;
  drag = { id: e.pointerId, x: e.clientX, y: e.clientY, at: VIEWS.indexOf(state.view), dx: 0, on: false };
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
  }
  // Au bout de la série, la liste résiste.
  const next = drag.at - Math.sign(dx);
  drag.dx = next < 0 || next >= VIEWS.length ? dx / 4 : dx;
  for (const node of zone()) node.style.translate = `${drag.dx}px 0`;
  place(Math.min(2, Math.max(0, drag.at - drag.dx / innerWidth)));
});

function release(e) {
  if (!drag || e.pointerId !== drag.id) return;
  const { on, dx, at } = drag;
  drag = null;
  if (!on) return;
  swallow = true;
  tabs.classList.remove("subtabs--drag");
  const next = at - Math.sign(dx);
  const go = e.type === "pointerup" && Math.abs(dx) > Math.min(90, innerWidth / 4) && next >= 0 && next < VIEWS.length;
  for (const node of zone()) node.style.translate = "";
  if (!go) {
    place(at);
    for (const node of zone()) node.animate([{ translate: `${dx}px 0` }, { translate: "0 0" }], { duration: 180, easing: "ease-out" });
    return;
  }
  tabs.querySelector(`[data-view="${VIEWS[next]}"]`).click();
  for (const node of zone()) node.animate([{ translate: `${-Math.sign(dx) * -40}% 0`, opacity: 0.2 }, { translate: "0 0", opacity: 1 }], { duration: 200, easing: "ease-out" });
}
main.addEventListener("pointerup", release);
main.addEventListener("pointercancel", release);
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
