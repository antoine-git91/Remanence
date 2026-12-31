// Filtres des onglets : une fenêtre du bas, puis des étiquettes qu'on peut retirer. Chaque onglet garde les siens.
import { icon } from "../../js/core/icons.js";
import { state } from "../../js/core/state.js";
import { escapeHtml, normalize, parseMeta } from "../../js/core/utils.js";

const empty = () => ({ title: "", author: "", genre: "", rating: 0, sort: "", uncommented: false });
// Le réalisateur d'un film, l'auteur d'un livre.
const creator = (work) => String(parseMeta(work).creators[work.universe === "film" ? "director" : "author"] || "").trim();
const contains = (value, typed) => !typed || normalize(value).includes(normalize(typed));
const applied = {};
const current = () => (applied[`${state.universe}:${state.view}`] ||= empty());
const listed = () => state.allWorks.filter((w) => w.universe === state.universe && w.status === state.view);

// « Chez moi » ou « À avoir », pour ce qu'on a à découvrir. Le choix n'existe qu'une fois une œuvre cochée.
const chosenShelf = {};
export const shelved = () => state.view === "a_voir" && listed().some((w) => parseMeta(w).owned);
export const shelf = () => (shelved() ? chosenShelf[state.universe] || "" : "");
const onShelf = (work, name) => !name || parseMeta(work).owned === (name === "home");
const inView = () => listed().filter((w) => onShelf(w, shelf()));

function renderShelf(shown) {
  const seg = el("owned-seg");
  seg.classList.toggle("hidden", !shown);
  seg.dataset.tone = state.universe;
  if (!shown) return seg.replaceChildren();
  seg.replaceChildren(
    ...[["", "Tout"], ["home", "Chez moi"], ["wanted", "À avoir"]].map(([name, label]) => {
      const n = listed().filter((w) => onShelf(w, name) && matches(w, current())).length;
      const choice = button("", `${label} (${n})`, shelf() === name, () => {
        chosenShelf[state.universe] = name;
        onChange();
      });
      // Le même panier que sur les affiches.
      if (name === "wanted") choice.insertAdjacentHTML("afterbegin", icon("cart"));
      return choice;
    })
  );
}
// Les tris de chaque onglet ; le premier est celui par défaut.
const SORTS = {
  en_cours: ["added", "title"],
  a_voir: ["added", "title"],
  termine: ["finished", "added", "title", "rating"],
};
const SORT_NAMES = { added: "Date d'ajout", finished: "Date de fin", title: "Titre", rating: "Note" };
const addedOn = (work) => String(parseMeta(work).addedAt || work.updated_at || "");
const finishedOn = (work) => String(parseMeta(work).finishedAt || work.updated_at || "");
const newest = (read) => (a, b) => read(b).localeCompare(read(a));
const ORDERS = {
  added: newest(addedOn),
  finished: newest(finishedOn),
  title: (a, b) => a.title.localeCompare(b.title, "fr"),
  rating: (a, b) => parseMeta(b).rating - parseMeta(a).rating || newest(finishedOn)(a, b),
};
// Une impression s'écrit sur ce qu'on a commencé.
const commentable = () => state.view !== "a_voir";

const el = (id) => document.getElementById(id);
const form = el("filter-panel");
const modal = el("modal-filters");
let onChange = () => {};
export const onFiltersChange = (callback) => (onChange = callback);

const genres = (work) => String(parseMeta(work).genre || "").split(/[,/]/).map((g) => g.trim()).filter(Boolean);

function matches(work, { title, author, genre, rating, uncommented }) {
  if (uncommented && state.noted?.has(String(work.id))) return false;
  return contains(work.title, title) && contains(creator(work), author) && (!genre || genres(work).includes(genre)) && (!rating || parseMeta(work).rating >= rating);
}

export function filterWorks(list) {
  const sort = current().sort || SORTS[state.view][0];
  return list.filter((w) => onShelf(w, shelf()) && matches(w, current())).sort(ORDERS[sort]);
}

// Ce qui est réglé dans la fenêtre ; rien ne s'applique avant « Voir ».
let draft = empty();
// Le champ en cours de saisie : lui seul montre des propositions.
let typing = "";

const names = () => (state.universe === "film" ? { one: "film", role: "director", who: "Réalisateur" } : { one: "livre", role: "author", who: "Auteur" });
const plural = (n) => `${n} ${names().one}${n > 1 ? "s" : ""}`;

function button(className, text, pressed, onClick) {
  const node = document.createElement("button");
  node.type = "button";
  node.className = className;
  node.textContent = text;
  if (pressed !== null) node.setAttribute("aria-pressed", String(pressed));
  node.addEventListener("click", onClick);
  return node;
}

// Le bouton annonce le résultat avant de fermer.
function count() {
  const n = inView().filter((w) => matches(w, draft)).length;
  el("filter-apply").textContent = !n ? `Aucun ${names().one}` : n > 1 ? `Voir les ${plural(n)}` : `Voir le ${names().one}`;
  el("filter-apply").disabled = !n;
}

