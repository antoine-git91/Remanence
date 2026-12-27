// Sélection multiple : appui long (ou clic droit) sur une carte, puis actions groupées.
import { deleteWork, saveWork } from "../api.js";
import { loadWorks } from "../library.js";
import { openGroup } from "./series.js";
import { state } from "../state.js";
import { notify } from "../ui.js";
import { parseMeta, statusLabel, toPayload } from "../utils.js";

const HOLD_MS = 500;
const selected = new Set();
let shownFor = "";
let busy = false;

const el = (id) => document.getElementById(id);
const bar = el("selection-bar");
const cards = () => [...document.querySelectorAll("#works-grid .card")];
const plural = (n) => `${n} œuvre${n > 1 ? "s" : ""}`;

function update() {
  const active = selected.size > 0;
  bar.classList.toggle("hidden", !active);
  document.body.classList.toggle("selecting", active);
  el("selection-count").textContent = `${selected.size} sélectionnée${selected.size > 1 ? "s" : ""}`;
  for (const card of cards()) {
    const checked = card.dataset.ids.split(" ").every((id) => selected.has(id));
    card.classList.toggle("card--selected", checked);
    card.querySelector(".card__check").checked = checked;
  }
  for (const control of bar.querySelectorAll("button, select")) control.disabled = busy;
}

function clear() {
  selected.clear();
  update();
}

// Une pile se coche ou se décoche en entier.
function toggle(ids) {
  const all = ids.every((id) => selected.has(id));
  for (const id of ids) all ? selected.delete(id) : selected.add(id);
  update();
}

// Branche une carte (ou une pile) : toucher l'ouvre, ou la coche quand la sélection est active.
export function attachCard(card, works, open) {
  const ids = works.map((w) => w.id);
  card.dataset.ids = ids.join(" ");
  card.insertAdjacentHTML("afterbegin", `<input type="checkbox" class="card__check" tabindex="-1" aria-label="Sélectionner" />`);
  let timer = null;
  let start = null;
  let held = false;
  const cancel = () => clearTimeout(timer);
  const hold = () => {
    cancel();
    if (busy) return;
    held = true;
    for (const id of ids) selected.add(id);
    update();
  };

  card.addEventListener("pointerdown", (e) => {
    held = false;
    if (e.button !== 0) return;
    start = { x: e.clientX, y: e.clientY };
    cancel();
    timer = setTimeout(hold, HOLD_MS);
  });
  // Un doigt qui glisse fait défiler la page : ce n'est pas un appui long.
  card.addEventListener("pointermove", (e) => {
    if (start && Math.hypot(e.clientX - start.x, e.clientY - start.y) > 10) cancel();
  });
  for (const type of ["pointerup", "pointercancel", "pointerleave"]) card.addEventListener(type, cancel);
  card.addEventListener("contextmenu", (e) => {
    e.preventDefault();
    hold();
  });
  card.addEventListener("click", (e) => {
    e.preventDefault();
    if (held) {
      held = false; // le relâchement de l'appui long ne doit rien faire de plus
      update();
    } else if (busy) return;
    else if (selected.size) toggle(ids);
    else open(e);
  });
}

// Après chaque affichage : la sélection ne porte que sur les cartes visibles du même onglet.
export function renderSelection() {
  const key = `${state.showProfile}:${state.universe}:${state.view}`;
  if (key !== shownFor) selected.clear();
  shownFor = key;
  const visible = new Set(state.works.map((w) => w.id));
  for (const id of selected) if (!visible.has(id)) selected.delete(id);
  for (const option of el("selection-status").options) option.disabled = option.value === state.view;
  update();
}

// Applique une action à chaque œuvre cochée ; celles qui échouent restent cochées.
async function applyToSelection(action, done) {
  if (busy) return;
  const works = state.allWorks.filter((w) => selected.has(w.id));
  busy = true;
  update();
  let count = 0;
  let error = "";
  for (const work of works) {
    el("selection-count").textContent = `${count + 1} sur ${works.length}…`;
    try {
      await action(work);
      selected.delete(work.id);
      count += 1;
    } catch (err) {
      error = err.message;
    }
  }
  busy = false;
  await loadWorks();
  if (count) notify(done(plural(count), count > 1 ? "s" : ""));
  if (error) notify(`${plural(works.length - count)} en échec : ${error}`, true);
}

el("selection-cancel").addEventListener("click", clear);
el("selection-all").addEventListener("click", () => {
  for (const work of state.works) selected.add(work.id);
  update();
});
el("selection-status").addEventListener("change", (e) => {
  const status = e.target.value;
  e.target.value = "";
  if (!status) return;
  applyToSelection(
    // Changement groupé : sans date connue, on n'en invente pas.
    (work) => saveWork({ ...toPayload(work), status, finishedAt: parseMeta(work).finishedAt || "" }),
    (what, s) => `${what} passée${s} en « ${statusLabel(status)} »`
  );
});
el("selection-group").addEventListener("click", () => {
  if (busy) return;
  openGroup(state.allWorks.filter((w) => selected.has(w.id)), clear);
});
el("selection-delete").addEventListener("click", () => {
  if (!confirm(`Supprimer ${plural(selected.size)}, avec leurs réflexions ?`)) return;
  applyToSelection(
    (work) => deleteWork(work.id),
    (what, s) => `${what} supprimée${s}`
  );
});
document.addEventListener("keydown", (e) => {
  if (e.key === "Escape" && !busy && !document.querySelector("dialog[open]")) clear();
});
