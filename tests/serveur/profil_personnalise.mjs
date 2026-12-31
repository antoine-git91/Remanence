// Ce qui compte pour le profil personnalisé, ce qui part à l'IA, et la route qui le garde.
import assert from "node:assert/strict";
import { DatabaseSync } from "node:sqlite";
import { commented, grounded, material, personaPrompt } from "./features/profil/persona-rules.js";
import { persona } from "./src/routes/persona.js";
import { ensureSchema } from "./src/users.js";

const long = "Une impression assez développée pour compter : ce personnage m'a suivi plusieurs jours après la fin.";
const work = (i, status = "termine") => ({ id: `w${i}`, universe: i % 2 ? "livre" : "film", title: `T${i}`, status, data_json: JSON.stringify({ genre: `G${i % 7}`, rating: i % 6 }), updated_at: `2026-01-${String((i % 28) + 1).padStart(2, "0")}` });
const works = Array.from({ length: 120 }, (_, i) => work(i)).concat(work(500, "a_voir"));
const note = (w, content, extra = {}) => ({ work_id: w, title: w, content, ...extra });
assert.equal(commented(works, [note("w1", long), note("w1", long), note("w2", "Très bien"), note("w3", long, { private: 1 }), note("w4", `Synthèse d'un échange. ${long}`), note("w500", long)]).length, 1);

const notes = works.slice(0, 80).map((w) => note(w.id, long)).concat(note("w90", "SECRET " + long, { private: 1 }));
const data = material(works, notes);
assert.equal(data.oeuvres.length, 40);
assert.equal(data.impressions.length, 30);
assert.equal(new Set(data.impressions.map((n) => n.oeuvre)).size, 30, "une par œuvre d'abord");
assert.equal(data.statistiques.terminés, 120);
assert.ok(!personaPrompt(data).includes("SECRET") && !data.oeuvres.some((o) => o.titre === "T500"));
assert.ok(personaPrompt(data).length < 20000, "envoi borné");

const sures = grounded(
  [{ text: "Vraie.", works: ["t1", "Inventée"] }, { text: "Sans preuve.", works: ["Inventée"] }, { text: "À découvrir.", works: ["T500"] }],
  works
);
assert.deepEqual(sures, [{ text: "Vraie.", works: ["T1"] }]);

const db = new DatabaseSync(":memory:");
const DB = { prepare(sql) { let a = []; const o = { bind: (...x) => ((a = x), o), run: async () => ({ meta: { changes: db.prepare(sql).run(...a).changes } }), first: async () => db.prepare(sql).get(...a) ?? null }; return o; } };
await ensureSchema({ DB });
const call = async (id, method, body) => {
  const r = await persona(new Request("https://x/api/persona", { method, body: body && JSON.stringify(body) }), { DB }, null, { id });
  return [r.status, await r.json()];
};
assert.equal((await call("a", "PUT", { title: "Titre", text: "Texte" }))[0], 200);
assert.deepEqual((await call("b", "GET"))[1], {});
assert.equal((await call("a", "PUT", { title: "x", text: "y".repeat(9000) }))[0], 400);
await call("a", "DELETE");
assert.deepEqual((await call("a", "GET"))[1], {});
console.log("profil personnalisé : vérifié");
