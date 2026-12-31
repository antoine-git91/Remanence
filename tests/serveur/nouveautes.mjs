// La dernière version lue est gardée par compte ; une valeur fantaisiste est refusée. Les séries se repèrent aux titres.
import assert from "node:assert/strict";
import { DatabaseSync } from "node:sqlite";
import { settings } from "./src/routes/settings.js";
import { likelySeries } from "./features/liste/series-rules.js";

const db = new DatabaseSync(":memory:");
db.exec("CREATE TABLE user_settings (user_id TEXT, key TEXT, value TEXT, PRIMARY KEY (user_id, key))");
const env = { DB: { prepare(sql) { let a = []; const o = { bind: (...x) => ((a = x), o), run: async () => db.prepare(sql).run(...a), all: async () => ({ results: db.prepare(sql).all(...a) }) }; return o; } } };
const call = (body) => settings(new Request("https://x/", body ? { method: "POST", body: JSON.stringify(body) } : {}), env, new URL("https://x/"), { id: "" });
assert.equal((await (await call()).json()).news_seen, "");
assert.equal((await call({ key: "news_seen", value: "1.2" })).status, 200);
assert.equal((await (await call()).json()).news_seen, "1.2");
assert.equal((await call({ key: "news_seen", value: "<script>" })).status, 400);

const w = (id, title, extra = {}) => ({ id, universe: "livre", title, data_json: JSON.stringify(extra) });
const found = likelySeries([w(1, "Blacksad, tome 1"), w(2, "Blacksad, tome 2"), w(3, "1984"), w(4, "Dune"), w(5, "Dune"), w(6, "Silo - Origines"), w(7, "Silo", { creators: { author: "X" } })]);
assert.deepEqual(found.map((g) => [g.name, g.works.length]), [["Blacksad", 2], ["Silo", 2]]);
const other = (id, author) => w(id, `Ombre, tome ${id}`, { creators: { author } });
assert.equal(likelySeries([other(1, "A"), other(2, "B")]).length, 0);
const joined = likelySeries([w(1, "Silo", { series: { name: "Silo" } }), w(2, "Silo : Générations")]);
assert.deepEqual(joined.map((g) => [g.name, g.works.length]), [["Silo", 1]]);
console.log("nouveautés et séries : vérifié");
