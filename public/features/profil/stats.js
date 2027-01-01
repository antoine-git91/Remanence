// Statistiques par univers et profil.
import { accountBar, profileHead, logoutButton, renderAccounts } from "../app/accounts.js";
import { renderBackup } from "../app/backup.js";
import { renderPreferences } from "../app/preferences.js";
import { creatorButton } from "../fiche/creator.js";
import { renderYears } from "./yearly.js";
import { showRecap } from "./recap.js";
import { personaCard } from "./persona.js";
import { genresOf } from "../ia/reader-profile.js";
import { openDetail } from "../fiche/detail.js";
import { openPage } from "../../js/core/pages.js";
import { statsEl } from "../../js/core/dom.js";
import { state } from "../../js/core/state.js";
import { escapeHtml, parseMeta, finishes, lastRating, seen } from "../../js/core/utils.js";

// --- Stats & profil ---
function summarize(universe) {
  const list = state.allWorks.filter((w) => w.universe === universe);
  const count = (status) => list.filter((w) => w.status === status).length;
  const volume = list.reduce((sum, w) => {
    const progress = Number(w.progress) || 0;
    // Chaque fois précédente compte pour l'œuvre entière.
    const past = parseMeta(w).history.length * (Number(w.total) || 0);
    return sum + past + (w.status === "termine" ? Math.max(progress, Number(w.total) || 0) : progress);
  }, 0);
  return { total: list.length, enCours: count("en_cours"), aVoir: count("a_voir"), termine: list.filter(seen).length, volume };
}

const statCards = (items) =>
  `<div class="stats">${items.map(([label, value]) => `<div class="stat"><strong>${escapeHtml(value)}</strong>${escapeHtml(label)}</div>`).join("")}</div>`;

// « Bilan » ou « Réglages », l'univers regardé et les rubriques dépliées : gardés quand la page se redessine.
let shownUniverse = "";
const unfolded = new Set();

