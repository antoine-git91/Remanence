// Repère sans IA les titres qui se suivent : « Silo » et « Silo - Origines », « Blacksad, tome 2 ».
import { normalize, parseMeta } from "../../js/core/utils.js";

const VOLUME = /[\s,.(-]+(?:(?:tome|t\.|vol\.?|volume|partie|livre|part|chapitre)\s*)?(?:\d{1,3}|i{1,3}|iv|v|vi{1,3}|ix|x)\)?$/;

export function titleStem(title) {
  const head = String(title || "").split(/\s*[:–—]\s+|\s+[-–—]\s+/)[0];
  return normalize(head).replace(VOLUME, "").trim();
}

const author = (work) => normalize(parseMeta(work).creators.author || parseMeta(work).creators.director || "");

// Les groupes probables parmi les œuvres sans série ; `known` donne les séries déjà nommées.
export function likelySeries(works) {
  const known = new Map(works.map((w) => parseMeta(w).series.name).filter(Boolean).map((name) => [normalize(name), name]));
  const groups = new Map();
  for (const work of works) {
    if (parseMeta(work).series.name) continue;
    const stem = titleStem(work.title);
    if (stem.length < 3) continue;
    if (!groups.has(stem)) groups.set(stem, { stem, works: [] });
    groups.get(stem).works.push(work);
  }
  return [...groups.values()]
    // Deux auteurs différents : ce ne sont pas des suites. Un auteur manquant ne dit rien.
    .filter((g) => new Set(g.works.map(author).filter(Boolean)).size <= 1)
    .filter((g) => (known.has(g.stem) ? g.works.length >= 1 : g.works.length >= 2 && new Set(g.works.map((w) => normalize(w.title))).size >= 2))
    .map((g) => ({
      stem: g.stem,
      works: g.works,
      name: known.get(g.stem) || g.works[0].title.split(/\s*[:–—]\s+|\s+[-–—]\s+/)[0].replace(new RegExp(VOLUME.source, "i"), "").trim(),
    }));
}
