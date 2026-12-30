// Wikipédia : français d'abord, anglais si l'article est maigre, et jamais un autre sujet.
import assert from "node:assert/strict";
import { wiki } from "./src/routes/wiki.js";

const asked = [];
globalThis.fetch = async (address, options) => {
  const url = new URL(address);
  asked.push(url);
  assert.match(options.headers["User-Agent"], /^Remanence/);
  const lang = url.hostname.split(".")[0];
  if (url.searchParams.get("list") === "search") return Response.json({ query: { search: [{ title: "Autre chose" }, { title: "Dune (roman)" }] } });
  const text = lang === "fr" ? "court" : "a long plot ".repeat(2000);
  return Response.json({ query: { pages: [{ title: `Dune ${lang}`, fullurl: `https://${lang}.wikipedia.org/wiki/Dune`, extract: text, langlinks: [{ title: "Dune (novel)" }] }] } });
};
const get = async (query) => (await wiki(new URL(`https://x/api/wiki?${query}`))).json();

const full = await get("q=Dune&hint=roman");
assert.ok(full.found && full.url.startsWith("https://en.") && full.text.length === 12000);
asked.length = 0;
const start = await get("q=Dune&intro=1");
assert.ok(start.url.startsWith("https://fr.") && asked.at(-1).searchParams.get("exintro") === "1");
assert.equal((await get("q=Introuvable")).found, false);
console.log("wikipédia : vérifié");
