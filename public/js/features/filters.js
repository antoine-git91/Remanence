// Filtres des onglets : un panneau, puis des étiquettes qu'on peut retirer. Chaque onglet garde les siens.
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

function fillForm() {
  const chosen = current();
  const names = [...new Set([...inView().flatMap(genres), chosen.genre].filter(Boolean))].sort((a, b) => a.localeCompare(b, "fr"));
  el("filter-genre").innerHTML =
    `<option value="">Tous les genres</option>` +
    names.map((g) => `<option value="${escapeHtml(g)}">${escapeHtml(g)}</option>`).join("");
  el("filter-text").value = chosen.text;
  el("filter-genre").value = chosen.genre;
  el("filter-rating").value = String(chosen.rating);
  // Une note ne se donne qu'à une œuvre terminée.
  el("filter-rating").closest(".field").classList.toggle("hidden", state.view !== "termine");
}

function setOpen(open) {
  if (open) fillForm();
  form.classList.toggle("hidden", !open);
  el("btn-filter").setAttribute("aria-expanded", String(open));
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
      if (!form.classList.contains("hidden")) fillForm();
      onChange();
    });
    el("filter-tags").appendChild(tag);
  }
}

el("btn-filter").addEventListener("click", () => setOpen(form.classList.contains("hidden")));

form.addEventListener("submit", (e) => {
  e.preventDefault();
  applied[`${state.universe}:${state.view}`] = {
    text: el("filter-text").value.trim(),
    genre: el("filter-genre").value,
    rating: Number(el("filter-rating").value),
  };
  setOpen(false);
  onChange();
});

el("filter-reset").addEventListener("click", () => {
  applied[`${state.universe}:${state.view}`] = empty();
  fillForm();
  onChange();
});
