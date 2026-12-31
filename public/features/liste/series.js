// Séries : piles dans la grille, vue de tous les tomes, regroupement.
import { saveWork } from "../../js/data/api.js";
import { modalDetail } from "../../js/core/dom.js";
import { openDetail } from "../fiche/detail.js";
import { openAddModal } from "../ajout/form.js";
import { shopButton } from "../fiche/shop.js";
import { loadWorks } from "./library.js";
import { state } from "../../js/core/state.js";
import { notify } from "../../ui/messages.js";
import { escapeHtml, normalize, parseMeta, statusLabel, toPayload } from "../../js/core/utils.js";

const el = (id) => document.getElementById(id);
const modalSeries = el("modal-series");
const modalGroup = el("modal-group");

// Films et livres ont des séries distinctes, même à nom égal.
export function seriesKey(work) {
  const name = normalize(parseMeta(work).series.name);
  return name ? `${work.universe}:${name}` : "";
}

const membersOf = (key) =>
  state.allWorks
    .filter((w) => seriesKey(w) === key)
    .sort((a, b) => (parseMeta(a).series.number || 999) - (parseMeta(b).series.number || 999));

export function seriesInfo(key) {
  const members = membersOf(key);
  if (!members.length) return null;
  const series = members.map((w) => parseMeta(w).series);
  const numbers = series.map((s) => s.number || 0);
  const total = Math.max(members.length, ...numbers, ...series.map((s) => s.total || 0));
  const done = members.filter((w) => w.status === "termine").length;
  const film = members[0].universe === "film";
  return { key, members, total, done, film, name: series[0].name, progress: `${done} ${film ? "vu" : "lu"}${done > 1 ? "s" : ""} sur ${total}` };
}

// « 1 en cours · 2 terminés » : la répartition d'une série entre les onglets.
export function statusBreakdown(members) {
  return ["en_cours", "a_voir", "termine"]
    .map((status) => {
      const count = members.filter((w) => w.status === status).length;
      return count ? `${count} ${statusLabel(status).toLowerCase()}${status === "termine" && count > 1 ? "s" : ""}` : "";
    })
    .filter(Boolean)
    .join(" · ");
}

// Les tomes d'un même onglet forment une pile ; sinon la carte reste seule.
export function groupWorks(works) {
  const groups = new Map();
  for (const work of works) {
    const key = seriesKey(work) || work.id;
    if (!groups.has(key)) groups.set(key, []);
    groups.get(key).push(work);
  }
  return [...groups.values()].map((list) =>
    list.sort((a, b) => (parseMeta(a).series.number || 999) - (parseMeta(b).series.number || 999))
  );
}

function tile(html, className, onClick) {
  const node = document.createElement("button");
  node.type = "button";
  node.className = `tile ${className}`;
  node.innerHTML = html;
  node.addEventListener("click", onClick);
  return node;
}

let shownFrom = ""; // onglet d'où la série a été ouverte : ses tomes sont mis en avant

export function openSeries(key, from = "") {
  const info = seriesInfo(key);
  if (!info) return;
  const unit = info.film ? "Volet" : "Tome";
  el("series-title").textContent = info.name;
  shownFrom = from;
  const mixed = new Set(info.members.map((w) => w.status)).size > 1;
  el("series-progress").textContent = mixed ? `${info.progress} · ${statusBreakdown(info.members)}` : info.progress;
  el("series-total").value = info.total;
  el("series-total").dataset.key = key;
  const grid = el("series-grid");
  grid.innerHTML = "";

  const owned = (work) => {
    const { number } = parseMeta(work).series;
    const cover = work.poster_url ? `<img src="${escapeHtml(work.poster_url)}" alt="" />` : `<span class="tile__cover"></span>`;
    grid.appendChild(
      tile(
        `${cover}<strong>${number ? `${unit} ${number}` : "Sans numéro"}</strong><span>${escapeHtml(work.title)}</span><span class="tile__status">${escapeHtml(statusLabel(work.status))}</span>`,
        mixed && from ? (work.status === from ? "tile--here" : "tile--elsewhere") : "",
        () => {
          modalSeries.close();
          state.fromSeries = key;
          openDetail(work);
        }
      )
    );
  };
  for (let n = 1; n <= info.total; n++) {
    const here = info.members.filter((w) => parseMeta(w).series.number === n);
    here.forEach(owned);
    if (here.length) continue;
    // La même édition que le tome précédent (ou, à défaut, qu'un autre de la série).
    const byDistance = [...info.members].sort((a, b) => {
      const gap = (w) => n - (parseMeta(w).series.number || 0);
      return (gap(a) < 0) - (gap(b) < 0) || Math.abs(gap(a)) - Math.abs(gap(b));
    });
    const known = (field) => byDistance.map((w) => parseMeta(w)[field]).find(Boolean) || "";
    const first = info.members[0];
    const sagaOf = info.members.find((w) => w.tmdb_id)?.tmdb_id;
    const missing = document.createElement("div");
    missing.className = "tile-slot";
    missing.append(
      tile(`<span class="tile__cover">+</span><strong>${unit} ${n}</strong><span class="muted">Ajouter à découvrir</span>`, "tile--missing", () => {
        modalSeries.close();
        openAddModal({
          universe: first.universe,
          status: "a_voir",
          series: { name: info.name, number: n, total: info.total },
          creators: parseMeta(first).creators,
          publisher: known("publisher"),
          format: known("format"),
          findNext: true,
          sagaOf,
        });
      }),
      shopButton(
        {
          universe: first.universe,
          title: info.name,
          number: n,
          author: parseMeta(first).creators.author,
          publisher: known("publisher"),
          format: known("format"),
          sagaOf,
        },
        ""
      )
    );
    grid.appendChild(missing);
  }
  info.members.filter((w) => !parseMeta(w).series.number).forEach(owned);
  if (!modalSeries.open) modalSeries.showModal();
}

