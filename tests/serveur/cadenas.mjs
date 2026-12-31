// Le cadenas : posé et retiré par son propriétaire seulement, conservé par la sauvegarde, et rien de verrouillé vers l'IA.
import assert from "node:assert";
import { DatabaseSync } from "node:sqlite";
import { redact, shareable } from "./features/ia/ai-notes.js";
import { backup } from "./src/routes/backup.js";
import { reflections } from "./src/routes/reflections.js";
import { ensureSchema } from "./src/users.js";

const db = new DatabaseSync(":memory:");
db.exec(`CREATE TABLE works (id TEXT PRIMARY KEY, universe TEXT, title TEXT);
CREATE TABLE reflections (id TEXT PRIMARY KEY, work_id TEXT, content TEXT, created_at TEXT DEFAULT CURRENT_TIMESTAMP);
CREATE TABLE coach_messages (id TEXT PRIMARY KEY, work_id TEXT, role TEXT, content TEXT, created_at TEXT);
INSERT INTO works VALUES ('w1','livre','Dune');`);
const DB = { prepare(sql) { let a = []; const o = { bind: (...x) => ((a = x), o), run: async () => ({ meta: { changes: db.prepare(sql).run(...a).changes } }), first: async () => db.prepare(sql).get(...a) ?? null, all: async () => ({ results: db.prepare(sql).all(...a) }) }; return o; } };
const env = { DB };
await ensureSchema(env);
const owner = { id: "", owner: true };
const call = async (user, method, query = "", body) => {
  const url = new URL(`https://x/api/reflections${query}`);
  const r = await reflections(new Request(url, { method, body: body && JSON.stringify(body) }), env, url, user);
  return [r.status, await r.json()];
};
await call(owner, "POST", "", { id: "n1", workId: "w1", content: "Une confidence très personnelle", private: true });
await call(owner, "POST", "", { id: "n2", workId: "w1", content: "Belle écriture" });
const list = (await call(owner, "GET"))[1];
assert.deepStrictEqual(shareable(list).map((n) => n.id), ["n2"]);
assert.strictEqual((await call(owner, "GET", "?workId=w1"))[1].find((n) => n.id === "n1").private, 1);
assert.strictEqual((await call({ id: "autre" }, "PATCH", "", { id: "n1", private: false }))[0], 404);
assert.strictEqual((await call(owner, "GET"))[1].find((n) => n.id === "n1").private, 1, "un autre compte ne retire pas le cadenas");
assert.strictEqual(redact([{ content: "Débattons de « Une confidence très personnelle »" }], list)[0].content, "Débattons de « [impression privée] »");

// Sauvegarde puis restauration dans une base vidée : le cadenas revient.
const io = async (path, method, body) => (await backup(new Request(`https://x${path}`, { method, body: body && JSON.stringify(body) }), env, path, owner)).json();
const saved = await io("/api/export", "GET");
db.exec("DELETE FROM reflections; DELETE FROM private_reflections");
await io("/api/import", "POST", { table: "reflections", rows: saved.reflections });
assert.deepStrictEqual(shareable((await call(owner, "GET"))[1]).map((n) => n.id), ["n2"]);
assert.strictEqual((await call(owner, "PATCH", "", { id: "n1", private: false }))[0], 200);
assert.strictEqual(shareable((await call(owner, "GET"))[1]).length, 2);
console.log("cadenas : vérifié");
