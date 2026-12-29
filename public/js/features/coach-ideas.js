// Les propositions de la discussion, réunies : une ligne sous le fil, et une fenêtre qui les montre toutes.
import { ideaActions } from "./coach-actions.js";
import { ideaCard } from "./cards.js";
import { verifySuggestion } from "./reco.js";
import { state } from "../state.js";
import { normalize } from "../utils.js";

const modal = document.getElementById("modal-ideas");
const line = document.getElementById("coach-ideas");
const list = document.getElementById("ideas-list");
let current = { ideas: [], work: null };

// Couvertures déjà cherchées, pour ne pas redemander à chaque ouverture.
const found = new Map();
const key = (idea) => `${idea.universe}:${normalize(idea.title)}`;

// Une même œuvre citée deux fois n'apparaît qu'une fois, à sa première place.
const unique = (ideas) => [...new Map(ideas.map((idea) => [key(idea), idea])).values()];

// Ce que l'utilisateur a déjà ouvert, pour signaler les nouvelles.
const seenKey = (work) => `ideas-seen:${work.id}`;
function seen(work) {
  try {
    return Number(localStorage.getItem(seenKey(work))) || 0;
  } catch {
    return 0;
  }
}
function markSeen(work, count) {
  try {
    localStorage.setItem(seenKey(work), String(count));
  } catch {
    // Sans stockage, le point reste affiché.
  }
}

export function setIdeas(work, ideas) {
  current = { work, ideas: unique(ideas) };
  const count = current.ideas.length;
  line.classList.toggle("hidden", !count);
  line.dataset.tone = work?.universe || "";
  document.getElementById("coach-ideas-count").textContent = count;
  line.classList.toggle("coach-ideas--new", Boolean(work) && count > seen(work));
}

function card(idea, index, work) {
  const match = found.get(key(idea));
  return ideaCard(
    { ...idea, number: index + 1, posterUrl: match?.posterUrl || "", year: match?.year || "" },
    ideaActions({ ...idea, tmdbId: match?.tmdbId }, work)
  );
}

function open() {
  const { ideas, work } = current;
  if (!work || !ideas.length) return;
  markSeen(work, ideas.length);
  line.classList.remove("coach-ideas--new");
  modal.dataset.tone = work.universe;
  document.getElementById("ideas-count").textContent = ideas.length;
  list.replaceChildren(...ideas.map((idea, index) => card(idea, index, work)));
  modal.showModal();
  // La fenêtre s'ouvre tout de suite ; les couvertures arrivent ensuite, carte par carte.
  ideas.forEach(async (idea, index) => {
    if (found.has(key(idea))) return;
    const match = await verifySuggestion(idea, idea.universe, "").catch(() => null);
    if (!match) return;
    found.set(key(idea), match);
    if (current.work?.id === work.id) list.children[index]?.replaceWith(card(idea, index, work));
  });
}

line.addEventListener("click", open);
// Toucher à côté referme.
modal.addEventListener("click", (e) => {
  if (e.target === modal) modal.close();
});
