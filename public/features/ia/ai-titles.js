// L'œuvre qu'il cite dans la fenêtre IA, cherchée dans les catalogues : l'IA parle de mémoire,
// elle peut ignorer un titre récent ou le confondre avec un homonyme.
import { normalize } from "../../js/core/utils.js";
import { entry } from "./ai-photo.js";
import { propose } from "./proposals.js";

const FEW_VOTES = 20; // en dessous, un homonyme ancien est trop confidentiel pour qu'on pose la question
const recent = (year) => Number(year) >= new Date().getFullYear() - 1;

// Rend : rien (la réponse de l'IA convient), une œuvre (à lui décrire avant de répondre),
// ou plusieurs (à lui demander laquelle). « held » : l'œuvre dont on parle déjà.
export async function namedWorks(named, text, held) {
  if (!named) return [];
  const film = named.universe === "film";
  const same = (title) => normalize(title) === normalize(named.title);
  const near = (year) => Boolean(named.year) && Math.abs(Number(year) - Number(named.year)) <= 1;
  if (held && same(held.title) && (!named.year || near(held.year))) return [];
  const { list } = await propose({ universe: named.universe, title: named.title, creators: { author: "" } });
  let found = list.filter((p) => same(p.title) || (p.originalTitle && same(p.originalTitle)));
  if (film) {
    const known = found.filter((p) => p.votes >= FEW_VOTES || recent(p.year));
    if (known.length) found = known;
  } else {
    // Les éditions d'un même auteur sont un seul livre ; sans couverture, le résultat est trop incertain.
    const authors = new Map();
    for (const book of found.filter((b) => b.posterUrl && b.author)) {
      const key = normalize(book.author).split(" ").sort().join(" ");
      if (!authors.has(key)) authors.set(key, book);
    }
    found = [...authors.values()];
  }
  // Une année écrite dans le message tranche.
  const dated = found.filter((p) => p.year && text.includes(String(p.year)));
  if (dated.length === 1) found = dated;
  const read = { universe: named.universe, title: named.title, creator: "" };
  if (found.length > 1) return found.slice(0, 4).map((p) => entry(read, p));
  const only = found[0];
  // Une seule œuvre : on ne redemande à l'IA que si elle a pu répondre à côté.
  const doubtful = only && (!named.year || (film && (!near(only.year) || recent(only.year))));
  return doubtful || dated.length === 1 ? [entry(read, only)] : [];
}
