// Statistiques par univers et profil.
import { accountBar, renderAccounts } from "./accounts.js";
import { renderBackup } from "./backup.js";
import { renderPreferences } from "./preferences.js";
import { creatorButton } from "./creator.js";
import { renderYears } from "./yearly.js";
import { showRecap } from "./recap.js";
import { personaCard } from "./persona.js";
import { PROFILE_MIN, genresOf, readerProfile } from "./reader-profile.js";
import { statsEl } from "../dom.js";
import { state } from "../state.js";
import { escapeHtml, parseMeta } from "../utils.js";

// --- Stats & profil ---
function summarize(universe) {
  const list = state.allWorks.filter((w) => w.universe === universe);
  const count = (status) => list.filter((w) => w.status === status).length;
  const volume = list.reduce((sum, w) => {
    const progress = Number(w.progress) || 0;
    return sum + (w.status === "termine" ? Math.max(progress, Number(w.total) || 0) : progress);
  }, 0);
  return { total: list.length, enCours: count("en_cours"), aVoir: count("a_voir"), termine: count("termine"), volume };
}

const statCards = (items) =>
  `<div class="stats">${items.map(([label, value]) => `<div class="stat"><strong>${escapeHtml(value)}</strong>${escapeHtml(label)}</div>`).join("")}</div>`;

// « Bilan » ou « Réglages », l'univers regardé et les rubriques dépliées : gardés quand la page se redessine.
let profileTab = "bilan";
let shownUniverse = "";
const unfolded = new Set();

function averageRating(list) {
  const ratings = list.filter((w) => w.status !== "a_voir").map((w) => parseMeta(w).rating).filter((r) => r > 0);
  return ratings.length ? `${(ratings.reduce((x, y) => x + y, 0) / ratings.length).toFixed(1).replace(".", ",")} / 5` : "—";
}

function profileCard(universe) {
  const film = universe === "film";
  const { count, title, chips } = readerProfile(state.allWorks, universe);
  const head = `<p class="type__label">Profil de ${film ? "spectateur" : "lecteur"}</p>`;
  if (!title) {
    return `<div class="type">${head}
      <p>Il manque encore quelques ${film ? "films" : "livres"} pour un profil qui tienne la route.</p>
      <progress max="${PROFILE_MIN}" value="${count}"></progress>
      <p class="muted">${count} ${film ? "film" : "livre"}${count > 1 ? "s" : ""} terminé${count > 1 ? "s" : ""} sur ${PROFILE_MIN}</p></div>`;
  }
  return `<div class="type">${head}<p class="type__title">${escapeHtml(title)}</p>
    <ul class="type__chips">${chips.map((c) => `<li>${escapeHtml(c)}</li>`).join("")}</ul>
    <p class="muted">D'après ${count} ${film ? "films vus" : "livres lus"}.</p></div>`;
}

function creatorsList(list, universe) {
  const counts = new Map();
  for (const w of list) {
    const { creators } = parseMeta(w);
    const names = universe === "film" ? creators.director : creators.author;
    for (const name of String(names || "").split(",").map((n) => n.trim()).filter(Boolean)) counts.set(name, (counts.get(name) || 0) + 1);
  }
  return [...counts].sort((a, b) => b[1] - a[1]).slice(0, 5);
}

function fold(key, label, hint, content) {
  const details = document.createElement("details");
  details.className = "fold";
  details.dataset.fold = key;
  details.open = unfolded.has(key);
  details.innerHTML = `<summary><span>${escapeHtml(label)}</span><span class="muted">${escapeHtml(hint)}</span></summary>`;
  details.append(content);
  details.addEventListener("toggle", () => (details.open ? unfolded.add(key) : unfolded.delete(key)));
  return details;
}

const fragment = (html) => Object.assign(document.createElement("div"), { innerHTML: html });

