// « Ce qu'il faut savoir » : gardé avec l'œuvre, sans retarder les relances, et jamais chez un autre.
import { DatabaseSync } from "node:sqlite";
import assert from "node:assert";
import worker from "./src/index.js";
import { session } from "./_session.mjs";
const db = new DatabaseSync(":memory:");
db.exec(`CREATE TABLE works (id TEXT PRIMARY KEY, universe TEXT, title TEXT, status TEXT, tmdb_id INTEGER, tmdb_url TEXT, poster_url TEXT, progress INTEGER, total INTEGER, data_json TEXT, updated_at TEXT);
INSERT INTO works VALUES ('w','livre','Dune','a_voir',null,null,null,0,600,'{"genre":"SF"}','2000-01-01 00:00:00');`);
const DB = { prepare(sql) { let a = []; const o = { bind: (...x) => ((a = x), o), run: async () => ({ meta: { changes: db.prepare(sql).run(...a).changes } }), first: async () => db.prepare(sql).get(...a) ?? null, all: async () => ({ results: db.prepare(sql).all(...a) }) }; return o; } };
const env = { DB, APP_PASSWORD: "mot-de-passe-de-test", ASSETS: { fetch: () => new Response("a") } };
const who = "u:mot-de-passe-de-test";
const call = async (path, body) => (await worker.fetch(new Request("https://a.test" + path, { method: "POST", headers: { Cookie: await session(worker, env, who), Origin: "https://a.test" }, body: JSON.stringify(body) }), env)).status;
const row = () => db.prepare("SELECT data_json, updated_at FROM works WHERE id='w'").get();

assert.equal(await call("/api/works/about", { id: "absente", about: {} }), 404);
assert.equal(await call("/api/works/about", { id: "w", about: { histoire: "Une planète de sable.", key: "livre|Dune|", autre: "ignoré" } }), 200);
let data = JSON.parse(row().data_json);
assert.equal(data.about.histoire, "Une planète de sable.");
assert.equal(data.about.autre, undefined);
assert.equal(data.genre, "SF");
assert.equal(row().updated_at, "2000-01-01 00:00:00");
// Un enregistrement qui ne le cite pas le garde.
assert.equal(await call("/api/works", { id: "w", universe: "livre", title: "Dune", status: "en_cours", progress: 3, total: 600 }), 200);
data = JSON.parse(row().data_json);
assert.equal(data.about.histoire, "Une planète de sable.");
console.log("à savoir : ok");
