// Reconnaître une œuvre : doublon dans la liste, ou résultat de catalogue sûr. Sans DOM, testé côté serveur.
import { normalize, parseMeta } from "../utils.js";

const words = (text) => normalize(String(text || "").split(",").join(" ")).split(" ").filter(Boolean);

// Même personne : les mots du nom le plus court se retrouvent dans l'autre, ou le nom de famille.
export function sameAuthor(a, b) {
  const [one, two] = [words(String(a || "").split(";")[0]), words(String(b || "").split(";")[0])];
  if (!one.length || !two.length) return false;
  const [short, long] = one.length <= two.length ? [one, two] : [two, one];
  return short.every((w) => long.includes(w)) || two.includes(one.at(-1));
}

const short = (title) => normalize(String(title || "").split(/\s*[:(\[–—]\s*|\s+-\s+|,\s*(?=(?:tome|vol|t\.)\s*\d)/i)[0]);
const volumeIn = (title) => Number(String(title || "").match(/(?:tome|volume|vol\.?|\bt\.?)\s*(\d+)/i)?.[1]) || 0;

const authorOf = (universe, creators = {}) => (universe === "film" ? creators.director : creators.author) || "";

// L'œuvre déjà dans la liste : même titre, et rien qui dise le contraire (auteur, année d'un film).
export function duplicateOf(works, item) {
  return works.find((w) => {
    if (w.universe !== item.universe || normalize(w.title) !== normalize(item.title)) return false;
    const meta = parseMeta(w);
    const [mine, theirs] = [authorOf(w.universe, meta.creators), authorOf(item.universe, item.creators)];
    if (mine && theirs && !sameAuthor(mine, theirs)) return false;
    return !(w.universe === "film" && meta.year && item.year && String(meta.year) !== String(item.year));
  });
}

// Un résultat assez sûr pour être choisi sans demander.
export function isSure(item, found) {
  if (item.universe === "film") {
    return normalize(found.title) === normalize(item.title) && (!item.year || String(found.year) === String(item.year));
  }
  const author = authorOf("livre", item.creators);
  if (author && found.author && !sameAuthor(author, found.author)) return false;
  const volume = volumeIn(found.title);
  if (volume && volume !== (Number(item.volume) || volumeIn(item.title))) return false;
  if (normalize(found.title) === normalize(item.title)) return true;
  // Sous-titre en plus ou en moins : seulement si l'auteur confirme.
  return Boolean(author && found.author) && short(found.title) === short(item.title);
}

// Une nouvelle édition remplace ce qui décrit l'objet, jamais ce qui vient de la personne.
const EDITION = ["posterUrl", "publisher", "isbn", "year", "format", "total", "tmdbUrl"];
export function withEdition(kept, fresh) {
  const merged = { ...kept };
  for (const key of EDITION) if (fresh[key]) merged[key] = fresh[key];
  if (merged.total && merged.progress > merged.total) merged.progress = merged.total;
  return merged;
}
