// Filtres de l'onglet « Terminés » : un panneau, puis des étiquettes qu'on peut retirer.
import { icon } from "../icons.js";
import { state } from "../state.js";
import { escapeHtml, normalize, parseMeta } from "../utils.js";

const empty = () => ({ text: "", genre: "", rating: 0 });
const applied = { film: empty(), livre: empty() };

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
  return state.view === "termine" ? list.filter((w) => matches(w, applied[state.universe])) : list;
}

function fillForm() {
  const current = applied[state.universe];
  const done = state.allWorks.filter((w) => w.universe === state.universe && w.status === "termine");
  const names = [...new Set([...done.flatMap(genres), current.genre].filter(Boolean))].sort((a, b) => a.localeCompare(b, "fr"));
  el("filter-genre").innerHTML =
    `<option value="">Tous les genres</option>` +
    names.map((g) => `<option value="${escapeHtml(g)}">${escapeHtml(g)}</option>`).join("");
  el("filter-text").value = current.text;
  el("filter-genre").value = current.genre;
  el("filter-rating").value = String(current.rating);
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
  const visible = !state.page && state.view === "termine";
  el("filter-bar").classList.toggle("hidden", !visible);
  // Le panneau se referme quand on change d'onglet, pas quand la liste se recharge.
  const key = `${visible}:${state.universe}`;
  if (key !== shownFor) setOpen(false);
  shownFor = key;
  if (!visible) return;

  const current = applied[state.universe];
  el("filter-tags").innerHTML = "";
  for (const [name, label] of tags(current)) {
    const tag = document.createElement("button");
    tag.type = "button";
    tag.className = "tag";
    tag.textContent = label;
    tag.insertAdjacentHTML("beforeend", icon("close"));
    tag.setAttribute("aria-label", `Retirer le filtre ${label}`);
    tag.addEventListener("click", () => {
      current[name] = empty()[name];
      if (!form.classList.contains("hidden")) fillForm();
      onChange();
    });
    el("filter-tags").appendChild(tag);
  }
}

el("btn-filter").addEventListener("click", () => setOpen(form.classList.contains("hidden")));

form.addEventListener("submit", (e) => {
  e.preventDefault();
  applied[state.universe] = {
    text: el("filter-text").value.trim(),
    genre: el("filter-genre").value,
    rating: Number(el("filter-rating").value),
  };
  setOpen(false);
  onChange();
});

el("filter-reset").addEventListener("click", () => {
  applied[state.universe] = empty();
  fillForm();
  onChange();
});
