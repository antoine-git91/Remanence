// « J'ai aimé » est gardé avec l'œuvre ; les réglages du questionnaire sont acceptés.
import assert from "node:assert";
import { DatabaseSync } from "node:sqlite";
import { works } from "./src/routes/works.js";
import { settings } from "./src/routes/settings.js";
import { ensureSchema } from "./src/users.js";
const db = new DatabaseSync(":memory:");
const DB = { prepare(sql) { const q = (a) => ({ bind: (...b) => q(b), run: async () => db.prepare(sql).run(...a), all: async () => ({ results: db.prepare(sql).all(...a) }), first: async () => db.prepare(sql).get(...a) }); return q([]); } };
db.exec("CREATE TABLE works (id TEXT PRIMARY KEY, universe TEXT, title TEXT, status TEXT, tmdb_id INTEGER, tmdb_url TEXT, poster_url TEXT, progress INTEGER, total INTEGER, data_json TEXT, updated_at TEXT)");
const env = { DB }; await ensureSchema(env);
const user = { id: "", owner: true };
const post = async (route, body) => (await route(new Request("https://x/", { method: "POST", body: JSON.stringify(body) }), env, new URL("https://x/"), user)).json();
const data = () => JSON.parse(db.prepare("SELECT data_json FROM works").get().data_json);

const { id } = await post(works, { universe: "film", title: "Alien", status: "termine", liked: true, finishedAt: "" });
assert.strictEqual(data().liked, true);
assert.strictEqual(data().finishedAt, "");
// Un enregistrement qui ne cite pas « J'ai aimé » le garde.
await post(works, { id, universe: "film", title: "Alien", status: "termine", rating: 4 });
assert.strictEqual(data().liked, true);
assert.strictEqual(data().finishedAt, "");

for (const [key, value] of [["quiz", "oui"], ["quiz_banner", "non"]]) assert.deepStrictEqual(await post(settings, { key, value }), { ok: true });
const saved = await (await settings(new Request("https://x/"), env, null, user)).json();
assert.deepStrictEqual([saved.quiz, saved.quiz_banner], ["oui", "non"]);
console.log("« J'ai aimé » et réglages du questionnaire : vérifiés");
