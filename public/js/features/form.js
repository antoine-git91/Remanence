// Formulaire d'ajout et de modification, couverture et ISBN.
import { icon, setIcon } from "../icons.js";
import { deleteWork, fetchJson, saveWork } from "../api.js";
import { cheerProgress, cheerStart, hasAdvanced } from "./cheer.js";
import { addUniverseSelect, modalAdd } from "../dom.js";
import { openDetail } from "./detail.js";
import { loadWorks } from "../library.js";
import { openSearch } from "./search.js";
import { resumeYear } from "./yearly.js";
import { seriesKey, shareTotal, resumeSeries } from "./series.js";
import { state } from "../state.js";
import { notify } from "../ui.js";
import { STATUS_LABELS, escapeHtml, isComic, parseMeta, shrinkImage } from "../utils.js";

// La raison d'une proposition reste attachée à l'œuvre quand on la modifie.
function whyOf(id) {
  const work = id && state.allWorks.find((w) => w.id === id);
  const { why, whyFrom } = work ? parseMeta(work) : {};
  return { why, whyFrom };
}

// --- BD : illustrateur et coloriste seulement dans ce cas ---
const comicBox = document.getElementById("work-comic");
function showComicFields() {
  const comic = addUniverseSelect.value === "livre" && comicBox.checked;
  document.getElementById("comic-creators").classList.toggle("hidden", !comic);
  if (addUniverseSelect.value === "livre") {
    document.querySelector('label[for="creator-author"]').textContent = comic ? "Scénariste" : "Auteur";
  }
}
// Cochée d'office quand le genre, le format ou les créateurs l'indiquent.
export function detectComic() {
  const value = (id) => document.getElementById(id).value;
  const creators = { illustrator: value("creator-illustrator"), colorist: value("creator-colorist") };
  if (isComic({ genre: value("work-genre"), format: value("work-format"), creators })) comicBox.checked = true;
  showComicFields();
}
comicBox.addEventListener("change", showComicFields);
for (const id of ["work-genre", "work-format"]) document.getElementById(id).addEventListener("change", detectComic);

// --- Couverture et ISBN ---
export function showCover() {
  const src = document.getElementById("work-poster-url").value;
  const preview = document.getElementById("cover-preview");
  preview.classList.toggle("hidden", !src);
  // La mention « autre édition » ne vaut que pour l'image qu'elle accompagne.
  document.getElementById("cover-note").classList.add("hidden");
  if (src) preview.src = src;
  else preview.removeAttribute("src");
}

function setCover(src) {
  document.getElementById("work-poster-url").value = src;
  showCover();
}

// Couverture d'un résultat de recherche, proposée quand la fiche en a déjà une.
let foundCover = "";
export function offerCover(src) {
  const current = document.getElementById("work-poster-url").value;
  if (!current) return setCover(src);
  foundCover = src;
  document.getElementById("btn-use-cover").classList.toggle("hidden", !src || src === current);
}

document.getElementById("btn-use-cover").addEventListener("click", (e) => {
  setCover(foundCover);
  e.target.classList.add("hidden");
});

// Livre sans image : on en cherche une ailleurs, sans jamais écraser celle qui est là.
export async function findMissingCover() {
  const value = (id) => document.getElementById(id).value.trim();
  const wanted = { title: value("work-title"), author: value("creator-author"), isbn: value("work-isbn") };
  if (addUniverseSelect.value !== "livre" || value("work-poster-url") || !wanted.title) return;
  const found = await fetchJson(`/api/books/cover?${new URLSearchParams(wanted)}`).catch(() => null);
  // La fiche a pu changer pendant la recherche.
  if (!found?.url || value("work-poster-url") || value("work-title") !== wanted.title) return;
  setCover(found.url);
  const note = document.getElementById("cover-note");
  note.textContent = found.exact ? "Couverture trouvée pour cet ISBN." : "Couverture d'une autre édition : remplace-la si la tienne diffère.";
  if (found.googleUrl) {
    const link = Object.assign(document.createElement("a"), { href: found.googleUrl, target: "_blank", rel: "noopener noreferrer" });
    link.innerHTML = ` Google Books ${icon("external")}`;
    note.append(link);
  }
  note.classList.remove("hidden");
}

