// La vidéo retenue : VF d'abord, jamais une clé douteuse.
import assert from "node:assert/strict";
import { pickTrailer } from "./features/fiche/trailer-rules.js";

const v = (name, key, type = "Trailer", site = "YouTube") => ({ name, key, type, site, official: true });
assert.equal(pickTrailer([v("Bande-annonce VOSTFR", "aaaaaaa"), v("Bande-annonce VF", "bbbbbbb")]).key, "bbbbbbb");
assert.equal(pickTrailer([v("Teaser VF", "ttttttt", "Teaser"), v("Bande-annonce VOSTFR", "aaaaaaa")]).version, "Version originale sous-titrée");
assert.equal(pickTrailer([v("x", '"><script>'), v("x", "ccccccc", "Clip"), v("x", "ddddddd", "Trailer", "Vimeo")]), null);
assert.match(pickTrailer([v("Official Trailer", "eeeeeee")], true).version, /originale/);
console.log("bande-annonce : vérifiée");
