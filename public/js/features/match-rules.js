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

// Résultats d'un même livre (titre et auteur) réunis, dans l'ordre d'arrivée. Dans le doute, on sépare.
const bookTitle = (title) => normalize(String(title || "").replace(/\([^)]*\)/g, "").replace(/\s*[:–—-]\s*(roman|thriller|récit|policier)\s*$/i, ""));
export function groupEditions(books) {
  const groups = [];
  for (const book of books) {
    const group = groups.find(
      (g) => g.key === bookTitle(book.title) && (g.author || book.author ? sameAuthor(g.author, book.author) : true)
    );
    if (group) group.editions.push(book);
    else groups.push({ key: bookTitle(book.title), title: book.title, author: book.author || "", editions: [book] });
  }
  return groups;
}

// Une œuvre, plusieurs éditions : ses champs décrivent celle affichée, « editions » garde les autres.
const EDITION = ["posterUrl", "publisher", "isbn", "year", "format", "total", "tmdbUrl"];
export const MAX_EDITIONS = 8;
export const editionOf = (work) => Object.fromEntries(EDITION.map((key) => [key, work[key] || ""]));
const sameEdition = (a, b) => ["posterUrl", "publisher", "isbn", "format"].every((key) => String(a[key] || "") === String(b[key] || ""));

function capped(work) {
  if (work.total && work.progress > work.total) work.progress = Number(work.total);
  return work;
}

// Une nouvelle édition remplace ce qui décrit l'objet, jamais ce qui vient de la personne.
export function withEdition(kept, fresh) {
  const merged = { ...kept };
  for (const key of EDITION) if (fresh[key]) merged[key] = fresh[key];
  return capped(merged);
}

// Rend null si cette édition est déjà là.
export function addEdition(kept, fresh) {
  const added = editionOf(fresh);
  const others = kept.editions || [];
  const known = [editionOf(kept), ...others].some((e) => sameEdition(e, added));
  if (known || !Object.values(added).some(Boolean)) return null;
  return { ...kept, editions: [...others, added].slice(-MAX_EDITIONS) };
}

// L'édition choisie passe devant, celle qui était affichée prend sa place.
export function showEdition(kept, index) {
  const others = [...(kept.editions || [])];
  const chosen = others[index];
  if (!chosen) return kept;
  others[index] = editionOf(kept);
  const next = { ...kept, editions: others };
  for (const key of EDITION) next[key] = key === "total" ? Number(chosen[key]) || kept.total : chosen[key] || "";
  return capped(next);
}