// L'essentiel d'un univers à la fois ; le reste se déplie.
function renderUniverse(container, universe) {
  const film = universe === "film";
  const list = state.allWorks.filter((w) => w.universe === universe);
  const s = summarize(universe);
  const started = s.enCours + s.termine;
  const creators = creatorsList(list, universe);
  const genres = genresOf(list).slice(0, 3).map(([g]) => g).join(", ") || "—";

  container.innerHTML =
    profileCard(universe) +
    statCards([
      ["terminés", s.termine],
      [film ? "minutes vues" : "pages lues", s.volume],
      ["note moyenne", averageRating(list)],
    ]);

  const years = document.createElement("div");
  renderYears(years);
  const done = state.allWorks.filter((w) => w.status === "termine").length;
  container.append(
    fold("annees", "Mes années", done ? `${done} œuvre${done > 1 ? "s" : ""} terminée${done > 1 ? "s" : ""}` : "", years),
    fold(
      "auteurs",
      film ? "Mes réalisateurs" : "Mes auteurs",
      creators.slice(0, 2).map(([name]) => name).join(", "),
      fragment(
        creators.length
          ? `<ul class="creators">${creators.map(([name, n]) => `<li>${creatorButton(name, universe)} (${n})</li>`).join("")}</ul>`
          : `<p class="muted">Pas encore de données.</p>`
      )
    ),
    fold(
      "chiffres",
      "Plus de chiffres",
      "",
      fragment(
        statCards([
          ["Genres favoris", genres],
          [film ? "Films au total" : "Livres au total", s.total],
          ["Achevés parmi les commencés", started ? `${Math.round((s.termine / started) * 100)} %` : "—"],
        ])
      )
    )
  );
}

export function renderProfile() {
  shownUniverse ||= state.universe;
  statsEl.innerHTML = "<h2>Mon profil</h2>";
  // Ce qu'on regarde d'un côté, ce qu'on règle de l'autre.
  const panels = { bilan: document.createElement("div"), reglages: document.createElement("div") };
  const title = statsEl.querySelector("h2");
  const seg = document.createElement("div");
  seg.className = "seg";
  const body = document.createElement("div");
  const pick = (universe) => {
    shownUniverse = universe;
    for (const button of seg.children) button.setAttribute("aria-pressed", String(button.dataset.seg === universe));
    renderUniverse(body, universe);
  };
  for (const [universe, label] of [["livre", "Livres"], ["film", "Films"]]) {
    const button = Object.assign(document.createElement("button"), { type: "button", textContent: label });
    button.dataset.seg = universe;
    button.addEventListener("click", () => pick(universe));
    seg.append(button);
  }
  const again = Object.assign(document.createElement("button"), { type: "button", id: "btn-recap", className: "btn", textContent: "Revoir mon bilan de la période" });
  again.addEventListener("click", showRecap);
  const numbers = Object.assign(document.createElement("div"), { className: "bilan__head", innerHTML: '<h3>Mes chiffres</h3><p class="muted">Calculés par l\'appli, sans IA.</p>' });
  panels.bilan.append(numbers, seg, body, again);
  pick(shownUniverse);
  renderPreferences(panels.reglages);
  renderAccounts(panels.reglages);
  renderBackup(panels.reglages);
  const tabs = document.createElement("nav");
  tabs.className = "detail-tabs profile-tabs";
  tabs.setAttribute("role", "tablist");
  const show = (name) => {
    profileTab = name;
    for (const button of tabs.children) button.setAttribute("aria-selected", String(button.dataset.profile === name));
    for (const [key, panel] of Object.entries(panels)) panel.classList.toggle("hidden", key !== name);
  };
  for (const [name, label] of [["bilan", "Bilan"], ["reglages", "Réglages"]]) {
    const button = Object.assign(document.createElement("button"), { type: "button", textContent: label });
    button.dataset.profile = name;
    button.setAttribute("role", "tab");
    button.addEventListener("click", () => show(name));
    tabs.append(button);
  }
  title.after(accountBar(), personaCard(), tabs, panels.bilan, panels.reglages);
  show(profileTab);
}
