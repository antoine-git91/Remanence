// Une édition précise, par son ISBN : Open Library, complétée par la BnF.
import { bnfByIsbn } from "../bnf.js";
import { bookGenre } from "../book-genre.js";

async function openLibraryByIsbn(isbn) {
  const res = await fetch(`https://openlibrary.org/api/books?bibkeys=ISBN:${isbn}&format=json&jscmd=data`, {
    headers: { "User-Agent": "Remanence/1.0 (https://remanence-back.louchardantoine.workers.dev)" },
  });
  if (!res.ok) throw new Error("Erreur Open Library");

  const book = (await res.json())[`ISBN:${isbn}`];
  if (!book) return null;
  return {
    title: book.title || "",
    author: (book.authors || []).map((a) => a.name).join(", "),
    publisher: (book.publishers || []).map((p) => p.name).join(", "),
    year: String(book.publish_date || "").match(/\d{4}/)?.[0] || "",
    pages: book.number_of_pages || 0,
    posterUrl: book.cover?.large || book.cover?.medium || "",
    sourceUrl: book.url || "",
    genre: bookGenre((book.subjects || []).map((s) => s.name)),
  };
}

export async function bookByIsbn(url) {
  const isbn = (url.searchParams.get("isbn") || "").replace(/[^0-9Xx]/g, "");
  if (![10, 13].includes(isbn.length)) return Response.json({ error: "ISBN invalide (10 ou 13 chiffres)" }, { status: 400 });

  let library = null;
  let failed = false;
  try {
    library = await openLibraryByIsbn(isbn);
  } catch {
    failed = true;
  }
  // La BnF n'est interrogée que s'il manque quelque chose.
  const complete = library && library.posterUrl && library.pages && library.publisher;
  const bnf = complete ? null : await bnfByIsbn(isbn).catch(() => null);
  if (!library && !bnf) {
    if (failed) return Response.json({ error: "Catalogues indisponibles, réessaie plus tard" }, { status: 502 });
    return Response.json({ error: "Édition inconnue d'Open Library et de la BnF" }, { status: 404 });
  }

  const book = { ...bnf, ...library };
  for (const [name, value] of Object.entries(bnf || {})) if (!book[name]) book[name] = value;
  return Response.json({ ...book, isbn });
}
