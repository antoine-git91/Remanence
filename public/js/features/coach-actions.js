// Ce qu'on peut faire depuis la discussion : garder sa pensée, ajouter une œuvre que le coach propose.
import { setIcon } from "../icons.js";
import { fetchJson, saveWork } from "../api.js";
import { enrich } from "./enrich.js";
import { loadReflections } from "./reflections.js";
import { loadWorks } from "../library.js";
import { state } from "../state.js";
import { notify } from "../ui.js";
import { normalize } from "../utils.js";

// Le coach signale une œuvre par une ligne [[PROPOSITION|film ou livre|Titre|Auteur]].
const MARKER = /\[\[PROPOSITION\|(film|livre)\|([^|\]]+)\|?([^\]]*)\]\]/gi;

// Tout ce qui ressemble à ce code, même mal écrit ou coupé.
const ANY = /\[\[\s*PROPOSITION\b([^\]\n]*)(?:\]\]?)?/gi;

// Le code ne s'affiche jamais. Seul sur sa ligne ou après la phrase, il disparaît ;
// glissé dans une phrase, il laisse le titre à sa place.
function readable(text) {
  return text.replace(ANY, (code, inside, at) => {
    const before = text.slice(0, at).split("\n").at(-1).replace(ANY, "").trim();
    const after = text.slice(at + code.length).split("\n")[0].replace(ANY, "").replace(PAUSE, "").trim();
    if (!after && (!before || /[.!?…]["»]?$/.test(before))) return "";
    const parts = inside.split("|").map((part) => part.trim()).filter(Boolean);
    const title = /^(film|livre)$/i.test(parts[0] || "") ? parts[1] : parts[0];
    return title ? `« ${title} »` : "";
  });
}

// Et [[PAUSE]] : le but de l'échange est atteint.
const PAUSE = /\[\[PAUSE\]\]/gi;

export function splitReply(text) {
  const ideas = [...text.matchAll(MARKER)].map((m) => ({ universe: m[1].toLowerCase(), title: m[2].trim(), creator: m[3].trim() }));
  return {
    text: readable(text).replace(PAUSE, "").trim(),
    ideas: ideas.slice(0, 2),
    pause: text.search(PAUSE) >= 0,
  };
}

function actionButton(name, label, run) {
  const button = setIcon(Object.assign(document.createElement("button"), { type: "button", className: "btn msg__action" }), name, label);
  button.addEventListener("click", async () => {
    button.disabled = true;
    try {
      setIcon(button, "check", await run());
    } catch (err) {
      button.disabled = false;
      notify(err.message, true);
    }
  });
  return button;
}

const owned = (idea) => state.allWorks.some((w) => w.universe === idea.universe && normalize(w.title) === normalize(idea.title));

// Rien n'est ajouté sans avoir été retrouvé dans un catalogue : un titre inventé ne passe pas.
async function addIdea(idea, from) {
  const creators = idea.universe === "film" ? { director: idea.creator } : { author: idea.creator };
  const found = await enrich({ universe: idea.universe, title: idea.title, year: "", creators });
  if (!found.tmdbId && !found.tmdbUrl) throw new Error(`« ${idea.title} » introuvable dans les catalogues : pas ajouté`);
  await saveWork({ ...found, status: "a_voir", progress: 0, total: found.total || 0, why: `Proposé par ton coach en parlant de « ${from} ».` });
  await loadWorks();
  return "Dans « À découvrir »";
}

export function ideaButtons(ideas, work) {
  return ideas.map((idea) => {
    const button = actionButton("plus", `À découvrir : ${idea.title}`, () => addIdea(idea, work.title));
    if (owned(idea)) Object.assign(button, { disabled: true, textContent: `${idea.title} : déjà dans ta liste` });
    return button;
  });
}

// Une demande toute faite (« Débattons… », raccourci, amorce courte) n'est pas une pensée à garder.
const worthKeeping = (text) =>
  text.length >= 40 &&
  !text.startsWith("Débattons") &&
  ![...document.querySelectorAll("[data-ask]")].some((button) => button.dataset.ask === text);

function saveButton(text, work, kept, label) {
  if (kept.has(text)) {
    const done = Object.assign(document.createElement("button"), { type: "button", className: "btn msg__action", disabled: true });
    return setIcon(done, "check", "Dans tes impressions");
  }
  return actionButton("chat", label, async () => {
    await fetchJson("/api/reflections", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ workId: work.id, content: text }),
    });
    await loadReflections(work.id);
    return "Dans tes impressions";
  });
}

export function keepButton(text, work, kept) {
  if (work.status === "a_voir" || !worthKeeping(text)) return null;
  return saveButton(text, work, kept, "Garder dans mes impressions");
}

// Le coach pense que l'échange a porté ses fruits : s'arrêter là ou continuer.
export function pauseButtons(onSynthesize) {
  const more = Object.assign(document.createElement("button"), { type: "button", className: "btn msg__action" });
  setIcon(more, "sparkle", "Continuer");
  more.addEventListener("click", () => {
    more.parentElement.remove();
    document.getElementById("coach-input").focus();
  });
  const sum = Object.assign(document.createElement("button"), { type: "button", className: "btn msg__action" });
  setIcon(sum, "chat", "Synthétiser");
  sum.addEventListener("click", onSynthesize);
  return [more, sum];
}
