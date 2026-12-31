// Films : synopsis et affiche quand la fiche française de TMDb ne les a pas.
import { fetchJson, readJsonSafe } from "../../js/data/api.js";
import { loadWorks } from "../liste/library.js";
import { state } from "../../js/core/state.js";
import { normalize, parseMeta, replyText } from "../../js/core/utils.js";

const NOTE = "(Traduit automatiquement de l'anglais.)";

// Une traduction, pas une rédaction : sans texte d'origine, on ne demande rien.
async function translate(text) {
  const res = await fetch("/api/gemini", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      contents: [
        {
          role: "user",
          parts: [{ text: `Traduis en français ce synopsis de film, sans rien ajouter ni commenter. Réponds avec la traduction seule.\n\n${text}` }],
        },
      ],
    }),
  });
  const data = await readJsonSafe(res);
  const french = res.ok ? replyText(data) : "";
  return french ? `${french} ${NOTE}` : "";
}

export async function filmExtras(tmdbId) {
  const found = { synopsis: "", posterUrl: "" };
  try {
    const movie = await fetchJson(`/api/tmdb/movie/${tmdbId}`);
    found.synopsis = movie.overview || "";
    let poster = movie.poster_path;
    if (!poster) {
      const images = await fetchJson(`/api/tmdb/movie/${tmdbId}/images?include_image_language=fr,en,null`);
      poster = images.posters?.[0]?.file_path;
    }
    if (poster) found.posterUrl = `https://image.tmdb.org/t/p/w500${poster}`;
    if (!found.synopsis) {
      const english = (await fetchJson(`/api/tmdb/movie/${tmdbId}?language=en-US`)).overview;
      if (english) found.synopsis = await translate(english);
    }
  } catch {
    // TMDb ou la traduction indisponible : la fiche reste telle quelle.
  }
  return found;
}

// Film enregistré sans lien TMDb : un seul titre identique (et la même année si elle est connue).
async function findId(title, year) {
  const data = await fetchJson(`/api/tmdb/search/movie?query=${encodeURIComponent(title)}`);
  const same = (data.results || []).filter(
    (m) => normalize(m.title) === normalize(title) && (!year || String(m.release_date).startsWith(year))
  );
  return same.length === 1 ? same[0].id : null;
}

const tried = new Set(); // une seule tentative par film et par visite

// Fiche ouverte : ce qui manque est complété, affiché et enregistré.
export async function completeFilm(work) {
  const meta = parseMeta(work);
  if (work.universe !== "film" || (meta.synopsis && work.poster_url) || tried.has(work.id)) return;
  tried.add(work.id);
  try {
    const id = work.tmdb_id || (await findId(work.title, String(meta.year || "")));
    if (!id) return;
    const extras = await filmExtras(id);
    const synopsis = meta.synopsis ? "" : extras.synopsis;
    const posterUrl = work.poster_url ? "" : extras.posterUrl;
    if (!synopsis && !posterUrl) return;
    await fetchJson("/api/works/complete", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id: work.id, synopsis, posterUrl }),
    });
    await loadWorks();
    // Toujours la même fiche à l'écran ? On la met à jour sur place.
    if (state.activeWork?.id !== work.id) return;
    state.activeWork = state.allWorks.find((w) => w.id === work.id) || state.activeWork;
    if (synopsis) {
      const block = document.querySelector("#detail-sheet .tech-sheet__synopsis");
      block.querySelector("p").textContent = synopsis;
      block.classList.remove("hidden");
    }
    if (posterUrl) {
      const cover = document.getElementById("detail-cover");
      cover.src = posterUrl;
      cover.alt = `Affiche de ${work.title}`;
      cover.classList.remove("hidden");
    }
  } catch {
    tried.delete(work.id); // nouvel essai à la prochaine ouverture
  }
}
