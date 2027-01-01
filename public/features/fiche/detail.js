// Fiche d'une œuvre, et ses écrans : le coach, les impressions et « À savoir ».
import { editionsBlock } from "../ajout/editions.js";
import { aboutBlock } from "./about.js";
import { icon } from "../../js/core/icons.js";
import { creatorLinks } from "./creator.js";
import { completeFilm } from "./film-extra.js";
import { seriesKey } from "../liste/series.js";
import { shopButton } from "./shop.js";
import { trailerButton } from "./trailer.js";
import { zoom } from "../../ui/zoom.js";
import { readJsonSafe } from "../../js/data/api.js";
import { ownedLink } from "./owned.js";
import { followUp } from "../app/cheer.js";
import { save } from "../../js/actions/works.js";
import { coachMessagesEl, modalDetail } from "../../js/core/dom.js";
import { followStatus, loadCoach } from "../ia/coach.js";
import { openAddModal } from "../ajout/form.js";
import { loadReflections } from "./reflections.js";
import { loadWorks } from "../liste/library.js";
import { state } from "../../js/core/state.js";
import { notify } from "../../ui/messages.js";
import { escapeHtml, formatDate, parseMeta, statusLabel, toPayload, isComic, finishedText, stars } from "../../js/core/utils.js";

// --- Détail & Fiche technique ---
// Une œuvre « À découvrir » n'a pas encore de note ni d'impressions.
const hasStarted = (status) => status !== "a_voir";

// Mise à jour rapide : la seconde ligne dépend du statut choisi, et le bouton n'apparaît que s'il y a un changement.
const quick = document.getElementById("form-quick-progress");
const quickValues = () => ["quick-status", "quick-progress", "quick-rating"].map((id) => document.getElementById(id).value).join("|");
function syncQuick() {
  const status = document.getElementById("quick-status").value;
  const rating = Number(document.getElementById("quick-rating").value);
  for (const b of quick.querySelectorAll("[data-quick-status]")) b.setAttribute("aria-pressed", String(b.dataset.quickStatus === status));
  for (const b of quick.querySelectorAll("[data-quick-star]")) {
    b.classList.toggle("on", Number(b.dataset.quickStar) <= rating);
    b.setAttribute("aria-pressed", String(Number(b.dataset.quickStar) === rating));
  }
  // On ne note qu'une œuvre terminée ; la page ne concerne qu'un livre en cours.
  document.getElementById("quick-stars").classList.toggle("hidden", status !== "termine");
  document.getElementById("quick-page").classList.toggle("hidden", status !== "en_cours" || state.activeWork?.universe === "film");
  document.getElementById("quick-submit").classList.toggle("hidden", quickValues() === quick.dataset.saved);
}
quick.addEventListener("input", syncQuick);
quick.addEventListener("click", (e) => {
  const button = e.target.closest("[data-quick-status], [data-quick-star]");
  if (!button) return;
  const star = button.dataset.quickStar;
  const select = document.getElementById(star ? "quick-rating" : "quick-status");
  // Toucher à nouveau la note choisie l'efface.
  select.value = button.dataset.quickStatus || (select.value === star ? "0" : star);
  syncQuick();
});

// Suit le statut enregistré, pas celui en cours de choix.
function toggleNotesButton(status) {
  document.getElementById("coach-why").textContent = COACH_WHY[status] || "";
  document.getElementById("btn-open-notes").classList.toggle("hidden", !hasStarted(status));
}

// La fiche, puis le coach ou les impressions à sa place, dans la même fenêtre.
const sheet = document.getElementById("modal-detail");
const SCREENS = { coach: "Coach", reflexions: "Impressions", savoir: "À savoir" };
// Sous « Coach » : pourquoi l'appeler, selon l'avancée.
const COACH_WHY = { a_voir: "Une question avant de te lancer ?", en_cours: "Besoin d’en parler ?", termine: "Débattre de l’œuvre" };

export function showDetailTab(name) {
  const screen = SCREENS[name];
  if (screen) sheet.dataset.sub = name;
  else delete sheet.dataset.sub;
  document.getElementById("detail-sub-name").textContent = screen || "";
  for (const panel of sheet.querySelectorAll("[data-panel]")) {
    panel.classList.toggle("hidden", panel.dataset.panel !== name);
  }
  if (screen) document.getElementById("btn-series-back").classList.add("hidden");
  else toggleSeriesBack();
  // La hauteur d'un écran masqué est nulle : on redescend au dernier message à l'affichage.
  coachMessagesEl.scrollTop = coachMessagesEl.scrollHeight;
}

