// Recherche TMDb et Open Library dans le formulaire.
import { readJsonSafe } from "../api.js";
import { booksResultsEl, tmdbResultsEl } from "../dom.js";
import { filmSaga } from "./enrich.js";
import { offerCover, showCover } from "./form.js";
import { escapeHtml } from "../utils.js";
import { notify } from "../ui.js";

// --- Recherche Films (TMDb) ---
// Affiche l'attente et bloque les doubles envois.
async function searching(buttonId, list, run) {
  const button = document.getElementById(buttonId);
  if (button.disabled) return;
  button.disabled = true;
  list.innerHTML = `<li class="searching"><span class="import__spinner" aria-hidden="true"></span>Recherche en cours…</li>`;
  try {
    await run();
  } finally {
    button.disabled = false;
  }
}

// La touche Entrée du clavier lance la recherche.
function onSearch(buttonId, inputId, handler) {
  document.getElementById(buttonId).addEventListener("click", handler);
  document.getElementById(inputId).addEventListener("keydown", (e) => {
    if (e.key !== "Enter") return;
    e.preventDefault();
    handler();
  });
}

onSearch("btn-tmdb-search", "tmdb-query", () => {
  const q = document.getElementById("tmdb-query").value.trim();
  if (!q) return;
  searching("btn-tmdb-search", tmdbResultsEl, () => searchFilms(q));
});

function fillSeries({ name = "", number = "", total = "" }) {
  document.getElementById("work-series").value = name;
  document.getElementById("work-series-number").value = number || "";
  document.getElementById("work-series-total").value = total || "";
}

async function searchFilms(q) {
  try {
    const res = await fetch(`/api/tmdb/search/movie?query=${encodeURIComponent(q)}`);
    const data = await readJsonSafe(res);
    if (!res.ok) throw new Error(data?.status_message || data?.error || "Erreur TMDb");
    tmdbResultsEl.innerHTML = "";
    const list = (data.results || []).slice(0, 6);
    if (!list.length) {
      tmdbResultsEl.innerHTML = "<li>Aucun résultat.</li>";
      return;
    }
    for (const movie of list) {
      const li = document.createElement("li");
      const year = (movie.release_date || "").slice(0, 4);
      li.textContent = `${movie.title}${year ? ` (${year})` : ""}`;
      li.addEventListener("click", async () => {
        document.getElementById("creator-director").value = "";
        document.getElementById("work-total").value = 0;
        document.getElementById("work-genre").value = "";
        // Nouvel ajout : la saga du film choisi précédemment ne doit pas rester.
        const editing = Boolean(document.getElementById("work-id").value);
        if (!editing) fillSeries({});
        document.getElementById("work-title").value = movie.title;
        document.getElementById("work-year").value = year;
        document.getElementById("work-synopsis").value = movie.overview || "";
        document.getElementById("work-tmdb-id").value = movie.id;
        document.getElementById("work-tmdb-url").value = `https://www.themoviedb.org/movie/${movie.id}`;
        document.getElementById("work-poster-url").value = movie.poster_path
          ? `https://image.tmdb.org/t/p/w500${movie.poster_path}`
          : "";
        showCover();
        tmdbResultsEl.innerHTML = "";

        try {
          const res = await fetch(`/api/tmdb/movie/${movie.id}?append_to_response=credits`);
          const details = await readJsonSafe(res);
          if (!res.ok) throw new Error();
          // L'utilisateur a pu choisir un autre film entre-temps.
          if (document.getElementById("work-tmdb-id").value !== String(movie.id)) return;
          const directors = (details.credits?.crew || []).filter((p) => p.job === "Director");
          document.getElementById("creator-director").value = directors.map((p) => p.name).join(", ");
          document.getElementById("work-total").value = details.runtime || 0;
          document.getElementById("work-genre").value = (details.genres || []).map((g) => g.name).join(", ");
          const saga = await filmSaga(details);
          const stillChosen = document.getElementById("work-tmdb-id").value === String(movie.id);
          if (saga && stillChosen && !document.getElementById("work-series").value) fillSeries(saga);
        } catch {
          notify("Réalisateur, durée et genre introuvables, à saisir à la main", true);
        }
      });
      tmdbResultsEl.appendChild(li);
    }
  } catch (err) {
    tmdbResultsEl.innerHTML = "";
    notify(err.message || "Erreur TMDb", true);
  }
}

