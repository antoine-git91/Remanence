// Chargement des œuvres, navigation et grille.
import { icon } from "./icons.js";
import { readJsonSafe } from "./api.js";
import { gridEl, remindersPanel, statsEl } from "./dom.js";
import { closePage, onPageChange } from "./pages.js";
import { openDetail } from "./features/detail.js";
import { filterWorks, onFiltersChange, renderFilters } from "./features/filters.js";
import { renderHome } from "./features/home.js";
import { renderJournal } from "./features/journal.js";
import { renderReco } from "./features/reco.js";
import { renderReminders } from "./features/reminders.js";
import { attachCard, renderSelection } from "./features/selection.js";
import { groupWorks, openSeries, seriesInfo, seriesKey, statusBreakdown } from "./features/series.js";
import { renderSeriesFinder } from "./features/series-finder.js";
import { renderProfile, renderSettings } from "./features/stats.js";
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
    loadNoted();
  } catch (err) {
    state.allWorks = [];
    render();
    notify(err.message || "Erreur chargement", true);
  }
}

function render() {
  const inView = state.allWorks.filter((w) => w.universe === state.universe && w.status === state.view);
  state.works = filterWorks(inView);
  const onProfile = state.page === "profile" || state.page === "settings";
  const statsMode = onProfile || state.view === "journal";
  document.body.dataset.universe = state.universe;
  const inPage = Boolean(state.page);
  document.getElementById("toolbar").classList.toggle("hidden", inPage);
  // Mes impressions n'est qu'une vue : « Ajouter » y laisserait croire qu'on l'alimente.
  const viewOnly = state.view === "journal";
  document.querySelector(".toolbar__actions").classList.toggle("hidden", viewOnly);
  const fab = document.getElementById("btn-open-add");
  fab.classList.toggle("hidden", inPage || viewOnly);
  fab.setAttribute("aria-label", `Ajouter un ${state.universe === "film" ? "film" : "livre"}`);
  const title = document.getElementById("page-title");
  title.textContent = state.universe === "film" ? "Films" : "Livres";
  title.classList.toggle("hidden", inPage);
  document.getElementById("btn-page-back").classList.toggle("hidden", !inPage);
  remindersPanel.classList.toggle("hidden", state.page !== "notifications");
  document.getElementById("ai-panel").classList.toggle("hidden", state.page !== "ai");
  document.getElementById("btn-ai").setAttribute("aria-pressed", String(state.page === "ai"));
  gridEl.classList.toggle("hidden", statsMode || inPage);
  statsEl.classList.toggle("hidden", !statsMode || state.page === "notifications" || state.page === "ai");
  document.getElementById("btn-profile").setAttribute("aria-pressed", String(onProfile));
  document.getElementById("btn-notifications").setAttribute("aria-pressed", String(state.page === "notifications"));
  syncTabs();
  renderReco();
  renderSeriesFinder();
  renderFilters();
  if (state.page === "profile") renderProfile();
  else if (state.page === "settings") renderSettings();
  else if (state.page) gridEl.innerHTML = "";
  else if (state.view === "journal") renderJournal();
  else renderWorks();
  renderSelection();
}

onFiltersChange(render);

