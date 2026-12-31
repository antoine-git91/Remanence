// Revoir et relire : qui peut être proposé, ce qu'on accepte de l'IA, et les dates gardées.
import assert from "node:assert/strict";
import { DatabaseSync } from "node:sqlite";
import { candidates, check, due, idle, references, revisitPrompt, sources } from "./features/notifications/revisit-rules.js";
import { finishedBetween } from "./features/profil/recap-rules.js";
import { finishes, seen } from "./js/core/utils.js";
import { works as route } from "./src/routes/works.js";
import { ensureSchema } from "./src/users.js";

const today = "2026-12-29";
const work = (id, data, status = "termine", universe = "livre") => ({ id, universe, title: id, status, data_json: JSON.stringify(data) });
const note = (work_id, content = "Un texte", extra = {}) => ({ id: `n-${work_id}`, work_id, content, created_at: "2025-01-01 10:00:00", ...extra });
const list = [
  work("aime", { finishedAt: "2025-03", rating: 5, creators: { author: "A" } }),
  work("recent", { finishedAt: "2026-12", rating: 5, creators: { author: "A" } }, "termine", "film"),
  work("rate", { finishedAt: "2024-06", rating: 2 }),
  work("cadenas", { finishedAt: "2024-06", rating: 5 }),
  work("sansmot", { finishedAt: "2024-06", rating: 5 }),
  work("sansdate", { rating: 5 }),
];
const notes = [note("aime"), note("recent"), note("rate"), note("cadenas", "SECRET", { private: 1 }), note("sansdate")];
const ids = (state) => candidates(list, notes, state, today, () => 0).map((c) => `${c.work.id}:${c.kind}`).sort();
assert.deepEqual(ids({}), ["aime:retour", "rate:chance"]);
assert.deepEqual(ids({ kinds: ["chance", "retour"] }), ["aime:retour"]);
assert.deepEqual(ids({ never: ["aime"], snoozed: { rate: "2027-01-01" } }), []);
assert.ok(due({}, today) && !due({ last: "2026-12-25" }, today) && !due({ tried: today }, today));
assert.ok(!idle(list, today) && idle([list[0]], today));

const olds = references(candidates(list, notes, {}, today, () => 0), "a");
const recents = references(sources(list, notes, list[1]), "b");
assert.ok(!revisitPrompt(olds, recents).includes("SECRET"));
const ref = (map, id) => [...map].find(([, v]) => v.work.id === id)[0];
const good = { old: ref(olds, "aime"), recent: ref(recents, "recent"), link: "Le même auteur." };
assert.equal(check(good, olds, recents).oldNote.content, "Un texte");
assert.equal(check({ ...good, old: "a99" }, olds, recents), null);
assert.equal(check({ ...good, link: "" }, olds, recents), null);
assert.equal(check({}, olds, recents), null);

// Une œuvre remise à revoir compte toujours dans le passé.
const back = work("x", { history: [{ finishedAt: "2025-03", rating: 4 }] }, "a_voir");
assert.ok(seen(back) && finishes(back).length === 1);
assert.equal(finishedBetween([back], "2025-01-01", "2025-12-31").length, 1);

const db = new DatabaseSync(":memory:");
const DB = { prepare(sql) { let a = []; const o = { bind: (...x) => ((a = x), o), run: async () => ({ meta: { changes: db.prepare(sql).run(...a).changes } }), first: async () => db.prepare(sql).get(...a) ?? null, all: async () => ({ results: db.prepare(sql).all(...a) }) }; return o; } };
db.exec("CREATE TABLE works (id TEXT PRIMARY KEY, universe TEXT, title TEXT, status TEXT, tmdb_id TEXT, tmdb_url TEXT, poster_url TEXT, progress INTEGER, total INTEGER, data_json TEXT, updated_at TEXT)");
await ensureSchema({ DB });
const post = (body) => route(new Request("https://x/api/works", { method: "POST", body: JSON.stringify(body) }), { DB }, new URL("https://x/api/works"), { id: "", owner: true });
const stored = () => JSON.parse(db.prepare("SELECT data_json FROM works WHERE id = 'w'").get().data_json);
await post({ id: "w", title: "T", status: "a_voir", history: [{ finishedAt: "2025-03", rating: 4 }] });
await post({ id: "w", title: "T", status: "termine" });
assert.deepEqual(stored().history, [{ finishedAt: "2025-03", rating: 4 }], "gardé sans être renvoyé");
assert.ok(stored().finishedAt, "la nouvelle fois est datée");
console.log("revoir et relire : vérifiés");
