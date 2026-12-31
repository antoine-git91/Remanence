// Bande-annonce d'un film : lue dans l'appli, chargée seulement quand on la demande.
import { fetchJson } from "../../js/data/api.js";
import { setIcon } from "../../js/core/icons.js";
import { notify } from "../../ui/messages.js";
import { findFilm } from "./shop.js";
import { pickTrailer } from "./trailer-rules.js";

const modal = document.getElementById("modal-trailer");
const el = (id) => document.getElementById(id);

async function open(item) {
  const film = await findFilm(item);
  if (!film) throw new Error("Film non reconnu : pas de bande-annonce");
  const videos = async (language) => (await fetchJson(`/api/tmdb/movie/${film.id}/videos?language=${language}`)).results || [];
  const found = pickTrailer(await videos("fr-FR")) || pickTrailer(await videos("en-US"), true);
  if (!found) throw new Error("Aucune bande-annonce connue pour ce film");
  el("trailer-title").textContent = item.title;
  el("trailer-version").textContent = found.version;
  el("trailer-frame").src = `https://www.youtube-nocookie.com/embed/${found.key}?autoplay=1&rel=0&playsinline=1`;
  el("trailer-link").href = `https://www.youtube.com/watch?v=${found.key}`;
  modal.showModal();
}

// Fermer arrête la vidéo.
modal.addEventListener("close", () => el("trailer-frame").removeAttribute("src"));

export function trailerButton(item, label = "Bande-annonce") {
  const button = setIcon(Object.assign(document.createElement("button"), { type: "button", className: "btn trailer__open" }), "play", label);
  button.setAttribute("aria-label", `Bande-annonce de ${item.title}`);
  button.addEventListener("click", async () => {
    button.disabled = true;
    try {
      await open(item);
    } catch (err) {
      notify(err.message, true);
    }
    button.disabled = false;
  });
  return button;
}
