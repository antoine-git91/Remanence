// Les actions sur une œuvre : ce qui est envoyé au serveur pour chacune.
import assert from "node:assert/strict";
const sent = [];
globalThis.fetch = async (url, options = {}) => {
  sent.push({ url, method: options.method || "GET", body: options.body && JSON.parse(options.body) });
  return new Response('{"ok":true,"id":"n1"}');
};
const works = await import("./js/actions/works.js");
const dune = { id: "w1", universe: "livre", title: "Dune", status: "en_cours", progress: 40, total: 300, data_json: JSON.stringify({ rating: 4, finishedAt: "2020-05-01" }) };
const last = () => sent.at(-1).body;

await works.add({ universe: "livre", title: "Silo", total: 500 }, { why: "parce que" });
assert.deepEqual([last().status, last().progress, last().total, last().why], ["a_voir", 0, 500, "parce que"]);
await works.add({ universe: "livre", title: "Silo" }, {}, "en_cours");
assert.deepEqual([last().status, last().progress, last().total], ["en_cours", 0, 0]);
await works.start({ ...dune, status: "a_voir", progress: 0 });
assert.deepEqual([last().id, last().status, last().progress, last().rating], ["w1", "en_cours", 0, 4]);
await works.changeStatus(dune, "termine", true);
assert.deepEqual([last().status, last().progress, last().finishedAt], ["termine", 300, undefined]);
await works.changeStatus({ ...dune, status: "termine", progress: 120 }, "termine", true);
assert.deepEqual([last().progress, last().finishedAt], [120, "2020-05-01"]);
await works.rate({ ...dune, status: "termine" }, 5);
assert.deepEqual([last().rating, last().progress, last().title], [5, 40, "Dune"]);
await works.replay({ ...dune, status: "termine" });
assert.deepEqual([last().status, last().progress, last().rating, last().history], ["a_voir", 0, 0, [{ finishedAt: "2020-05-01", rating: 4 }]]);
assert.ok(!("finishedAt" in last()));
await works.own(["w1"], true);
assert.deepEqual([sent.at(-1).url, last()], ["/api/works/owned", { ids: ["w1"], owned: true }]);
await works.remove(dune);
assert.deepEqual([sent.at(-1).url, sent.at(-1).method], ["/api/works?id=w1", "DELETE"]);
for (const list of [[dune], [dune, dune]]) assert.match(works.removalWords(list).text, /impressions et l(a|es) discussions? avec le coach/);
console.log("actions sur une œuvre : vérifiées");
