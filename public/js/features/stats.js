// Statistiques par univers et profil.
import { renderAccounts } from "./accounts.js";
import { renderBackup } from "./backup.js";
import { renderPreferences } from "./preferences.js";
import { creatorButton } from "./creator.js";
import { renderYears } from "./yearly.js";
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

function universeStats(universe) {
  const s = summarize(universe);
  const started = s.enCours + s.termine;
  const list = state.allWorks.filter((w) => w.universe === universe);
  const ratings = list.filter((w) => w.status !== "a_voir").map((w) => parseMeta(w).rating).filter((r) => r > 0);
  const average = ratings.length ? `${(ratings.reduce((x, y) => x + y, 0) / ratings.length).toFixed(1).replace(".", ",")} / 5` : "—";
  const genres = new Map();
  for (const w of list) {
    for (const g of parseMeta(w).genre.split(",").map((x) => x.trim()).filter(Boolean)) {
      genres.set(g, (genres.get(g) || 0) + 1);
    }
  }
  const topGenres = [...genres].sort((x, y) => y[1] - x[1]).slice(0, 3).map(([g]) => g).join(", ") || "—";
  return statCards([
    ["Note moyenne", average],
    ["Genres favoris", topGenres],
    [universe === "film" ? "Films au total" : "Livres au total", s.total],
    ["En cours", s.enCours],
    ["À découvrir", s.aVoir],
    ["Terminés", s.termine],
    [universe === "film" ? "Minutes vues" : "Pages lues", s.volume],
    ["Achevés parmi les commencés", started ? `${Math.round((s.termine / started) * 100)} %` : "—"],
  ]);
}

export function renderStats() {
  statsEl.innerHTML = universeStats(state.universe);
}

// « Bilan » ou « Réglages » : l'onglet reste le même quand la page se redessine.
let profileTab = "bilan";

export function renderProfile() {
  const counts = new Map();
  for (const w of state.allWorks) {
    const { creators } = parseMeta(w);
    const names = w.universe === "film" ? creators.director : creators.author;
    for (const name of String(names || "").split(",").map((n) => n.trim()).filter(Boolean)) {
      const key = `${w.universe}:${name}`;
      counts.set(key, { name, universe: w.universe, count: (counts.get(key)?.count || 0) + 1 });
    }
  }
  const top = [...counts.values()].sort((a, b) => b.count - a.count).slice(0, 5);
  statsEl.innerHTML = `
    <h2>Mon profil</h2>
    <h3>Films</h3>${universeStats("film")}
    <h3>Livres</h3>${universeStats("livre")}
    <h3>Auteurs et réalisateurs les plus présents</h3>
    ${top.length ? `<ul class="creators">${top.map((c) => `<li>${creatorButton(c.name, c.universe)} (${c.count})</li>`).join("")}</ul>` : `<p class="muted">Pas encore de données.</p>`}
  `;
  // Les bilans en tête ; la sauvegarde tout à la fin.
  const years = document.createDocumentFragment();
  renderYears(years);
  statsEl.querySelector("h2").after(years);
  // Ce qu'on regarde d'un côté, ce qu'on règle de l'autre.
  const panels = { bilan: document.createElement("div"), reglages: document.createElement("div") };
  const title = statsEl.querySelector("h2");
  panels.bilan.append(...[...statsEl.childNodes].filter((node) => node !== title));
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
  title.after(tabs, panels.bilan, panels.reglages);
  show(profileTab);
}
