// « J'ai aimé » est gardé avec l'œuvre ; les réglages du questionnaire sont acceptés.
import assert from "node:assert";
import { DatabaseSync } from "node:sqlite";
import { works } from "./src/routes/works.js";
import { settings } from "./src/routes/settings.js";
import { ensureSchema } from "./src/users.js";
import { account } from "./src/routes/account.js";
const db = new DatabaseSync(":memory:");
const DB = { prepare(sql) { const q = (a) => ({ bind: (...b) => q(b), run: async () => db.prepare(sql).run(...a), all: async () => ({ results: db.prepare(sql).all(...a) }), first: async () => db.prepare(sql).get(...a) }); return q([]); } };
db.exec("CREATE TABLE works (id TEXT PRIMARY KEY, universe TEXT, title TEXT, status TEXT, tmdb_id INTEGER, tmdb_url TEXT, poster_url TEXT, progress INTEGER, total INTEGER, data_json TEXT, updated_at TEXT)");
const env = { DB }; await ensureSchema(env);
for (const sql of ["reflections (id TEXT, work_id TEXT)", "coach_messages (id TEXT, work_id TEXT)"]) db.exec(`CREATE TABLE IF NOT EXISTS ${sql}`);
db.exec("CREATE TABLE IF NOT EXISTS push_subscriptions (endpoint TEXT)");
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
const tastes = JSON.stringify({ genres: ["Drame"], text: "surtout pas d'horreur" });
assert.deepStrictEqual(await post(settings, { key: "tastes", value: tastes }), { ok: true });
assert.strictEqual((await (await settings(new Request("https://x/"), env, null, user)).json()).tastes, tastes);
for (const value of ["x", "{}", JSON.stringify({ genres: ["a", "b", "c", "d", "e", "f"], text: "" }), JSON.stringify({ genres: [], text: "a".repeat(501) }), JSON.stringify({ genres: [], text: "", liked: [] })]) {
  assert.ok((await post(settings, { key: "tastes", value })).error, value);
}

// Supprimer le compte efface ses réponses.
await post(settings, { key: "tastes", value: tastes });
db.prepare("INSERT INTO user_settings (user_id, key, value) VALUES ('u2', 'tastes', ?)").run(tastes);
await account(new Request("https://x/api/accounts?id=u2", { method: "DELETE" }), env, new URL("https://x/api/accounts?id=u2"), "/api/accounts", user);
assert.strictEqual(db.prepare("SELECT COUNT(*) n FROM user_settings WHERE user_id = 'u2'").get().n, 0);
console.log("« J'ai aimé » et réglages du questionnaire : vérifiés");
