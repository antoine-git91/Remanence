// Fenêtre de recherche à plusieurs critères : films (TMDb), livres (BnF et Open Library).
import { cover, noCover } from "../../ui/cover.js";
import { lineCard } from "../../ui/line-card.js";
import { icon } from "../../js/core/icons.js";
import { fetchJson } from "../../js/data/api.js";
import { addUniverseSelect, modalAdd } from "../../js/core/dom.js";
import { filmSaga } from "./enrich.js";
import { duplicateOf, groupEditions } from "./match-rules.js";
import { loupe } from "../../ui/zoom.js";
import { choosePhoto } from "../../ui/photo-choice.js";
import { filmExtras } from "../fiche/film-extra.js";
import { closeIfEmpty, detectComic, findMissingCover, offerCover, refreshSheet, setFound, showCover } from "./form.js";
import { state } from "../../js/core/state.js";
import { notify } from "../../ui/messages.js";
import { escapeHtml, normalize } from "../../js/core/utils.js";

const el = (id) => document.getElementById(id);
const modal = el("modal-search");
const list = el("search-results");
const notice = el("search-notice");
let preset = {}; // saga à proposer quand on vient d'un volet manquant
let picked = false; // un résultat de la liste a été choisi : on peut y revenir

export const canReturn = () => picked;
// La liste telle qu'on l'a laissée. `leave` : la refermer sans choisir ferme aussi l'ajout.
export function reopenResults(leave) {
  preset.direct = !leave;
  preset.leave = leave;
  modal.showModal();
}

const isFilm = () => addUniverseSelect.value === "film";
const value = (id) => el(id).value.trim();

// Les champs partent de ce que la fiche contient déjà.
export function openSearch(options = {}) {
  preset = options;
  picked = false;
  const film = isFilm();
  el("form-search").reset();
  list.innerHTML = "";
  notice.textContent = "";
  el("search-google").classList.add("hidden");
  el("search-title").textContent = `${options.adding ? "Ajouter" : "Rechercher"} un ${film ? "film" : "livre"}`;
  el("search-q-label").textContent = film ? "Titre" : "Titre, auteur ou ISBN";
  el("search-q").placeholder = film ? "Titre du film" : "Titre, auteur ou ISBN";
  el("add-choices").classList.toggle("hidden", !options.adding);
  el("add-hint").classList.toggle("hidden", !options.adding);
  el("search-more").open = false;
  for (const field of modal.querySelectorAll("[data-search]")) {
    field.classList.toggle("hidden", field.dataset.search !== addUniverseSelect.value);
  }
  el("search-q").value = value("work-title") || value("work-series");
  // En ajout on repart du seul titre : l'auteur d'un mauvais résultat ne doit pas filtrer le suivant.
  el("search-director").value = options.run || options.adding ? "" : value("creator-director");
  el("search-author").value = options.adding ? "" : value("creator-author").split(",")[0];
  el("search-publisher").value = options.adding ? "" : value("work-publisher");
  // En ajout, « Introuvable ? » n'apparaît qu'après une première recherche.
  el("rescue").classList.toggle("hidden", film || Boolean(options.adding));
  modal.showModal();
  if (options.adding) el("search-q").focus();
  if (options.run) run();
}

el("btn-open-search").addEventListener("click", () => openSearch());
// Ouverte directement (sans passer par l'ajout) : la fermer sans rien choisir ferme tout.
modal.addEventListener("close", () => {
  // Si quelque chose a déjà été saisi, on revient à la fiche au lieu de tout fermer.
  if (preset.leave) modalAdd.close();
  else if (preset.direct) closeIfEmpty();
  preset.direct = preset.leave = false;
});

let running = false;
async function run() {
  if (running) return;
  running = true;
  el("btn-search").disabled = true;
  el("add-hint").classList.add("hidden");
  notice.textContent = "";
  list.innerHTML = `<li class="searching"><span class="import__spinner" aria-hidden="true"></span>Recherche en cours…</li>`;
  try {
    await (isFilm() ? searchFilms() : searchBooks());
  } catch (err) {
    list.innerHTML = "";
    notify(err.message || "Recherche impossible", true);
  }
  running = false;
  el("btn-search").disabled = false;
  el("rescue").classList.toggle("hidden", isFilm());
}

el("form-search").addEventListener("submit", (e) => {
  e.preventDefault();
  document.activeElement?.blur(); // range le clavier pour laisser voir les résultats
  run();
});

