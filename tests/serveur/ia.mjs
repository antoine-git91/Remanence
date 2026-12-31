// Bouton « IA » : la consigne reste sur les films et les livres, et la réponse est lue prudemment.
import assert from "node:assert/strict";
import { aiInstruction, parseAnswer } from "./features/ia/ai-rules.js";

const rules = aiInstruction([{ titre: "Dune" }], ["Dune"]);
for (const part of ["TON DOMAINE", "Une seule exception", "déjà_finie", "SUIVRE LE FIL", "aucun spoil", "discuss", "Dune", "DÉTRESSE", "3114", "112"]) assert.ok(rules.includes(part), part);
assert.equal(parseAnswer("pas du json"), null);
assert.equal(parseAnswer('{"reply":"","ideas":[]}'), null);
const answer = parseAnswer('```json\n{"reply":"Voici *deux* idées.","discuss":" Heat ","ideas":[{"universe":"Film","title":"Heat"},{"universe":"jeu","title":"X"},{"title":"Sans type"}]}\n```');
assert.deepEqual([answer.reply, answer.discuss, answer.ideas.length, answer.ideas[0].universe], ["Voici deux idées.", "Heat", 1, "film"]);
const more = aiInstruction([{ titre: "Dune", impressions: ["Synthèse d'un échange avec le coach"] }], ["Dune"], ["Ubik"]);
for (const part of ["SAGAS ET SUITES", "Ubik", "ne lui attribue que"]) assert.ok(more.includes(part), part);
assert.ok(!rules.includes("ne lui attribue que"));
assert.doesNotMatch(rules, /ne mène pas la discussion|tu ne t'occupes que/);
console.log("bouton IA : vérifié");

// Le coach a la même consigne en cas de détresse.
const { buildCoachInstruction } = await import("./features/ia/coach-prompt.js");
const coach = buildCoachInstruction({ work: { title: "Dune", universe: "livre", status: "en_cours", progress: 10, data_json: "{}" }, messages: [], goal: "libre", tone: "complice" });
for (const part of ["DÉTRESSE", "3114", "112", "SUIVRE LE FIL", "sans le ramener de force"]) assert.ok(coach.includes(part), part);
console.log("détresse (coach) : vérifiée");
