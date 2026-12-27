// Recherche TMDb et Open Library dans le formulaire.
import { readJsonSafe } from "../api.js";
import { booksResultsEl, tmdbResultsEl } from "../dom.js";
import { offerCover, showCover } from "./form.js";
import { escapeHtml } from "../utils.js";
import { notify } from "../ui.js";

// --- Recherche Films (TMDb) ---
document.getElementById("btn-tmdb-search").addEventListener("click", async () => {
  const q = document.getElementById("tmdb-query").value.trim();
  if (!q) return;
  tmdbResultsEl.innerHTML = "<li>Recherche...</li>";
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
});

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
document.getElementById("btn-books-search").addEventListener("click", async () => {
  const q = document.getElementById("books-query").value.trim();
  if (!q) return;
  booksResultsEl.innerHTML = "<li>Recherche...</li>";
  try {
    const res = await fetch(`/api/books/search?q=${encodeURIComponent(q)}`);
    const data = await readJsonSafe(res);
    if (!res.ok) throw new Error(data?.error || "Erreur recherche livres");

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
});
