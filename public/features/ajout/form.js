// Formulaire d'ajout et de modification, couverture et ISBN.
import { onMenu } from "../../ui/menu.js";
import { ask, confirmAction } from "../../ui/ask.js";
import { lower } from "../../ui/sheet.js";
import { setFinished } from "../../ui/finished-date.js";
import { icon, setIcon } from "../../js/core/icons.js";
import { fetchJson } from "../../js/data/api.js";
import { followUp } from "../app/cheer.js";
import { own, remove, removalWords, save } from "../../js/actions/works.js";
import { addUniverseSelect, modalAdd } from "../../js/core/dom.js";
import { openDetail, showDetailTab } from "../fiche/detail.js";
import { loadWorks } from "../liste/library.js";
import { openSearch, canReturn, reopenResults } from "./search.js";
import { resumeYear } from "../profil/yearly.js";
import { seriesKey, shareTotal, resumeSeries } from "../liste/series.js";
import { state } from "../../js/core/state.js";
import { notify } from "../../ui/messages.js";
import { STATUS_LABELS, escapeHtml, isComic, parseMeta, shrinkImage, statusLabel, toPayload } from "../../js/core/utils.js";
import { trailerButton } from "../fiche/trailer.js";
import { zoom } from "../../ui/zoom.js";
import { askBeforeAdding } from "../ia/ai.js";
import { draftAbout, showDraftAbout } from "../fiche/about.js";
import { clamp } from "../../ui/clamp.js";
import { addEdition, duplicateOf, withEdition } from "./match-rules.js";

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
// Fiche courte : le résultat choisi est résumé en haut. Venu d'un catalogue, il ne se modifie pas avant l'ajout ;
// sinon (photo, saisie à la main), ses champs restent sous « Plus de détails ».
const more = document.getElementById("work-more");
const identity = document.getElementById("work-identity");
const form = document.getElementById("form-add-work");
let found = false;
let touched = false; // une saisie de sa part, depuis le résultat choisi
let uncovered = false; // il a demandé à ajouter une image : les champs se montrent
const summary = document.getElementById("add-summary");
const measureSummary = clamp(summary.querySelector("p"), summary.querySelector("button"));
const totalField = document.getElementById("work-total").closest(".field");

// L'œuvre telle qu'elle serait ajoutée, pour l'IA.
function draft() {
  const value = (id) => document.getElementById(id).value.trim();
  const universe = addUniverseSelect.value;
  const creators = universe === "film" ? { director: value("creator-director") } : { author: value("creator-author") };
  const meta = { creators, year: value("work-year"), genre: value("work-genre"), synopsis: value("work-synopsis"), publisher: value("work-publisher") };
  if (value("work-series")) meta.series = { name: value("work-series"), number: Number(value("work-series-number")) || 0, total: Number(value("work-series-total")) || 0 };
  return { universe, title: value("work-title"), total: Number(value("work-total")) || 0, data_json: JSON.stringify(meta) };
}

function showExtras() {
  const value = (id) => document.getElementById(id).value.trim();
  const adding = !value("work-id");
  const locked = adding && found && Boolean(value("work-tmdb-url") || value("work-tmdb-id"));
  more.classList.toggle("hidden", locked && !uncovered);
  // Le nombre de pages ne se demande que s'il manque à une lecture en cours.
  const ask = locked && !uncovered && addUniverseSelect.value === "livre" && value("work-status") === "en_cours";
  if (ask && (!Number(value("work-total")) || totalField.previousElementSibling?.id === "progress-field")) document.getElementById("progress-field").after(totalField);
  else if (totalField.parentElement !== more) more.append(totalField);
  const text = adding && found ? value("work-synopsis") : "";
  summary.classList.toggle("hidden", !text);
  const p = summary.querySelector("p");
  if (p.textContent !== text) {
    summary.querySelector("strong").textContent = addUniverseSelect.value === "film" ? "Synopsis" : "Résumé";
    p.textContent = text;
    measureSummary();
  }
  const wanted = adding && found && value("work-status") === "a_voir" && Boolean(value("work-title"));
  document.getElementById("btn-add-about").classList.toggle("hidden", !wanted);
  document.getElementById("btn-add-coach").classList.toggle("hidden", !wanted);
}

