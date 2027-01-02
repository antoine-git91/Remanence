// Google Books, en complément : utile pour les éditions récentes et les petites maisons.
// Sans la clé GOOGLE_BOOKS_API_KEY, cette source est simplement ignorée.
import { bookGenre } from "./book-genre.js";

const toBook = ({ volumeInfo: info = {} }) => ({
  language: info.language || "",
  title: info.title || "",
  author: (info.authors || []).join(", "),
  publisher: info.publisher || "",
  year: String(info.publishedDate || "").slice(0, 4),
  pages: info.pageCount || 0,
  posterUrl: (info.imageLinks?.thumbnail || "").replace(/^http:/, "https:"),
  sourceUrl: (info.infoLink || "").replace(/^http:/, "https:"),
  genre: bookGenre(info.categories),
  synopsis: info.description || "",
  source: "Google Books",
});

async function volumes(env, q, limit, lang = "") {
  const url = new URL("https://www.googleapis.com/books/v1/volumes");
  // Le pays est obligatoire depuis un serveur : Google ne sait pas le déduire.
  url.search = new URLSearchParams({ q, maxResults: String(limit), country: "FR", key: env.GOOGLE_BOOKS_API_KEY });
  if (lang) url.searchParams.set("langRestrict", lang);
  const res = await fetch(url.toString());
  if (res.ok) return ((await res.json()).items || []).map(toBook);
  const reason = res.status === 429 ? "quota du jour atteint" : `refus ${res.status}, vérifie la clé`;
  throw new Error(`Google Books : ${reason}`);
}

const quoted = (text) => `"${text.replaceAll('"', " ")}"`;

export async function searchGoogle(env, { q, author, publisher, year, lang }, limit = 8) {
  if (!env.GOOGLE_BOOKS_API_KEY) return [];
  const terms = [q, author && `inauthor:${quoted(author)}`, publisher && `inpublisher:${quoted(publisher)}`];
  const books = await volumes(env, terms.filter(Boolean).join(" "), year ? 20 : limit, lang);
  // La restriction de Google laisse passer des intrus : on revérifie la langue.
  return books.filter((b) => (!year || b.year === year) && (!lang || b.language === lang)).slice(0, limit);
}

export async function googleByIsbn(env, isbn) {
  if (!env.GOOGLE_BOOKS_API_KEY) return null;
  return (await volumes(env, `isbn:${isbn}`, 1))[0] || null;
}
