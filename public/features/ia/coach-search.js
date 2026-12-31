// Quand le coach a besoin d'un fait, il le demande par [[CHERCHE|sorte|sujet|auteur]] : on va le lire, puis il répond.
import { fetchJson } from "../../js/data/api.js";
import { state } from "../../js/core/state.js";
import { normalize, parseMeta, seen } from "../../js/core/utils.js";

const MARKER = /\[\[\s*CHERCHE\s*\|\s*(oeuvre|œuvre|livres|films|sujet)\s*\|([^|\]]+)\|?([^\]]*)\]\]/i;

export function searchRequest(reply) {
  const found = reply.match(MARKER);
  if (!found) return null;
  const sort = found[1].toLowerCase().replace("œ", "oe");
  return { sort, subject: found[2].trim().slice(0, 80), by: found[3].trim().slice(0, 80) };
}

const PLACES = { oeuvre: "Wikipédia", sujet: "Wikipédia", livres: "les catalogues de livres", films: "TMDb" };
export const searchLabel = ({ sort, subject }) => `Je consulte ${PLACES[sort]} : « ${subject} »`;

// La fin d'une histoire n'est lue que si l'utilisateur l'a finie : sinon, le début de l'article seulement.
function introOnly({ sort, subject }, work) {
  const named = normalize(subject);
  const concerns = (w) => named.includes(normalize(w.title));
  if (concerns(work)) return !seen(work) && work.status !== "termine";
  if (state.allWorks.some((w) => concerns(w) && (seen(w) || w.status === "termine"))) return false;
  return sort === "oeuvre" || state.allWorks.some(concerns);
}

async function article(request, work) {
  const { subject, by, sort } = request;
  const about = normalize(subject) === normalize(work.title);
  const creators = parseMeta(work).creators;
  const hint = by || (about ? creators.director || creators.author || "" : "");
  const kind = sort === "oeuvre" && about ? (work.universe === "film" ? "film" : "roman") : "";
  const params = new URLSearchParams({ q: subject, hint: `${kind} ${hint}`.trim(), intro: introOnly(request, work) ? "1" : "0" });
  const page = await fetchJson(`/api/wiki?${params}`);
  return page.found ? { source: `Wikipédia, « ${page.title} »`, url: page.url, text: page.text } : null;
}

async function books({ subject }) {
  const data = await fetchJson(`/api/books/search?author=${encodeURIComponent(subject)}`);
  // Les rééditions d'un même titre ne comptent qu'une fois, avec leur date la plus ancienne.
  const titles = new Map();
  for (const book of data.results || []) {
    const key = normalize(book.title);
    const known = titles.get(key);
    if (!known || (book.year && book.year < known.year)) titles.set(key, book);
  }
  if (!titles.size) return null;
  const text = [...titles.values()].slice(0, 20).map((b) => [b.title, b.year, b.publisher].filter(Boolean).join(", "));
  return { source: `catalogues de livres, « ${subject} »`, url: "", text: `Livres de ${subject} (liste incomplète) :\n${text.join("\n")}` };
}

async function films({ subject }) {
  const found = await fetchJson(`/api/tmdb/search/person?query=${encodeURIComponent(subject)}`);
  const person = found.results?.[0];
  if (!person) return null;
  const credits = await fetchJson(`/api/tmdb/person/${person.id}/movie_credits`);
  const known = (list) =>
    (list || [])
      .filter((m) => m.release_date)
      .sort((a, b) => (b.popularity || 0) - (a.popularity || 0))
      .slice(0, 15)
      .map((m) => `${m.title} (${m.release_date.slice(0, 4)})`)
      .join(", ");
  const directed = known((credits.crew || []).filter((m) => m.job === "Director"));
  const played = known(credits.cast);
  if (!directed && !played) return null;
  return {
    source: `TMDb, « ${person.name} »`,
    url: `https://www.themoviedb.org/person/${person.id}`,
    text: `${person.name}.${directed ? ` Films réalisés : ${directed}.` : ""}${played ? ` Films joués : ${played}.` : ""}`,
  };
}

// Rien trouvé ou panne : le coach répond de mémoire, et on le dit.
export async function lookUp(request, work) {
  const read = { oeuvre: article, sujet: article, livres: books, films }[request.sort];
  return read(request, work).catch(() => null);
}

// La source est gardée avec la réponse, sur une dernière ligne.
const SOURCE = /\n?\[\[SOURCE\|([^|\]]*)\|([^\]]*)\]\]/g;
export const sourceLine = (result) => `\n[[SOURCE|${result ? result.source.replace(/[|\]]/g, " ") : ""}|${result?.url || ""}]]`;
export function splitSource(text) {
  const found = [...text.matchAll(SOURCE)].at(-1);
  return { text: text.replace(SOURCE, "").replace(new RegExp(MARKER, "gi"), "").trim(), source: found ? { label: found[1], url: found[2] } : null };
}

export function sourceNote({ label, url }) {
  const note = Object.assign(document.createElement("p"), { className: "msg__source" });
  if (!label) note.textContent = "Rien trouvé : réponse de mémoire, vérifie les détails.";
  else if (!/^https:\/\/[a-z]+\.(wikipedia|themoviedb)\.org\//.test(url)) note.textContent = `Consulté : ${label}`;
  else note.append("Consulté : ", Object.assign(document.createElement("a"), { href: url, target: "_blank", rel: "noopener", textContent: label }));
  return note;
}