// --- L'ajout d'une œuvre terminée, en deux temps : l'œuvre, puis la date, la note et l'impression ---
// Une œuvre de la liste qui passe de « À découvrir » à « Terminé » n'a que le second (`reading`).
let step = 1;
let reading = false;
let steppedAt = 0;
let proposed = ""; // la date proposée d'office : la garder n'est pas une saisie
const twoSteps = () => !document.getElementById("work-id").value && ratable();
const filled = () =>
  document.getElementById("work-rating").value !== "0" ||
  document.getElementById("work-finished").value !== proposed ||
  Boolean(document.getElementById("work-reflection").value.trim());

function showStep() {
  const adding = !document.getElementById("work-id").value;
  const film = addUniverseSelect.value === "film";
  const second = step === 2;
  if (adding || reading) form.dataset.step = step;
  else delete form.dataset.step;
  const title = second ? (film ? "Ton film" : "Ta lecture") : `${adding ? "Ajouter un" : "Modifier le"} ${film ? "film" : "livre"}`;
  for (const id of ["modal-add-title", "edit-head"]) document.getElementById(id).textContent = title;
  document.getElementById("btn-add-back").setAttribute("aria-label", second ? "Retour à l'œuvre" : "Retour à la recherche");
  form.querySelector('[type="submit"]').textContent = !adding ? "Valider" : twoSteps() && !second ? "Suivant" : "Ajouter";
  // L'image s'ajoute au premier temps, ou avec le crayon de la fiche.
  document.getElementById("add-preview-nocover").disabled = second;
  // Une fois quelque chose rempli, passer le ferait perdre.
  document.getElementById("btn-add-skip").classList.toggle("hidden", !second || filled());
}

function goStep(next) {
  step = next;
  steppedAt = Date.now();
  refreshSheet();
  body.scrollTop = 0;
}

document.getElementById("btn-add-about").addEventListener("click", () => {
  const work = draft();
  document.getElementById("draft-about-work").textContent = work.title;
  document.getElementById("modal-about").showModal();
  showDraftAbout(work, document.getElementById("draft-about"));
});
document.getElementById("btn-add-coach").addEventListener("click", () => {
  const work = draft();
  askBeforeAdding(work, draftAbout(work));
});

export function refreshSheet() {
  const value = (id) => document.getElementById(id).value.trim();
  const film = addUniverseSelect.value === "film";
  const total = Number(value("work-total"));
  // Au second temps, l'œuvre est toujours rappelée en haut, même saisie à la main.
  const shown = found || step === 2;
  document.getElementById("add-preview").classList.toggle("hidden", !shown);
  showAddTrailer(found && film);
  showExtras();
  showStep();
  if (!shown) return;
  const img = document.getElementById("add-preview-img");
  document.getElementById("add-preview-nocover").classList.toggle("hidden", Boolean(value("work-poster-url")));
  img.classList.toggle("hidden", !value("work-poster-url"));
  if (value("work-poster-url")) img.src = value("work-poster-url");
  document.getElementById("add-preview-title").textContent = value("work-title");
  document.getElementById("add-preview-by").textContent = value(film ? "creator-director" : "creator-author");
  document.getElementById("add-preview-meta").textContent = [
    film ? value("work-year") : value("work-publisher"),
    total ? `${total} ${film ? "min" : "pages"}` : "",
  ].filter(Boolean).join(" · ");
}

// Le film trouvé : sa bande-annonce aide à savoir si c'est le bon.
let trailerFor = "";
function showAddTrailer(shown) {
  const box = document.getElementById("add-trailer");
  const id = shown ? document.getElementById("work-tmdb-id").value : "";
  if (id === trailerFor) return;
  trailerFor = id;
  box.replaceChildren();
  if (id) box.append(trailerButton({ universe: "film", title: document.getElementById("work-title").value, tmdbId: Number(id) }));
}

// Modifier : le formulaire monte dans sa propre fenêtre, par-dessus la fiche qui ne bouge pas.
const detail = document.getElementById("modal-detail");
const body = modalAdd.querySelector(".modal__body");
const editing = () => modalAdd.classList.contains("stacked");
// En ajout, les champs cachés ne comptent pas : une couverture trouvée toute seule n'est pas une saisie.
const values = () => {
  const skipped = editing() ? "[type=file]" : "[type=file], [type=hidden]";
  const fields = [...form.querySelectorAll("input, select, textarea")].filter((f) => !f.matches(skipped));
  return JSON.stringify(fields.map((f) => (f.type === "checkbox" ? f.checked : f.value)));
};
let initial = "";

