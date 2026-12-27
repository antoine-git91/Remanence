// Chargement des œuvres, navigation et grille.
import { readJsonSafe } from "./api.js";
import { gridEl, statsEl } from "./dom.js";
import { filterWorks, onFiltersChange, renderFilters } from "./features/filters.js";
import { renderHome } from "./features/home.js";
import { renderJournal } from "./features/journal.js";
import { renderReco } from "./features/reco.js";
import { renderReminders } from "./features/reminders.js";
import { attachCard, renderSelection } from "./features/selection.js";
import { renderProfile, renderStats } from "./features/stats.js";
import { state } from "./state.js";
import { notify } from "./ui.js";
import { escapeHtml, parseMeta, stars, statusLabel } from "./utils.js";

export async function loadWorks() {
  try {
    const res = await fetch("/api/works");
    const data = await readJsonSafe(res);
    if (!res.ok) throw new Error(data?.error || "Erreur chargement D1");
    state.allWorks = Array.isArray(data) ? data : [];
    render();
    renderReminders();
  } catch (err) {
    state.allWorks = [];
    render();
    notify(err.message || "Erreur chargement", true);
  }
}

function render() {
  const inView = state.allWorks.filter((w) => w.universe === state.universe && w.status === state.view);
  state.works = filterWorks(inView);
  const statsMode = state.showProfile || state.view === "stats" || state.view === "journal";
  document.body.dataset.universe = state.universe;
  document.getElementById("toolbar").classList.toggle("hidden", state.showProfile);
  gridEl.classList.toggle("hidden", statsMode);
  statsEl.classList.toggle("hidden", !statsMode);
  document.getElementById("btn-profile").setAttribute("aria-pressed", String(state.showProfile));
  syncTabs();
  renderReco();
  renderFilters();
  if (state.showProfile) renderProfile();
  else if (state.view === "stats") renderStats();
  else if (state.view === "journal") renderJournal();
  else renderWorks();
  renderSelection();
}

onFiltersChange(render);

function renderWorks() {
  gridEl.innerHTML = "";
  if (!state.works.length && state.view === "en_cours") return renderHome();
  if (!state.works.length) {
    const filtered = state.allWorks.some((w) => w.universe === state.universe && w.status === state.view);
    gridEl.innerHTML = filtered
      ? `<p class="muted">Aucune œuvre ne correspond à ces filtres.</p>`
      : `<p class="muted">Aucune œuvre dans « ${state.universe === "film" ? "Films" : "Livres"} · ${statusLabel(state.view)} ».</p>`;
    return;
  }
  for (const work of state.works) {
    const { creators, year, genre, rating } = parseMeta(work);
    const creatorLine = [creators.director, creators.author, creators.illustrator].filter(Boolean).join(" · ");
    const progressText = work.total > 0 ? ` · ${work.progress}/${work.total}` : "";
    const card = document.createElement("article");
    card.className = "card";
    card.innerHTML = `
      ${work.poster_url ? `<img class="card__poster" src="${escapeHtml(work.poster_url)}" alt="${escapeHtml(work.title)}" loading="lazy" />` : `<div class="card__poster"></div>`}
      <div class="card__body">
        <h3 class="card__title">${escapeHtml(work.title)}</h3>
        <p class="card__meta">${year ? `${escapeHtml(year)} · ` : ""}${escapeHtml(statusLabel(work.status))}${progressText}</p>
        ${creatorLine ? `<p class="card__meta">${escapeHtml(creatorLine)}</p>` : ""}
        ${genre ? `<p class="card__meta">${escapeHtml(genre)}</p>` : ""}
        ${rating && work.status !== "a_voir" ? `<p class="card__stars" aria-label="Note : ${rating} sur 5">${stars(rating)}</p>` : ""}
      </div>
    `;
    attachCard(card, work);
    gridEl.appendChild(card);
  }
}

function syncTabs() {
  document.querySelectorAll(".tabs__btn").forEach((b) => {
    b.classList.toggle("tabs__btn--active", !state.showProfile && b.dataset.universe === state.universe);
  });
  document.querySelectorAll(".subtabs__btn").forEach((b) => {
    b.classList.toggle("subtabs__btn--active", b.dataset.view === state.view);
  });
}

document.querySelectorAll(".tabs__btn").forEach((btn) => {
  btn.addEventListener("click", () => {
    state.universe = btn.dataset.universe;
    state.showProfile = false;
    render();
  });
});

document.querySelectorAll(".subtabs__btn").forEach((btn) => {
  btn.addEventListener("click", () => {
    state.view = btn.dataset.view;
    render();
  });
});

document.getElementById("btn-profile").addEventListener("click", () => {
  state.showProfile = !state.showProfile;
  render();
});