// --- Recherche Livres (Open Library et BnF) ---
// Nouvel ajout : le résultat remplit la fiche. Modification : il ne comble que les champs vides.
function pickBook(book) {
  const editing = Boolean(document.getElementById("work-id").value);
  const fill = (id, value) => {
    const input = document.getElementById(id);
    if (!editing) input.value = value || "";
    else if (value && (!input.value || input.value === "0")) input.value = value;
  };
  fill("work-title", book.title);
  fill("creator-author", book.author);
  fill("work-year", book.year);
  fill("work-total", book.pages);
  fill("work-genre", book.genre);
  fill("work-tmdb-url", book.sourceUrl);
  fill("work-isbn", book.isbn);
  fill("work-publisher", book.publisher);
  if (editing) {
    offerCover(book.posterUrl);
    notify("Champs vides complétés : vérifie puis valide");
  } else {
    document.getElementById("work-poster-url").value = book.posterUrl || "";
    showCover();
  }
}
// Un ISBN (10 ou 13 caractères, c'est aussi le code-barres) désigne une édition précise.
function asIsbn(q) {
  const code = q.replace(/[\s-]/g, "");
  return /^(\d{13}|\d{9}[\dXx])$/.test(code) ? code : "";
}

function searchBooks() {
  const q = document.getElementById("books-query").value.trim();
  if (!q) return;
  searching("btn-books-search", booksResultsEl, () => fetchBooks(q));
}

onSearch("btn-books-search", "books-query", searchBooks);

// Lecture du code-barres par photo, quand le navigateur sait le faire (Chrome sur Android).
if ("BarcodeDetector" in window) document.getElementById("btn-scan").classList.remove("hidden");
document.getElementById("scan-input").addEventListener("change", async (e) => {
  const file = e.target.files?.[0];
  e.target.value = "";
  if (!file) return;
  try {
    const detector = new BarcodeDetector({ formats: ["ean_13"] });
    const [code] = await detector.detect(await createImageBitmap(file));
    if (!code) return notify("Code-barres illisible : rapproche-toi, ou tape les chiffres", true);
    document.getElementById("books-query").value = code.rawValue;
    searchBooks();
  } catch {
    notify("Lecture impossible : tape les chiffres sous le code-barres", true);
  }
});

async function fetchBooks(q) {
  try {
    const isbn = asIsbn(q);
    const res = await fetch(isbn ? `/api/books/isbn?isbn=${isbn}` : `/api/books/search?q=${encodeURIComponent(q)}`);
    let data = await readJsonSafe(res);
    if (!res.ok) throw new Error(data?.error || "Erreur recherche livres");
    if (isbn) data = { results: [{ ...data, source: "Édition exacte" }] };

    booksResultsEl.innerHTML = "";
    if (!data.results?.length) {
      booksResultsEl.innerHTML = "<li>Aucun résultat.</li>";
      return;
    }

    for (const book of data.results) {
      const li = document.createElement("li");
      li.className = "book-result";
      const meta = [book.author, book.publisher, book.year, book.source].filter(Boolean).join(" · ");
      li.innerHTML = `${book.posterUrl ? `<img src="${escapeHtml(book.posterUrl)}" alt="" />` : `<span class="book-result__empty"></span>`}
        <span><strong>${escapeHtml(book.title)}</strong><span class="muted">${escapeHtml(meta)}</span></span>`;
      li.addEventListener("click", () => {
        pickBook(book);
        booksResultsEl.innerHTML = "";
      });
      booksResultsEl.appendChild(li);
    }
  } catch (err) {
    booksResultsEl.innerHTML = "";
    notify(err.message || "Erreur recherche livres", true);
  }
}