function enterEdit(universe) {
  modalAdd.classList.add("stacked");
  body.classList.add("edit-body");
  body.dataset.tone = universe;
  modalAdd.showModal();
  body.scrollTop = 0;
  initial = values();
}

function endEdit() {
  modalAdd.classList.remove("stacked");
  body.classList.remove("edit-body");
}

// La fenêtre du dessus descend ; « now » la retire sans animation.
function leaveEdit(now = false) {
  if (!editing()) return;
  if (!now) return lower(modalAdd, endEdit);
  modalAdd.close();
  endEdit();
}

// Quitter sans valider : on ne demande confirmation que si quelque chose a été saisi.
async function giveUp() {
  const edit = editing();
  const leave = () => (edit ? leaveEdit() : lower(modalAdd));
  if (values() === initial) return leave();
  // Rien de saisi depuis le résultat choisi : on revient à la liste, sans question.
  if (!edit && !touched && canReturn()) return reopenResults(true);
  if (document.getElementById("modal-abandon")) return;
  const words = { id: "modal-abandon", danger: true, cancel: edit ? "Continuer à modifier" : "Continuer l'ajout" };
  if (await confirmAction(edit ? "Abandonner les modifications ?" : "Abandonner cet ajout ?", "Abandonner", words)) leave();
}

// ✕, Échap, retour du téléphone, fenêtre baissée ou touche à côté valent « Annuler ».
for (const type of ["cancel", "submit", "sheet-dismiss"]) {
  modalAdd.addEventListener(type, (e) => {
    if ((type === "submit" && e.target === form) || (!editing() && step === 1 && values() === initial)) return;
    e.preventDefault();
    // Échap ou retour du téléphone, au second temps : on revient à l'œuvre.
    if (type === "cancel" && step === 2 && !reading) return goStep(1);
    giveUp();
  });
}
// La recherche ouverte d'entrée se referme : la fiche vide la suit.
export const closeIfEmpty = () => values() === initial && modalAdd.close();

// Fermée malgré tout par le navigateur : elle redevient la fenêtre d'ajout.
modalAdd.addEventListener("close", () => !modalAdd.open && editing() && endEdit());

function closeForm() {
  if (!editing()) return modalAdd.close();
  leaveEdit(true);
  detail.close();
}

export function setFound(value) {
  found = value;
  touched = uncovered = false;
  step = reading ? 2 : 1;
  // Sans résultat à résumer, titre et auteur se saisissent en premier.
  if (found) more.querySelector("summary").after(identity);
  else document.getElementById("status-label").closest(".field").before(identity, document.getElementById("cover-note"));
  if (found) document.getElementById("btn-add-about").after(document.getElementById("cover-note"));
  refreshSheet();
}

document.getElementById("add-preview-img").addEventListener("click", (e) => zoom(e.target.src, "Image de l'œuvre"));

// Pas d'image trouvée : un toucher mène aux moyens d'en ajouter une.
document.getElementById("add-preview-nocover").addEventListener("click", () => {
  uncovered = more.open = true;
  showExtras();
  document.getElementById("work-cover").closest(".field").scrollIntoView({ block: "center" });
});

// Un champ refusé sous « Plus de détails » doit pouvoir se voir.
form.addEventListener("invalid", () => {
  more.classList.remove("hidden");
  more.open = true;
}, true);
form.addEventListener("input", () => {
  touched = true;
  showStep();
});

