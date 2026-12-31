// Doublons et résultats sûrs.
import assert from "node:assert/strict";
import { addEdition, duplicateOf, groupEditions, isSure, sameAuthor, showEdition, withEdition } from "./features/ajout/match-rules.js";

const book = (title, author, volume) => ({ universe: "livre", title, volume, creators: { author } });
assert.ok(sameAuthor("Frank Herbert", "Herbert, Frank") && sameAuthor("F. Herbert", "Frank Herbert"));
assert.ok(!sameAuthor("Jean Dupont", "Jean Martin") && !sameAuthor("", "Frank Herbert"));
assert.ok(isSure(book("Dune", "Frank Herbert"), { title: "Dune : roman", author: "Frank Herbert" }));
assert.ok(!isSure(book("Dune", "Frank Herbert"), { title: "Dune", author: "Autre Personne" }));
assert.ok(!isSure(book("Dune", ""), { title: "Dune : roman", author: "Frank Herbert" }));
assert.ok(!isSure(book("Dune", "Frank Herbert", "1"), { title: "Dune - tome 2", author: "Frank Herbert" }));
assert.ok(isSure(book("Dune", "Frank Herbert", "2"), { title: "Dune - tome 2", author: "Frank Herbert" }));

const owned = [{ universe: "livre", title: "Dune", data_json: JSON.stringify({ creators: { author: "Frank Herbert" } }) }, { universe: "film", title: "Dune", data_json: JSON.stringify({ year: "1984" }) }];
assert.ok(duplicateOf(owned, book("DUNE", "Herbert")));
assert.ok(!duplicateOf(owned, book("Dune", "Autre Personne")));
assert.ok(!duplicateOf(owned, { universe: "film", title: "Dune", year: "2021", creators: {} }));

const merged = withEdition({ rating: 5, status: "termine", progress: 900, total: 900, posterUrl: "a", finishedAt: "2025-01" }, { rating: 0, status: "a_voir", total: 700, posterUrl: "", publisher: "P" });
assert.deepEqual(merged, { rating: 5, status: "termine", progress: 700, total: 700, posterUrl: "a", finishedAt: "2025-01", publisher: "P" });
const groups = groupEditions([
  { title: "Dune", author: "Frank Herbert", publisher: "A" },
  { title: "Dune : roman", author: "Herbert, Frank", publisher: "B" },
  { title: "Dune", author: "Autre Personne" },
  { title: "Dune - tome 2", author: "Frank Herbert" },
  { title: "Harry Potter : la chambre", author: "R" },
  { title: "Harry Potter : la coupe", author: "R" },
]);
assert.deepEqual(groups.map((g) => g.editions.length), [2, 1, 1, 1, 1]);

const one = { publisher: "A", posterUrl: "a", total: 300, progress: 250, rating: 4 };
const two = addEdition(one, { publisher: "B", posterUrl: "b", total: 200, rating: 0 });
assert.equal(two.editions.length, 1);
assert.equal(two.publisher, "A");
assert.equal(addEdition(two, { publisher: "B", posterUrl: "b" }), null);
const swapped = showEdition(two, 0);
assert.deepEqual([swapped.publisher, swapped.progress, swapped.rating, swapped.editions[0].publisher], ["B", 200, 4, "A"]);
console.log("propositions et doublons : vérifiés");
