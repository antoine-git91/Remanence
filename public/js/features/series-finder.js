// Une ligne « regrouper ? » quand des titres se suivent. Rien n'est enregistré sans confirmation.
import { openGroup } from "./series.js";
import { likelySeries } from "./series-rules.js";
import { icon } from "../icons.js";
import { state } from "../state.js";
import { escapeHtml } from "../utils.js";

const box = document.getElementById("series-hint");
const KEY = "series-refused";

// Ce qu'on a écarté reste écarté sur cet appareil, tant que le groupe ne grandit pas.
function refused() {
  try {
    return JSON.parse(localStorage.getItem(KEY) || "[]");
  } catch {
    return [];
  }
}
const mark = (group) => `${group.works[0].universe}:${group.stem}:${group.works.length}`;

export function renderSeriesFinder() {
  const view = !state.page && (state.view === "a_voir" || state.view === "termine");
  const said = refused();
  const group = view
    ? likelySeries(state.allWorks.filter((w) => w.universe === state.universe)).find((g) => !said.includes(mark(g)) && g.works.some((w) => w.status === state.view))
    : null;
  box.classList.toggle("hidden", !group);
  if (!group) return box.replaceChildren();
  const n = group.works.length;
  const what = state.universe === "film" ? "film" : "tome";
  box.innerHTML = `<span>${icon("books")} <strong>${escapeHtml(group.name)}</strong> : ${n} ${what}${n > 1 ? "s" : ""} qui semble${n > 1 ? "nt" : ""} former une série.</span>
    <button type="button" class="btn" id="btn-group-hint">Regrouper</button>
    <button type="button" class="btn btn--ghost" id="btn-group-skip" aria-label="Ne pas regrouper ${escapeHtml(group.name)}">${icon("close")}</button>`;
  box.querySelector("#btn-group-hint").addEventListener("click", () => openGroup(group.works, () => {}, { name: group.name }));
  box.querySelector("#btn-group-skip").addEventListener("click", () => {
    try {
      localStorage.setItem(KEY, JSON.stringify([...said, mark(group)].slice(-50)));
    } catch {
      // Sans stockage, la ligne reviendra.
    }
    renderSeriesFinder();
  });
}
