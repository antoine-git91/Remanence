// Bouton « IA » : la consigne reste sur les films et les livres, et la réponse est lue prudemment.
import assert from "node:assert/strict";
import { aiInstruction, parseAnswer } from "./js/features/ai-rules.js";

const rules = aiInstruction([{ titre: "Dune" }], ["Dune"]);
for (const part of ["QUE DE FILMS ET DE LIVRES", "aucun spoil", "discuss", "Dune", "DÉTRESSE", "3114", "112"]) assert.ok(rules.includes(part), part);
assert.equal(parseAnswer("pas du json"), null);
assert.equal(parseAnswer('{"reply":"","ideas":[]}'), null);
const answer = parseAnswer('```json\n{"reply":"Voici *deux* idées.","discuss":" Heat ","ideas":[{"universe":"Film","title":"Heat"},{"universe":"jeu","title":"X"},{"title":"Sans type"}]}\n```');
assert.deepEqual([answer.reply, answer.discuss, answer.ideas.length, answer.ideas[0].universe], ["Voici deux idées.", "Heat", 1, "film"]);
console.log("bouton IA : vérifié");

// Le coach a la même consigne en cas de détresse.
const { buildCoachInstruction } = await import("./js/features/coach-prompt.js");
const coach = buildCoachInstruction({ work: { title: "Dune", universe: "livre", status: "en_cours", progress: 10, data_json: "{}" }, messages: [], goal: "libre", tone: "complice" });
for (const part of ["DÉTRESSE", "3114", "112"]) assert.ok(coach.includes(part), part);
console.log("détresse (coach) : vérifiée");