function averageRating(list) {
  const ratings = list.filter((w) => w.status !== "a_voir" || seen(w)).map(lastRating).filter((r) => r > 0);
  return ratings.length ? `${(ratings.reduce((x, y) => x + y, 0) / ratings.length).toFixed(1).replace(".", ",")} / 5` : "—";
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

const doneOf = (universe) => state.allWorks.filter((w) => w.universe === universe && seen(w));
const ENOUGH = 5;

const note = (text) => Object.assign(document.createElement("p"), { className: "muted", textContent: text });

function block(title, ...content) {
  const section = document.createElement("section");
  section.className = "bloc";
  section.append(Object.assign(document.createElement("h3"), { className: "bloc__title", textContent: title }), ...content);
  return section;
}

function workEntry(work) {
  const button = Object.assign(document.createElement("button"), { type: "button", className: "entry", textContent: work.title });
  button.addEventListener("click", () => openDetail(work));
  return button;
}

// Portrait : ce qu'on aime, par genre puis par auteur ou réalisateur.
function genreRow(universe, [genre, count], max, list) {
  const works = list.filter((w) => parseMeta(w).genre.split(",").map((g) => g.trim()).includes(genre));
  const ratings = works.map(lastRating).filter((r) => r > 0);
  const average = ratings.length ? ` · ★ ${(ratings.reduce((a, b) => a + b, 0) / ratings.length).toFixed(1).replace(".", ",")}` : "";
  const row = fold(`genre-${universe}-${genre}`, genre, `${count}${average}`, fragment(""));
  row.classList.add("genre");
  row.lastChild.append(...works.map(workEntry));
  row.querySelector("summary").append(Object.assign(document.createElement("i"), { className: "genre__bar", style: `--part:${Math.round((count / max) * 100)}%` }));
  return row;
}

function renderTaste(container, universe) {
  const film = universe === "film";
  const list = doneOf(universe);
  container.innerHTML = "";
  if (!list.length) return container.append(note("Tes goûts se dessineront au fil des œuvres terminées."));
  const genres = genresOf(list);
  const rows = genres.map((g) => genreRow(universe, g, genres[0][1], list));
  const chart =
    list.length < ENOUGH
      ? [note(`Encore ${ENOUGH - list.length} ${film ? "films" : "livres"} à terminer pour voir tes genres.`)]
      : !rows.length
        ? [note("Les genres de ces œuvres ne sont pas renseignés.")]
        : [...rows.slice(0, 5), ...(rows.length > 5 ? [fold(`genres-${universe}`, "Tous les genres", `${rows.length - 5} de plus`, fragment(""))] : [])];
  const section = block("Par genre", ...chart);
  if (rows.length > 5 && list.length >= ENOUGH) section.lastChild.lastChild.append(...rows.slice(5));
  const creators = creatorsList(state.allWorks.filter((w) => w.universe === universe), universe);
  container.append(
    section,
    block(
      film ? "Mes réalisateurs" : "Mes auteurs",
      creators.length
        ? fragment(`<ul class="creators">${creators.map(([name, n]) => `<li>${creatorButton(name, universe)} (${n})</li>`).join("")}</ul>`)
        : note("Pas encore de données.")
    )
  );
}

// Bilan : les douze derniers mois, en colonnes.
function timeline(universe, list) {
  const now = new Date();
  const months = Array.from({ length: 12 }, (_, i) => {
    const date = new Date(now.getFullYear(), now.getMonth() - 11 + i, 15);
    const key = `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}`;
    return { key, date, works: list.filter((w) => finishes(w).some((f) => String(f.finishedAt || "").startsWith(key))) };
  });
  const max = Math.max(1, ...months.map((m) => m.works.length));
  const chart = Object.assign(document.createElement("div"), { className: "months" });
  const detail = Object.assign(document.createElement("div"), { className: "months__detail" });
  for (const month of months) {
    const name = month.date.toLocaleDateString("fr-FR", { month: "long", year: "numeric" });
    const column = Object.assign(document.createElement("button"), { type: "button", className: "months__col" });
    column.dataset.month = month.key;
    column.disabled = !month.works.length;
    column.setAttribute("aria-label", `${name} : ${month.works.length}`);
    column.innerHTML = `<span>${month.works.length || ""}</span><i style="height:${Math.round((month.works.length / max) * 5)}rem"></i><small>${name[0].toUpperCase()}</small>`;
    column.addEventListener("click", () => detail.replaceChildren(note(name), ...month.works.map(workEntry)));
    chart.append(column);
  }
  const undated = list.filter((w) => finishes(w).every((f) => String(f.finishedAt || "").length < 7));
  const extra = undated.length ? [fold(`sans-date-${universe}`, "Sans mois de fin", String(undated.length), fragment(""))] : [];
  extra[0]?.lastChild.append(...undated.map(workEntry));
  return block("Au fil du temps", chart, detail, ...extra);
}

function renderActivity(container, universe) {
  const film = universe === "film";
  const list = doneOf(universe);
  const s = summarize(universe);
  const started = state.allWorks.filter((w) => w.universe === universe && (w.status === "en_cours" || seen(w))).length;
  const all = state.allWorks.filter((w) => w.universe === universe);
  container.innerHTML = statCards([
    ["terminés", s.termine],
    [film ? "minutes vues" : "pages lues", s.volume],
    ["note moyenne", averageRating(all)],
  ]);
  const years = document.createElement("div");
  renderYears(years, universe);
  container.append(
    list.length < ENOUGH
      ? block("Au fil du temps", note(`Encore ${ENOUGH - list.length} ${film ? "films" : "livres"} à terminer pour voir le graphique.`))
      : timeline(universe, list),
    block(
      "En détail",
      fold(`annees-${universe}`, "Mes années", "", years),
      fold(
        "chiffres",
        "Plus de chiffres",
        "",
        fragment(
          statCards([
            [film ? "Films au total" : "Livres au total", s.total],
            ["Achevés parmi les commencés", started ? `${Math.round((s.termine / started) * 100)} %` : "—"],
          ])
        )
      )
    )
  );
}

const TABS = { portrait: ["Portrait", "Ce que j'aime"], bilan: ["Bilan", "Ce que j'ai lu et vu"] };
let profileTab = "portrait";

export function showPortrait() {
  profileTab = "portrait";
  if (state.page === "profile") renderProfile();
  else openPage("profile");
}

export function renderProfile() {
  shownUniverse ||= state.universe;
  statsEl.replaceChildren(profileHead());
  const tabs = Object.assign(document.createElement("nav"), { className: "detail-tabs profile-tabs" });
  tabs.setAttribute("role", "tablist");
  const subtitle = Object.assign(document.createElement("p"), { className: "muted profile-sub" });
  const panels = {};
  const bodies = [];
  const segs = [];
  const pick = (universe) => {
    shownUniverse = universe;
    for (const seg of segs) for (const button of seg.children) button.setAttribute("aria-pressed", String(button.dataset.seg === universe));
    for (const [body, render] of bodies) {
      body.dataset.tone = universe;
      render(body, universe);
    }
    for (const seg of segs) seg.dataset.tone = universe;
    tabs.dataset.tone = universe;
  };
  // Même ordre que le reste de l'appli : films, puis livres.
  const chooser = (render) => {
    const seg = Object.assign(document.createElement("div"), { className: "segmented" });
    for (const [universe, label] of [["film", "Films"], ["livre", "Livres"]]) {
      const button = Object.assign(document.createElement("button"), { type: "button", textContent: label });
      button.dataset.seg = universe;
      button.addEventListener("click", () => pick(universe));
      seg.append(button);
    }
    const body = document.createElement("div");
    body.className = "profile-body";
    segs.push(seg);
    bodies.push([body, render]);
    return [seg, body];
  };
  const again = Object.assign(document.createElement("button"), { type: "button", id: "btn-recap", className: "btn", textContent: "Revoir mon bilan de la période" });
  again.addEventListener("click", showRecap);
  const show = (name) => {
    profileTab = name;
    for (const button of tabs.children) button.setAttribute("aria-selected", String(button.dataset.profile === name));
    for (const [key, panel] of Object.entries(panels)) panel.classList.toggle("hidden", key !== name);
    subtitle.textContent = TABS[name][1];
  };
  for (const [name, [label]] of Object.entries(TABS)) {
    const button = Object.assign(document.createElement("button"), { type: "button", textContent: label });
    button.dataset.profile = name;
    button.setAttribute("role", "tab");
    button.addEventListener("click", () => show(name));
    tabs.append(button);
    panels[name] = document.createElement("div");
    panels[name].dataset.panel = `profil-${name}`;
  }
  panels.portrait.append(personaCard(), ...chooser(renderTaste));
  panels.bilan.append(...chooser(renderActivity), again);
  const notes = Object.assign(document.createElement("button"), { type: "button", id: "btn-journal", className: "btn profile-journal", textContent: "Mes impressions ›" });
  notes.addEventListener("click", () => openPage("journal"));
  statsEl.append(accountBar(), notes, tabs, subtitle, panels.portrait, panels.bilan);
  pick(shownUniverse);
  show(profileTab);
}

// Les réglages ont leur page : on les change rarement.
export function renderSettings() {
  statsEl.innerHTML = "<h2>Réglages</h2>";
  const calls = Object.assign(document.createElement("button"), { type: "button", id: "btn-reminders", className: "btn profile-journal", textContent: "Rappels et notifications ›" });
  calls.addEventListener("click", () => openPage("notifications"));
  statsEl.append(calls);
  renderPreferences(statsEl);
  renderAccounts(statsEl);
  renderBackup(statsEl);
  statsEl.append(logoutButton());
}