function toggleSeriesBack() {
  const work = state.activeWork;
  document.getElementById("btn-series-back").classList.toggle("hidden", !work || !state.fromSeries || seriesKey(work) !== state.fromSeries);
}

document.getElementById("btn-open-coach").addEventListener("click", () => showDetailTab("coach"));
document.getElementById("btn-open-notes").addEventListener("click", () => showDetailTab("reflexions"));
document.getElementById("btn-detail-back").addEventListener("click", () => showDetailTab("fiche"));
// Le bouton « retour » du téléphone revient d'abord à la fiche.
sheet.addEventListener("cancel", (e) => {
  if (!sheet.dataset.sub || e.defaultPrevented) return;
  e.preventDefault();
  showDetailTab("fiche");
});

// Quatre lignes, puis « Voir plus » seulement si le texte dépasse.
function clampSynopsis() {
  const text = document.querySelector("#detail-sheet .tech-sheet__synopsis p");
  const button = document.querySelector("#detail-sheet .more-text");
  // Mesuré quand le texte s'affiche ou change (onglet ouvert, synopsis complété).
  new ResizeObserver(() => {
    if (text.classList.contains("clamped")) button.classList.toggle("hidden", text.scrollHeight <= text.clientHeight + 1);
  }).observe(text);
  button.addEventListener("click", () => {
    const open = !text.classList.toggle("clamped");
    button.textContent = open ? "Voir moins" : "Voir plus";
    button.setAttribute("aria-expanded", String(open));
  });
}

export async function openDetail(work, tab = "fiche") {
  state.activeWork = work;
  const meta = parseMeta(work);
  document.getElementById("detail-title").textContent = work.title;
  document.getElementById("detail-sub-title").textContent = work.title;
  modalDetail.dataset.universe = work.universe;
  // L'auteur ou le réalisateur se lit sous le titre.
  const creator = work.universe === "film" ? meta.creators.director : meta.creators.author;
  const creators = document.getElementById("detail-creators");
  creators.innerHTML = creator ? creatorLinks(creator, work.universe) : "";
  creators.classList.toggle("hidden", !creator);

  const rows = [
    ["Année", escapeHtml(meta.year || "—")],
    ["Édition", escapeHtml(meta.publisher || "—")],
    ["Genre", escapeHtml(meta.genre || "—")],
    ["Illustrateur", escapeHtml(meta.creators.illustrator || "—")],
    ["Coloriste", escapeHtml(meta.creators.colorist || "—")],
  ];
  // Chaque donnée garde sa place : un tiret quand elle manque.
  if (!work.tmdb_url) rows.push(["Source", "—"]);
  else {
    const name = work.universe === "film" ? "TMDb" : work.tmdb_url.includes("google") ? "Google Books" : work.tmdb_url.includes("bnf.fr") ? "BnF" : "Open Library";
    rows.push(["Source", `<a href="${escapeHtml(work.tmdb_url)}" target="_blank" rel="noopener">Fiche ${name}</a>`]);
  }

  const irrelevant =
    work.universe === "film"
      ? ["Édition", "Illustrateur", "Coloriste"]
      : isComic(meta) ? [] : ["Illustrateur", "Coloriste"];

  const { series } = meta;
  const seriesLine = series.name
    ? `<div><strong>${work.universe === "film" ? "Saga" : "Série"} :</strong> <button type="button" class="linkish" data-series="${escapeHtml(seriesKey(work))}">${icon("books")} ${escapeHtml(series.name)}${series.number ? ` · ${series.number}${series.total ? `/${series.total}` : ""}` : ""}</button></div>`
    : "";
  document.getElementById("detail-sheet").innerHTML = `
    ${seriesLine}
    ${meta.history.length ? `<div><strong>${work.universe === "film" ? "Déjà vu" : "Déjà lu"} :</strong> ${meta.history.map((h) => `${escapeHtml(finishedText(h.finishedAt) || "date inconnue")} ${stars(h.rating)}`).join(", ")}</div>` : ""}
    ${work.status === "termine" && meta.finishedAt ? `<div><strong>Terminé en :</strong> ${escapeHtml(finishedText(meta.finishedAt))}</div>` : ""}
    <div class="facts">${rows.filter(([k]) => !irrelevant.includes(k)).map(([k, v]) => `<div class="fact"><strong>${k}</strong> ${v}</div>`).join("")}</div>
    <div class="tech-sheet__synopsis${meta.synopsis ? "" : " hidden"}">
      <strong>${work.universe === "film" ? "Synopsis" : "Résumé"}</strong>
      <p class="clamped">${escapeHtml(meta.synopsis || "")}</p>
      <button type="button" class="linkish more-text hidden" aria-expanded="false">Voir plus</button>
    </div>
    ${meta.why && work.status === "a_voir" ? `<aside class="why">${icon("sparkle")}<div><strong>Pourquoi cette proposition</strong><p>${escapeHtml(meta.why)}</p>${meta.whyFrom ? `<p class="muted">${escapeHtml(meta.whyFrom)}</p>` : ""}</div></aside>` : ""}
  `;
  clampSynopsis();
  const about = aboutBlock(work, () => showDetailTab("savoir"));
  about.classList.toggle("hidden", work.status !== "a_voir");
  document.querySelector("#detail-sheet .tech-sheet__synopsis").after(about);
  if (meta.editions.length) document.getElementById("detail-sheet").appendChild(editionsBlock(work, openDetail));
  // Une œuvre à découvrir reste à trouver.
  if (work.status === "a_voir") {
    if (work.universe === "film") {
      const trailer = trailerButton({ universe: "film", title: work.title, year: meta.year, tmdbId: work.tmdb_id });
      trailer.dataset.tone = work.universe;
      document.getElementById("detail-sheet").appendChild(trailer);
    }
    const shop = shopButton({
        universe: work.universe,
        title: work.title,
        year: meta.year,
        author: meta.creators.author,
        isbn: meta.isbn,
        publisher: meta.publisher,
        format: meta.format,
        tmdbId: work.tmdb_id,
    });
    shop.dataset.tone = work.universe;
    shop.classList.toggle("hidden", meta.owned);
    document.getElementById("detail-sheet").appendChild(shop);
  }
  // Ce qu'on a ne s'affiche pas ; sinon, un lien pour le dire.
  if (!meta.owned) document.getElementById("detail-sheet").appendChild(ownedLink(work));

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
  const mini = document.getElementById("detail-sub-cover");
  mini.classList.toggle("hidden", !work.poster_url);
  if (work.poster_url) mini.src = work.poster_url;

  quick.dataset.saved = quickValues();
  syncQuick();
  modalDetail.showModal();
  document.getElementById("btn-quote").classList.toggle("hidden", work.universe !== "livre");
  toggleNotesButton(work.status);
  showDetailTab(hasStarted(work.status) || tab !== "reflexions" ? tab : "fiche");
  completeFilm(work);
  await Promise.all([loadReflections(work.id), loadCoach(work.id)]);
}

