// Fiche d'une œuvre et ses onglets.
import { readJsonSafe, saveWork } from "../api.js";
import { coachMessagesEl, modalDetail } from "../dom.js";
import { loadCoach } from "./coach.js";
import { openAddModal } from "./form.js";
import { loadReflections } from "./reflections.js";
import { loadWorks } from "../library.js";
import { state } from "../state.js";
import { notify } from "../ui.js";
import { escapeHtml, parseMeta, statusLabel } from "../utils.js";

// --- Détail & Fiche technique ---
// Une œuvre « À découvrir » n'a pas encore de note ni de réflexions.
const hasStarted = (status) => status !== "a_voir";

function toggleQuickRating() {
  const status = document.getElementById("quick-status").value;
  document.getElementById("quick-rating").classList.toggle("hidden", !hasStarted(status));
}
document.getElementById("quick-status").addEventListener("change", toggleQuickRating);

// Suit le statut enregistré, pas celui en cours de choix dans la liste.
function toggleReflectionsTab(status) {
  document.querySelector('[data-tab="reflexions"]').classList.toggle("hidden", !hasStarted(status));
}

export function showDetailTab(name) {
  for (const tab of document.querySelectorAll("[data-tab]")) {
    tab.setAttribute("aria-selected", String(tab.dataset.tab === name));
  }
  for (const panel of document.querySelectorAll("[data-panel]")) {
    panel.classList.toggle("hidden", panel.dataset.panel !== name);
  }
  // La hauteur d'un panneau masqué est nulle : on redescend au dernier message à l'affichage.
  coachMessagesEl.scrollTop = coachMessagesEl.scrollHeight;
}

for (const tab of document.querySelectorAll("[data-tab]")) {
  tab.addEventListener("click", () => showDetailTab(tab.dataset.tab));
}

export async function openDetail(work, tab = "fiche") {
  state.activeWork = work;
  const meta = parseMeta(work);
  document.getElementById("detail-title").textContent = work.title;
  document.getElementById("detail-meta").textContent = `${work.universe === "film" ? "Film" : "Livre"} · ${statusLabel(work.status)}`;

  const rows = [
    ["Année", escapeHtml(meta.year || "—")],
    ["Format", escapeHtml(meta.format || "—")],
    ["Édition", escapeHtml(meta.publisher || "—")],
    ["Genre", escapeHtml(meta.genre || "—")],
    ["Réalisateur", escapeHtml(meta.creators.director || "—")],
    ["Auteur", escapeHtml(meta.creators.author || "—")],
    ["Illustrateur", escapeHtml(meta.creators.illustrator || "—")],
    ["Coloriste", escapeHtml(meta.creators.colorist || "—")],
    [
      "Source",
      work.tmdb_url
        ? `<a href="${escapeHtml(work.tmdb_url)}" target="_blank" rel="noopener">${work.universe === "film" ? "Fiche TMDb" : "Fiche Open Library"}</a>`
        : "Saisie / Photo",
    ],
  ];

  const irrelevant =
    work.universe === "film" ? ["Édition", "Auteur", "Illustrateur", "Coloriste"] : ["Réalisateur"];

  document.getElementById("detail-sheet").innerHTML = `
    ${rows.filter(([k]) => !irrelevant.includes(k)).map(([k, v]) => `<div><strong>${k} :</strong> ${v}</div>`).join("")}
    ${meta.synopsis ? `<p class="tech-sheet__synopsis">${escapeHtml(meta.synopsis)}</p>` : ""}
  `;

  document.getElementById("quick-status").value = work.status || "en_cours";
  document.getElementById("quick-rating").value = String(meta.rating);
  document.getElementById("quick-progress").value = work.progress || 0;
  document.getElementById("quick-total").textContent = String(work.total || 0);

  const cover = document.getElementById("detail-cover");
  cover.classList.toggle("hidden", !work.poster_url);
  if (work.poster_url) {
    cover.src = work.poster_url;
    cover.alt = `${work.universe === "film" ? "Affiche" : "Couverture"} de ${work.title}`;
  } else {
    cover.removeAttribute("src");
  }

  modalDetail.showModal();
  toggleQuickRating();
  toggleReflectionsTab(work.status);
  showDetailTab(hasStarted(work.status) || tab !== "reflexions" ? tab : "fiche");
  await Promise.all([loadReflections(work.id), loadCoach(work.id)]);
}

document.getElementById("form-quick-progress").addEventListener("submit", async (e) => {
  e.preventDefault();
  if (!state.activeWork) return;
  const meta = parseMeta(state.activeWork);
  const updated = {
    id: state.activeWork.id,
    universe: state.activeWork.universe,
    title: state.activeWork.title,
    status: document.getElementById("quick-status").value,
    progress: Number(document.getElementById("quick-progress").value) || 0,
    total: Number(state.activeWork.total) || 0,
    tmdbId: state.activeWork.tmdb_id,
    tmdbUrl: state.activeWork.tmdb_url,
    posterUrl: state.activeWork.poster_url,
    year: meta.year,
    format: meta.format,
    synopsis: meta.synopsis,
    genre: meta.genre,
    publisher: meta.publisher,
    isbn: meta.isbn,
    rating: Number(document.getElementById("quick-rating").value) || 0,
    creators: meta.creators,
  };
  const previous = state.activeWork.status;
  try {
    await saveWork(updated);
    state.activeWork = { ...state.activeWork, status: updated.status, progress: updated.progress, data_json: JSON.stringify(updated) };
    document.getElementById("detail-meta").textContent =
      `${updated.universe === "film" ? "Film" : "Livre"} · ${statusLabel(updated.status)}`;
    toggleReflectionsTab(updated.status);
    // La liste derrière la fiche suit l'œuvre dans son nouvel onglet.
    state.universe = updated.universe;
    state.view = updated.status;
    state.showProfile = false;
    notify(`Mis à jour : ${statusLabel(updated.status)}`);
    await loadWorks();
    // La fiche se ferme pour laisser voir l'invitation du coach.
    if (updated.status === "termine" && previous !== "termine") {
      modalDetail.close();
      document.dispatchEvent(new CustomEvent("work-finished", { detail: updated }));
    }
  } catch (err) {
    notify(err.message, true);
  }
});

document.getElementById("btn-edit-work").addEventListener("click", () => {
  if (!state.activeWork) return;
  const meta = parseMeta(state.activeWork);
  modalDetail.close();
  state.returnToId = state.activeWork.id;
  openAddModal({
    id: state.activeWork.id,
    universe: state.activeWork.universe,
    title: state.activeWork.title,
    status: state.activeWork.status,
    progress: state.activeWork.progress,
    total: state.activeWork.total,
    tmdbId: state.activeWork.tmdb_id,
    tmdbUrl: state.activeWork.tmdb_url,
    posterUrl: state.activeWork.poster_url,
    ...meta,
  });
});

document.getElementById("btn-delete-work").addEventListener("click", async () => {
  if (!state.activeWork || !confirm(`Supprimer « ${state.activeWork.title} » ?`)) return;
  try {
    const res = await fetch(`/api/works?id=${encodeURIComponent(state.activeWork.id)}`, { method: "DELETE" });
    const data = await readJsonSafe(res);
    if (!res.ok) throw new Error(data?.error || "Erreur suppression");
    modalDetail.close();
    state.activeWork = null;
    notify("Œuvre supprimée");
    await loadWorks();
  } catch (err) {
    notify(err.message, true);
  }
});
