// « Mes impressions » : toutes les notes d'un univers, de la plus récente à la plus ancienne.
import { readJsonSafe } from "../api.js";
import { icon } from "../icons.js";
import { modalDetail, statsEl } from "../dom.js";
import { openDetail } from "./detail.js";
import { state } from "../state.js";
import { notify } from "../ui.js";
import { escapeHtml, formatDate } from "../utils.js";

// --- Journal des impressions ---
function chooser() {
  const seg = Object.assign(document.createElement("div"), { className: "seg" });
  seg.dataset.tone = state.universe;
  for (const [universe, label] of [["film", "Films"], ["livre", "Livres"]]) {
    const button = Object.assign(document.createElement("button"), { type: "button", textContent: label });
    button.setAttribute("aria-pressed", String(universe === state.universe));
    button.addEventListener("click", () => {
      state.universe = universe;
      document.body.dataset.universe = universe;
      renderJournal();
    });
    seg.append(button);
  }
  return seg;
}

export async function renderJournal() {
  const universe = state.universe;
  const stillHere = () => state.page === "journal" && state.universe === universe;
  statsEl.innerHTML = `<p class="muted">Chargement...</p>`;
  try {
    const res = await fetch("/api/reflections");
    const notes = await readJsonSafe(res);
    if (!res.ok || !Array.isArray(notes)) throw new Error(notes?.error || "Erreur chargement des impressions");
    if (!stillHere()) return;
    const list = notes.filter((n) => n.universe === universe);
    statsEl.innerHTML = "<h2>Mes impressions</h2>";
    statsEl.append(chooser());
    if (!list.length) statsEl.insertAdjacentHTML("beforeend", `<p class="muted">Aucune impression pour l'instant.</p>`);
    for (const note of list) {
      const entry = document.createElement("button");
      entry.type = "button";
      entry.className = note.private ? "entry note--private" : "entry";
      entry.innerHTML = `${note.private ? `<span class="note__locked">${icon("lock")} Gardée pour moi</span>` : ""}<strong>${escapeHtml(note.title)}</strong><span class="muted">${escapeHtml(formatDate(note.created_at))}</span><span>${escapeHtml(note.content)}</span><span class="entry__open">Ouvrir dans la fiche ›</span>`;
      entry.addEventListener("click", () => {
        const work = state.allWorks.find((w) => w.id === note.work_id);
        if (work) openDetail(work, "reflexions");
      });
      statsEl.appendChild(entry);
    }
  } catch (err) {
    if (stillHere()) statsEl.innerHTML = "";
    notify(err.message, true);
  }
}

// Une note a pu être ajoutée ou supprimée dans la fiche.
modalDetail.addEventListener("close", () => {
  if (state.page === "journal") renderJournal();
});
