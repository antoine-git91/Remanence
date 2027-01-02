// Recherche de livres : Open Library, la BnF et Google Books en parallèle.
import { searchBnf, searchBnfByAuthor } from "../bnf.js";
import { bookGenre } from "../book-genre.js";
import { searchGoogle } from "../googlebooks.js";

async function searchOpenLibrary(fields, limit = 6) {
  const olUrl = new URL("https://openlibrary.org/search.json");
  for (const [name, text] of Object.entries(fields)) if (text) olUrl.searchParams.set(name, text);
  olUrl.searchParams.set("limit", String(limit));
  olUrl.searchParams.set(
    "fields",
    "key,title,author_name,first_publish_year,number_of_pages_median,cover_i,subject"
  );

  const res = await fetch(olUrl.toString(), {
    headers: {
      "User-Agent": "Remanence/1.0 (https://remanence-back.louchardantoine.workers.dev)",
    },
  });
  if (!res.ok) throw new Error("Erreur Open Library");

  const data = await res.json();
  return (data.docs || []).map((doc) => ({
    key: doc.key,
    title: doc.title || "",
    author: (doc.author_name || []).join(", "),
    year: doc.first_publish_year || "",
    pages: doc.number_of_pages_median || 0,
    posterUrl: doc.cover_i
      ? `https://covers.openlibrary.org/b/id/${doc.cover_i}-L.jpg`
      : "",
    sourceUrl: doc.key ? `https://openlibrary.org${doc.key}` : "",
    genre: bookGenre(doc.subject),
    source: "Open Library",
  }));
}

// Comparaison sans accents ni ponctuation (« l'ai tuée » = « l ai tuee », « sœur » = « soeur »).
const words = (text) =>
  String(text).toLowerCase().replace(/œ/g, "oe").normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/[^a-z0-9]+/g, " ").trim();

// Les catalogues cherchent aussi dans des champs invisibles : les titres qui correspondent passent devant.
function byRelevance(results, q) {
  const wanted = words(q);
  if (!wanted) return results;
  const rank = (book) => {
    if (words(book.title).includes(wanted)) return 0;
    const seen = words(`${book.title} ${book.author}`).split(" ");
    return wanted.split(" ").every((word) => seen.includes(word)) ? 1 : 2;
  };
  return [...results].sort((a, b) => rank(a) - rank(b));
}

// Les trois catalogues ; l'année y filtre la parution.
async function allCatalogs(env, fields, notes) {
  const { year, ...others } = fields;
  const [library, bnf, google] = await Promise.allSettled([
    // En français seulement : Open Library range les éditions de toutes les langues sous le titre d'origine.
    fields.lang === "fr" ? [] : searchOpenLibrary(others, year ? 20 : 6),
    searchBnf(fields, 8),
    searchGoogle(env, fields),
  ]);
  if (google.status === "rejected") notes.add(google.reason.message);
  if ((library.status === "rejected" || fields.lang === "fr") && bnf.status === "rejected" && !google.value?.length) return null;

  // Les deux listes en alternance, sans les rééditions identiques.
  const lists = [(library.value || []).filter((b) => !year || String(b.year) === year).slice(0, 6), bnf.value || [], google.value || []];
  const seen = new Set();
  const results = [];
  for (let i = 0; i < 8; i++) {
    for (const book of lists.map((list) => list[i]).filter(Boolean)) {
      const id = [book.source, book.title, book.author, book.publisher].join("|").toLowerCase();
      if (!seen.has(id)) results.push(book);
      seen.add(id);
    }
  }
  return byRelevance(results, fields.q);
}

export async function searchBooks(url, env) {
  const read = (name) => (url.searchParams.get(name) || "").trim();
  const fields = { q: read("q"), author: read("author"), publisher: read("publisher"), year: read("year"), lang: read("lang") === "fr" ? "fr" : "" };
  if (!fields.q && !fields.author && !fields.publisher) {
    return Response.json({ error: "Paramètre q manquant" }, { status: 400 });
  }

  // Ce que Google Books a refusé, à signaler sans bloquer la recherche.
  const notes = new Set();
  // Une édition demandée : la BnF et Google Books, qui connaissent l'éditeur (Open Library non).
  if (fields.publisher) {
    const [bnf, google] = await Promise.allSettled([searchBnf(fields, 20), searchGoogle(env, fields)]);
    if (google.status === "rejected") notes.add(google.reason.message);
    const editions = [...(bnf.value || []), ...(google.value || [])];
    if (editions.length) return Response.json({ results: byRelevance(editions, fields.q), warning: [...notes].join(" ") });
  }
  const results = await allCatalogs(env, { ...fields, publisher: "" }, notes);
  if (!results) return Response.json({ error: "Catalogues indisponibles, réessaie plus tard" }, { status: 502 });
  return Response.json({ results, publisherMissing: Boolean(fields.publisher), warning: [...notes].join(" ") });
}

// Open Library répond 404 quand il n'a pas d'image pour cet ISBN.
async function openLibraryCover(isbn) {
  const url = `https://covers.openlibrary.org/b/isbn/${isbn}-L.jpg`;
  const res = await fetch(`${url}?default=false`).catch(() => null);
  await res?.body?.cancel();
  return res?.ok ? url : "";
}

// Image de secours : celle de cet ISBN, sinon celle d'une autre édition du même livre (et on le dit).
export async function findCover(url, env) {
  const read = (name) => (url.searchParams.get(name) || "").trim();
  const [title, author] = [read("title"), read("author").split(",")[0]];
  const isbn = read("isbn").replace(/[^0-9Xx]/g, "");
  if ([10, 13].includes(isbn.length)) {
    const exact = await openLibraryCover(isbn);
    if (exact) return Response.json({ url: exact, exact: true });
  }
  if (!title) return Response.json({ url: "" });

  // Même titre (sous-titre mis à part) et même nom d'auteur : un autre tome ne doit pas passer.
  const short = (text) => words(String(text).split(" : ")[0]);
  const surname = words(author).split(" ").pop();
  const results = (await allCatalogs(env, { q: title, author, publisher: "", year: "" }, new Set())) || [];
  const match = results.find((b) => b.posterUrl && short(b.title) === short(title) && words(b.author).includes(surname));
  if (!match) return Response.json({ url: "" });
  const same = Boolean(isbn) && match.isbn === isbn;
  const googleUrl = match.source === "Google Books" ? match.sourceUrl : "";
  return Response.json({ url: match.posterUrl, exact: same, googleUrl });
}

const plain = (text) => String(text).normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();

// Livres d'un auteur : éditions françaises de la BnF d'abord, Open Library si elle en a trop peu.
export async function booksByAuthor(url) {
  const name = (url.searchParams.get("name") || "").trim();
  if (!name) return Response.json({ error: "Paramètre name manquant" }, { status: 400 });
  const surname = plain(name).split(" ").pop();
  // La BnF cite aussi traducteurs et préfaciers : seuls les livres dont la personne est l'auteur restent.
  const written = (book) => plain(book.author).includes(surname);

  let results = [];
  let failed = false;
  try {
    results = (await searchBnfByAuthor(name)).filter(written);
  } catch {
    failed = true;
  }
  if (results.length < 3) {
    try {
      results = results.concat((await searchOpenLibrary({ author: name }, 12)).filter(written));
    } catch {
      if (failed) return Response.json({ error: "Catalogues indisponibles, réessaie plus tard" }, { status: 502 });
    }
  }
  return Response.json({ results });
}
