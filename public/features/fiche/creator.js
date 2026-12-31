// Toucher un auteur ou un réalisateur : ses autres œuvres, à ajouter à découvrir.
import { setIcon } from "../../js/core/icons.js";
import { fetchJson, saveWork } from "../../js/data/api.js";
import { enrich } from "../ajout/enrich.js";
import { shopButton } from "./shop.js";
import { trailerButton } from "./trailer.js";
import { loadWorks } from "../liste/library.js";
import { state } from "../../js/core/state.js";
import { notify } from "../../ui/messages.js";
import { escapeHtml, normalize } from "../../js/core/utils.js";

const modal = document.getElementById("modal-creator");
const list = document.getElementById("creator-list");
const status = document.getElementById("creator-status");
let wanted = "";

export const creatorButton = (name, universe) =>
  `<button type="button" class="linkish" data-creator="${escapeHtml(name)}" data-kind="${universe}">${escapeHtml(name)}</button>`;

// « Herbert, Kevin J. Anderson » : chaque nom est cliquable séparément.
export const creatorLinks = (names, universe) =>
  String(names || "").split(",").map((n) => n.trim()).filter(Boolean).map((n) => creatorButton(n, universe)).join(", ") || "—";

async function films(name) {
  const people = (await fetchJson(`/api/tmdb/search/person?query=${encodeURIComponent(name)}`)).results || [];
  const person = people.find((p) => normalize(p.name) === normalize(name));
  if (!person) return [];
  const credits = await fetchJson(`/api/tmdb/person/${person.id}/movie_credits`);
  const today = new Date().toISOString().slice(0, 10);
  return (credits.crew || [])
    .filter((m) => m.job === "Director" && m.release_date && m.release_date <= today)
    .sort((a, b) => (b.vote_count || 0) - (a.vote_count || 0))
    .map((m) => ({
      universe: "film",
      title: m.title,
      year: m.release_date.slice(0, 4),
      posterUrl: m.poster_path ? `https://image.tmdb.org/t/p/w500${m.poster_path}` : "",
      tmdbId: m.id,
      tmdbUrl: `https://www.themoviedb.org/movie/${m.id}`,
      synopsis: m.overview || "",
      creators: { director: name },
    }));
}

async function books(name) {
  const data = await fetchJson(`/api/books/author?name=${encodeURIComponent(name)}`);
  return (data.results || []).map((b) => ({
    universe: "livre",
    title: b.title,
    year: String(b.year || ""),
    posterUrl: b.posterUrl || "",
    tmdbUrl: b.sourceUrl || "",
    total: b.pages || 0,
    genre: b.genre || "",
    publisher: b.publisher || "",
    isbn: b.isbn || "",
    creators: { author: name },
  }));
}

// Ni les œuvres déjà dans la bibliothèque, ni deux fois le même titre.
function unknown(items) {
  const short = (title) => normalize(String(title).split(" : ")[0]);
  const seen = new Set(state.allWorks.filter((w) => w.universe === items[0]?.universe).map((w) => short(w.title)));
  const owned = new Set(state.allWorks.map((w) => w.tmdb_id).filter(Boolean));
  return items.filter((item) => {
    const key = short(item.title);
    if (seen.has(key) || owned.has(item.tmdbId)) return false;
    seen.add(key);
    return true;
  });
}

function row(item) {
  const li = document.createElement("li");
  li.className = "home__row";
  li.innerHTML = `${item.posterUrl ? `<img class="home__poster" src="${escapeHtml(item.posterUrl)}" alt="" />` : `<div class="home__poster"></div>`}
    <span class="home__title"><strong>${escapeHtml(item.title)}</strong><span class="muted">${escapeHtml(item.year)}</span></span>
    <button type="button" class="btn btn--primary">+ À découvrir</button>`;
  const add = li.querySelector("button");
  add.addEventListener("click", async () => {
    add.disabled = true;
    try {
      const work = item.universe === "film" ? await enrich(item) : item;
      await saveWork({ ...work, status: "a_voir", progress: 0, total: work.total || 0 });
      setIcon(add, "check", "Ajouté");
      await loadWorks();
    } catch (err) {
      add.disabled = false;
      notify(err.message, true);
    }
  });
  li.insertBefore(
    shopButton({ universe: item.universe, title: item.title, year: item.year, author: item.creators.author, isbn: item.isbn, tmdbId: item.tmdbId }, ""),
    add
  );
  if (item.universe === "film") li.insertBefore(trailerButton({ universe: "film", title: item.title, year: item.year, tmdbId: item.tmdbId }, ""), add);
  return li;
}

async function open(name, universe) {
  wanted = `${universe}:${name}`;
  const request = wanted;
  document.getElementById("creator-title").textContent = name;
  status.innerHTML = `<span class="searching"><span class="import__spinner" aria-hidden="true"></span>Recherche en cours…</span>`;
  list.innerHTML = "";
  modal.showModal();
  try {
    const items = unknown(await (universe === "film" ? films(name) : books(name))).slice(0, 12);
    if (request !== wanted) return;
    status.textContent = items.length
      ? `${universe === "film" ? "Films réalisés" : "Livres"} que tu n'as pas encore`
      : "Rien d'autre trouvé.";
    list.append(...items.map(row));
  } catch (err) {
    if (request !== wanted) return;
    status.textContent = err.message;
  }
}

document.addEventListener("click", (e) => {
  const link = e.target.closest("[data-creator]");
  if (link) open(link.dataset.creator, link.dataset.kind);
});
