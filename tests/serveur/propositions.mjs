// Doublons et résultats sûrs.
import assert from "node:assert/strict";
import { duplicateOf, isSure, sameAuthor, withEdition } from "./js/features/match-rules.js";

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
console.log("propositions et doublons : vérifiés");
