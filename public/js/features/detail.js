// Fiche d'une œuvre et ses onglets.
import { editionsBlock } from "./editions.js";
import { icon } from "../icons.js";
import { creatorLinks } from "./creator.js";
import { completeFilm } from "./film-extra.js";
import { seriesKey } from "./series.js";
import { shopButton } from "./shop.js";
import { trailerButton } from "./trailer.js";
import { zoom } from "./zoom.js";
import { readJsonSafe, saveWork, setOwned } from "../api.js";
import { cheerFor } from "./cheer.js";
import { coachMessagesEl, modalDetail } from "../dom.js";
import { loadCoach } from "./coach.js";
import { openAddModal } from "./form.js";
import { loadReflections } from "./reflections.js";
import { loadWorks } from "../library.js";
import { state } from "../state.js";
import { notify } from "../ui.js";
import { escapeHtml, formatDate, parseMeta, statusLabel, toPayload, isComic, finishedText, stars } from "../utils.js";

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

// Suit le statut enregistré, pas celui en cours de choix dans la liste.
function toggleReflectionsTab(status) {
  document.querySelector('[data-tab="reflexions"]').classList.toggle("hidden", !hasStarted(status));
}

// Dans la fiche seulement : le profil a lui aussi des onglets et des panneaux.
const sheet = document.getElementById("modal-detail");

export function showDetailTab(name) {
  for (const tab of sheet.querySelectorAll("[data-tab]")) {
    tab.setAttribute("aria-selected", String(tab.dataset.tab === name));
  }
  for (const panel of sheet.querySelectorAll("[data-panel]")) {
    panel.classList.toggle("hidden", panel.dataset.panel !== name);
  }
  // La hauteur d'un panneau masqué est nulle : on redescend au dernier message à l'affichage.
  coachMessagesEl.scrollTop = coachMessagesEl.scrollHeight;
}

for (const tab of document.querySelectorAll("[data-tab]")) {
  tab.addEventListener("click", () => showDetailTab(tab.dataset.tab));
}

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
  document.getElementById("btn-series-back").classList.toggle("hidden", !state.fromSeries || seriesKey(work) !== state.fromSeries);
  const meta = parseMeta(work);
  document.getElementById("detail-title").textContent = work.title;
  document.getElementById("detail-meta").textContent = `${work.universe === "film" ? "Film" : "Livre"} · ${statusLabel(work.status)}`;

  const rows = [
    ["Année", escapeHtml(meta.year || "—")],
    ["Édition", escapeHtml(meta.publisher || "—")],
    ["Genre", escapeHtml(meta.genre || "—")],
    ["Réalisateur", creatorLinks(meta.creators.director, "film")],
    ["Auteur", creatorLinks(meta.creators.author, "livre")],
    ["Illustrateur", escapeHtml(meta.creators.illustrator || "—")],
    ["Coloriste", escapeHtml(meta.creators.colorist || "—")],
    [
      "Source",
      work.tmdb_url
        ? `<a href="${escapeHtml(work.tmdb_url)}" target="_blank" rel="noopener">Fiche ${work.universe === "film" ? "TMDb" : work.tmdb_url.includes("google") ? "Google Books" : work.tmdb_url.includes("bnf.fr") ? "BnF" : "Open Library"}</a>`
        : "Saisie / Photo",
    ],
  ];

  const irrelevant =
    work.universe === "film"
      ? ["Édition", "Auteur", "Illustrateur", "Coloriste"]
      : ["Réalisateur", ...(isComic(meta) ? [] : ["Illustrateur", "Coloriste"])];

  const { series } = meta;
  const seriesLine = series.name
    ? `<div><strong>${work.universe === "film" ? "Saga" : "Série"} :</strong> <button type="button" class="linkish" data-series="${escapeHtml(seriesKey(work))}">${icon("books")} ${escapeHtml(series.name)}${series.number ? ` · ${series.number}${series.total ? `/${series.total}` : ""}` : ""}</button></div>`
    : "";
  document.getElementById("detail-sheet").innerHTML = `
    ${seriesLine}
    ${meta.history.length ? `<div><strong>${work.universe === "film" ? "Déjà vu" : "Déjà lu"} :</strong> ${meta.history.map((h) => `${escapeHtml(finishedText(h.finishedAt) || "date inconnue")} ${stars(h.rating)}`).join(", ")}</div>` : ""}
    ${work.status === "termine" && meta.finishedAt ? `<div><strong>Terminé en :</strong> ${escapeHtml(finishedText(meta.finishedAt))}</div>` : ""}
    ${rows.filter(([k]) => !irrelevant.includes(k)).map(([k, v]) => `<div class="fact"><strong>${k}</strong> ${v}</div>`).join("")}
    <div class="tech-sheet__synopsis${meta.synopsis ? "" : " hidden"}">
      <strong>${work.universe === "film" ? "Synopsis" : "Résumé"}</strong>
      <p class="clamped">${escapeHtml(meta.synopsis || "")}</p>
      <button type="button" class="linkish more-text hidden" aria-expanded="false">Voir plus</button>
    </div>
    ${meta.why ? `<aside class="why">${icon("sparkle")}<div><strong>Pourquoi cette proposition</strong><p>${escapeHtml(meta.why)}</p>${meta.whyFrom ? `<p class="muted">${escapeHtml(meta.whyFrom)}</p>` : ""}</div></aside>` : ""}
  `;
  clampSynopsis();
  if (meta.editions.length) document.getElementById("detail-sheet").appendChild(editionsBlock(work, openDetail));
  document.getElementById("detail-sheet").appendChild(ownedButton(work));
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

  quick.dataset.saved = quickValues();
  syncQuick();
  modalDetail.showModal();
  document.getElementById("btn-quote").classList.toggle("hidden", work.universe !== "livre");
  toggleReflectionsTab(work.status);
  showDetailTab(hasStarted(work.status) || tab !== "reflexions" ? tab : "fiche");
  completeFilm(work);
  await Promise.all([loadReflections(work.id), loadCoach(work.id)]);
}