// Le statut et la note se choisissent d'un toucher ; les listes cachées gardent la valeur.
function syncPicks() {
  const status = document.getElementById("work-status").value;
  for (const b of form.querySelectorAll("[data-status-pick]")) b.setAttribute("aria-pressed", String(b.dataset.statusPick === status));
  const rating = Number(document.getElementById("work-rating").value);
  for (const b of form.querySelectorAll("[data-star]")) {
    b.classList.toggle("on", Number(b.dataset.star) <= rating);
    b.setAttribute("aria-pressed", String(Number(b.dataset.star) === rating));
  }
  // En ajout, la progression n'a de sens que pour une œuvre en cours.
  // Pour un film, on ne demande pas les minutes vues à l'ajout.
  const unneeded = addUniverseSelect.value === "film";
  const adding = !document.getElementById("work-id").value;
  document.getElementById("progress-field").classList.toggle("hidden", status !== "en_cours" || (adding && unneeded));
}
form.addEventListener("click", (e) => {
  const button = e.target.closest("[data-status-pick], [data-star]");
  if (!button) return;
  touched = true;
  const select = document.getElementById(button.dataset.star ? "work-rating" : "work-status");
  // Toucher à nouveau la note choisie l'efface.
  const value = button.dataset.statusPick || (select.value === button.dataset.star ? "0" : button.dataset.star);
  select.value = value;
  select.dispatchEvent(new Event("change", { bubbles: true }));
});
form.addEventListener("change", () => {
  syncPicks();
  refreshSheet();
});

export function showCover() {
  const src = document.getElementById("work-poster-url").value;
  const preview = document.getElementById("cover-preview");
  preview.classList.toggle("hidden", !src);
  // La mention « autre édition » ne vaut que pour l'image qu'elle accompagne.
  document.getElementById("cover-note").classList.add("hidden");
  if (src) preview.src = src;
  else preview.removeAttribute("src");
  const mini = document.getElementById("edit-cover-img");
  mini.classList.toggle("hidden", !src);
  if (src) mini.src = src;
  else mini.removeAttribute("src");
  refreshSheet();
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
  const note = document.getElementById("cover-note");
  note.innerHTML = '<span class="import__spinner" aria-hidden="true"></span> Je cherche la couverture…';
  note.classList.remove("hidden");
  const found = await fetchJson(`/api/books/cover?${new URLSearchParams(wanted)}`).catch(() => null);
  // La fiche a pu changer pendant la recherche.
  if (value("work-title") !== wanted.title) return;
  if (value("work-poster-url")) return note.classList.add("hidden");
  if (!found?.url) {
    note.textContent = "Aucune couverture trouvée : touche l'image pour ajouter la tienne.";
    return;
  }
  setCover(found.url);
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

const addThought = (workId, content) =>
  fetchJson("/api/reflections", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ workId, content }),
  }).catch(() => notify("Œuvre enregistrée, mais pas l'impression", true));

// Répond « update », « add », ou rien si on annule.
function askDuplicate(owned) {
  const by = parseMeta(owned).creators;
  const maker = by.author || by.director;
  return ask({
    id: "modal-duplicate",
    title: "Déjà dans ta liste",
    text:
      `« ${owned.title} »${maker ? ` de ${maker}` : ""} est déjà dans ta liste (${statusLabel(owned.status).toLowerCase()}). ` +
      "Mettre à jour remplace l'édition affichée ; ajouter garde les deux. Tes impressions, ta note et tes dates restent.",
    choices: [
      { value: "update", label: "Mettre à jour l'édition" },
      { value: "add", label: "Ajouter cette édition" },
    ],
  });
}

// « Passer » : terminée, sans note ni date. On n'invente pas qu'elle l'a été aujourd'hui.
let skipping = false;
document.getElementById("btn-add-skip").addEventListener("click", () => {
  skipping = true;
  form.requestSubmit();
});

