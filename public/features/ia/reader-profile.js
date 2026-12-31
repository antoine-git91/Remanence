// Profil de lecteur ou de spectateur, tiré des œuvres terminées par des règles simples (sans IA).
// Chaque qualificatif du titre est justifié par une pastille chiffrée.
import { parseMeta, seen } from "../../js/core/utils.js";

export const PROFILE_MIN = 5;

export function genresOf(list) {
  const genres = new Map();
  for (const work of list) {
    for (const g of parseMeta(work).genre.split(",").map((x) => x.trim()).filter(Boolean)) genres.set(g, (genres.get(g) || 0) + 1);
  }
  return [...genres].sort((a, b) => b[1] - a[1]);
}

export function readerProfile(works, universe) {
  const done = works.filter((w) => w.universe === universe && seen(w));
  if (done.length < PROFILE_MIN) return { count: done.length, title: "", chips: [] };

  const film = universe === "film";
  const total = done.length;
  const traits = [];
  const chips = [];
  const genres = genresOf(done);
  const [top, topCount] = genres[0] || ["", 0];
  if (topCount / total >= 0.4) {
    traits.push(`plutôt ${top.toLocaleLowerCase("fr")}`);
    chips.push(`${top} : ${topCount} sur ${total}`);
  } else if (genres.length >= 5) {
    traits.push("éclectique");
    chips.push(`${genres.length} genres différents`);
  }

  const sagas = new Set(done.map((w) => parseMeta(w).series.name).filter(Boolean)).size;
  const old = done.filter((w) => Number(parseMeta(w).year) && Number(parseMeta(w).year) < 2000).length;
  const long = done.filter((w) => (Number(w.total) || 0) >= (film ? 150 : 500)).length;
  if (sagas >= 2) {
    traits.push("fidèle aux sagas");
    chips.push(`${sagas} sagas suivies`);
  }
  if (old / total >= 0.4) {
    traits.push("curieux des classiques");
    chips.push(`${old} d'avant 2000`);
  }
  if (long / total >= 0.4) {
    traits.push(film ? "amateur de longs métrages" : "amateur de gros livres");
    chips.push(film ? `${long} de 2 h 30 ou plus` : `${long} de 500 pages ou plus`);
  }
  if (!traits.length) chips.push(`${total} ${film ? "films vus" : "livres lus"}`);

  const noun = film ? "Spectateur" : "Lecteur";
  const title = traits.length ? `${noun} ${traits.slice(0, 2).join(", ")}` : `${noun} aux goûts variés`;
  return { count: total, title, chips };
}
