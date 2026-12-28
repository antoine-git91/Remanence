import { searchBooks } from "./src/routes/books-search.js";
const rec = (t, a) => `<recordData><dc:title>${t}</dc:title><dc:creator>${a}. Auteur du texte</dc:creator></recordData>`;
globalThis.fetch = async (u) => { u = String(u);
  if (u.includes("openlibrary")) return Response.json({ docs: [{ title: "Lui...mon chéri", first_publish_year: 2014 }] });
  if (u.includes("SRU")) return new Response("<x>" + rec("Tout ce que nous allons savoir : roman", "Ryan, Donal") + rec("Je crois que je l’ai tuée", "Mara, Andrea") + "</x>");
  return new Response("", { status: 404 }); };
const d = await (await searchBooks(new URL("https://x/?q=" + encodeURIComponent("Je crois que je l'ai tuée")), {})).json();
console.log(d.results.map((r) => r.title));
