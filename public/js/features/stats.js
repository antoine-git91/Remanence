// Statistiques par univers et profil.
import { renderBackup } from "./backup.js";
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

export function renderProfile() {
  const counts = new Map();
  for (const w of state.allWorks) {
    const { creators } = parseMeta(w);
    const name = w.universe === "film" ? creators.director : creators.author;
    if (name) counts.set(name, (counts.get(name) || 0) + 1);
  }
  const top = [...counts].sort((a, b) => b[1] - a[1]).slice(0, 5);
  statsEl.innerHTML = `
    <h2>Mon profil</h2>
    <h3>Films</h3>${universeStats("film")}
    <h3>Livres</h3>${universeStats("livre")}
    <h3>Auteurs et réalisateurs les plus présents</h3>
    ${top.length ? `<ul>${top.map(([n, c]) => `<li>${escapeHtml(n)} (${c})</li>`).join("")}</ul>` : `<p class="muted">Pas encore de données.</p>`}
  `;
  // En tête : ce qu'on vient chercher dans le profil, avant le détail des chiffres.
  const extras = document.createDocumentFragment();
  renderYears(extras);
  renderBackup(extras);
  statsEl.querySelector("h2").after(extras);
}