// Fiche ouverte depuis la série : « Retour » (ou la touche retour) y ramène, ✕ quitte.
export function resumeSeries() {
  const key = state.fromSeries;
  if (!key) return;
  state.fromSeries = "";
  if (modalDetail.open) modalDetail.close();
  openSeries(key, shownFrom);
}

el("btn-series-back").addEventListener("click", resumeSeries);
modalDetail.addEventListener("cancel", (e) => {
  if (!state.fromSeries || modalDetail.dataset.sub || e.defaultPrevented) return;
  e.preventDefault();
  resumeSeries();
});
// Passer à ✏️ ferme aussi la fiche, mais ouvre une autre fenêtre : on garde alors le retour.
modalDetail.addEventListener("close", () => {
  if (!document.querySelector("dialog[open]")) state.fromSeries = "";
});

const withSeries = (work, series) => saveWork({ ...toPayload(work), series });

// Le nombre de tomes est le même pour toute la série.
export async function shareTotal(key, total) {
  for (const work of membersOf(key)) {
    const { series } = parseMeta(work);
    if (series.total !== total) await withSeries(work, { ...series, total });
  }
}

el("series-total").addEventListener("change", async (e) => {
  const { key } = e.target.dataset;
  const total = Math.max(0, Math.floor(Number(e.target.value) || 0));
  try {
    await shareTotal(key, total);
    await loadWorks();
    openSeries(key, shownFrom);
  } catch (err) {
    notify(err.message, true);
  }
});

// « Dune, tome 3 » ou « Fondation 2 » : le numéro est souvent dans le titre.
function guessNumber(title) {
  const match = title.match(/(?:tome|vol(?:ume)?\.?|t\.|#)\s*(\d{1,3})/i) || title.match(/\s(\d{1,2})$/);
  return match ? Number(match[1]) : 0;
}

function guessName(works) {
  const existing = works.map((w) => parseMeta(w).series.name).find(Boolean);
  if (existing) return existing;
  const words = works.map((w) => w.title.split(/\s+/));
  const common = words[0].filter((word, i) => words.every((list) => normalize(list[i]) === normalize(word)));
  return (common.length ? common.join(" ") : works[0].title).replace(/[\s,:–-]+(tome|t\.|vol\.?)?$/i, "");
}

let grouping = [];
let afterGroup = () => {};

// L'app propose un nom et des numéros ; rien n'est enregistré avant « Regrouper ».
export function openGroup(works, onDone, proposal = {}) {
  grouping = works;
  afterGroup = onDone;
  const film = works[0].universe === "film";
  el("group-title").textContent = film ? "Regrouper en saga" : "Regrouper en série";
  el("group-name").value = proposal.name || guessName(works);
  el("group-total").value = proposal.total || Math.max(0, ...works.map((w) => parseMeta(w).series.total || 0)) || "";
  el("group-list").innerHTML = works
    .map((w) => {
      const number = parseMeta(w).series.number || proposal.numbers?.[w.id] || guessNumber(w.title) || "";
      return `<li><span>${escapeHtml(w.title)}</span><input type="number" min="1" max="999" data-id="${escapeHtml(w.id)}" value="${number}" aria-label="Numéro de ${escapeHtml(w.title)}" placeholder="n°" /></li>`;
    })
    .join("");
  modalGroup.showModal();
}

el("form-group").addEventListener("submit", async (e) => {
  e.preventDefault();
  const name = el("group-name").value.trim();
  if (!name) return;
  const key = `${grouping[0].universe}:${normalize(name)}`;
  // Sans nombre saisi, on garde celui que la série connaît déjà.
  const total = Number(el("group-total").value) || Math.max(0, ...membersOf(key).map((w) => parseMeta(w).series.total || 0));
  const button = e.submitter;
  button.disabled = true;
  try {
    for (const work of grouping) {
      const number = Number(el("group-list").querySelector(`[data-id="${CSS.escape(work.id)}"]`).value) || 0;
      await withSeries(work, { name, number, total });
    }
    await loadWorks();
    await shareTotal(key, total);
    await loadWorks();
    modalGroup.close();
    afterGroup();
    notify(`Série « ${name} » enregistrée`);
  } catch (err) {
    notify(err.message, true);
  }
  button.disabled = false;
});

// Depuis la fiche, la ligne « Série » mène à la vue de la série.
el("detail-sheet").addEventListener("click", (e) => {
  const link = e.target.closest("[data-series]");
  if (!link) return;
  state.fromSeries = "";
  state.fromYear = null;
  modalDetail.close();
  openSeries(link.dataset.series);
});