// Toucher la miniature l'affiche en grand.
document.getElementById("btn-zoom").addEventListener("click", () => {
  const cover = document.getElementById("detail-cover");
  zoom(cover.src, cover.alt);
});

document.getElementById("form-quick-progress").addEventListener("submit", async (e) => {
  e.preventDefault();
  if (!state.activeWork) return;
  const updated = {
    ...toPayload(state.activeWork),
    status: document.getElementById("quick-status").value,
    progress: Number(document.getElementById("quick-progress").value) || 0,
    rating: Number(document.getElementById("quick-rating").value) || 0,
  };
  const before = state.activeWork;
  try {
    const { work: saved, finished } = await save(updated, before);
    state.activeWork = { ...state.activeWork, status: updated.status, progress: saved.progress, data_json: JSON.stringify(saved) };
    toggleNotesButton(updated.status);
    followStatus();
    document.getElementById("btn-about")?.classList.toggle("hidden", updated.status !== "a_voir");
    // La liste derrière la fiche suit l'œuvre dans son nouvel onglet ; une page reste en place.
    if (!state.page) {
      state.universe = updated.universe;
      state.view = updated.status;
    }
    quick.dataset.saved = quickValues();
    syncQuick();
    notify(`Mis à jour : ${statusLabel(updated.status)}`);
    await loadWorks();
    // La fiche se ferme pour laisser voir le mot d'encouragement ou l'invitation du coach.
    const after = followUp(saved, before, finished);
    if (after) {
      modalDetail.close();
      after();
    }
  } catch (err) {
    notify(err.message, true);
  }
});

document.getElementById("btn-edit-work").addEventListener("click", () => {
  if (!state.activeWork) return;
  const meta = parseMeta(state.activeWork);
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

