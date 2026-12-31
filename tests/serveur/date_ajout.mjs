// Date d’ajout : fixée à la création ; une œuvre d’avant garde celle de sa dernière modification.
import assert from "node:assert/strict";
import { DatabaseSync } from "node:sqlite";
import { works } from "./src/routes/works.js";

const db = new DatabaseSync(":memory:");
db.exec("CREATE TABLE works (id TEXT PRIMARY KEY, universe TEXT, title TEXT, status TEXT, tmdb_id INTEGER, tmdb_url TEXT, poster_url TEXT, progress INTEGER, total INTEGER, data_json TEXT, updated_at TEXT);CREATE TABLE owners (work_id TEXT PRIMARY KEY, user_id TEXT)");
const env = { DB: { prepare(sql) { let a = []; const o = { bind: (...x) => ((a = x), o), run: async () => ({ meta: { changes: db.prepare(sql).run(...a).changes } }), first: async () => db.prepare(sql).get(...a) ?? null, all: async () => ({ results: db.prepare(sql).all(...a) }) }; return o; } } };
const user = { id: "", owner: true };

const post = (body) => works(new Request("https://x/", { method: "POST", body: JSON.stringify(body) }), env, new URL("https://x/"), user);
const added = (id) => JSON.parse(db.prepare("SELECT data_json FROM works WHERE id = ?").get(id).data_json).addedAt;

await post({ id: "a", universe: "livre", title: "Dune", status: "a_voir" });
assert.match(added("a"), /^\d{4}-\d{2}-\d{2} \d{2}:\d{2}:\d{2}$/);
const first = added("a");
await post({ id: "a", universe: "livre", title: "Dune", status: "en_cours", addedAt: "1999-01-01 00:00:00" });
assert.equal(added("a"), first, "la date ne change plus");

db.exec("INSERT INTO works (id, universe, title, status, data_json, updated_at) VALUES ('b', 'livre', 'Ubik', 'a_voir', '{}', '2020-05-04 10:00:00')");
await post({ id: "b", universe: "livre", title: "Ubik", status: "termine" });
assert.equal(added("b"), "2020-05-04 10:00:00");
console.log("date d'ajout : vérifiée");
