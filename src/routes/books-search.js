// Recherche de livres : Open Library et la BnF en parallèle.
import { searchBnf, searchBnfByAuthor } from "../bnf.js";
import { bookGenre } from "../book-genre.js";

async function searchOpenLibrary(q, field = "q", limit = 6) {
  const olUrl = new URL("https://openlibrary.org/search.json");
  olUrl.searchParams.set(field, q);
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

export async function searchBooks(url) {
  const q = url.searchParams.get("q");
  if (!q) return Response.json({ error: "Paramètre q manquant" }, { status: 400 });

  const [library, bnf] = await Promise.allSettled([searchOpenLibrary(q), searchBnf(q)]);
  if (library.status === "rejected" && bnf.status === "rejected") {
    return Response.json({ error: "Catalogues indisponibles, réessaie plus tard" }, { status: 502 });
  }

  // Les deux listes en alternance, sans les rééditions identiques.
  const lists = [library.value || [], bnf.value || []];
  const seen = new Set();
  const results = [];
  for (let i = 0; i < 6; i++) {
    for (const book of lists.map((list) => list[i]).filter(Boolean)) {
      const id = [book.source, book.title, book.author, book.publisher].join("|").toLowerCase();
      if (!seen.has(id)) results.push(book);
      seen.add(id);
    }
  }
  return Response.json({ results });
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
      results = results.concat((await searchOpenLibrary(name, "author", 12)).filter(written));
    } catch {
      if (failed) return Response.json({ error: "Catalogues indisponibles, réessaie plus tard" }, { status: 502 });
    }
  }
  return Response.json({ results });
}
