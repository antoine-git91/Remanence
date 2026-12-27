// Saga d'un film d'après TMDb : son rang parmi les volets déjà sortis.
export async function filmSaga(details) {
  const collection = details.belongs_to_collection;
  if (!collection) return null;
  try {
    const data = await fetchJson(`/api/tmdb/collection/${collection.id}`);
    const today = new Date().toISOString().slice(0, 10);
    const parts = (data.parts || [])
      .filter((p) => p.release_date && p.release_date <= today)
      .sort((a, b) => a.release_date.localeCompare(b.release_date));
    const index = parts.findIndex((p) => p.id === details.id);
    if (index < 0 || parts.length < 2) return null;
    const name = String(data.name || collection.name).replace(/\s*[-–:(]?\s*(la )?(saga|collection|trilogie)\s*\)?\s*$/i, "");
    return { name, number: index + 1, total: parts.length };
  } catch {
    return null;
  }
}

// Complète une œuvre avec TMDb ou Open Library.
import { fetchJson } from "../api.js";
import { filmExtras } from "./film-extra.js";
import { normalize } from "../utils.js";

// Complète une œuvre détectée avec Open Library ou TMDb, sans remplacer ce qui a été lu sur la photo.
// Un résultat dont le titre diffère est ignoré : mieux vaut pas de couverture qu'une mauvaise.
export async function enrich(item) {
  const work = { ...item, creators: { ...item.creators } };
  const sameTitle = (title) => normalize(title) === normalize(work.title);
  try {
    if (work.universe === "film") {
      const data = await fetchJson(`/api/tmdb/search/movie?query=${encodeURIComponent(work.title)}`);
      const movie = (data.results || []).find(
        (m) => sameTitle(m.title) && (!work.year || String(m.release_date).startsWith(work.year))
      );
      if (!movie) return work;
      const details = await fetchJson(`/api/tmdb/movie/${movie.id}?append_to_response=credits`);
      work.tmdbId = movie.id;
      work.tmdbUrl = `https://www.themoviedb.org/movie/${movie.id}`;
      work.posterUrl = movie.poster_path ? `https://image.tmdb.org/t/p/w500${movie.poster_path}` : "";
      work.year = work.year || String(movie.release_date || "").slice(0, 4);
      work.total = details.runtime || 0;
      work.synopsis = work.synopsis || (await filmExtras(movie.id)).synopsis;
      work.series = (await filmSaga(details)) || work.series;
      work.genre = (details.genres || []).map((g) => g.name).join(", ") || work.genre;
      work.creators.director =
        (details.credits?.crew || []).filter((p) => p.job === "Director").map((p) => p.name).join(", ") || work.creators.director;
      return work;
    }

    const byIsbn = work.isbn
      ? await fetchJson(`/api/books/isbn?isbn=${encodeURIComponent(work.isbn)}`).catch(() => null)
      : null;
    let book = byIsbn;
    if (!book) {
      const query = `${work.title} ${work.creators.author}`.trim();
      const data = await fetchJson(`/api/books/search?q=${encodeURIComponent(query)}`);
      const matches = (data.results || []).filter((b) => sameTitle(b.title));
      book = matches.find((b) => b.posterUrl) || matches[0];
    }
    if (!book) return work;
    work.posterUrl = book.posterUrl || "";
    work.tmdbUrl = book.sourceUrl || "";
    work.total = book.pages || 0;
    work.year = work.year || String(book.year || "");
    work.genre = book.genre || work.genre;
    work.publisher = work.publisher || book.publisher || "";
    work.creators.author = work.creators.author || book.author || "";
  } catch {
    // Sources indisponibles : on garde les informations lues sur la photo.
  }
  return work;
}
