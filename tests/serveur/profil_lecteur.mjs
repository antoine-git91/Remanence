// Le profil de lecteur : rien sous 5 œuvres terminées, et chaque qualificatif justifié par un chiffre.
import assert from "node:assert";
import { readerProfile } from "./js/features/reader-profile.js";

const work = (meta, total = 300, status = "termine", universe = "livre") => ({ universe, status, total, data_json: JSON.stringify(meta) });
const four = Array.from({ length: 4 }, () => work({ genre: "Science-fiction" }));
assert.deepStrictEqual(readerProfile([...four, work({}, 300, "a_voir")], "livre"), { count: 4, title: "", chips: [] });

const fan = readerProfile([...four, work({ genre: "Polar", series: { name: "A" } }), work({ series: { name: "B" } })], "livre");
assert.strictEqual(fan.title, "Lecteur plutôt science-fiction, fidèle aux sagas");
assert.deepStrictEqual(fan.chips, ["Science-fiction : 4 sur 6", "2 sagas suivies"]);

const plain = readerProfile(Array.from({ length: 5 }, () => work({}, 100, "termine", "film")), "film");
assert.strictEqual(plain.title, "Spectateur aux goûts variés");
assert.deepStrictEqual(plain.chips, ["5 films vus"]);
console.log("profil de lecteur : vérifié");
