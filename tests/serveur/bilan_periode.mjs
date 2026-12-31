// Règles du bilan de période, lien du cadeau, et mémoire séparée par compte.
import assert from "node:assert";
import { addMonths, giftCheer, giftLink, isDue, ownNotes } from "./features/profil/recap-rules.js";
import { recap } from "./src/routes/recap.js";

assert.strictEqual(addMonths("2026-08-31", 6), "2027-02-28");
assert.strictEqual(addMonths("2026-03-15", -6), "2025-09-15");
const done = (day, i) => ({ id: `w${i}`, universe: "livre", title: `T${i}`, status: "termine", data_json: JSON.stringify({ finishedAt: day }) });
const three = [done("2026-10-01", 1), done("2026-11-01", 2), done("2026-12-01", 3)];
assert.ok(isDue(undefined, "6", three, "2026-12-28"));
assert.ok(!isDue(undefined, "6", three.slice(1), "2026-12-28"), "la première fois : trois œuvres");
assert.ok(!isDue(undefined, "jamais", three, "2026-12-28"));
assert.ok(!isDue("2026-09-01", "6", three, "2026-12-28"), "trop tôt");
assert.ok(isDue("2026-06-28", "6", three.slice(1), "2026-12-28"));
assert.ok(!isDue("2026-06-28", "6", [done("2025-01-01", 1)], "2026-12-28"), "rien de neuf");

const notes = [{ id: "n1", work_id: "w1", content: "Le pouvoir use ceux qui le veulent le moins.", created_at: "2026-12-01 10:00:00" },
  { id: "n2", work_id: "w1", content: "Synthèse d'un échange. Coach : le destin écrase les hommes", created_at: "2026-12-02 10:00:00" }];
assert.deepStrictEqual(ownNotes(notes, "2026-07-01", "2026-12-28").map((n) => n.id), ["n1"]);
assert.match(giftLink({ source: "T1", quote: "Le pouvoir use" }, three, notes), /^Tu as écrit sur « T1 »/);
assert.strictEqual(giftLink({ source: "T1", quote: "le destin écrase les hommes", theme: "" }, three, notes), "", "les mots du coach ne sont pas cités");
assert.strictEqual(giftLink({ source: "T1", quote: "jamais écrit cela", theme: "le pouvoir" }, three, notes), "Même thème que « T1 » : le pouvoir.");
assert.strictEqual(giftLink({ source: "Inconnu", theme: "le pouvoir" }, three, notes), "", "œuvre inventée");

assert.match(giftCheer({ title: "X", status: "termine" }, "sobre"), /^Bravo d'être sorti/);
assert.match(giftCheer({ title: "X", status: "a_voir" }, "motivant"), /Continue !$/);
assert.strictEqual(giftCheer(undefined, "sobre"), "");

const rows = new Map();
const env = { DB: { prepare: (sql) => ({ bind: (...a) => ({
  first: async () => (rows.has(`${a[0]}/${a[1]}`) ? { value: rows.get(`${a[0]}/${a[1]}`) } : null),
  run: async () => rows.set(`${a[0]}/${a[1]}`, a[2]) }) }) } };
const call = async (user, method, body) => {
  const r = await recap(new Request("https://x/api/recap", { method, body }), env, null, { id: user });
  return [r.status, await r.json()];
};
assert.strictEqual((await call("a", "PUT", '{"last":"2026-12-28"}'))[0], 200);
assert.deepStrictEqual((await call("a", "GET"))[1], { last: "2026-12-28" });
assert.deepStrictEqual((await call("b", "GET"))[1], {});
for (const bad of ["[1]", "pas du json", JSON.stringify({ x: "a".repeat(9000) })]) assert.strictEqual((await call("a", "PUT", bad))[0], 400);
console.log("bilan de période : règles et mémoire vérifiées");