// Coller une image copiée (appui long, « Copier l'image »), ou son adresse.
const pasteButton = document.getElementById("btn-paste-cover");
if (navigator.clipboard?.read) pasteButton.classList.remove("hidden");
pasteButton.addEventListener("click", async () => {
  try {
    for (const item of await navigator.clipboard.read()) {
      const type = item.types.find((t) => t.startsWith("image/"));
      if (type) {
        setCover(await shrinkImage(await item.getType(type), 480, 0.75));
        return;
      }
      if (item.types.includes("text/plain")) {
        const input = document.getElementById("work-cover-url");
        input.value = (await (await item.getType("text/plain")).text()).trim();
        if (input.value.startsWith("https://")) return input.dispatchEvent(new Event("change"));
        input.value = "";
      }
    }
    notify("Rien à coller : copie d'abord une image", true);
  } catch {
    notify("Collage refusé par le navigateur : enregistre l'image puis choisis-la", true);
  }
});

document.getElementById("work-cover-url").addEventListener("change", (e) => {
  const value = e.target.value.trim();
  if (!value) return;
  if (!value.startsWith("https://")) return notify("L'adresse doit commencer par https://", true);
  const probe = new Image();
  probe.onload = () => setCover(value);
  probe.onerror = () => notify("Cette adresse ne mène pas à une image", true);
  probe.src = value;
});

// Le lien suit le titre saisi.
document.getElementById("cover-web-search").addEventListener("click", (e) => {
  const film = addUniverseSelect.value === "film";
  const words = ["work-title", film ? "creator-director" : "creator-author"].map((id) => document.getElementById(id).value);
  const q = `${words.join(" ")} ${film ? "affiche film" : "couverture livre"}`.trim();
  e.currentTarget.href = `https://www.google.com/search?tbm=isch&q=${encodeURIComponent(q)}`;
});

document.getElementById("work-cover").addEventListener("change", async (e) => {
  const file = e.target.files?.[0];
  if (!file) return;
  try {
    document.getElementById("work-poster-url").value = await shrinkImage(file, 480, 0.75);
    showCover();
  } catch {
    notify("Image illisible", true);
  }
});

