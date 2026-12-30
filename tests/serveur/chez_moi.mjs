// « Chez moi » : gardé quand on enregistre sans le citer, changé sans toucher à la date.
import assert from "node:assert/strict";
import { DatabaseSync } from "node:sqlite";
import { works, markOwned } from "./src/routes/works.js";

const db = new DatabaseSync(":memory:");
db.exec("CREATE TABLE works (id TEXT PRIMARY KEY, universe TEXT, title TEXT, status TEXT, tmdb_id INTEGER, tmdb_url TEXT, poster_url TEXT, progress INTEGER, total INTEGER, data_json TEXT, updated_at TEXT);CREATE TABLE owners (work_id TEXT PRIMARY KEY, user_id TEXT)");
const env = { DB: { prepare(sql) { let a = []; const o = { bind: (...x) => ((a = x), o), run: async () => ({ meta: { changes: db.prepare(sql).run(...a).changes } }), first: async () => db.prepare(sql).get(...a) ?? null, all: async () => ({ results: db.prepare(sql).all(...a) }) }; return o; } } };
const user = { id: "", owner: true };
const post = (route, body) => route(new Request("https://x/", { method: "POST", body: JSON.stringify(body) }), env, new URL("https://x/"), user);
const row = () => db.prepare("SELECT data_json, updated_at FROM works WHERE id = 'a'").get();

await post(works, { id: "a", universe: "livre", title: "Dune", status: "a_voir" });
db.exec("UPDATE works SET updated_at = '2020-01-01 00:00:00'");
assert.equal((await post(markOwned, { ids: ["a"], owned: true })).status, 200);
assert.equal(JSON.parse(row().data_json).owned, true);
assert.equal(row().updated_at, "2020-01-01 00:00:00");
await post(works, { id: "a", universe: "livre", title: "Dune", status: "en_cours" });
assert.equal(JSON.parse(row().data_json).owned, true, "gardé sans être cité");
await post(works, { id: "a", universe: "livre", title: "Dune", status: "en_cours", owned: false });
assert.equal(JSON.parse(row().data_json).owned, undefined);
assert.equal((await post(markOwned, { ids: [], owned: true })).status, 400);
console.log("chez moi : vérifié");
