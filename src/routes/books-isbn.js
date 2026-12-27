// Une édition précise, par son ISBN : Open Library, complétée par la BnF puis Google Books.
import { bnfByIsbn } from "../bnf.js";
import { bookGenre } from "../book-genre.js";
import { googleByIsbn } from "../googlebooks.js";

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

export async function bookByIsbn(url, env) {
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
  // Google Books ne sert que s'il reste un trou.
  const known = { ...bnf };
  for (const [name, value] of Object.entries(library || {})) if (value) known[name] = value;
  let google = null;
  let warning = "";
  if (!(known.title && known.posterUrl && known.pages && known.publisher)) {
    google = await googleByIsbn(env, isbn).catch((err) => {
      warning = err.message;
      return null;
    });
  }
  if (!library && !bnf && !google) {
    if (failed) return Response.json({ error: "Catalogues indisponibles, réessaie plus tard" }, { status: 502 });
    const where = env.GOOGLE_BOOKS_API_KEY ? "d'Open Library, de la BnF et de Google Books" : "d'Open Library et de la BnF";
    return Response.json({ error: warning ? `Édition introuvable (${warning})` : `Édition inconnue ${where}` }, { status: 404 });
  }

  const book = { ...known };
  for (const [name, value] of Object.entries(google || {})) {
    if (name !== "source" && !book[name]) book[name] = value;
  }
  // Google demande un lien vers sa fiche quand ses données sont affichées.
  if (google) book.googleUrl = google.sourceUrl;
  return Response.json({ ...book, isbn });
}
