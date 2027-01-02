// Le questionnaire de démarrage : cinq étapes, puis des propositions. Et le bandeau qui l'annonce.
import "./quiz-window.js";
import { preferences, savePreference } from "./preferences.js";
import { GENRES, MAX_GENRES, broadOf, toggleGenre } from "./quiz-genres.js";
import { PAGE, quizIdeas, titleFeed } from "../ia/quiz-titles.js";
import { ideaRow, ideasOf, keepIdeas } from "../ia/reco.js";
import { enrich } from "../ajout/enrich.js";
import { loadWorks } from "../liste/library.js";
import { add } from "../../js/actions/works.js";
import { fetchJson } from "../../js/data/api.js";
import { state } from "../../js/core/state.js";
import { icon } from "../../js/core/icons.js";
import { cover } from "../../ui/cover.js";
import { notify } from "../../ui/messages.js";
import { escapeHtml } from "../../js/core/utils.js";

const FINISHED = 5;
const modal = document.getElementById("modal-quiz");
const banner = document.getElementById("start-banner");
const body = document.getElementById("quiz-body");
const actions = document.getElementById("quiz-actions");
const count = document.getElementById("quiz-count");
const heading = document.getElementById("quiz-title");

// Les trois à la fois : peu d'œuvres terminées, questionnaire pas fini, bandeau pas fermé.
export function renderBanner() {
  const few = state.allWorks.filter((w) => w.status === "termine").length < FINISHED;
  banner.classList.toggle("hidden", Boolean(state.page) || !few || preferences.quiz !== "non" || preferences.quiz_banner !== "oui");
}

let run = 0;
let answers;

const button = (label, onClick, primary = false) => {
  const node = document.createElement("button");
  node.type = "button";
  node.className = primary ? "btn btn--primary" : "btn";
  node.innerHTML = label;
  node.addEventListener("click", onClick);
  return node;
};
const element = (tag, className, html = "") => Object.assign(document.createElement(tag), { className, innerHTML: html });
const note = (text) => element("p", "muted", escapeHtml(text));
const waiting = (text) =>
  element("div", "reco__loading", `<span class="import__spinner" aria-hidden="true"></span><span><strong>${text}</strong></span>`);

// Une étape : son numéro, sa question, son contenu et ses boutons, toujours à la même place.
function screen(step, title, content, buttons = []) {
  count.textContent = step ? `${step} sur 5` : "";
  heading.innerHTML = title;
  modal.classList.toggle("quiz--ai", step === 3);
  body.replaceChildren(...content);
  body.scrollTop = 0;
  actions.replaceChildren(...buttons);
  actions.classList.toggle("hidden", !buttons.length);
  if (modal.open) heading.focus();
}

export function openQuiz() {
  run += 1;
  answers = { type: "les deux", genres: [], text: "", liked: [] };
  askType();
  modal.showModal();
}

function askType() {
  const types = element("div", "quiz__types");
  const choice = (type, label, ...universes) => {
    const marks = universes.map((u) => `<i class="quiz__${u}">${icon(u === "film" ? "film" : "book")}</i>`).join("");
    const node = button(`${marks}<span>${label}</span>`, () => {
      answers.type = type;
      askGenres();
    });
    node.dataset.type = type;
    return node;
  };
  types.append(choice("film", "Films", "film"), choice("livre", "Livres", "livre"), choice("les deux", "Les deux", "film", "livre"));
  screen(1, "Plutôt films ou livres ?", [types], [button("Passer", askGenres)]);
}

function chip(name, chosen, onClick) {
  const node = button(escapeHtml(name), onClick);
  node.setAttribute("aria-pressed", String(chosen.includes(name)));
  // Trois au plus : un autre genre attend qu'on en retire un.
  node.disabled = !chosen.includes(name) && toggleGenre(chosen, name) === chosen;
  return node;
}

function askGenres() {
  const chips = element("div", "quiz__chips");
  const draw = () => {
    const chosen = answers.genres;
    const names = [...GENRES.map((g) => g.name), ...chosen.filter((n) => !GENRES.some((g) => g.name === n))];
    const more = button("+ Plus précis", askPrecise);
    more.classList.add("quiz__more");
    chips.replaceChildren(
      ...names.map((name) =>
        chip(name, chosen, () => {
          answers.genres = toggleGenre(answers.genres, name);
          draw();
        })
      ),
      more
    );
  };
  draw();
  screen(2, "Quels genres aimes-tu ?", [element("p", "", `${["Un", "Deux", "Trois"][MAX_GENRES - 1]} au plus.`), chips], [
    button("Passer", () => {
      answers.genres = [];
      askText();
    }),
    button("Continuer", askText, true),
  ]);
}

