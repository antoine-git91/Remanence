// Les résultats de catalogue proposés pour une œuvre lue sur une photo.
import { fetchJson } from "../../js/data/api.js";
import { isSure } from "../ajout/match-rules.js";

const MAX = 10;

async function films(item) {
  const data = await fetchJson(`/api/tmdb/search/movie?query=${encodeURIComponent(item.title)}`);
  return (data.results || []).map((m) => ({
    id: m.id,
    title: m.title,
    originalTitle: m.original_title,
    votes: m.vote_count || 0,
    year: String(m.release_date || "").slice(0, 4),
    posterUrl: m.poster_path ? `https://image.tmdb.org/t/p/w500${m.poster_path}` : "",
  }));
}

async function books(item, notes) {
  const search = async (q) => {
    const data = await fetchJson(`/api/books/search?q=${encodeURIComponent(q)}`);
    if (data.warning) notes.add(data.warning);
    return data.results || [];
  };
  const found = [];
  if (item.isbn) {
    const exact = await fetchJson(`/api/books/isbn?isbn=${encodeURIComponent(item.isbn)}`).catch(() => null);
    if (exact?.title) found.push({ ...exact, exact: true });
  }
  const author = item.creators.author;
  found.push(...(await search(`${item.title} ${author}`.trim())));
  // Rien avec une image : le titre seul trouve parfois mieux.
  if (author && !found.some((b) => b.posterUrl)) found.push(...(await search(item.title)));
  return found;
}

// { list, choice, warning } : choice est null quand rien n'est assez sûr, la personne tranche.
export async function propose(item) {
  const notes = new Set();
  try {
    const found = await (item.universe === "film" ? films(item) : books(item, notes));
    const sure = (p) => Boolean(p.exact) || isSure(item, p);
    const seen = new Set();
    const unique = found.filter((p) => {
      const key = p.posterUrl || [p.title, p.publisher, p.year].join("|");
      return !seen.has(key) && seen.add(key);
    });
    const rank = (p) => (sure(p) ? 0 : 2) + (p.posterUrl ? 0 : 1);
    const list = unique.sort((a, b) => rank(a) - rank(b)).slice(0, MAX);
    return { list, choice: list.find(sure) || null, warning: [...notes].join(" ") };
  } catch (err) {
    return { list: [], choice: null, warning: err.message };
  }
}
