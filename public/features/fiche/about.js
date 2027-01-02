// « Ce qu'il faut savoir » : le bloc de la fiche et l'écran qu'il ouvre. Écrit une fois, puis gardé avec l'œuvre.
import { icon } from "../../js/core/icons.js";
import { keepAbout } from "../../js/actions/works.js";
import { state } from "../../js/core/state.js";
import { escapeHtml, parseMeta } from "../../js/core/utils.js";
import { aboutKey, writeAbout } from "../ia/about.js";

const TITLES = { histoire: "De quoi ça parle", ton: "Le ton et le public", contexte: "Un peu de contexte", entrer: "Pour bien entrer dedans" };
const box = () => document.getElementById("about");
// Pour une œuvre pas encore ajoutée : ce qui a été écrit attend ici qu'on l'ajoute.
const drafts = new Map();
// Une seule rédaction à la fois par œuvre, même si l'écran est rouvert pendant l'attente.
const writing = new Map();

const kept = (work) => {
  const about = parseMeta(work).about;
  return about?.key === aboutKey(work) ? about : null;
};

function show(about, into) {
  const parts = Object.entries(TITLES)
    .filter(([name]) => about[name])
    .map(([name, title]) => `<div><strong>${title}</strong><p>${escapeHtml(about[name])}</p></div>`);
  const source = about.url?.startsWith("https://")
    ? ` d'après <a href="${escapeHtml(about.url)}" target="_blank" rel="noopener noreferrer">Wikipédia</a>`
    : "";
  into.innerHTML = `${parts.join("")}<p class="muted about__source">Écrit par l'IA${source} : elle peut se tromper.</p>`;
}

function failed(into, message, retry) {
  into.innerHTML = `<p class="muted" role="alert">${escapeHtml(message)}</p><button type="button" class="btn">Réessayer</button>`;
  into.querySelector("button").addEventListener("click", retry);
}

// Écrit (une fois), garde avec `keep`, puis affiche si `into` montre encore la même œuvre.
async function write(work, into, id, keep) {
  const mark = String(id);
  into.dataset.about = mark;
  into.innerHTML = `<p class="muted searching" role="status"><span class="import__spinner" aria-hidden="true"></span>Je rassemble ce qu'il faut savoir…</p>`;
  const same = () => into.dataset.about === mark;
  try {
    if (!writing.has(mark)) {
      writing.set(
        mark,
        writeAbout(work)
          .then(async (written) => {
            await keep(written);
            return written;
          })
          .finally(() => writing.delete(mark))
      );
    }
    const written = await writing.get(mark);
    if (same()) show(written, into);
  } catch (err) {
    if (same()) failed(into, err.message, () => write(work, into, id, keep));
  }
}

function fill(work) {
  const about = kept(work);
  box().dataset.about = String(work.id);
  if (about) return show(about, box());
  write(work, box(), work.id, (written) => keepAbout(work, written));
}

// Avant l'ajout : rien à enregistrer, le texte partira avec l'œuvre.
export const draftAbout = (work) => drafts.get(aboutKey(work));

export function showDraftAbout(work, into) {
  const about = draftAbout(work);
  into.dataset.about = aboutKey(work);
  if (about) return show(about, into);
  write(work, into, aboutKey(work), (written) => drafts.set(aboutKey(work), written));
}

// Le texte lu sur une proposition suit l'œuvre qu'on ajoute, même si le catalogue a précisé son auteur.
export function aboutFor(work) {
  const by = work.creators?.director || work.creators?.author || "";
  for (const [key, about] of drafts) {
    const [universe, title, creator] = key.split("|");
    if (universe === work.universe && title === work.title && (!creator || !by || creator === by)) {
      return { ...about, key: [universe, title, by].join("|") };
    }
  }
}

const card = () => {
  const button = Object.assign(document.createElement("button"), { type: "button", className: "btn btn--ai about-card" });
  button.innerHTML = `${icon("sparkle")}<span>Ce qu’il faut savoir<small>Histoire, ton, contexte</small></span><span class="muted" aria-hidden="true">›</span>`;
  return button;
};

// Sur une proposition : le bouton, puis le texte à sa place. Rien n'est demandé à l'IA avant le toucher.
// `complete` : la promesse de l'œuvre retrouvée dans les catalogues.
export function offerAbout(complete, into) {
  const mark = Symbol();
  into.offered = mark;
  delete into.dataset.about;
  const read = async () => {
    const { universe, title, creators, year, genre, synopsis } = await complete;
    if (into.offered === mark) showDraftAbout({ universe, title, data_json: JSON.stringify({ creators, year, genre, synopsis }) }, into);
  };
  const button = card();
  button.addEventListener("click", () => {
    button.disabled = true;
    read();
  });
  into.replaceChildren(button);
  // Déjà écrit pendant cette séance : on le montre tout de suite.
  complete.then((work) => into.offered === mark && aboutFor(work) && read());
}

// `open` montre l'écran dans la fiche.
export function aboutBlock(work, open) {
  box().replaceChildren();
  const button = card();
  button.id = "btn-about";
  button.addEventListener("click", () => {
    open();
    fill(state.activeWork || work);
  });
  return button;
}
