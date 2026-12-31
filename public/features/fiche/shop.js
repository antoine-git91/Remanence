// « Se le procurer » : liens de recherche chez des marchands (sans prix ni affiliation),
// et pour les films les offres de streaming, location et achat (TMDb, données JustWatch).
import { icon, setIcon } from "../../js/core/icons.js";
import { fetchJson } from "../../js/data/api.js";
import { escapeHtml, normalize } from "../../js/core/utils.js";

const modal = document.getElementById("modal-shop");
const body = document.getElementById("shop-body");
let current = 0;

const q = encodeURIComponent;
export const STORES = {
  amazon: (text) => `https://www.amazon.fr/s?k=${q(text)}`,
  libraires: (text) => `https://www.leslibraires.fr/recherche/?q=${q(text)}`,
  momox: (text) => `https://www.momox-shop.fr/produits-C0/?fcIsSearch=1&searchparam=${q(text)}`,
  fnac: (text) => `https://www.fnac.com/SearchResult/ResultList.aspx?Search=${q(text)}`,
};

const words = (...parts) => parts.filter(Boolean).join(" ").trim();

// Un ISBN désigne l'édition exacte ; à défaut, le titre et ce qu'on sait d'elle.
function links(item) {
  const volume = item.number ? `${item.universe === "film" ? "" : "tome "}${item.number}` : "";
  const name = words(item.title, volume);
  if (item.universe === "livre") {
    const precise = item.isbn || words(name, item.author, item.publisher);
    const broad = item.isbn || words(name, item.author);
    return {
      "Neuf": [["Librairies indépendantes", STORES.libraires(broad)], ["Fnac", STORES.fnac(broad)], ["Amazon", STORES.amazon(precise)]],
      "Occasion": [["Momox Shop", STORES.momox(broad)]],
    };
  }
  return {
    "Neuf (DVD, Blu-ray)": [["Fnac", STORES.fnac(words(name, item.format || "DVD"))], ["Amazon", STORES.amazon(words(name, item.format || "DVD Blu-ray"))]],
    "Occasion": [["Momox Shop", STORES.momox(name)]],
  };
}

const link = ([label, url]) => `<a class="btn" href="${escapeHtml(url)}" target="_blank" rel="noopener noreferrer">${label} ${icon("external")}</a>`;

const OFFERS = [["flatrate", "Dans un abonnement"], ["free", "Gratuit"], ["ads", "Gratuit avec publicité"], ["rent", "Location"], ["buy", "Achat en ligne"]];

// Le film exact : son identifiant TMDb, le volet de sa saga, ou un titre identique.
export async function findFilm(item) {
  if (item.tmdbId) return { id: item.tmdbId };
  if (item.sagaOf && item.number) {
    const details = await fetchJson(`/api/tmdb/movie/${item.sagaOf}`);
    if (!details.belongs_to_collection) return null;
    const data = await fetchJson(`/api/tmdb/collection/${details.belongs_to_collection.id}`);
    const parts = (data.parts || []).filter((p) => p.release_date).sort((a, b) => a.release_date.localeCompare(b.release_date));
    return parts[item.number - 1] || null;
  }
  const data = await fetchJson(`/api/tmdb/search/movie?query=${q(item.title)}`);
  return (data.results || []).find(
    (m) => normalize(m.title) === normalize(item.title) && (!item.year || String(m.release_date).startsWith(item.year))
  );
}

async function watching(item) {
  const film = await findFilm(item);
  if (!film) return `<p class="muted">Film non reconnu : pas d'offres de streaming.</p>`;
  const offers = (await fetchJson(`/api/tmdb/movie/${film.id}/watch/providers`)).results?.FR;
  const groups = OFFERS.filter(([key]) => offers?.[key]?.length).map(
    ([key, label]) => `<p><strong>${label} :</strong> ${offers[key].map((p) => escapeHtml(p.provider_name)).join(", ")}</p>`
  );
  if (!groups.length) return `<p class="muted">Aucune offre en ligne connue en France pour le moment.</p>`;
  return `${groups.join("")}${offers.link ? link(["Voir les offres", offers.link]) : ""}
    <p class="muted">Disponibilités fournies par JustWatch, via TMDb.</p>`;
}

export async function openShop(item) {
  const request = ++current;
  const film = item.universe === "film";
  // Volet manquant : « Saga Dune, 2 » ne dit pas le titre du film, TMDb le donne.
  if (film && item.sagaOf && item.number) {
    const part = await findFilm(item).catch(() => null);
    if (part?.title) item = { ...item, title: part.title, number: 0, tmdbId: part.id };
    if (request !== current) return;
  }
  document.getElementById("shop-title").textContent = words(item.title, item.number ? `· ${film ? "volet" : "tome"} ${item.number}` : "");
  body.innerHTML = `
    ${film ? `<section><h3>Regarder</h3><div id="shop-watch"><p class="searching"><span class="import__spinner" aria-hidden="true"></span>Recherche des offres…</p></div></section>` : ""}
    ${Object.entries(links(item))
      .map(([label, list]) => `<section><h3>${label}</h3><div class="shop__links">${list.map(link).join("")}</div></section>`)
      .join("")}
    ${film ? "" : `<p class="muted">Pense aussi à ta bibliothèque : c'est gratuit.</p>`}
    <p class="muted">Liens de recherche, sans affiliation : vérifie l'édition avant d'acheter.</p>`;
  if (!modal.open) modal.showModal();
  if (!film) return;
  const html = await watching(item).catch(() => `<p class="muted">Offres de streaming indisponibles pour le moment.</p>`);
  if (request === current) document.getElementById("shop-watch").innerHTML = html;
}

export function shopButton(item, label = "Se le procurer") {
  const button = document.createElement("button");
  button.type = "button";
  button.className = "btn shop__open";
  setIcon(button, "cart", label);
  button.setAttribute("aria-haspopup", "dialog");
  button.setAttribute("aria-label", `Se procurer ${item.title}`);
  button.addEventListener("click", () => openShop(item));
  return button;
}