function choose(pick) {
  picked = modal.open;
  preset.direct = preset.leave = false;
  modal.close();
  if (!el("work-id").value) setFound(true);
  pick();
  refreshSheet();
}

el("btn-add-manual").addEventListener("click", () => {
  const q = value("search-q");
  preset.direct = false;
  modal.close();
  setFound(false);
  // Ce qui a été tapé n'est pas perdu.
  const field = asIsbn(q) ? "work-isbn" : "work-title";
  if (q && !el(field).value) el(field).value = q;
  el("work-title").focus();
});
// La photo suit son propre chemin : la fiche vide se ferme avec la recherche.
el("btn-add-photo").addEventListener("click", () => {
  modal.close();
  choosePhoto();
});

// Un livre lu sur les photos : même chemin qu'un résultat de recherche.
export const useBook = (book) => choose(() => pickBook(book));

function result({ posterUrl, title, meta, googleUrl, owned = "" }, pick) {
  const universe = addUniverseSelect.value;
  const li = lineCard({
    pic: posterUrl
      ? `<span class="thumb">${cover(posterUrl, { universe, cls: "book-result__empty" })}${loupe(posterUrl)}</span>`
      : noCover(universe, "book-result__empty"),
    title,
    meta,
    body: `${owned}${
      googleUrl ? `<a href="${escapeHtml(googleUrl)}" target="_blank" rel="noopener noreferrer">Voir sur Google Books ${icon("external")}</a>` : ""
    }`,
    className: "book-result",
  });
  li.querySelector("a")?.addEventListener("click", (e) => e.stopPropagation());
  li.addEventListener("click", () => {
    choose(pick);
  });
  return li;
}

function show(nodes, message = "") {
  list.innerHTML = nodes.length ? "" : "<li>Aucun résultat.</li>";
  list.append(...nodes);
  notice.textContent = message;
  if (nodes.length || message) (message ? notice : list).scrollIntoView({ block: "nearest", behavior: "smooth" });
}

const inList = (universe, title, creator = "", year = "") =>
  duplicateOf(state.allWorks, { universe, title, year, creators: universe === "film" ? { director: creator } : { author: creator } })
    ? `<span class="owned">${icon("check")} Déjà dans ta liste</span>`
    : "";

// Plusieurs éditions d'un même livre : une seule ligne, qu'on fait défiler.
function editions({ title, author, editions: books }) {
  const li = document.createElement("li");
  li.className = "book-group";
  li.innerHTML = `<strong>${escapeHtml(title)}</strong><span class="muted">${escapeHtml([author, `${books.length} éditions`].filter(Boolean).join(" · "))}</span>${inList("livre", title, author)}<div class="props"></div>`;
  for (const book of books) {
    const box = document.createElement("div");
    box.className = "prop-box";
    const google = book.googleUrl || (book.source === "Google Books" ? book.sourceUrl : "");
    box.innerHTML = `<button type="button" class="prop">${cover(book.posterUrl, { universe: "livre", cls: "prop__none" })}
      <span>${escapeHtml(book.publisher || "Éditeur inconnu")}</span><small class="muted">${escapeHtml([book.year, book.source].filter(Boolean).join(" · "))}</small></button>
      ${loupe(book.posterUrl)}${google ? `<a href="${escapeHtml(google)}" target="_blank" rel="noopener noreferrer">Google ${icon("external")}</a>` : ""}`;
    box.querySelector("button").addEventListener("click", () => choose(() => pickBook(book)));
    li.querySelector(".props").append(box);
  }
  return li;
}

// --- Films ---
async function creditsOf(name, pick) {
  const people = (await fetchJson(`/api/tmdb/search/person?query=${encodeURIComponent(name)}`)).results || [];
  const person = people.find((p) => normalize(p.name) === normalize(name)) || people[0];
  if (!person) throw new Error(`Personne introuvable : ${name}`);
  return pick(await fetchJson(`/api/tmdb/person/${person.id}/movie_credits`));
}

async function sagaPart() {
  const number = Number(el("work-series-number").value);
  if (!preset.sagaOf || !number) return null;
  try {
    const details = await fetchJson(`/api/tmdb/movie/${preset.sagaOf}`);
    if (!details.belongs_to_collection) return null;
    const data = await fetchJson(`/api/tmdb/collection/${details.belongs_to_collection.id}`);
    const parts = (data.parts || []).filter((p) => p.release_date).sort((a, b) => a.release_date.localeCompare(b.release_date));
    return parts[number - 1] ? { ...parts[number - 1], sagaNumber: number } : null;
  } catch {
    return null;
  }
}

