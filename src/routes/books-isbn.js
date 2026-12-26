// Une édition précise, par son ISBN (Open Library).
import { bookGenre } from "../book-genre.js";

export async function bookByIsbn(url) {
  const isbn = (url.searchParams.get("isbn") || "").replace(/[^0-9Xx]/g, "");
  if (![10, 13].includes(isbn.length)) return Response.json({ error: "ISBN invalide (10 ou 13 chiffres)" }, { status: 400 });

  const res = await fetch(`https://openlibrary.org/api/books?bibkeys=ISBN:${isbn}&format=json&jscmd=data`, {
    headers: { "User-Agent": "Remanence/1.0 (https://remanence-back.louchardantoine.workers.dev)" },
  });
  if (!res.ok) return Response.json({ error: "Erreur Open Library" }, { status: res.status });

  const book = (await res.json())[`ISBN:${isbn}`];
  if (!book) return Response.json({ error: "Édition inconnue d'Open Library" }, { status: 404 });
  return Response.json({
    isbn,
    title: book.title || "",
    author: (book.authors || []).map((a) => a.name).join(", "),
    publisher: (book.publishers || []).map((p) => p.name).join(", "),
    year: String(book.publish_date || "").match(/\d{4}/)?.[0] || "",
    pages: book.number_of_pages || 0,
    posterUrl: book.cover?.large || book.cover?.medium || "",
    sourceUrl: book.url || "",
    genre: bookGenre((book.subjects || []).map((s) => s.name)),
  });
}
