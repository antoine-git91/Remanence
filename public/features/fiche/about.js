// « Ce qu'il faut savoir » : le bloc de la fiche et l'écran qu'il ouvre. Écrit une fois, puis gardé avec l'œuvre.
import { icon } from "../../js/core/icons.js";
import { keepAbout } from "../../js/actions/works.js";
import { state } from "../../js/core/state.js";
import { escapeHtml, parseMeta } from "../../js/core/utils.js";
import { aboutKey, writeAbout } from "../ia/about.js";

const TITLES = { histoire: "De quoi ça parle", ton: "Le ton et le public", contexte: "Un peu de contexte", entrer: "Pour bien entrer dedans" };
const box = () => document.getElementById("about");
// Une seule rédaction à la fois par œuvre, même si l'écran est rouvert pendant l'attente.
const writing = new Map();

const kept = (work) => {
  const about = parseMeta(work).about;
  return about?.key === aboutKey(work) ? about : null;
};

function show(about) {
  const parts = Object.entries(TITLES)
    .filter(([name]) => about[name])
    .map(([name, title]) => `<div><strong>${title}</strong><p>${escapeHtml(about[name])}</p></div>`);
  const source = about.url?.startsWith("https://")
    ? ` d'après <a href="${escapeHtml(about.url)}" target="_blank" rel="noopener noreferrer">Wikipédia</a>`
    : "";
  box().innerHTML = `${parts.join("")}<p class="muted about__source">Écrit par l'IA${source} : elle peut se tromper.</p>`;
}

function failed(work, message) {
  box().innerHTML = `<p class="muted" role="alert">${escapeHtml(message)}</p><button type="button" class="btn">Réessayer</button>`;
  box().querySelector("button").addEventListener("click", () => fill(work));
}

async function fill(work) {
  const about = kept(work);
  if (about) return show(about);
  box().innerHTML = `<p class="muted searching" role="status"><span class="import__spinner" aria-hidden="true"></span>Je rassemble ce qu'il faut savoir…</p>`;
  const same = () => state.activeWork?.id === work.id;
  try {
    if (!writing.has(work.id)) {
      writing.set(
        work.id,
        writeAbout(work)
          .then((written) => keepAbout(work, written).then(() => written))
          .finally(() => writing.delete(work.id))
      );
    }
    const written = await writing.get(work.id);
    if (same()) show(written);
  } catch (err) {
    if (same()) failed(work, err.message);
  }
}

// `open` montre l'écran dans la fiche.
export function aboutBlock(work, open) {
  box().replaceChildren();
  const button = Object.assign(document.createElement("button"), { type: "button", id: "btn-about", className: "btn btn--ai about-card" });
  button.innerHTML = `${icon("sparkle")}<span>Ce qu’il faut savoir<small>Histoire, ton, contexte</small></span><span class="muted" aria-hidden="true">›</span>`;
  button.addEventListener("click", () => {
    open();
    fill(state.activeWork || work);
  });
  return button;
}