document.getElementById("form-add-work").addEventListener("submit", async (e) => {
  e.preventDefault();
  try {
    const payload = {
      id: document.getElementById("work-id").value || undefined,
      universe: addUniverseSelect.value,
      title: document.getElementById("work-title").value.trim(),
      year: document.getElementById("work-year").value.trim(),
      format: document.getElementById("work-format").value.trim(),
      synopsis: document.getElementById("work-synopsis").value.trim(),
      genre: document.getElementById("work-genre").value.trim(),
      ...whyOf(document.getElementById("work-id").value),
      publisher: document.getElementById("work-publisher").value.trim(),
      isbn: document.getElementById("work-isbn").value.trim(),
      series: document.getElementById("work-series").value.trim()
        ? {
            name: document.getElementById("work-series").value.trim(),
            number: Number(document.getElementById("work-series-number").value) || 0,
            total: Number(document.getElementById("work-series-total").value) || 0,
          }
        : {},
      // Pas de note pour une nouvelle œuvre « À découvrir » ; une note existante est conservée.
      rating:
        !document.getElementById("work-id").value && document.getElementById("work-status").value === "a_voir"
          ? 0
          : Number(document.getElementById("work-rating").value) || 0,
      status: document.getElementById("work-status").value,
      finishedAt: document.getElementById("work-status").value === "termine" ? document.getElementById("work-finished").value : undefined,
      progress: Number(document.getElementById("work-progress").value) || 0,
      total: Number(document.getElementById("work-total").value) || 0,
      tmdbId: Number(document.getElementById("work-tmdb-id").value) || null,
      tmdbUrl: document.getElementById("work-tmdb-url").value || null,
      posterUrl: document.getElementById("work-poster-url").value || null,
      creators: {
        director: document.getElementById("creator-director").value.trim(),
        author: document.getElementById("creator-author").value.trim(),
        illustrator: comicBox.checked ? document.getElementById("creator-illustrator").value.trim() : "",
        colorist: comicBox.checked ? document.getElementById("creator-colorist").value.trim() : "",
      },
    };
    const before = state.allWorks.find((w) => w.id === payload.id);
    const previous = before?.status;
    const saved = await saveWork(payload);
    const thought = payload.status === "termine" ? document.getElementById("work-reflection").value.trim() : "";
    if (thought) {
      await fetchJson("/api/reflections", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ workId: saved.id, content: thought }),
      }).catch(() => notify("Œuvre enregistrée, mais pas la réflexion", true));
    }
    // Ouverte depuis un bilan, on y retourne ; sinon la liste suit l'œuvre dans son onglet.
    const fromYear = state.fromYear !== null;
    const editedId = fromYear ? null : state.returnToId;
    state.returnToId = null;
    if (!state.page) {
      state.universe = payload.universe;
      state.view = payload.status;
    }
    document.dispatchEvent(new CustomEvent("work-added", { detail: payload }));
    modalAdd.close();
    notify("Œuvre enregistrée dans D1");
    await loadWorks();
    if (payload.series.total) {
      await shareTotal(seriesKey({ universe: payload.universe, data_json: JSON.stringify(payload) }), payload.series.total);
      await loadWorks();
    }
    const started = payload.status === "en_cours" && previous !== "en_cours";
    const advanced = payload.status === "en_cours" && !started && hasAdvanced(payload, Number(before?.progress) || 0);
    const finished = payload.status === "termine" && previous !== "termine";
    // Un encouragement s'affiche sur la page : la fiche ne se rouvre pas devant.
    const edited = started || advanced || finished ? null : state.allWorks.find((w) => w.id === editedId);
    if (edited) openDetail(edited);
    resumeYear();
    if (started) cheerStart(payload);
    if (advanced) cheerProgress(payload, Number(before.progress) || 0);
    if (finished) {
      document.dispatchEvent(new CustomEvent("work-finished", { detail: { ...payload, id: saved.id } }));
    }
  } catch (err) {
    notify(err.message, true);
  }
});

document.getElementById("btn-delete-work").addEventListener("click", async () => {
  const work = state.allWorks.find((w) => w.id === document.getElementById("work-id").value);
  if (!work || !confirm(`Supprimer « ${work.title} » ?`)) return;
  try {
    await deleteWork(work.id);
    state.returnToId = null; // la fiche supprimée ne doit pas se rouvrir
    modalAdd.close();
    notify("Œuvre supprimée");
    await loadWorks();
    resumeYear();
    resumeSeries();
  } catch (err) {
    notify(err.message, true);
  }
});

document.getElementById("btn-cancel-edit").addEventListener("click", () => modalAdd.close());

// Annuler, ✕ ou Échap : on revient à la fiche sans rien changer.
modalAdd.addEventListener("close", () => {
  const work = state.allWorks.find((w) => w.id === state.returnToId);
  state.returnToId = null;
  if (work) openDetail(work);
});

// --- Helpers ---
// La date n'a de sens que pour une œuvre terminée ; aujourd'hui est proposé quand elle le devient.
function toggleFinishedField(propose) {
  const done = document.getElementById("work-status").value === "termine";
  const input = document.getElementById("work-finished");
  input.closest(".field").classList.toggle("hidden", !done);
  document.getElementById("work-reflection").closest(".field").classList.toggle("hidden", !done);
  if (done && propose && !input.value) input.value = new Intl.DateTimeFormat("fr-CA").format(new Date());
}
document.getElementById("work-status").addEventListener("change", () => toggleFinishedField(true));

function toggleRatingField() {
  const toDiscover = document.getElementById("work-status").value === "a_voir";
  document.getElementById("work-rating").closest(".field").classList.toggle("hidden", toDiscover);
}
document.getElementById("work-status").addEventListener("change", toggleRatingField);