// « Je l'ai chez moi » : se coche et se décoche ; ce qu'on a ne s'achète pas.
function ownedButton(work) {
  const button = Object.assign(document.createElement("button"), { type: "button", id: "btn-owned", className: "btn owned-toggle" });
  button.dataset.tone = work.universe;
  let owned = parseMeta(work).owned;
  const show = () => {
    button.textContent = owned ? "✓ Je l'ai chez moi" : "Je l'ai chez moi";
    button.setAttribute("aria-pressed", String(owned));
    document.querySelector("#detail-sheet > .shop__open")?.classList.toggle("hidden", owned);
  };
  button.addEventListener("click", async () => {
    button.disabled = true;
    try {
      await setOwned([work.id], !owned);
      owned = !owned;
      if (state.activeWork?.id === work.id) {
        state.activeWork = { ...state.activeWork, data_json: JSON.stringify({ ...JSON.parse(state.activeWork.data_json || "{}"), owned }) };
      }
      show();
      await loadWorks();
    } catch (err) {
      notify(err.message, true);
    }
    button.disabled = false;
  });
  show();
  return button;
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
  const previous = state.activeWork.status;
  const before = state.activeWork;
  // Terminer, c'est être arrivé au bout.
  if (updated.status === "termine" && previous !== "termine" && state.activeWork.total > 0) updated.progress = state.activeWork.total;
  try {
    await saveWork(updated);
    state.activeWork = { ...state.activeWork, status: updated.status, progress: updated.progress, data_json: JSON.stringify(updated) };
    document.getElementById("detail-meta").textContent =
      `${updated.universe === "film" ? "Film" : "Livre"} · ${statusLabel(updated.status)}`;
    toggleReflectionsTab(updated.status);
    // La liste derrière la fiche suit l'œuvre dans son nouvel onglet ; une page reste en place.
    if (!state.page) {
      state.universe = updated.universe;
      state.view = updated.status;
    }
    quick.dataset.saved = quickValues();
    syncQuick();
    notify(`Mis à jour : ${statusLabel(updated.status)}`);
    await loadWorks();
    // Un mot à saluer : la fiche se ferme et il s'affiche sur la page.
    const cheer = cheerFor(updated, before);
    if (cheer) {
      modalDetail.close();
      cheer();
    }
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

