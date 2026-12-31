// Bilan annuel : une carte par année, d'après la date « Terminé le ».
import { fetchJson } from "../../js/data/api.js";
import { openDetail } from "../fiche/detail.js";
import { state } from "../../js/core/state.js";
import { escapeHtml, formatDate, parseMeta, stars, finishes, seen } from "../../js/core/utils.js";

const modal = document.getElementById("modal-year");
const body = document.getElementById("year-body");
let wanted = "";
// Les années se lisent par univers : celui choisi dans le Bilan.
let shown = "livre";

const yearsOf = (work) => [...new Set(finishes(work).map((f) => String(f.finishedAt || "").slice(0, 4)))];
const summary = (list) => `${list.length} ${shown === "film" ? "film" : "livre"}${list.length > 1 ? "s" : ""}`;

function workButton(work) {
  const { rating } = parseMeta(work);
  const node = document.createElement("button");
  node.type = "button";
  node.className = "entry";
  node.innerHTML = `<strong>${escapeHtml(work.title)}</strong><span class="muted">${stars(rating)}</span>`;
  node.addEventListener("click", () => {
    state.fromYear = wanted;
    modal.close();
    openDetail(work);
  });
  return node;
}

function block(title, nodes) {
  const section = document.createElement("section");
  section.className = "year__block";
  section.innerHTML = `<h3>${escapeHtml(title)}</h3>`;
  section.append(...nodes);
  return section;
}

function facts(list) {
  const volume = list.reduce((total, w) => total + (Number(w.total) || 0), 0);
  const genres = new Map();
  for (const w of list) {
    for (const g of parseMeta(w).genre.split(",").map((x) => x.trim()).filter(Boolean)) genres.set(g, (genres.get(g) || 0) + 1);
  }
  const top = [...genres].sort((a, b) => b[1] - a[1]).slice(0, 3).map(([g]) => g).join(", ");
  const node = document.createElement("div");
  node.className = "stats";
  node.innerHTML = [
    [shown === "film" ? "Minutes de films" : "Pages lues", volume],
    ["Genres favoris", top || "—"],
  ]
    .map(([label, value]) => `<div class="stat"><strong>${escapeHtml(value)}</strong>${label}</div>`)
    .join("");
  return node;
}

async function openYear(year, list) {
  wanted = year;
  document.getElementById("year-title").textContent = year ? `Bilan ${year}` : "Terminés sans date";
  document.getElementById("year-sub").textContent = summary(list);
  body.innerHTML = "";
  const sorted = [...list].sort((a, b) => parseMeta(b).rating - parseMeta(a).rating);
  if (!year) {
    body.innerHTML = `<p class="muted">Ouvre une œuvre, touche le crayon et indique « Terminé en » pour la compter dans un bilan.</p>`;
    body.append(...sorted.map(workButton));
    modal.showModal();
    return;
  }
  body.append(facts(list));
  const best = sorted.filter((w) => parseMeta(w).rating >= 4).slice(0, 5);
  if (best.length) body.append(block("Tes coups de cœur", best.map(workButton)));
  const months = [...list].sort((a, b) => String(parseMeta(a).finishedAt || "").localeCompare(String(parseMeta(b).finishedAt || "")));
  body.append(block("Dans l'ordre de l'année", months.map(workButton)));
  modal.showModal();

  // Les impressions arrivent ensuite, sans retarder le reste.
  const notes = await fetchJson("/api/reflections").catch(() => []);
  const ids = new Set(list.map((w) => w.id));
  const mine = notes.filter((n) => ids.has(n.work_id)).slice(0, 8);
  if (!mine.length || wanted !== year || !modal.open) return;
  body.append(
    block(
      "Ce que tu en as retenu",
      mine.map((n) => {
        const node = document.createElement("p");
        node.className = "year__note";
        node.innerHTML = `${escapeHtml(n.content)}<small class="muted">${escapeHtml(n.title)} · ${escapeHtml(formatDate(n.created_at))}</small>`;
        return node;
      })
    )
  );
}

const done = () => state.allWorks.filter((w) => seen(w) && w.universe === shown);
const finishedIn = (year) => done().filter((w) => yearsOf(w).includes(year));

// Après une modification faite depuis un bilan, on le rouvre (s'il reste des œuvres dedans).
export function resumeYear() {
  const year = state.fromYear;
  if (year === null) return;
  state.fromYear = null;
  const list = finishedIn(year);
  if (state.page === "profile" && list.length) openYear(year, list);
}

// Fiche fermée sans modification : même retour. (Passer à ✏️ ouvre une autre fenêtre : on attend.)
document.getElementById("modal-detail").addEventListener("close", () => {
  if (!document.querySelector("dialog[open]")) resumeYear();
});

export function renderYears(container, universe) {
  shown = universe;
  const byYear = new Map();
  for (const work of done()) {
    for (const year of yearsOf(work)) {
      if (!byYear.has(year)) byYear.set(year, []);
      byYear.get(year).push(work);
    }
  }
  const section = document.createElement("section");
  if (!byYear.size) section.innerHTML = `<p class="muted">Termine un ${shown === "film" ? "film" : "livre"} pour commencer ton premier bilan.</p>`;
  const list = document.createElement("div");
  list.className = "years";
  // Les années les plus récentes d'abord, « sans date » à la fin.
  for (const [year, works] of [...byYear].sort((a, b) => b[0].localeCompare(a[0]))) {
    const card = document.createElement("button");
    card.type = "button";
    card.className = "entry year";
    card.innerHTML = `<strong>${year || "Sans date"}</strong><span class="muted">${escapeHtml(summary(works))}</span>`;
    card.addEventListener("click", () => openYear(year, works));
    list.appendChild(card);
  }
  section.appendChild(list);
  container.appendChild(section);
}
