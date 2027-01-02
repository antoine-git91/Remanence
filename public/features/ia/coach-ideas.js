// Les propositions de la discussion, réunies : une ligne sous le fil, et une fenêtre qui les montre toutes.
// La ligne est celle du coach ; la fenêtre sert aussi au bouton IA (showList).
import { ideaActions } from "./coach-actions.js";
import { ideaCard, openable } from "./cards.js";
import { openPreview, verifySuggestion } from "./reco.js";
import { gone, remember } from "./added.js";
import { arrive, leave } from "../../ui/motion.js";
import { state } from "../../js/core/state.js";
import { normalize } from "../../js/core/utils.js";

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

function showCount() {
  const count = current.ideas.length;
  line.classList.toggle("hidden", !count);
  document.getElementById("coach-ideas-count").textContent = count;
  return count;
}

// Ajoutée depuis sa carte : elle quitte la fenêtre et la ligne.
async function added(idea, id, button) {
  remember(idea, id);
  arrive(id);
  const shownCard = button.closest(".pcard");
  if (shownCard) await leave(shownCard);
  current.ideas = current.ideas.filter((one) => key(one) !== key(idea));
  showCount();
  if (current.work && seen(current.work) > current.ideas.length) markSeen(current.work, current.ideas.length);
  if (!list.children.length) modal.close();
}

export function setIdeas(work, ideas) {
  // L'œuvre dont on parle n'est pas une proposition.
  current = { work, ideas: unique(ideas).filter((idea) => (!work || normalize(idea.title) !== normalize(work.title)) && !gone(idea)) };
  const count = showCount();
  line.dataset.tone = work?.universe || "";
  line.classList.toggle("coach-ideas--new", Boolean(work) && count > seen(work));
}

function card(idea, index, work) {
  const match = found.get(key(idea));
  const element = ideaCard(
    { ...idea, number: index + 1, posterUrl: match?.posterUrl || "", year: match?.year || "" },
    ideaActions({ ...idea, tmdbId: match?.tmdbId }, work, (id, button) => added(idea, id, button))
  );
  element.dataset.idea = key(idea);
  const creators = idea.universe === "film" ? { director: idea.creator } : { author: idea.creator };
  const seenWork = { year: "", ...match, universe: idea.universe, title: idea.title, creators: match?.creators || creators, reason: idea.reason };
  return openable(element, () => openPreview(idea.universe, seenWork, element));
}

// Dans la bulle, chaque titre cité devient un lien, à la couleur de son univers.
const escaped = (title) => title.replace(/[.*+?^${}()|[\]\\]/g, "\\$&").replace(/['’]/g, "['’]");
export function linkTitles(bubble) {
  const ideas = [...current.ideas].sort((a, b) => b.title.length - a.title.length);
  if (!ideas.length) return;
  const pattern = new RegExp(`(?<![\\p{L}\\p{N}])(${ideas.map((idea) => escaped(idea.title)).join("|")})(?![\\p{L}\\p{N}])`, "giu");
  const parts = bubble.textContent.split(pattern);
  bubble.replaceChildren(
    ...parts.map((part, i) => {
      if (!(i % 2)) return part;
      const idea = ideas.find((one) => new RegExp(`^${escaped(one.title)}$`, "iu").test(part));
      const link = Object.assign(document.createElement("span"), { className: "ref", textContent: part, tabIndex: 0 });
      link.dataset.tone = idea.universe;
      link.setAttribute("role", "button");
      link.addEventListener("click", () => open([idea]));
      link.addEventListener("keydown", (e) => e.key === "Enter" && open([idea]));
      return link;
    })
  );
}

// La fenêtre du bas, remplie de cartes déjà faites.
export function showList(title, cards, { tone = "", single = false } = {}) {
  modal.dataset.tone = tone;
  modal.toggleAttribute("data-single", single);
  modal.setAttribute("aria-label", title);
  document.getElementById("ideas-title").textContent = title;
  list.replaceChildren(...cards);
  if (!modal.open) modal.showModal();
}

// Sans argument : toutes les propositions ; sinon l'œuvre touchée dans la discussion.
function open(only) {
  const { work } = current;
  const ideas = only || current.ideas;
  if (!work || !ideas.length) return;
  if (!only) {
    markSeen(work, ideas.length);
    line.classList.remove("coach-ideas--new");
  }
  const title = only ? "Cité dans la discussion" : `Propositions du coach (${ideas.length})`;
  showList(title, ideas.map((idea, index) => card(idea, index, work)), { tone: only ? only[0].universe : work.universe, single: Boolean(only) });
  // La fenêtre s'ouvre tout de suite ; les couvertures arrivent ensuite, carte par carte.
  ideas.forEach(async (idea, index) => {
    if (found.has(key(idea))) return;
    const match = await verifySuggestion(idea, idea.universe, "").catch(() => null);
    if (!match) return;
    found.set(key(idea), match);
    // Sa carte a pu partir entre-temps : on la retrouve par son œuvre, pas par sa place.
    const shownCard = [...list.children].find((one) => one.dataset.idea === key(idea));
    if (current.work?.id === work.id && !shownCard?.style.pointerEvents) shownCard?.replaceWith(card(idea, index, work));
  });
}

line.addEventListener("click", () => open());