function fillChoices() {
  const chosen = draft.sort || SORTS[state.view][0];
  el("filter-sort").replaceChildren(
    ...SORTS[state.view].map((name, i) =>
      button("tag", SORT_NAMES[name], chosen === name, () => {
        draft.sort = i ? name : "";
        fillChoices();
      })
    )
  );
  el("filter-note-field").classList.toggle("hidden", !commentable());
  el("filter-uncommented").replaceChildren(
    button("tag", "À commenter", draft.uncommented, () => {
      draft.uncommented = !draft.uncommented;
      fillChoices();
    })
  );
  const list = [...new Set([...inView().flatMap(genres), draft.genre].filter(Boolean))].sort((a, b) => a.localeCompare(b, "fr"));
  el("filter-genre-field").classList.toggle("hidden", !list.length);
  el("filter-genre").replaceChildren(
    ...list.map((g) =>
      button("tag", g, draft.genre === g, () => {
        draft.genre = draft.genre === g ? "" : g;
        fillChoices();
      })
    )
  );
  // Une note ne se donne qu'à une œuvre terminée.
  el("filter-rating-field").classList.toggle("hidden", state.view !== "termine");
  el("filter-rating").replaceChildren(
    ...[1, 2, 3, 4, 5].map((n) => {
      const star = button("filters__star", n <= draft.rating ? "★" : "☆", draft.rating === n, () => {
        draft.rating = draft.rating === n ? 0 : n;
        fillChoices();
      });
      star.setAttribute("aria-label", `${n} étoile${n > 1 ? "s" : ""}${n < 5 ? " et plus" : ""}`);
      return star;
    })
  );
  count();
}

// La ligne proposée, avec les lettres tapées en gras.
function suggestion(field, label, detail, query) {
  const line = button("filters__option", "", null, () => {
    el(`filter-${field}`).value = draft[field] = label;
    typing = "";
    suggest();
    count();
  });
  const name = document.createElement("span");
  const at = normalize(label).indexOf(query);
  if (at < 0 || normalize(label).length !== label.length) name.textContent = label;
  else {
    const bold = document.createElement("b");
    bold.textContent = label.slice(at, at + query.length);
    name.append(label.slice(0, at), bold, label.slice(at + query.length));
  }
  line.append(name);
  if (detail) line.append(Object.assign(document.createElement("small"), { textContent: detail }));
  return line;
}

// Sous le champ en cours : les titres, ou les auteurs (réalisateurs), de l'onglet qui contiennent ce qui est tapé.
function suggest() {
  const found = new Map();
  for (const work of inView()) {
    const value = typing === "title" ? work.title : typing ? creator(work) : "";
    if (value && draft[typing] && contains(value, draft[typing])) found.set(value, (found.get(value) || 0) + 1);
  }
  const lines = [...found].slice(0, 4).map(([value, n]) => suggestion(typing, value, typing === "author" ? plural(n) : "", normalize(draft[typing])));
  for (const field of ["title", "author"]) {
    const box = el(`filter-${field}-suggest`);
    const own = field === typing ? lines : [];
    box.replaceChildren(...own);
    box.classList.toggle("hidden", !own.length);
  }
  el("filter-more").classList.toggle("hidden", lines.length > 0);
}

function fillForm() {
  const { one, who } = names();
  el("filters-title").textContent = "Trier et filtrer";
  el("filter-author-label").textContent = who;
  el("filter-title").value = draft.title;
  el("filter-author").value = draft.author;
  typing = "";
  suggest();
  fillChoices();
}

function setOpen(open) {
  if (open && !modal.open) {
    draft = { ...current() };
    modal.dataset.tone = state.universe;
    fillForm();
    modal.showModal();
  } else if (!open && modal.open) modal.close();
}

function tags(current) {
  return [
    ["sort", current.sort && `Tri : ${SORT_NAMES[current.sort]}`],
    ["uncommented", current.uncommented && "À commenter"],
    ["title", current.title && `« ${current.title} »`],
    ["author", current.author],
    ["genre", current.genre],
    ["rating", current.rating && `${"★".repeat(current.rating)}${current.rating < 5 ? " et plus" : ""}`],
  ].filter(([, label]) => label);
}

let shownFor = "";

export function renderFilters() {
  // La ligne est là sur chaque liste, même courte : la liste ne monte pas quand on change d'état.
  const visible = !state.page;
  const sorting = visible && shelved();
  el("filter-bar").classList.toggle("hidden", !visible);
  renderShelf(sorting);
  // Le panneau se referme quand on change d'onglet, pas quand la liste se recharge.
  const key = `${visible}:${state.universe}:${state.view}`;
  if (key !== shownFor) setOpen(false);
  shownFor = key;
  if (!visible) return;
  el("btn-filter").classList.toggle("filters__icon--idle", !listed().length);

  const chosen = current();
  el("filter-tags").innerHTML = "";
  for (const [name, label] of tags(chosen)) {
    const tag = document.createElement("button");
    tag.type = "button";
    tag.className = "tag";
    tag.dataset.filter = name;
    tag.textContent = label;
    tag.insertAdjacentHTML("beforeend", icon("close"));
    tag.setAttribute("aria-label", name === "sort" ? "Revenir au tri habituel" : `Retirer le filtre ${label}`);
    tag.addEventListener("click", () => {
      chosen[name] = empty()[name];
      onChange();
    });
    el("filter-tags").appendChild(tag);
  }
}

el("btn-filter").addEventListener("click", () => setOpen(true));

for (const field of ["title", "author"]) {
  el(`filter-${field}`).addEventListener("input", (e) => {
    draft[field] = e.target.value.trim();
    typing = field;
    suggest();
    count();
  });
}

form.addEventListener("submit", (e) => {
  e.preventDefault();
  applied[`${state.universe}:${state.view}`] = { ...draft };
  setOpen(false);
  onChange();
});

el("filter-reset").addEventListener("click", () => {
  draft = empty();
  fillForm();
});
