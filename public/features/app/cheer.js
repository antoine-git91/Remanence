import { state } from "../../js/core/state.js";
import { parseMeta } from "../../js/core/utils.js";
import { preferences } from "./preferences.js";

// Encouragements animés, en haut de l'écran : au début d'une œuvre, aux caps franchis et à la fin.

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

// Le contexte de l'œuvre : saga, longueur. Accepte une fiche enregistrée ou les données qu'on vient de saisir.
function context(work) {
  const film = work.universe === "film";
  const series = (work.data_json ? parseMeta(work) : work).series || {};
  const total = Number(work.total) || 0;
  return {
    film,
    saga: series.name || "",
    number: Number(series.number) || 0,
    count: Number(series.total) || 0,
    total,
    long: total >= (film ? 150 : 500),
  };
}

// Deux tons. Aucun chiffre : ils décourageraient, ou répètent ce qu'on vient de saisir.
// Un film n'est pas un effort : pas de « ne lâche rien » devant un écran.
const WORDS = {
  sobre: {
    start: { livre: ["Bonne lecture", "Prends ton temps."], film: ["Bonne séance", "Profite bien."] },
    long: { livre: ["Un grand livre", "Il se savoure à ton rythme."], film: ["Un grand format", "Installe-toi bien."] },
    saga: { livre: ["Une saga t'attend", "Un beau voyage en perspective."], film: ["Une saga t'attend", "Un beau voyage en perspective."] },
    resume: { livre: ["Content de te revoir", "Ça reprend où tu veux."], film: ["Content de te revoir", "Ça reprend où tu veux."] },
    session: { livre: ["Belle session", "L'histoire t'a embarqué."] },
    quarter: { livre: ["Te voilà installé dans l'histoire", "Belle lancée."], film: ["Te voilà dedans", "Laisse-toi porter."] },
    half: { livre: ["La moitié du chemin", "Continue comme tu le sens."], film: ["Déjà la moitié", "Profite."] },
    near: { livre: ["La fin approche", "Savoure."], film: ["La fin approche", "Savoure."] },
    done: { livre: ["Tu es allé au bout", "Qu'est-ce qu'il t'en reste ?"], film: ["Une histoire de plus", "Qu'est-ce qu'il t'en reste ?"] },
    sagaDone: { livre: ["Toute la saga", "Ça, c'est un beau parcours."], film: ["Toute la saga", "Ça, c'est un beau parcours."] },
  },
  motivant: {
    start: { livre: ["Bonne lecture", "Fais-toi plaisir !"], film: ["Bonne séance", "Profite bien !"] },
    long: { livre: ["Un grand livre, chapeau", "Lance-toi !"], film: ["Un grand format", "Installe-toi et régale-toi !"] },
    saga: { livre: ["Une saga t'attend", "C'est parti !"], film: ["Une saga t'attend", "C'est parti !"] },
    resume: { livre: ["Content de te revoir", "Reprends à ton rythme, et continue !"], film: ["Content de te revoir", "Bonne reprise !"] },
    session: { livre: ["Quelle session", "Sur ta lancée !"] },
    quarter: { livre: ["Te voilà bien installé", "Continue !"], film: ["Tu es dedans", "Laisse-toi porter !"] },
    half: { livre: ["La moitié, bravo", "Ne lâche rien !"], film: ["Déjà la moitié", "Savoure !"] },
    near: { livre: ["Tu y es presque", "Encore un effort !"], film: ["La fin approche", "Profite jusqu'au bout !"] },
    done: { livre: ["Tu es allé au bout, bravo", "Au prochain !"], film: ["Encore une belle histoire", "Au prochain !"] },
    sagaDone: { livre: ["Toute la saga, quel exploit", "Chapeau !"], film: ["Toute la saga, quel exploit", "Chapeau !"] },
  },
};

// Le moment à saluer quand une œuvre est enregistrée « En cours », sinon rien.
// `before` : son état précédent (statut, avancée, date), absent pour une nouvelle œuvre.
function moment(work, before) {
  const c = context(work);
  if (before?.status !== "en_cours") return c.saga ? "saga" : c.long ? "long" : "start";
  const was = Number(before.progress) || 0;
  const now = Number(work.progress) || 0;
  if (now <= was) return "";
  // Dates de D1 en temps universel, sans le préciser.
  const last = Date.parse(`${String(before.updated_at).replace(" ", "T")}Z`);
  if (Date.now() - last > 14 * 86400000) return "resume";
  const crossed = (part) => c.total > 0 && was < c.total * part && now >= c.total * part;
  if (crossed(0.8) && now < c.total) return "near";
  if (crossed(0.5) && now < c.total) return "half";
  if (crossed(0.25) && now < c.total) return "quarter";
  return !c.film && now - was >= 100 ? "session" : "";
}

function sagaComplete(work) {
  const c = context(work);
  if (!c.saga || !c.count) return false;
  const done = new Set(
    state.allWorks
      .filter((w) => w.id !== work.id && w.universe === work.universe && w.status === "termine" && context(w).saga === c.saga)
      .map((w) => context(w).number)
  ).add(c.number);
  done.delete(0);
  return done.size >= c.count;
}

const universeOf = (work) => (work.universe === "film" ? "film" : "livre");
const wordsFor = (work, key) => WORDS[preferences.cheer]?.[key]?.[universeOf(work)];

let card = null;
let timer = 0;

function show(art, [title, text]) {
  clearTimeout(timer);
  card?.remove();
  card = document.createElement("div");
  card.className = "cheer";
  card.setAttribute("role", "status");
  card.popover = "manual";
  card.innerHTML = `${drawing(ART[art])}<p><strong></strong><span></span></p>`;
  card.querySelector("strong").textContent = title;
  card.querySelector("span").textContent = text;
  card.addEventListener("click", () => card.remove());
  document.body.appendChild(card);
  card.showPopover?.();
  timer = setTimeout(() => card.remove(), 4000);
}

// Renvoie de quoi afficher le mot d'encouragement, ou null s'il n'y a rien à dire.
export function cheerFor(work, before) {
  const words = work.status === "en_cours" && wordsFor(work, moment(work, before));
  return words ? () => show(universeOf(work), words) : null;
}

// Ce qui suit un enregistrement : le mot d'encouragement et, à la fin d'une œuvre, l'invitation du coach.
// Renvoie de quoi le lancer une fois la fenêtre fermée, ou null s'il n'y a rien.
export function followUp(work, before, finished) {
  const cheer = cheerFor(work, before);
  if (!cheer && !finished) return null;
  return () => {
    cheer?.();
    if (finished) document.dispatchEvent(new CustomEvent("work-finished", { detail: work }));
  };
}

// `written` : son impression est déjà là, on ne la lui redemande pas.
export function cheerFinished(work, written = false) {
  let words = wordsFor(work, sagaComplete(work) ? "sagaDone" : "done");
  if (words && written && !sagaComplete(work)) words = [words[0], "C'est noté."];
  if (words) show("done", words);
}
