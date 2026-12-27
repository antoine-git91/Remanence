import { state } from "../state.js";
import { escapeHtml, parseMeta } from "../utils.js";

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
    unit: film ? "minutes" : "pages",
  };
}

function startWords(work) {
  const c = context(work);
  if (c.saga && c.number > 1) return ["Retour dans la saga", `${c.saga}, ${c.film ? "volet" : "tome"} ${c.number} : tu retrouves un univers que tu connais.`];
  if (c.saga) return ["Une saga commence", `${c.saga} : le premier pas d'une longue aventure.`];
  if (c.long) {
    return c.film
      ? ["Un grand format", `${c.total} minutes : installe-toi bien.`]
      : ["Un beau pavé !", `${c.total} pages : quelques-unes à la fois, et tu en viendras à bout.`];
  }
  return pick(
    c.film
      ? [["C'est parti !", "Installe-toi bien, et laisse-toi porter."], ["Bien choisi", "Une histoire de plus qui peut te surprendre."]]
      : [["C'est parti !", "Dix pages suffisent pour entrer dans l'histoire."], ["Bien joué, tu t'y mets", "Le plus dur est fait : ouvrir le livre."]]
  );
}

// La progression avance : un mot selon le cap franchi.
function progressWords(work, before) {
  const c = context(work);
  const now = Number(work.progress) || 0;
  const gained = `+${now - before} ${c.unit}`;
  if (c.total) {
    const left = c.total - now;
    const crossed = (part) => before < c.total * part && now >= c.total * part;
    if (left > 0 && now >= c.total * 0.8) return ["Dernière ligne droite", `${gained}. Plus que ${left} ${c.unit} !`];
    if (crossed(0.5)) return ["Tu as passé la moitié !", `${gained}. Le reste se rapproche.`];
    if (crossed(0.25)) return ["Te voilà bien lancé", `${gained}. Déjà un quart de fait.`];
  }
  if (c.long && !c.film) return ["Le pavé recule", `${gained}, ça compte sur un livre de cette taille.`];
  if (c.saga) return ["La saga avance", `${gained} dans ${c.saga}.`];
  return pick([["Tu avances !", `${gained}. Continue à ton rythme.`], ["Bien joué", `${gained} de plus.`]]);
}

// Ce qui rend cette fin particulière.
function finishWords(work) {
  const c = context(work);
  if (c.saga && c.count) {
    const done = new Set(
      state.allWorks
        .filter((w) => w.id !== work.id && w.universe === work.universe && w.status === "termine" && context(w).saga === c.saga)
        .map((w) => context(w).number)
    ).add(c.number);
    done.delete(0);
    if (done.size >= c.count) return ["Saga bouclée !", `Tu es allé au bout de ${c.saga}.`];
    return ["Un de plus dans la saga", `${c.saga} : ${done.size} sur ${c.count}.`];
  }
  if (c.saga) return ["Un de plus dans la saga", `${c.saga} continue avec toi.`];
  if (c.long) return c.film ? ["Grand format terminé !", `${c.total} minutes jusqu'au bout.`] : ["Quel pavé !", `${c.total} pages : tu peux être content de toi.`];
  return [pick(["Bravo !", "Tu l'as fait !", "Belle traversée !"]), c.film ? "Encore une histoire vécue jusqu'au bout." : "Tu es allé jusqu'à la dernière page."];
}

let card = null;
let timer = 0;

function show(work, [title, text]) {
  clearTimeout(timer);
  card?.remove();
  card = document.createElement("div");
  card.className = "cheer";
  card.setAttribute("role", "status");
  card.popover = "manual";
  card.innerHTML = `${drawing(ART[work.universe === "film" ? "film" : "livre"])}<p><strong></strong><span></span></p>`;
  card.querySelector("strong").textContent = title;
  card.querySelector("span").textContent = text;
  card.addEventListener("click", () => card.remove());
  // Dans la fenêtre ouverte s'il y en a une, pour rester devant et pouvoir être touché.
  (document.querySelector("dialog[open]") || document.body).appendChild(card);
  card.showPopover?.();
  timer = setTimeout(() => card.remove(), 3500);
}

export const cheerStart = (work) => show(work, startWords(work));

export function cheerProgress(work, before) {
  if ((Number(work.progress) || 0) > before) show(work, progressWords(work, before));
}

// `recent` : l'œuvre vient d'être terminée ; sinon on la range parmi les souvenirs.
export function finishedArt(work, recent) {
  const [title, text] = recent ? finishWords(work) : ["Au chaud dans ta bibliothèque", ""];
  return `${drawing(ART.done)}<p><strong>${escapeHtml(title)}</strong><span class="muted">${escapeHtml(text)}</span></p>`;
}