async function searchFilms() {
  const [title, director, actor, year] = ["search-q", "search-director", "search-actor", "search-year"].map(value);
  if (!title && !director && !actor) return show([], "Indique un titre, un réalisateur ou un acteur.");

  let movies;
  if (director || actor) {
    const lists = [];
    if (director) lists.push(await creditsOf(director, (c) => (c.crew || []).filter((m) => m.job === "Director")));
    if (actor) lists.push(await creditsOf(actor, (c) => c.cast || []));
    const [first, ...others] = lists;
    movies = first
      .filter((m, i) => first.findIndex((x) => x.id === m.id) === i && others.every((o) => o.some((x) => x.id === m.id)))
      .filter((m) => !title || normalize(m.title).includes(normalize(title)))
      .filter((m) => !year || String(m.release_date).startsWith(year))
      .sort((a, b) => (b.vote_count || 0) - (a.vote_count || 0));
  } else {
    const extra = year ? `&primary_release_year=${encodeURIComponent(year)}` : "";
    movies = (await fetchJson(`/api/tmdb/search/movie?query=${encodeURIComponent(title)}${extra}`)).results || [];
  }
  const part = await sagaPart();
  if (part) movies = [part, ...movies.filter((m) => m.id !== part.id)];

  show(
    movies.slice(0, 15).map((movie) => {
      const released = (movie.release_date || "").slice(0, 4);
      return result(
        {
          posterUrl: movie.poster_path ? `https://image.tmdb.org/t/p/w92${movie.poster_path}` : "",
          title: movie.title,
          owned: inList("film", movie.title, "", released),
          meta: [movie.sagaNumber ? `Volet ${movie.sagaNumber} de la saga` : "", released].filter(Boolean).join(" · "),
        },
        () => pickFilm(movie, released)
      );
    })
  );
}

function fillSeries({ name = "", number = "", total = "" }) {
  el("work-series").value = name;
  el("work-series-number").value = number || "";
  el("work-series-total").value = total || "";
}

async function pickFilm(movie, year) {
  el("creator-director").value = "";
  el("work-total").value = 0;
  el("work-genre").value = "";
  // Nouvel ajout : la saga du film choisi précédemment ne doit pas rester.
  if (!el("work-id").value && !preset.run) fillSeries({});
  el("work-title").value = movie.title;
  el("work-year").value = year;
  // En modification, un synopsis vide chez TMDb n'efface pas celui qu'on a.
  if (!el("work-id").value || movie.overview) el("work-synopsis").value = movie.overview || "";
  el("work-tmdb-id").value = movie.id;
  el("work-tmdb-url").value = `https://www.themoviedb.org/movie/${movie.id}`;
  el("work-poster-url").value = movie.poster_path ? `https://image.tmdb.org/t/p/w500${movie.poster_path}` : "";
  showCover();

  try {
    const details = await fetchJson(`/api/tmdb/movie/${movie.id}?append_to_response=credits`);
    // L'utilisateur a pu choisir un autre film entre-temps.
    if (el("work-tmdb-id").value !== String(movie.id)) return;
    const directors = (details.credits?.crew || []).filter((p) => p.job === "Director");
    el("creator-director").value = directors.map((p) => p.name).join(", ");
    el("work-total").value = details.runtime || 0;
    el("work-genre").value = (details.genres || []).map((g) => g.name).join(", ");
    const saga = await filmSaga(details);
    if (saga && el("work-tmdb-id").value === String(movie.id) && !el("work-series").value) fillSeries(saga);
    if (el("work-synopsis").value && el("work-poster-url").value) return;
    const extras = await filmExtras(movie.id);
    if (el("work-tmdb-id").value !== String(movie.id)) return;
    if (!el("work-synopsis").value) el("work-synopsis").value = extras.synopsis;
    if (!el("work-poster-url").value && extras.posterUrl) {
      el("work-poster-url").value = extras.posterUrl;
      showCover();
    }
  } catch {
    notify("Réalisateur, durée et genre introuvables, à saisir à la main", true);
  } finally {
    refreshSheet();
  }
}

// --- Livres ---
// Un ISBN (10 ou 13 caractères, c'est aussi le code-barres) désigne une édition précise.
function asIsbn(q) {
  const code = q.replace(/[\s-]/g, "");
  return /^(\d{13}|\d{9}[\dXx])$/.test(code) ? code : "";
}

