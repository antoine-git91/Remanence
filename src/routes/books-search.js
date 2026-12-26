// Recherche de livres (Open Library).
import { bookGenre } from "../book-genre.js";

export async function searchBooks(url) {
  const q = url.searchParams.get("q");
  if (!q) return Response.json({ error: "Paramètre q manquant" }, { status: 400 });

  const olUrl = new URL("https://openlibrary.org/search.json");
  olUrl.searchParams.set("q", q);
  olUrl.searchParams.set("limit", "6");
  olUrl.searchParams.set(
    "fields",
    "key,title,author_name,first_publish_year,number_of_pages_median,cover_i,subject"
  );

  const res = await fetch(olUrl.toString(), {
    headers: {
      "User-Agent": "Remanence/1.0 (https://remanence-back.louchardantoine.workers.dev)",
    },
  });

  if (!res.ok) {
    return Response.json({ error: "Erreur Open Library" }, { status: res.status });
  }

  const data = await res.json();
  const items = (data.docs || []).map((doc) => ({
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
  }));

  return Response.json({ results: items });
}
