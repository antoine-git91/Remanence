// Filtres des onglets : une fenêtre du bas, puis des étiquettes qu'on peut retirer. Chaque onglet garde les siens.
import { icon } from "../icons.js";
import { state } from "../state.js";
import { escapeHtml, normalize, parseMeta } from "../utils.js";

const empty = () => ({ text: "", genre: "", rating: 0 });
const applied = {};
const current = () => (applied[`${state.universe}:${state.view}`] ||= empty());
const inView = () => state.allWorks.filter((w) => w.universe === state.universe && w.status === state.view);
// En cours, la liste est courte : le filtre n'apparaît qu'à partir de six œuvres.
const MIN = { en_cours: 6, a_voir: 2, termine: 1 };

const el = (id) => document.getElementById(id);
const form = el("filter-panel");
const modal = el("modal-filters");
let onChange = () => {};
export const onFiltersChange = (callback) => (onChange = callback);

const genres = (work) => String(parseMeta(work).genre || "").split(/[,/]/).map((g) => g.trim()).filter(Boolean);

function matches(work, { text, genre, rating }) {
  const meta = parseMeta(work);
  const haystack = normalize([work.title, ...Object.values(meta.creators), meta.year, meta.publisher].join(" "));
  return (
    (!text || haystack.includes(normalize(text))) &&
    (!genre || genres(work).includes(genre)) &&
    (!rating || meta.rating >= rating)
  );
}

export function filterWorks(list) {
  return MIN[state.view] ? list.filter((w) => matches(w, current())) : list;
}

// Ce qui est réglé dans la fenêtre ; rien ne s'applique avant « Voir ».
let draft = empty();
// Une proposition vient d'être touchée : on ne la repropose pas.
let picked = "";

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
function suggestion(label, detail, query) {
  const line = button("filters__option", "", null, () => {
    el("filter-text").value = draft.text = picked = label;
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

// Les titres et les auteurs (ou réalisateurs) de l'onglet qui contiennent ce qui est tapé.
function suggest() {
  const query = draft.text === picked ? "" : normalize(draft.text);
  const { role, who } = names();
  const works = inView();
  const people = new Map();
  for (const work of works) {
    const name = String(parseMeta(work).creators[role] || "").trim();
    if (name) people.set(name, (people.get(name) || 0) + 1);
  }
  const found = (values) => (query ? values.filter((v) => normalize(v).includes(query)).slice(0, 4) : []);
  const groups = [
    ["Titres", found([...new Set(works.map((w) => w.title))]).map((t) => suggestion(t, "", query))],
    [`${who}s`, found([...people.keys()]).map((name) => suggestion(name, plural(people.get(name)), query))],
  ].filter(([, lines]) => lines.length);
  const box = el("filter-suggest");
  box.replaceChildren(...groups.flatMap(([title, lines]) => [Object.assign(document.createElement("p"), { textContent: title }), ...lines]));
  box.classList.toggle("hidden", !groups.length);
  el("filter-more").classList.toggle("hidden", groups.length > 0);
}

function fillForm() {
  const { one, who } = names();
  el("filters-title").textContent = `Filtrer les ${one}s`;
  el("filter-text").value = picked = draft.text;
  el("filter-text").placeholder = `Titre ou ${who.toLowerCase()}`;
  el("filter-text").setAttribute("aria-label", `Titre ou ${who.toLowerCase()}`);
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
    ["text", current.text && `« ${current.text} »`],
    ["genre", current.genre],
    ["rating", current.rating && `${"★".repeat(current.rating)}${current.rating < 5 ? " et plus" : ""}`],
  ].filter(([, label]) => label);
}

let shownFor = "";

export function renderFilters() {
  const active = MIN[state.view] ? tags(current()).length : 0;
  const visible = !state.page && Boolean(MIN[state.view]) && (inView().length >= MIN[state.view] || active > 0);
  el("filter-bar").classList.toggle("hidden", !visible);
  // Le panneau se referme quand on change d'onglet, pas quand la liste se recharge.
  const key = `${visible}:${state.universe}:${state.view}`;
  if (key !== shownFor) setOpen(false);
  shownFor = key;
  if (!visible) return;

  const chosen = current();
  el("filter-tags").innerHTML = "";
  for (const [name, label] of tags(chosen)) {
    const tag = document.createElement("button");
    tag.type = "button";
    tag.className = "tag";
    tag.textContent = label;
    tag.insertAdjacentHTML("beforeend", icon("close"));
    tag.setAttribute("aria-label", `Retirer le filtre ${label}`);
    tag.addEventListener("click", () => {
      chosen[name] = empty()[name];
      onChange();
    });
    el("filter-tags").appendChild(tag);
  }
}

el("btn-filter").addEventListener("click", () => setOpen(true));

el("filter-text").addEventListener("input", (e) => {
  draft.text = e.target.value.trim();
  suggest();
  count();
});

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
