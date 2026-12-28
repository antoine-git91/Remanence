import { findCover } from "./src/routes/books-search.js";
let olIsbn = false;
globalThis.fetch = async (u) => { u = String(u);
  if (u.includes("covers.openlibrary.org/b/isbn")) return new Response("", { status: olIsbn ? 200 : 404 });
  if (u.includes("googleapis")) return Response.json({ items: [
    { volumeInfo: { title: "Dune Messiah", authors: ["Frank Herbert"], imageLinks: { thumbnail: "http://g/mauvais" } } },
    { volumeInfo: { title: "Dune", authors: ["Frank Herbert"], imageLinks: { thumbnail: "http://g/bon" }, infoLink: "http://g/i" } }] });
  if (u.includes("SRU")) return new Response("<x></x>");
  if (u.includes("search.json")) return Response.json({ docs: [] });
  return new Response("", { status: 404 }); };
const env = { GOOGLE_BOOKS_API_KEY: "k" };
const run = async (q) => console.log(q, await (await findCover(new URL("https://x/?" + q), env)).json());
await run("title=Dune&author=Frank+Herbert&isbn=9782266233200");
await run("title=Autre&author=Frank+Herbert");
olIsbn = true; await run("title=Dune&isbn=9782266233200");
