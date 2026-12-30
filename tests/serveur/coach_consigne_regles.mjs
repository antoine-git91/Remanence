// La consigne du coach : quand conclure, et quelles règles sont envoyées.
import assert from "node:assert/strict";
import { buildCoachInstruction, exchangeState, goalOf } from "./js/features/coach-prompt.js";

const me = (content) => ({ role: "user", content });
const coach = (content) => ({ role: "model", content });
const turns = (n) => Array.from({ length: n }, (_, i) => [me(`m${i}`), coach("ok ?")]).flat();

assert.equal(exchangeState([me("a")]), "tot");
assert.equal(exchangeState([...turns(1), me("b")]), "libre");
assert.equal(exchangeState([...turns(5), me("b")]), "long");
const paused = [...turns(3), me("x"), coach("On conclut ?\n[[PAUSE]]")];
assert.equal(exchangeState([...paused, me("1")]), "repos");
assert.equal(exchangeState([...paused, ...turns(2), me("3")]), "repos");
assert.equal(exchangeState([...paused, ...turns(3), me("4")]), "libre");
assert.equal(exchangeState([...paused, ...turns(5), me("6")]), "long");

const shortcuts = new Map([["Je bloque.", "bloque"]]);
assert.equal(goalOf([me("Je bloque."), coach("?"), me("la fin")], shortcuts), "bloque");
assert.equal(goalOf([me("Débattons de cette impression : « x »")], shortcuts), "debat");
assert.equal(goalOf([me("salut")], shortcuts), "libre");

const work = (status, progress) => ({ title: "Dune", universe: "livre", status, progress, total: 600, data_json: "{}" });
const prompt = (extra) => buildCoachInstruction({ work: work("en_cours", 100), messages: [me("salut")], goal: "libre", tone: "complice", ...extra });

for (const status of ["en_cours", "termine", "a_voir"]) {
  for (const tone of ["complice", "contradicteur", "ecoute"]) {
    const text = prompt({ work: work(status, status === "en_cours" ? 100 : 0), tone });
    assert.match(text, /aucun spoil/);
    assert.ok(text.endsWith("Rappel : aucun spoil."));
  }
}
const first = prompt();
assert.doesNotMatch(first, /\[\[PAUSE\]\]|AUTRES ŒUVRES|RAPPEL :/);
assert.match(first, /ce soir/);
assert.doesNotMatch(prompt({ work: work("termine", 600) }), /ce soir/);
assert.match(prompt({ messages: [me("Que me conseilles-tu ?")] }), /\[\[PROPOSITION/);
assert.match(prompt({ messages: [...turns(1), me("b")], goal: "bloque" }), /cause du blocage.*\[\[PAUSE\]\]/s);
assert.match(prompt({ messages: [...turns(5), me("b")] }), /L'échange est long/);
assert.match(prompt({ notes: ["Synthèse d'un échange avec le coach"] }), /ne lui attribue que/);
console.log("consigne : règles vérifiées,", first.split(/\s+/).length, "mots au premier message");

// Mémoire, parole de l'utilisateur, recherche.
assert.match(prompt({ work: work("termine", 0) }), /raconte l'histoire entière/);
assert.match(prompt({}), /précède l'endroit où il en est/);
assert.match(prompt({}), /Ce qu'il raconte lui-même/);
assert.match(prompt({}), /\[\[CHERCHE\|oeuvre/);
const withSource = prompt({ found: { source: "Wikipédia", text: "texte lu" } });
assert.ok(withSource.includes("texte lu") && !withSource.includes("[[CHERCHE"));
assert.ok(!prompt({ found: null }).includes("[[CHERCHE"));
console.log("mémoire et recherche : vérifiées");
