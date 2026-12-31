// Fusion de fiches : ce qui est gardé, et le serveur qui déplace impressions et échanges.
import assert from "node:assert/strict";
import { DatabaseSync } from "node:sqlite";
import { mergeWorks } from "./features/ajout/match-rules.js";
import { mergeWorks as route } from "./src/routes/works.js";
import { ensureSchema } from "./src/users.js";

const a = { id: "a", title: "Dune", status: "termine", finishedAt: "2025-03-04", rating: 0, publisher: "P", posterUrl: "a", creators: {}, history: [], editions: [] };
const b = { id: "b", title: "DUNE", status: "termine", finishedAt: "2025-03", rating: 4, publisher: "Q", posterUrl: "b", creators: { author: "Herbert" }, history: [{ finishedAt: "2020-01", rating: 3 }, { finishedAt: "", rating: 0 }], editions: [] };
const m = mergeWorks(a, [b]);
assert.deepEqual([m.id, m.title, m.rating, m.finishedAt, m.history.length, m.editions[0].publisher, m.creators.author], ["a", "Dune", 4, "2025-03", 1, "Q", "Herbert"]);
assert.equal(mergeWorks({ ...a, status: "a_voir" }, [b]).status, "termine");
const reading = mergeWorks({ ...a, status: "en_cours", progress: 40 }, [b]);
assert.deepEqual([reading.status, reading.progress, reading.history.length, reading.finishedAt], ["en_cours", 40, 2, undefined]);

const db = new DatabaseSync(":memory:");
const DB = { prepare(sql) { let x = []; const o = { bind: (...v) => ((x = v), o), run: async () => ({ meta: { changes: db.prepare(sql).run(...x).changes } }), first: async () => db.prepare(sql).get(...x) ?? null, all: async () => ({ results: db.prepare(sql).all(...x) }) }; return o; } };
db.exec("CREATE TABLE works (id TEXT PRIMARY KEY); CREATE TABLE reflections (id TEXT, work_id TEXT); CREATE TABLE coach_messages (id TEXT, work_id TEXT)");
await ensureSchema({ DB });
db.exec("INSERT INTO works VALUES ('a'),('b'),('z'); INSERT INTO owners VALUES ('z','autre'); INSERT INTO reflections VALUES ('r','b'); INSERT INTO coach_messages VALUES ('c','b')");
const call = async (body) => (await route(new Request("https://x/api/works/merge", { method: "POST", body: JSON.stringify(body) }), { DB }, null, { id: "" })).status;
assert.equal(await call({ keep: "a", others: ["z"] }), 404, "pas l'œuvre d'un autre compte");
assert.equal(await call({ keep: "a", others: ["a"] }), 400);
assert.equal(await call({ keep: "a", others: ["b"] }), 200);
assert.equal(db.prepare("SELECT work_id FROM reflections").get().work_id, "a");
assert.equal(db.prepare("SELECT work_id FROM coach_messages").get().work_id, "a");
assert.equal(db.prepare("SELECT COUNT(*) AS n FROM works").get().n, 2);
console.log("fusion : vérifiée");
