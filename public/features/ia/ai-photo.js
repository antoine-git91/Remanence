// Une couverture ou une affiche photographiée dans la fenêtre IA : on lit le titre, puis on le retrouve dans un catalogue.
// La photo n'est pas gardée.
import { fetchJson } from "../../js/data/api.js";
import { replyText, shrinkImage } from "../../js/core/utils.js";
import { propose } from "./proposals.js";

const PROMPT =
  "Cette photo montre un livre ou un film (couverture, affiche, boîtier). Relève uniquement ce qui y est écrit, sans rien compléter de mémoire : " +
  "laisse vide ce qui n'est pas lisible. « universe » : \"livre\" ou \"film\". « creator » : l'auteur ou le réalisateur. " +
  'Réponds UNIQUEMENT en JSON : {"universe":"","title":"","creator":"","year":""}';

// Un résultat de catalogue, sous la forme attendue par la carte, l'ajout et la question à l'IA.
export function entry(read, found) {
  const film = read.universe === "film";
  const creator = found.author || read.creator;
  return {
    universe: read.universe,
    title: found.title,
    year: String(found.year || ""),
    creator,
    posterUrl: found.posterUrl || "",
    tmdbId: film ? found.id : undefined,
    total: found.pages || 0,
    catalog: film
      ? null
      : {
          universe: "livre", title: found.title, year: String(found.year || ""), creators: { author: creator },
          posterUrl: found.posterUrl || "", tmdbUrl: found.sourceUrl || "", total: found.pages || 0,
          genre: found.genre || "", publisher: found.publisher || "", isbn: found.isbn || "", synopsis: found.synopsis || "",
        },
  };
}

export async function readCover(file) {
  const image = await shrinkImage(file, 1600);
  const data = await fetchJson("/api/gemini", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      contents: [{ role: "user", parts: [{ text: PROMPT }, { inlineData: { mimeType: "image/jpeg", data: image.split(",")[1] } }] }],
      generationConfig: { responseMimeType: "application/json" },
    }),
  });
  let said;
  try {
    said = JSON.parse(replyText(data).replace(/```json|```/gi, "").trim());
  } catch {
    said = null;
  }
  const first = Array.isArray(said) ? said[0] : said;
  const title = String(first?.title || "").trim();
  if (!title) return { image, title: "", sure: null, others: [] };
  const universe = first.universe === "film" ? "film" : "livre";
  const creator = String(first.creator || "").trim();
  const read = { universe, title, creator, year: String(first.year || ""), creators: universe === "film" ? { director: creator } : { author: creator } };
  const { list, choice, warning } = await propose(read);
  if (!list.length && warning) throw new Error(warning);
  return { image, title, sure: choice ? entry(read, choice) : null, others: choice ? [] : list.slice(0, 3).map((found) => entry(read, found)) };
}