function askPrecise() {
  let chosen = answers.genres;
  let all = false;
  const holder = element("div", "quiz__groups");
  const draw = () => {
    const mine = GENRES.filter((g) => chosen.some((n) => broadOf(n) === g));
    const others = GENRES.filter((g) => !mine.includes(g));
    const group = (g) => {
      const chips = element("div", "quiz__chips");
      chips.append(
        ...g.precise.map((p) =>
          chip(p.name, chosen, () => {
            chosen = toggleGenre(chosen, p.name);
            draw();
          })
        )
      );
      return [element("h3", "", g.name), chips];
    };
    const shown = mine.length && !all ? mine : [...mine, ...others];
    holder.replaceChildren(...shown.flatMap(group));
    if (shown.length < GENRES.length) {
      const more = button("+ Voir les autres genres", () => {
        all = true;
        draw();
      });
      more.classList.add("quiz__more");
      const line = element("div", "quiz__chips");
      line.append(more);
      holder.append(line);
    }
  };
  draw();
  screen(0, "Plus précis", [element("p", "", "Un genre précis remplace son grand genre."), holder], [
    button("Retour", askGenres),
    button("Valider", () => {
      answers.genres = chosen;
      askGenres();
    }, true),
  ]);
}

function askText() {
  const field = element("textarea", "");
  Object.assign(field, { id: "quiz-text", maxLength: 500, placeholder: "Un thème, une ambiance, un titre adoré…", value: answers.text });
  field.setAttribute("aria-label", "Tes goûts, en quelques mots");
  const starts = element("div", "quiz__starts");
  for (const start of ["J'aime quand", "Un peu comme", "Surtout pas"]) {
    const node = button(`${start}…`, () => {
      const before = field.value.trimEnd();
      field.value = `${before}${before ? `${/[.!?]$/.test(before) ? "" : "."} ` : ""}${start} `;
      field.focus();
    });
    // Le toucher ne doit pas baisser le clavier.
    node.addEventListener("pointerdown", (e) => e.preventDefault());
    starts.append(node);
  }
  const content = [note("Un thème, une ambiance, ce que tu ne supportes pas. C'est facultatif."), field, starts, note("Envoyé à l'IA pour choisir des titres et te faire des propositions.")];
  if (!answers.genres.length) content.unshift(element("p", "", "Sans genre, mes idées seront un peu au hasard. Quelques mots ici m'aideraient beaucoup."));
  screen(3, `${icon("sparkle")}Dis-le à l'IA`, content, [
    button("Passer", () => {
      answers.text = "";
      askLiked();
    }),
    button("Continuer", () => {
      answers.text = field.value.trim();
      askLiked();
    }, true),
  ]);
}

const key = (item) => `${item.universe}:${item.title}`;
const picture = (item) =>
  item.posterUrl
    ? cover(item.posterUrl, { universe: item.universe, cls: "quiz__cover", alt: item.title })
    : `${cover("", { universe: item.universe, cls: "quiz__cover" })}<span class="quiz__name">${escapeHtml(item.title)}</span>`;
const kind = (item) => `<span class="quiz__kind">${icon(item.universe === "film" ? "film" : "book")}</span>`;

async function askLiked() {
  const mine = run;
  const next = titleFeed(answers, state.allWorks.map((w) => w.title));
  const chosen = new Map();
  const grid = element("div", "quiz__grid");
  const status = element("div", "");
  const others = button("En voir d'autres", () => load());
  const go = button("Continuer", () => {
    answers.liked = [...chosen.values()];
    if (answers.liked.length) askAdd();
    else showIdeas();
  }, true);
  const label = () => (go.textContent = chosen.size ? `Continuer (${chosen.size})` : "Continuer");

  function tile(item) {
    const node = element("button", "quiz__tile", `${picture(item)}${kind(item)}`);
    node.type = "button";
    node.setAttribute("aria-label", item.title);
    const mark = () => {
      const on = chosen.has(key(item));
      node.setAttribute("aria-pressed", String(on));
      node.querySelector(".quiz__liked")?.remove();
      if (on) node.insertAdjacentHTML("beforeend", `<span class="quiz__liked">J'ai aimé</span>`);
    };
    node.addEventListener("click", () => {
      if (!chosen.delete(key(item))) chosen.set(key(item), item);
      mark();
      label();
    });
    mark();
    return node;
  }

  async function load() {
    others.disabled = true;
    status.replaceChildren(waiting("Je cherche des titres…"));
    const shown = [...grid.children];
    if (!shown.length) status.scrollIntoView({ block: "nearest" });
    const { titles, failed, done } = await next();
    if (mine !== run) return;
    status.replaceChildren();
    if (titles.length) {
      grid.replaceChildren(...titles.slice(0, PAGE).map(tile));
      body.scrollTop = 0;
    }
    if (failed.length) {
      const what = failed.length > 1 ? "les titres" : failed[0] === "film" ? "les films" : "les livres";
      status.append(note(`Je n'arrive pas à trouver ${what} pour le moment.`), button("Réessayer", load));
    } else if (!titles.length) {
      status.append(note("Je n'ai pas d'autre titre à te montrer."));
    }
    others.disabled = done;
  }

  screen(4, "Lesquels as-tu aimés ?", [element("p", "", "Touche ceux que tu connais et que tu as aimés."), status, grid], [others, go]);
  load();
}