function toggleSearchBlocks() {
  const isFilm = addUniverseSelect.value === "film";
  setIcon(document.getElementById("btn-open-search"), "search", `Rechercher un ${isFilm ? "film" : "livre"}`);
  for (const field of document.querySelectorAll("[data-only]")) {
    field.classList.toggle("hidden", field.dataset.only !== addUniverseSelect.value);
  }

  const label = (id, text) => {
    document.querySelector(`label[for="${id}"]`).textContent = text;
  };
  label("work-total", isFilm ? "Durée (minutes)" : "Nombre de pages");
  label("work-progress", isFilm ? "Minutes vues" : "Page actuelle");
  label("work-series", isFilm ? "Saga" : "Série");
  label("work-series-number", isFilm ? "Volet n°" : "Tome n°");
  label("work-series-total", isFilm ? "Nombre de volets" : "Nombre de tomes");
  label("work-cover", isFilm ? "Affiche (ta propre photo)" : "Couverture (ta propre photo)");
  document.getElementById("work-format").placeholder = isFilm ? "Ex : Blu-ray, 4K, streaming" : "Ex : Poche, Grand format";

  const editing = Boolean(document.getElementById("work-id").value);
  document.getElementById("btn-delete-work").classList.toggle("hidden", !editing);
  document.getElementById("modal-add-title").textContent =
    `${editing ? "Modifier le" : "Ajouter un"} ${isFilm ? "film" : "livre"}`;
}

export function openAddModal(data = {}) {
  document.getElementById("form-add-work").reset();
  document.getElementById("work-id").value = data.id || "";
  addUniverseSelect.value = data.universe || state.universe;
  toggleSearchBlocks();
  document.getElementById("work-title").value = data.title || "";
  document.getElementById("work-year").value = data.year || "";
  document.getElementById("work-format").value = data.format || "";
  document.getElementById("work-synopsis").value = data.synopsis || "";
  document.getElementById("work-genre").value = data.genre || "";
  document.getElementById("work-publisher").value = data.publisher || "";
  document.getElementById("work-isbn").value = data.isbn || "";
  document.getElementById("work-rating").value = String(data.rating || 0);
  document.getElementById("work-status").value = data.status || "en_cours";
  toggleRatingField();
  document.getElementById("work-finished").value = data.finishedAt || "";
  // Nouvel ajout directement « Terminé » : la date du jour est proposée, modifiable.
  toggleFinishedField(!data.id);
  document.getElementById("work-progress").value = data.progress ?? 0;
  document.getElementById("work-total").value = data.total ?? 0;
  document.getElementById("work-tmdb-id").value = data.tmdbId || "";
  document.getElementById("work-tmdb-url").value = data.tmdbUrl || "";
  document.getElementById("work-poster-url").value = data.posterUrl || "";
  showCover();
  document.getElementById("creator-director").value = data.creators?.director || "";
  document.getElementById("creator-author").value = data.creators?.author || "";
  document.getElementById("creator-illustrator").value = data.creators?.illustrator || "";
  document.getElementById("creator-colorist").value = data.creators?.colorist || "";
  detectComic();
  document.getElementById("work-series").value = data.series?.name || "";
  document.getElementById("work-series-number").value = data.series?.number || "";
  document.getElementById("work-series-total").value = data.series?.total || "";
  const names = state.allWorks.map((w) => parseMeta(w).series.name).filter(Boolean);
  document.getElementById("series-names").innerHTML = [...new Set(names)]
    .map((name) => `<option value="${escapeHtml(name)}"></option>`)
    .join("");
  document.getElementById("btn-use-cover").classList.add("hidden");
  modalAdd.showModal();
  // Volet manquant d'une série : la recherche part tout de suite, dans la même édition.
  if (data.findNext) openSearch({ run: true, sagaOf: data.sagaOf });
  else if (data.searchFirst) openSearch({ direct: true });
  // Œuvre déjà connue sans image (lue sur une photo, par exemple).
  else if (!data.id) findMissingCover();
}

document.getElementById("btn-open-add").addEventListener("click", () =>
  openAddModal({ universe: state.universe, status: STATUS_LABELS[state.view] ? state.view : "en_cours" })
);
addUniverseSelect.addEventListener("change", () => {
  toggleSearchBlocks();
  showComicFields();
});