function renderWorks() {
  gridEl.innerHTML = "";
  const some = state.allWorks.some((w) => w.universe === state.universe && w.status === state.view);
  if (!some && state.view === "en_cours") return renderHome();
  if (!state.works.length) {
    gridEl.innerHTML = some
      ? `<p class="muted">Aucune œuvre ne correspond à ces filtres.</p>`
      : `<p class="muted">Aucune œuvre dans « ${state.universe === "film" ? "Films" : "Livres"} · ${statusLabel(state.view)} ».</p>`;
    return;
  }
  for (const group of groupWorks(state.works)) {
    if (group.length > 1) {
      gridEl.appendChild(stackCard(group));
      continue;
    }
    const work = group[0];
    const { creators, year, genre, rating, series } = parseMeta(work);
    const info = series.name ? seriesInfo(seriesKey(work)) : null;
    const creatorLine = [creators.director, creators.author, creators.illustrator].filter(Boolean).join(" · ");
    const progressText = work.total > 0 ? ` · ${work.progress}/${work.total}` : "";
    // Des tomes de la même série sont ailleurs : la carte le montre, et un toucher les situe.
    const elsewhere = info ? info.members.filter((w) => w.status !== work.status) : [];
    const card = document.createElement("article");
    card.className = elsewhere.length ? "card card--stack" : "card";
    card.dataset.work = work.id;
    card.innerHTML = `
      ${work.poster_url ? `<img class="card__poster" src="${escapeHtml(work.poster_url)}" alt="${escapeHtml(work.title)}" loading="lazy" />` : `<div class="card__poster"></div>`}
      <div class="card__body">
        <h3 class="card__title">${escapeHtml(work.title)}</h3>
        <p class="card__meta">${year ? `${escapeHtml(year)} · ` : ""}${escapeHtml(work.status === "a_voir" && parseMeta(work).history.length ? (work.universe === "film" ? "À revoir" : "À relire") : statusLabel(work.status))}${progressText}</p>
        ${creatorLine ? `<p class="card__meta">${escapeHtml(creatorLine)}</p>` : ""}
        ${genre ? `<p class="card__meta">${escapeHtml(genre)}</p>` : ""}
        ${parseMeta(work).editions.length ? `<p class="card__editions">${icon("editions")} ${parseMeta(work).editions.length + 1} éditions</p>` : ""}
        ${info ? `<button type="button" class="linkish card__series">${icon("books")} ${escapeHtml(info.name)}${series.number ? ` · ${series.number}/${info.total}` : ""}</button>` : ""}
        ${elsewhere.length ? `<p class="card__elsewhere">Autres tomes : ${escapeHtml(statusBreakdown(elsewhere))}</p>` : ""}
        ${rating && work.status === "termine" ? `<p class="card__stars" aria-label="Note : ${rating} sur 5">${stars(rating)}</p>` : ""}
      </div>
    `;
    markNoted(card);
    attachCard(card, [work], (e) => {
      if (elsewhere.length || e.target.closest(".card__series")) openSeries(info.key, work.status);
      else openDetail(work);
    });
    gridEl.appendChild(card);
  }
}

// Un coin plié sur les œuvres où une impression est écrite.
let noted = new Set();

function markNoted(card) {
  card.querySelector(".card__fold")?.remove();
  if (!noted.has(card.dataset.work)) return;
  const fold = Object.assign(document.createElement("i"), { className: "card__fold", title: "Tu as écrit une impression" });
  fold.setAttribute("aria-label", "Impression écrite");
  card.append(fold);
}

async function loadNoted() {
  try {
    const notes = await (await fetch("/api/reflections")).json();
    noted = new Set((Array.isArray(notes) ? notes : []).map((note) => String(note.work_id)));
  } catch {
    return;
  }
  gridEl.querySelectorAll(".card[data-work]").forEach(markNoted);
}

// Une fiche refermée : une impression a pu être ajoutée ou retirée.
document.addEventListener("close", loadNoted, true);

// La pile montre le premier tome de l'onglet ; les autres dépassent derrière.
function stackCard(group) {
  const info = seriesInfo(seriesKey(group[0]));
  const cover = group.find((w) => w.poster_url)?.poster_url;
  const card = document.createElement("article");
  card.className = "card card--stack";
  card.innerHTML = `
    ${cover ? `<img class="card__poster" src="${escapeHtml(cover)}" alt="" loading="lazy" />` : `<div class="card__poster"></div>`}
    <div class="card__body">
      <h3 class="card__title">${icon("books")} ${escapeHtml(info.name)}</h3>
      <p class="card__meta">${group.length} ${info.film ? "films" : "tomes"} ici · ${escapeHtml(info.progress)}</p>
      <progress class="card__progress" max="${info.total}" value="${info.done}"></progress>
      ${info.members.length > group.length ? `<p class="card__elsewhere">Autres tomes : ${escapeHtml(statusBreakdown(info.members.filter((w) => w.status !== state.view)))}</p>` : ""}
    </div>
  `;
  attachCard(card, group, () => openSeries(info.key, state.view));
  return card;
}

function syncTabs() {
  document.querySelectorAll(".tabs__btn").forEach((b) => {
    b.classList.toggle("tabs__btn--active", !state.page && b.dataset.universe === state.universe);
  });
  document.querySelectorAll(".subtabs__btn").forEach((b) => {
    b.classList.toggle("subtabs__btn--active", b.dataset.view === state.view);
  });
}

document.querySelectorAll(".tabs__btn").forEach((btn) => {
  btn.addEventListener("click", () => {
    state.universe = btn.dataset.universe;
    if (state.page) closePage();
    else render();
  });
});

document.querySelectorAll(".subtabs__btn").forEach((btn) => {
  btn.addEventListener("click", () => {
    state.view = btn.dataset.view;
    render();
  });
});

onPageChange(render);