function askAdd() {
  const grid = element("div", "quiz__grid");
  grid.append(...answers.liked.map((item) => element("div", "quiz__tile", `${picture(item)}${kind(item)}`)));
  const no = button("Non, merci", showIdeas);
  const yes = button("Oui, les ajouter", addLiked, true);
  screen(5, "On les ajoute à ta liste ?", [element("p", "", "Ils iront dans « Terminés ». Tu pourras les noter plus tard."), grid, note("Dans les deux cas, je m'en sers pour mes propositions.")], [no, yes]);

  // Dans « Terminés », sans date ni note ; « J'ai aimé » reste avec l'œuvre.
  async function addLiked() {
    no.disabled = yes.disabled = true;
    const mine = run;
    try {
      for (const item of answers.liked) {
        if (item.added) continue;
        const choice =
          item.universe === "film"
            ? { id: item.tmdbId, posterUrl: item.posterUrl, year: item.year }
            : { posterUrl: item.posterUrl, sourceUrl: item.tmdbUrl, pages: item.total, year: item.year, genre: item.genre, author: item.creators.author };
        const found = await enrich(item, choice);
        await add(found, { liked: true, finishedAt: "" }, "termine");
        item.added = true;
      }
      await loadWorks();
      if (mine === run) showIdeas();
    } catch (err) {
      no.disabled = yes.disabled = false;
      notify(err.message, true);
    }
  }
}

const universesOf = () => (answers.type === "les deux" ? ["film", "livre"] : [answers.type]);
let ideas = null;

// Les propositions restées après un ajout ou « Pas intéressé ».
function drawIdeas() {
  if (!ideas) return;
  const blocks = [element("p", "", ideas.words)];
  for (const universe of ideas.universes) {
    const list = element("ul", "pcards");
    list.append(...ideasOf(universe).map((item, i) => ideaRow(universe, item, i, drawIdeas)));
    if (ideas.universes.length > 1) blocks.push(element("h3", "", universe === "film" ? "Films" : "Livres"));
    blocks.push(list.children.length ? list : note("Rien d'autre ici."));
  }
  blocks.push(note("Tu les retrouveras dans « À découvrir », avec « Me proposer »."));
  const top = body.scrollTop;
  body.replaceChildren(...blocks);
  body.scrollTop = top;
}

async function showIdeas() {
  const mine = run;
  ideas = null;
  screen(0, "Pour toi", [waiting("Je prépare tes propositions…")]);
  const universes = universesOf();
  let found;
  try {
    found = await Promise.all(universes.map((u) => quizIdeas(u, answers, answers.liked)));
    if (!found.some((items) => items.length)) throw new Error("Aucune proposition vérifiable cette fois.");
  } catch (err) {
    if (mine !== run) return;
    // Les réponses sont gardées : on peut réessayer.
    screen(0, "Pour toi", [element("p", "", "Je n'ai pas pu préparer tes propositions. Tes réponses sont gardées."), note(err.message)], [
      button("Fermer", () => modal.close()),
      button("Réessayer", showIdeas, true),
    ]);
    return;
  }
  // Fenêtre baissée entre-temps : le questionnaire n'est pas fait, le bandeau reste.
  if (mine !== run || !modal.open) return;
  universes.forEach((u, i) => keepIdeas(u, found[i], "D'après tes réponses au questionnaire."));
  savePreference("quiz", "oui");
  renderBanner();
  const answered = answers.genres.length || answers.text || answers.liked.length;
  ideas = { universes, words: answered ? "Top, je te connais un peu mieux. Voici des propositions qui peuvent te plaire." : "Super, on commence ! Voici quelques propositions." };
  screen(0, "Pour toi", [], [button("Terminer", () => modal.close(), true)]);
  drawIdeas();
}

// Baisser la fenêtre quitte le questionnaire : ce qui charge encore n'y écrit plus.
modal.addEventListener("close", () => {
  run += 1;
  ideas = null;
});
document.addEventListener("work-added", drawIdeas);

// Le clavier ouvert : la fenêtre tient dans ce qui reste visible.
function fit() {
  const view = window.visualViewport;
  const hidden = view ? Math.max(0, window.innerHeight - view.height - view.offsetTop) : 0;
  modal.style.cssText = modal.open && hidden > 100 ? `height:${view.height - 20}px;max-height:${view.height - 20}px;margin-bottom:${hidden}px` : "";
}
window.visualViewport?.addEventListener("resize", fit);

document.getElementById("start-go").addEventListener("click", openQuiz);
document.getElementById("start-close").addEventListener("click", () => {
  savePreference("quiz_banner", "non");
  renderBanner();
});
document.getElementById("btn-quiz").addEventListener("click", () => {
  document.getElementById("modal-help").close();
  openQuiz();
});