// Nouvel ajout : le résultat remplit la fiche. Modification : il ne comble que les champs vides.
function pickBook(book) {
  const editing = Boolean(el("work-id").value);
  const fill = (id, found) => {
    const input = el(id);
    if (!editing) input.value = found || "";
    else if (found && (!input.value || input.value === "0")) input.value = found;
  };
  fill("work-title", book.title);
  fill("creator-author", book.author);
  fill("work-year", book.year);
  fill("work-total", book.pages);
  fill("work-genre", book.genre);
  fill("work-synopsis", book.synopsis);
  fill("work-tmdb-url", book.sourceUrl);
  if (!editing) el("work-comic").checked = false;
  fill("work-isbn", book.isbn);
  // Depuis une série, l'édition attendue reste si le catalogue ne la donne pas.
  fill("work-publisher", book.publisher || (preset.run ? el("work-publisher").value : ""));
  detectComic();
  if (editing) {
    offerCover(book.posterUrl);
    notify("Champs vides complétés : vérifie puis valide");
  } else {
    el("work-poster-url").value = book.posterUrl || "";
    showCover();
  }
  findMissingCover();
}

// Depuis une série : le tome cherché d'abord, ceux qu'on possède déjà à la fin.
function seriesOrder(books) {
  const number = el("work-series-number").value;
  const name = normalize(value("work-series"));
  if (!preset.run || !number) return books;
  const owned = new Set(
    state.allWorks.filter((w) => w.universe === "livre" && normalize(w.title).includes(name)).map((w) => normalize(w.title))
  );
  const wanted = new RegExp(`(^|\\D)0?${number}(\\D|$)`);
  const score = (b) => (owned.has(normalize(b.title)) ? 2 : wanted.test(b.title) ? 0 : 1);
  return [...books].sort((a, b) => score(a) - score(b));
}

async function searchBooks() {
  const [q, author, publisher, year] = ["search-q", "search-author", "search-publisher", "search-year"].map(value);
  const isbn = asIsbn(value("search-isbn") || q);
  if (value("search-isbn") && !isbn) return show([], "Un ISBN compte 10 ou 13 chiffres.");
  if (!isbn && !q && !author && !publisher) return show([], "Indique un titre, un auteur, une édition ou un ISBN.");

  let books;
  let message = "";
  el("search-google").classList.add("hidden");
  if (isbn) {
    try {
      books = [{ ...(await fetchJson(`/api/books/isbn?isbn=${isbn}`)), source: "Édition exacte" }];
    } catch (err) {
      // Livre récent ou petite maison : le dire clairement, avec la marche à suivre.
      if (!el("work-isbn").value) el("work-isbn").value = isbn;
      return show([], `${err.message}. Cherche par titre et auteur, ou remplis la fiche à la main (l'ISBN s'y garde).`);
    }
  } else {
    const data = await fetchJson(`/api/books/search?${new URLSearchParams({ q, author, publisher, year })}`);
    books = seriesOrder(data.results || []);
    const missing = data.publisherMissing ? `Rien trouvé chez « ${publisher} » : voici d'autres éditions.` : "";
    message = [missing, data.warning].filter(Boolean).join(" ");
  }
  show(
    groupEditions(books).map((group) => {
      if (group.editions.length > 1) return editions(group);
      const [book] = group.editions;
      return result(
        {
          posterUrl: book.posterUrl,
          title: book.title,
          owned: inList("livre", book.title, book.author),
          meta: [book.author, book.publisher, book.year, book.source].filter(Boolean).join(" · "),
          googleUrl: book.googleUrl || (book.source === "Google Books" ? book.sourceUrl : ""),
        },
        () => pickBook(book)
      );
    }),
    message
  );
  el("search-google").classList.toggle("hidden", !books.some((b) => b.googleUrl || b.source === "Google Books"));
}

// Lecture du code-barres par photo, quand le navigateur sait le faire (Chrome sur Android).
if ("BarcodeDetector" in window) el("btn-scan").classList.remove("hidden");
el("scan-input").addEventListener("change", async (e) => {
  const file = e.target.files?.[0];
  e.target.value = "";
  if (!file) return;
  try {
    const detector = new BarcodeDetector({ formats: ["ean_13"] });
    const [code] = await detector.detect(await createImageBitmap(file));
    if (!code) return notify("Code-barres illisible : rapproche-toi, ou tape les chiffres", true);
    el("search-isbn").value = code.rawValue;
    run();
  } catch {
    notify("Lecture impossible : tape les chiffres sous le code-barres", true);
  }
});