document.getElementById("form-add-work").addEventListener("submit", async (e) => {
  e.preventDefault();
  if (twoSteps() && step === 1) return goStep(2);
  // Un double toucher sur le bouton d'avant ne doit pas enregistrer l'œuvre.
  if (step === 2 && Date.now() - steppedAt < 400) return (skipping = false);
  const submit = form.querySelector('[type="submit"]');
  if (submit.disabled) return;
  submit.disabled = true;
  try {
    const payload = {
      id: document.getElementById("work-id").value || undefined,
      universe: addUniverseSelect.value,
      title: document.getElementById("work-title").value.trim(),
      about: document.getElementById("work-id").value ? undefined : draftAbout(draft()),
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
      // Nouvelle œuvre : pas de note si le champ n'est pas proposé ; une note existante est conservée.
      rating: !document.getElementById("work-id").value && !ratable() ? 0 : Number(document.getElementById("work-rating").value) || 0,
      owned: document.getElementById("work-owned").checked,
      status: document.getElementById("work-status").value,
      finishedAt: !ratable() ? undefined : skipping ? "" : document.getElementById("work-finished").value,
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
    // Déjà dans la liste : on demande avant d'ajouter.
    const owned = !payload.id && duplicateOf(state.allWorks, payload);
    if (owned) {
      const answer = await askDuplicate(owned);
      if (!answer) return;
      // Seule l'édition change ; une impression écrite dans la fiche rejoint l'œuvre gardée.
      const thought = payload.status === "termine" ? document.getElementById("work-reflection").value.trim() : "";
      const next = answer === "add" ? addEdition(toPayload(owned), payload) : withEdition(toPayload(owned), payload);
      if (next) await save({ ...next, owned: next.owned || payload.owned }, owned);
      else if (payload.owned) await own([owned.id], true);
      if (thought) await addThought(owned.id, thought);
      modalAdd.close();
      notify(!next ? "Cette édition est déjà là" : answer === "add" ? "Édition ajoutée" : "Édition mise à jour");
      await loadWorks();
      return;
    }
    const before = state.allWorks.find((w) => w.id === payload.id);
    const { work: saved, finished } = await save(payload, before);
    const thought = payload.status === "termine" ? document.getElementById("work-reflection").value.trim() : "";
    if (thought) await addThought(saved.id, thought);
    // Ouverte depuis un bilan, on y retourne ; sinon la liste suit l'œuvre dans son onglet.
    const editedId = state.fromYear === null && editing() ? payload.id : null;
    if (!state.page) {
      state.universe = payload.universe;
      state.view = payload.status;
    }
    document.dispatchEvent(new CustomEvent("work-added", { detail: payload }));
    // En modification, la fenêtre reste : la fiche à jour remplace le formulaire une fois prête.
    if (!editing()) modalAdd.close();
    notify("Œuvre enregistrée dans D1");
    await loadWorks();
    if (payload.series.total) {
      await shareTotal(seriesKey({ universe: payload.universe, data_json: JSON.stringify(payload) }), payload.series.total);
      await loadWorks();
    }
    // Après « Passer », le bandeau de fin redemanderait la note : il ne s'affiche pas.
    const after = followUp(thought ? { ...saved, thought } : saved, before, finished && !skipping);
    const edited = after ? null : state.allWorks.find((w) => w.id === editedId);
    if (edited) {
      // La fiche se met à jour dessous avant qu'on la découvre.
      openDetail(edited);
      leaveEdit();
    } else if (editing()) closeForm();
    resumeYear();
    after?.();
  } catch (err) {
    notify(err.message, true);
  } finally {
    submit.disabled = skipping = false;
  }
});

document.getElementById("btn-delete-work").addEventListener("click", async () => {
  const work = state.allWorks.find((w) => w.id === document.getElementById("work-id").value);
  if (!work) return;
  const { title, text } = removalWords([work]);
  if (!(await confirmAction(title, "Supprimer", { text, danger: true }))) return;
  try {
    await remove(work);
    closeForm();
    notify("Œuvre supprimée");
    await loadWorks();
    resumeYear();
    resumeSeries();
  } catch (err) {
    notify(err.message, true);
  }
});

document.getElementById("btn-cancel-edit").addEventListener("click", giveUp);
document.getElementById("edit-search").addEventListener("click", () => document.getElementById("btn-open-search").click());

// --- Helpers ---
// La date n'a de sens que pour une œuvre terminée ; aujourd'hui est proposé quand elle le devient.
function toggleFinishedField(propose) {
  const done = document.getElementById("work-status").value === "termine";
  const input = document.getElementById("work-finished");
  input.closest(".field").classList.toggle("hidden", !done);
  // En modification, les impressions s'écrivent depuis la fiche.
  const editing = Boolean(document.getElementById("work-id").value);
  document.getElementById("work-reflection").closest(".field").classList.toggle("hidden", !done || (editing && !reading));
  // Aujourd'hui est proposé : le jour reste enregistré si on n'y touche pas.
  if (done && propose && !input.value) {
    proposed = new Intl.DateTimeFormat("fr-CA").format(new Date());
    setFinished(proposed);
  }
}
document.getElementById("work-status").addEventListener("change", () => toggleFinishedField(true));

// On ne note qu'une œuvre terminée ; une note déjà saisie est gardée, seulement masquée.
const ratable = () => document.getElementById("work-status").value === "termine";
function toggleRatingField() {
  document.getElementById("work-rating").closest(".field").classList.toggle("hidden", !ratable());
}
document.getElementById("work-status").addEventListener("change", toggleRatingField);

function toggleSearchBlocks() {
  const isFilm = addUniverseSelect.value === "film";
  setIcon(document.getElementById("btn-open-search"), "search", `Compléter en cherchant le ${isFilm ? "film" : "livre"}`);
  for (const field of document.querySelectorAll("[data-only]")) {
    field.classList.toggle("hidden", field.dataset.only !== addUniverseSelect.value);
  }

  const label = (id, text) => {
    document.querySelector(`label[for="${id}"]`).textContent = text;
  };
  label("work-synopsis", isFilm ? "Synopsis" : "Résumé");
  label("work-total", isFilm ? "Durée (minutes)" : "Nombre de pages");
  label("work-progress", isFilm ? "Minutes vues" : "Page actuelle");
  label("work-series", isFilm ? "Saga" : "Série");
  label("work-series-number", isFilm ? "Volet n°" : "Tome n°");
  label("work-series-total", isFilm ? "Nombre de volets" : "Nombre de tomes");
  label("work-cover", isFilm ? "Affiche (ta propre photo)" : "Couverture (ta propre photo)");
  document.getElementById("work-format").placeholder = isFilm ? "Ex : Blu-ray, 4K, streaming" : "Ex : Poche, Grand format";

  const editing = Boolean(document.getElementById("work-id").value);
  document.getElementById("btn-delete-work").classList.toggle("hidden", !editing);
  // Ajout : retour à la recherche et un seul bouton. Modification : dans la fiche.
  document.getElementById("btn-open-search").classList.add("hidden");
  modalAdd.dataset.tone = addUniverseSelect.value;
  document.getElementById("btn-add-back").classList.remove("hidden");
  document.getElementById("btn-cancel-edit").classList.toggle("hidden", !editing || reading);
  form.classList.toggle("is-editing", editing && !reading);
  more.open = false;
}

// « Ta lecture » pour une œuvre de la liste : souvent déjà vue ou lue, la date du jour serait fausse.
export const openReading = (data) => openAddModal({ ...data, status: "termine" }, true);

export function openAddModal(data = {}, onlyReading = false) {
  leaveEdit(true);
  reading = onlyReading;
  steppedAt = Date.now();
  proposed = "";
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
  document.getElementById("work-owned").checked = Boolean(data.owned);
  document.getElementById("work-status").value = data.status || "en_cours";
  toggleRatingField();
  // À l'ajout, la date d'abord : proposée d'office, elle doit se voir. En modification, la note reste devant.
  const [rating, date] = ["work-rating", "work-finished"].map((id) => document.getElementById(id).closest(".field"));
  if (data.id && !reading) date.before(rating);
  else rating.before(date);
  setFinished(data.finishedAt);
  // Nouvel ajout directement « Terminé » : la date du jour est proposée, modifiable.
  toggleFinishedField(!data.id || reading);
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
  setFound(!data.id && Boolean(data.title));
  syncPicks();
  if (data.id) return enterEdit(addUniverseSelect.value);
  modalAdd.showModal();
  initial = values();
  // Volet manquant d'une série : la recherche part tout de suite, dans la même édition.
  if (data.findNext) openSearch({ run: true, sagaOf: data.sagaOf });
  // Ajout vierge : la recherche d'abord, avec la photo et la saisie à la main à côté.
  else if (!data.id && !data.title) openSearch({ direct: true, adding: true });
  // Œuvre déjà connue sans image (lue sur une photo, par exemple).
  else if (!data.id) findMissingCover();
}

onMenu({ add: () => openAddModal({ universe: state.universe, status: STATUS_LABELS[state.view] ? state.view : "en_cours" }) });
document.getElementById("btn-add-back").addEventListener("click", () =>
  step === 2 ? goStep(1) : canReturn() ? reopenResults(!touched) : openSearch({ direct: true, adding: true })
);
addUniverseSelect.addEventListener("change", () => {
  toggleSearchBlocks();
  showComicFields();
});
