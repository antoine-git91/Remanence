// « Mes impressions » : toutes les notes d'un univers, de la plus récente à la plus ancienne.
import { readJsonSafe } from "../api.js";
import { modalDetail, statsEl } from "../dom.js";
import { openDetail } from "./detail.js";
import { state } from "../state.js";
import { notify } from "../ui.js";
import { escapeHtml, formatDate } from "../utils.js";

// --- Journal des impressions ---
export async function renderJournal() {
  const universe = state.universe;
  const stillHere = () => !state.page && state.view === "journal" && state.universe === universe;
  statsEl.innerHTML = `<p class="muted">Chargement...</p>`;
  try {
    const res = await fetch("/api/reflections");
    const notes = await readJsonSafe(res);
    if (!res.ok || !Array.isArray(notes)) throw new Error(notes?.error || "Erreur chargement des impressions");
    if (!stillHere()) return;
    const list = notes.filter((n) => n.universe === universe);
    statsEl.innerHTML = list.length ? "" : `<p class="muted">Aucune impression pour l'instant.</p>`;
    for (const note of list) {
      const entry = document.createElement("button");
      entry.type = "button";
      entry.className = "entry";
      entry.innerHTML = `<strong>${escapeHtml(note.title)}</strong><span class="muted">${escapeHtml(formatDate(note.created_at))}</span><span>${escapeHtml(note.content)}</span>${note.private ? '<span class="muted">Gardée pour moi</span>' : ""}<span class="entry__open">Ouvrir dans la fiche ›</span>`;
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
  if (!state.page && state.view === "journal") renderJournal();
});
