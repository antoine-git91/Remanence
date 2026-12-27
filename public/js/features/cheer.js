import { state } from "../state.js";
import { parseMeta } from "../utils.js";

// Encouragements animés : au début d'une œuvre, et en tête de l'invitation quand elle est terminée.
const pick = (list) => list[Math.floor(Math.random() * list.length)];

// Dessins au trait : pathLength="1" permet à la feuille de style de les tracer.
const line = (d, extra = "") => `<path pathLength="1" d="${d}"${extra}/>`;
const spark = (x, y, n) => `<path class="cheer__spark cheer__spark--${n}" d="M${x} ${y - 4}v8M${x - 4} ${y}h8"/>`;
const drawing = (shapes) =>
  `<svg class="cheer__art" viewBox="0 0 64 56" aria-hidden="true">${shapes}${spark(8, 10, 1)}${spark(56, 8, 2)}${spark(58, 40, 3)}</svg>`;

const ART = {
  livre: line("M32 18C26 13 18 13 12 16v28c6-3 14-3 20 2V18") + line("M32 18c6-5 14-5 20-2v28c-6-3-14-3-20 2"),
  film: line("M12 24h40v22H12z") + `<g class="cheer__clap">${line("M12 24l-2-8 39-8 2 8zM20 14l5 7M32 12l5 7")}</g>`,
  done: line("M32 10a20 20 0 1 1-.1 0") + line("M22 31l7 7 14-15", ' class="cheer__tick"'),
};

const START = {
  livre: [
    ["C'est parti !", "Dix pages suffisent pour entrer dans l'histoire."],
    ["Bien joué, tu t'y mets", "Le plus dur est fait : ouvrir le livre."],
    ["Belle aventure en vue", "Un peu à la fois, et tu iras au bout."],
  ],
  film: [
    ["C'est parti !", "Installe-toi bien, et laisse-toi porter."],
    ["Bien choisi", "Une histoire de plus qui peut te surprendre."],
    ["Belle séance en vue", "Garde l'œil ouvert, tu auras des choses à dire."],
  ],
};

// Ce qui a été terminé cette année dans le même univers, l'œuvre du moment comprise.
function yearCount(work) {
  const year = String(new Date().getFullYear());
  const done = state.allWorks.filter(
    (w) => w.id !== work.id && w.universe === work.universe && w.status === "termine" && String(parseMeta(w).finishedAt || "").startsWith(year)
  ).length;
  const n = done + 1;
  const noun = work.universe === "film" ? "film" : "livre";
  return n === 1 ? `Ton premier ${noun} terminé cette année. Belle lancée !` : `${n}e ${noun} terminé cette année. Continue comme ça !`;
}

let card = null;
let timer = 0;

export function cheerStart(work) {
  const universe = work.universe === "film" ? "film" : "livre";
  const [title, text] = pick(START[universe]);
  clearTimeout(timer);
  card?.remove();
  card = document.createElement("div");
  card.className = "cheer";
  card.setAttribute("role", "status");
  card.popover = "manual";
  card.innerHTML = `${drawing(ART[universe])}<p><strong></strong><span></span></p>`;
  card.querySelector("strong").textContent = title;
  card.querySelector("span").textContent = text;
  card.addEventListener("click", () => card.remove());
  // Dans la fenêtre ouverte s'il y en a une, pour rester devant et pouvoir être touché.
  (document.querySelector("dialog[open]") || document.body).appendChild(card);
  card.showPopover?.();
  timer = setTimeout(() => card.remove(), 3500);
}

// `recent` : l'œuvre vient d'être terminée ; sinon on la range parmi les souvenirs.
export function finishedArt(work, recent) {
  const title = recent ? pick(["Bravo !", "Tu l'as fait !", "Belle traversée !"]) : "Au chaud dans ta bibliothèque";
  const count = recent ? `<span class="muted">${yearCount(work)}</span>` : "";
  return `${drawing(ART.done)}<p><strong>${title}</strong>${count}</p>`;
}
