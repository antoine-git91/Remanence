// Le code de proposition du coach ne fait jamais disparaître un titre d'une phrase.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

// Le module touche à la page : seule la partie qui lit la réponse est chargée ici.
const source = readFileSync(new URL("./js/features/coach-actions.js", import.meta.url), "utf8");
const part = source.slice(source.indexOf("const MARKER"), source.indexOf("function actionButton"));
const { splitReply } = await import(`data:text/javascript,${encodeURIComponent(part)}`);

const code = "[[PROPOSITION|film|Dune : Deuxième partie|Denis Villeneuve]]";
assert.equal(splitReply(`Comme on le sent dans ${code}.`).text, "Comme on le sent dans « Dune : Deuxième partie ».");
assert.equal(splitReply(`${code} le montre bien.`).text, "« Dune : Deuxième partie » le montre bien.");
assert.equal(splitReply(`Un avis.\n${code}\n[[PAUSE]]`).text, "Un avis.");
assert.equal(splitReply(`Qu'en dis-tu ? ${code}`).text, "Qu'en dis-tu ?");
assert.equal(splitReply("Vois [[PROPOSITION|Heat]] aussi.").text, "Vois « Heat » aussi.");
assert.equal(splitReply("Un avis.\n[[PROPOSITION|film|He").text, "Un avis.");
const three = splitReply(`${code}\n[[PROPOSITION|livre|B|x]]\n[[PROPOSITION|livre|C|y]]`);
assert.deepEqual([three.text, three.ideas.length, three.ideas[0].title], ["", 3, "Dune : Deuxième partie"]);
// Une liste annoncée garde ses titres : plus de vide à l'écran.
const list = splitReply(`Voici quelques pistes :\n[[PROPOSITION|livre|Une île|x|Un huis clos.]]\n[[PROPOSITION|livre|B|y]]\n\nLaquelle ?`);
assert.equal(list.text, "Voici quelques pistes :\n• « Une île »\n• « B »\n\nLaquelle ?");
assert.equal(list.ideas[0].reason, "Un huis clos.");
assert.equal(splitReply("Tu aimerais *Jamais plus* et **Heat**.").text, "Tu aimerais Jamais plus et Heat.");
console.log("titres du coach : vérifiés");
