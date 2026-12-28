import { bookByIsbn } from "./src/routes/books-isbn.js";
const calls = [];
globalThis.fetch = async (u) => { u = String(u); calls.push(decodeURIComponent(u).replace(/\+/g, " "));
  if (u.includes("openlibrary")) return Response.json({});
  if (u.includes("SRU")) return new Response('<x><recordData><dc:title>Je crois que je l’ai tuée / Andrea Mara</dc:title><dc:identifier>ISBN 978-2-487149-23-6</dc:identifier><dc:publisher>Méra éditions</dc:publisher></recordData></x>');
  return new Response("", { status: 404 }); };
const r = await bookByIsbn(new URL("https://x/?isbn=9782487149236"));
console.log(r.status, await r.json(), calls.find((c) => c.includes("SRU")).match(/query=.*/)[0]);
