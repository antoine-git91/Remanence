// Chargement des œuvres, navigation et grille.
import { settle } from "../../ui/bar-motion.js";
import { icon } from "../../js/core/icons.js";
import { readJsonSafe } from "../../js/data/api.js";
import { gridEl, remindersPanel, statsEl } from "../../js/core/dom.js";
import { closePage, onPageChange } from "../../js/core/pages.js";
import { openDetail } from "../fiche/detail.js";
import { filterWorks, onFiltersChange, renderFilters, shelf, shelved } from "./filters.js";
import { renderHome } from "./home.js";
import { renderJournal } from "../profil/journal.js";
import { renderReco } from "../ia/reco.js";
import { renderBell, renderReminders } from "../notifications/reminders.js";
import { attachCard, renderSelection } from "./selection.js";
import { groupWorks, openSeries, seriesInfo, seriesKey, statusBreakdown } from "./series.js";
import { renderProfile, renderSettings } from "../profil/stats.js";
import { state } from "../../js/core/state.js";
import { place } from "./slide.js";
import { notify } from "../../ui/messages.js";
import { setAddAway } from "../../ui/add-button.js";
import { escapeHtml, parseMeta, stars, statusLabel } from "../../js/core/utils.js";

// Gardée sous la main : la liste l'efface et la replace.
const recoTile = document.getElementById("btn-reco");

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
  const onProfile = ["profile", "settings", "journal"].includes(state.page);
  const statsMode = onProfile || state.page === "journal";
  const listed = !state.page;
  document.body.dataset.universe = state.universe;
  const inPage = Boolean(state.page);
  document.querySelector(".header").classList.toggle("hidden", !listed);
  const fab = document.getElementById("btn-open-add");
  setAddAway(inPage);
  fab.setAttribute("aria-label", `Ajouter un ${state.universe === "film" ? "film" : "livre"}`);
  const title = document.getElementById("page-title");
  title.textContent = state.universe === "film" ? "Films" : "Livres";
  title.classList.toggle("hidden", !listed);
  document.getElementById("btn-page-back").classList.toggle("hidden", !["settings", "journal", "notifications"].includes(state.page));
  document.getElementById("page-back-label").textContent = state.page === "notifications" ? "Retour" : "Retour au profil";
  remindersPanel.classList.toggle("hidden", state.page !== "notifications");
  gridEl.classList.toggle("hidden", statsMode || inPage);
  statsEl.classList.toggle("hidden", !statsMode || state.page === "notifications");
  document.getElementById("btn-profile").setAttribute("aria-pressed", String(onProfile));
  document.getElementById("btn-notifications").setAttribute("aria-pressed", String(state.page === "notifications"));
  syncTabs();
  renderReco();
  renderFilters();
  if (state.page === "profile") renderProfile();
  else if (state.page === "settings") renderSettings();
  else if (state.page === "journal") renderJournal();
  else if (state.page) gridEl.innerHTML = "";
  else renderWorks();
  renderSelection();
  renderBell();
}

onFiltersChange(render);

function renderWorks() {
  gridEl.innerHTML = "";
  const some = state.allWorks.some((w) => w.universe === state.universe && w.status === state.view);
  if (!some && state.view === "en_cours") return renderHome();
  // « Me proposer » est la première case de ce qu'on a à découvrir.
  if (state.view === "a_voir") gridEl.append(recoTile);
  if (!state.works.length) {
    gridEl.insertAdjacentHTML(
      "beforeend",
      some
        ? `<p class="muted">Aucune œuvre ne correspond à ces filtres.</p>`
        : `<p class="muted">Aucune œuvre dans « ${state.universe === "film" ? "Films" : "Livres"} · ${statusLabel(state.view)} ».</p>`
    );
    return;
  }
  for (const group of groupWorks(state.works)) {
    if (group.length > 1) {
      const stack = stackCard(group);
      markWanted(stack, group);
      gridEl.appendChild(stack);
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
    markWanted(card, [work]);
    attachCard(card, [work], (e) => {
      if (elsewhere.length || e.target.closest(".card__series")) openSeries(info.key, work.status);
      else openDetail(work);
    });
    gridEl.appendChild(card);
  }
}

// Ce qu'on n'a pas chez soi porte un panier, une fois qu'on a commencé à cocher.
function markWanted(card, works) {
  if (!shelved()) return;
  const owned = works.some((w) => parseMeta(w).owned);
  // Dans « Tout », les deux se distinguent : maison ou panier.
  if (owned && shelf()) return;
  const [kind, label, name] = owned ? ["home", "Chez moi", "home"] : ["wanted", "À avoir", "cart"];
  card.insertAdjacentHTML("beforeend", `<span class="card__badge card__badge--${kind}" role="img" aria-label="${label}" title="${label}">${icon(name)}</span>`);
}

// Une œuvre terminée sans impression : une bulle vide, en pointillé.

function markNoted(card) {
  card.querySelector(".card__badge--quiet")?.remove();
  if (!state.noted || state.view !== "termine" || state.noted.has(card.dataset.work)) return;
  card.insertAdjacentHTML("beforeend", `<span class="card__badge card__badge--quiet" role="img" aria-label="Pas encore d'impression" title="Pas encore d'impression"><svg class="ico" viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M4 5.5h16v11H10l-5 3.5v-3.5H4z"/></svg></span>`);
}

async function loadNoted() {
  try {
    const notes = await (await fetch("/api/reflections")).json();
    const found = new Set((Array.isArray(notes) ? notes : []).map((note) => String(note.work_id)));
    const changed = String([...found].sort()) !== String([...(state.noted || [])].sort());
    state.noted = found;
    // La liste filtrée sur « À commenter » change avec les impressions.
    if (changed && document.querySelector('#filter-tags [data-filter="uncommented"]')) return render();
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
  place(Math.max(0, ["a_voir", "en_cours", "termine"].indexOf(state.view)));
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
    settle(render);
  });
});

onPageChange(render);
