// Le questionnaire de démarrage : cinq étapes, puis des propositions. Et le bandeau qui l'annonce.
import "./quiz-window.js";
import { preferences, savePreference } from "./preferences.js";
import { GENRES, MAX_GENRES, broadOf, toggleGenre } from "./quiz-genres.js";
import { BLOCK, FIRST, quizIdeas, titleFeed } from "../ia/quiz-titles.js";
import { ideaRow, ideasOf, keepIdeas } from "../ia/reco.js";
import { enrich } from "../ajout/enrich.js";
import { loadWorks } from "../liste/library.js";
import { add } from "../../js/actions/works.js";
import { fetchJson } from "../../js/data/api.js";
import { state } from "../../js/core/state.js";
import { icon } from "../../js/core/icons.js";
import { cover } from "../../ui/cover.js";
import { lower } from "../../ui/sheet.js";
import { notify } from "../../ui/messages.js";
import { ask } from "../../ui/ask.js";
import { escapeHtml, normalize } from "../../js/core/utils.js";

const FINISHED = 5;
// Le nombre d'œuvres aimées qui donne de bonnes propositions.
const GOAL = 5;
const modal = document.getElementById("modal-quiz");
const banner = document.getElementById("start-banner");
const body = document.getElementById("quiz-body");
const actions = document.getElementById("quiz-actions");
const count = document.getElementById("quiz-count");
const heading = document.getElementById("quiz-title");
const sub = document.getElementById("quiz-sub");
const back = document.getElementById("quiz-back");

// Les trois à la fois : peu d'œuvres terminées, questionnaire pas fini, bandeau pas fermé.
export function renderBanner() {
  const few = state.allWorks.filter((w) => w.status === "termine").length < FINISHED;
  banner.classList.toggle("hidden", Boolean(state.page) || !few || preferences.quiz !== "non" || preferences.quiz_banner !== "oui");
  if (!banner.classList.contains("hidden")) bringAlive();
}

// Les icônes bougent une seule fois, à l'ouverture de l'appli, quand le bandeau se voit vraiment.
let alive = false;
async function bringAlive() {
  if (alive) return;
  alive = true;
  await window.remanenceSplash;
  while (document.querySelector("dialog[open]")) await new Promise((done) => setTimeout(done, 300));
  banner.classList.add("start--alive");
  // Fini, on retire la classe : revenir sur le bandeau ne relance rien.
  setTimeout(() => banner.classList.remove("start--alive"), 3400);
}

let run = 0;
// Change à chaque écran : ce qui charge encore pour un écran quitté n'y écrit plus.
let view = 0;
// Les couvertures déjà cherchées, gardées tant que les réponses qui les ont choisies ne changent pas.
let feed = null;
let answers;
// L'étape où l'on est : 1 à 5, puis « ideas » (préparation) et « done » (propositions affichées).
let step;

// Les réponses sont gardées sur ce téléphone, pour ce compte, jusqu'à la fin du questionnaire.
let store = "";
fetchJson("/api/me")
  .then((me) => (store = `quiz:${me.name || ""}`))
  .catch(() => {});

function keep() {
  if (!store || step === "done") return;
  try {
    localStorage.setItem(store, JSON.stringify({ step, answers }));
  } catch {
    // Sans stockage, elles durent le temps de la page.
  }
}
function forget() {
  try {
    localStorage.removeItem(store);
  } catch {
    // Rien à oublier.
  }
}
function saved() {
  try {
    const found = JSON.parse(localStorage.getItem(store) || "null");
    return found?.answers && Array.isArray(found.answers.genres) && Array.isArray(found.answers.liked) ? found : null;
  } catch {
    return null;
  }
}
const remember = (where) => {
  step = where;
  keep();
};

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
  view += 1;
  // Pas de retour à la première étape, ni hors des étapes.
  back.classList.toggle("hidden", !(step > 1));
  count.textContent = step ? `${step} sur 5` : "";
  heading.innerHTML = title;
  sub.textContent = "";
  body.onscroll = null;
  modal.classList.toggle("quiz--ai", step === 3);
  body.replaceChildren(...content);
  body.scrollTop = 0;
  actions.replaceChildren(...buttons);
  actions.classList.toggle("hidden", !buttons.length);
  if (modal.open) heading.focus();
}

// On reprend là où l'on s'était arrêté.
export function openQuiz() {
  run += 1;
  const found = saved();
  answers = found?.answers || { type: "les deux", genres: [], text: "", liked: [] };
  const resume = { 2: askGenres, 3: askText, 4: askLiked, 5: answers.liked.length ? askAdd : askLiked, ideas: showIdeas };
  modal.style.cssText = "";
  modal.showModal();
  (resume[found?.step] || askType)();
}

function askType() {
  remember(1);
  const types = element("div", "quiz__types");
  const choice = (type, label, ...universes) => {
    const marks = universes.map((u) => `<i class="quiz__${u}">${icon(u === "film" ? "film" : "book")}</i>`).join("");
    const node = button(`<span class="quiz__icons">${marks}</span><span>${label}</span>`, () => {
      answers.type = type;
      askGenres();
    });
    node.dataset.type = type;
    return node;
  };
  types.append(choice("film", "Films", "film"), choice("livre", "Livres", "livre"), choice("les deux", "Les deux", "film", "livre"));
  const intro = element("p", "quiz__intro", "En 5 étapes : tes genres, quelques mots, les œuvres que tu as aimées. À la fin, je te propose des idées rien que pour toi.");
  screen(1, "Plutôt films ou livres ?", [intro, types]);
}

// La phrase sous le titre : ce qu'il reste à choisir.
const counted = (n) =>
  n === 0 ? `Choisis jusqu'à ${MAX_GENRES} genres` : n < MAX_GENRES ? `Encore ${MAX_GENRES - n} genre${MAX_GENRES - n > 1 ? "s" : ""} au choix` : `${MAX_GENRES} choisis. Décoche pour changer.`;

// Passer sans genre : on le dit, et rester est la réponse mise en avant. Baisser la fenêtre, c'est rester.
async function skipGenres() {
  const skip = await ask({
    id: "modal-quiz-genres",
    title: "Sans genre ?",
    text: "Le but est de te connaître. Sans genre, les propositions seront moins précises.",
    choices: [{ value: "skip", label: "Passer quand même" }],
    cancel: "Choisir des genres",
    stay: true,
  });
  if (skip && modal.open) askText();
}

// Tous les genres d'un coup : le grand genre en titre, « Tout » pour la famille entière, puis les précis.
function askGenres() {
  remember(2);
  const chips = [];
  // Le dernier coché est repéré jusqu'au choix suivant.
  let last = "";
  const skip = button("Passer", skipGenres);
  const next = button("Continuer", askText, true);
  const chip = (name, label = name) => {
    const node = button(escapeHtml(label), () => {
      last = answers.genres.includes(name) ? "" : name;
      answers.genres = toggleGenre(answers.genres, name);
      keep();
      draw();
    });
    chips.push([name, node]);
    return node;
  };
  const families = GENRES.map((g) => {
    const family = element("div", "quiz__chips");
    const whole = chip(g.name, "Tout");
    whole.setAttribute("aria-label", `Tout : ${g.name}`);
    family.append(element("h3", "", g.name), whole, ...g.precise.map((p) => chip(p.name)));
    return family;
  });
  const draw = () => {
    const chosen = answers.genres;
    for (const [name, node] of chips) {
      node.setAttribute("aria-pressed", String(chosen.includes(name)));
      // Cinq au plus : un autre genre attend qu'on en retire un.
      node.disabled = !chosen.includes(name) && toggleGenre(chosen, name) === chosen;
      node.classList.toggle("quiz__last", name === last);
    }
    sub.textContent = counted(chosen.length);
    // Avec un choix, « Passer » l'effacerait : il disparaît.
    skip.classList.toggle("hidden", chosen.length > 0);
    next.disabled = !chosen.length;
  };
  screen(2, "Quels genres aimes-tu ?", families, [skip, next]);
  draw();
}

function askText() {
  remember(3);
  const field = element("textarea", "");
  Object.assign(field, { id: "quiz-text", maxLength: 500, placeholder: "Un thème, une ambiance, un titre adoré…", value: answers.text });
  field.setAttribute("aria-label", "Tes goûts, en quelques mots");
  const write = () => {
    answers.text = field.value.trim();
    keep();
  };
  field.addEventListener("input", write);
  const starts = element("div", "quiz__starts");
  for (const start of ["J'aime quand", "Un peu comme", "Surtout pas"]) {
    const node = button(`${start}…`, () => {
      const before = field.value.trimEnd();
      field.value = `${before}${before ? `${/[.!?]$/.test(before) ? "" : "."} ` : ""}${start} `;
      field.focus();
      write();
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
      saveTastes();
      askLiked();
    }),
    button("Continuer", () => {
      answers.text = field.value.trim();
      saveTastes();
      askLiked();
    }, true),
  ]);
}

// Après l'étape 3 : les genres et le texte vont avec le compte, pour « Me proposer ».
const saveTastes = () => savePreference("tastes", JSON.stringify({ genres: answers.genres, text: answers.text }));

const key = (item) => `${item.universe}:${item.title}`;
// La couverture, puis sa cartouche : le titre et le genre, sans rien poser sur l'image.
const picture = (item) =>
  cover(item.posterUrl || "", { universe: item.universe, cls: "quiz__cover", alt: item.title }) +
  `<span class="quiz__cart"><span class="quiz__name">${escapeHtml(item.title)}</span>` +
  `${item.tag ? `<span class="quiz__genre">${escapeHtml(item.tag)}</span>` : ""}</span>`;
const kind = (item) => `<span class="quiz__kind">${icon(item.universe === "film" ? "film" : "book")}</span>`;


async function askLiked() {
  remember(4);
  // Ceux déjà touchés avant une reprise restent en tête de la première page.
  const chosen = new Map(answers.liked.map((item) => [key(item), item]));
  const wanted = JSON.stringify([answers.type, answers.genres, answers.text]);
  if (feed?.wanted !== wanted) {
    const before = [...chosen.values()];
    feed = { wanted, before, page: [], last: null, pending: null, next: titleFeed(answers, [...state.allWorks, ...before].map((w) => w.title)) };
  }
  const mine = feed;
  const grid = element("div", "quiz__grid");
  const status = element("div", "");
  const go = button("Continuer", () => {
    answers.liked = [...chosen.values()];
    if (answers.liked.length) askAdd();
    else showIdeas();
  }, true);
  // L'objectif sous le titre : un repère, jamais une obligation.
  const label = () => {
    const n = chosen.size;
    go.textContent = n ? `Continuer (${n})` : "Continuer";
    sub.textContent = !n
      ? `Coche ceux que tu as aimés. ${GOAL}, c'est idéal.`
      : `${n} choisi${n > 1 ? "s" : ""}. ${n < GOAL ? `Encore ${GOAL - n} et c'est parfait.` : "C'est parfait !"}`;
  };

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
      answers.liked = [...chosen.values()];
      keep();
      mark();
      label();
    });
    mark();
    return node;
  }

  // Les couvertures s'enchaînent : les nouvelles s'ajoutent sous les autres, sans rien déplacer.
  function draw() {
    status.replaceChildren();
    sync();
    const { failed, done } = mine.last;
    if (failed.length) {
      const what = failed.length > 1 ? "les titres" : failed[0] === "film" ? "les films" : "les livres";
      status.append(note(`Je n'arrive pas à trouver ${what} pour le moment.`), button("Réessayer", load));
    } else if (done) {
      status.append(note("Je n'ai pas d'autre titre à te montrer."));
    } else {
      // Déjà tout en bas (grand écran, ou descendu pendant la recherche) : on continue.
      more();
    }
  }

  // Les titres reçus, puis les cartes vides de ceux qui manquent au bloc.
  // Les triangles restent dans la première carte vide : la prochaine à se remplir.
  function sync(live = false) {
    const shown = grid.querySelectorAll(".quiz__tile").length;
    for (const item of mine.page.slice(shown)) {
      const node = tile(item);
      if (live) node.classList.add("arrive");
      grid.insertBefore(node, grid.querySelector(".quiz__wait"));
    }
    const missing = mine.pending ? Math.max(0, BLOCK - mine.got) : 0;
    const empty = [...grid.querySelectorAll(".quiz__wait")];
    empty.slice(missing).forEach((node) => node.remove());
    for (let i = empty.length; i < missing; i++) grid.append(element("div", "quiz__wait", i ? "" : `<span class="import__spinner"></span>`));
    grid.setAttribute("aria-busy", String(missing > 0));
  }

  // Le bloc, en deux temps. Une panne ou la fin des titres l'arrête là.
  async function fetchBlock() {
    mine.got = 0;
    mine.page.push(...mine.before.splice(0));
    const add = (item) => {
      mine.page.push(item);
      mine.got++;
      mine.shown?.();
    };
    for (const size of [FIRST, BLOCK - FIRST]) {
      mine.last = await mine.next(size, add);
      if (mine.last.failed.length || mine.last.done) break;
    }
    mine.pending = null;
  }

  async function load() {
    const here = view;
    status.replaceChildren(element("p", "sr-only", "Je cherche des titres…"));
    mine.shown = () => {
      if (here === view) sync(true);
    };
    mine.pending ||= fetchBlock();
    sync();
    await mine.pending;
    if (here !== view) return;
    draw();
  }

  const more = () => {
    if (mine.pending || !mine.last || mine.last.done || mine.last.failed.length) return;
    if (body.scrollHeight - body.scrollTop - body.clientHeight < 240) load();
  };

  screen(4, "Lesquels as-tu aimés ?", [grid, status], [go]);
  body.onscroll = more;
  label();
  // Revenu sur l'étape, on retrouve tout ce qui a été montré.
  sync();
  if (mine.last && !mine.pending) draw();
  else load();
}

function askAdd() {
  remember(5);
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
        keep();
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
  const titles = new Set(state.allWorks.map((w) => normalize(w.title)));
  ideas.chosen ||= ideas.titles.some((t) => titles.has(t));
  const blocks = [element("p", "", ideas.words)];
  for (const universe of ideas.universes) {
    const list = element("ul", "pcards");
    list.append(...ideasOf(universe).map((item, i) => ideaRow(universe, item, i, drawIdeas)));
    if (ideas.universes.length > 1) blocks.push(element("h3", "", universe === "film" ? "Films" : "Livres"));
    blocks.push(list.children.length ? list : note("Rien d'autre ici."));
  }
  if (ideas.chosen) blocks.push(note("Les autres t'attendent dans « À découvrir », avec « Me proposer »."));
  const top = body.scrollTop;
  body.replaceChildren(...blocks);
  body.scrollTop = top;
  endButtons();
}

// Tant que rien n'est choisi, on dit ce que deviennent les propositions ; ensuite, « Terminer » suffit.
function endButtons() {
  const { universes, chosen } = ideas;
  const buttons = chosen
    ? [button("Terminer", () => modal.close(), true)]
    : [
        button("Aucune ne me tente", () => {
          for (const universe of universes) keepIdeas(universe, [], "");
          modal.close();
        }),
        button("Je verrai plus tard", () => modal.close(), true),
      ];
  actions.replaceChildren(...buttons);
  actions.classList.remove("hidden");
}

async function showIdeas() {
  remember("ideas");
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
  step = "done";
  feed = null;
  forget();
  savePreference("quiz", "oui");
  renderBanner();
  const answered = answers.genres.length || answers.text || answers.liked.length;
  ideas = {
    universes,
    titles: found.flat().map((item) => normalize(item.title)),
    chosen: false,
    words: answered ? "Top, je te connais un peu mieux. Voici des propositions qui peuvent te plaire." : "Super, on commence ! Voici quelques propositions.",
  };
  screen(0, "Pour toi", []);
  drawIdeas();
}

// Quitter en route se confirme ; une fois les propositions là, baisser la fenêtre les garde pour plus tard.
let asking = false;
async function askQuit(e) {
  if (step === "done") return;
  e.preventDefault();
  if (asking) return;
  asking = true;
  const first = step === 1;
  const quit = await ask({
    id: "modal-quiz-quit",
    title: first ? "Déjà fini ?" : "Tu t'arrêtes là ?",
    text: first
      ? "C'est un moyen rapide de commencer à remplir ta bibliothèque et d'avoir de meilleures propositions."
      : "Tes réponses sont conservées : tu reprendras où tu t'es arrêté.",
    choices: [{ value: "quit", label: "Quitter" }],
    cancel: "Rester",
    stay: true,
  });
  asking = false;
  if (quit) lower(modal);
}
back.addEventListener("click", () => ({ 2: askType, 3: askGenres, 4: askText, 5: askLiked })[step]?.());
// La petite flèche : il reste quelque chose en dessous.
const down = document.getElementById("quiz-down");
const band = down.parentElement;
// La flèche a sa bande, gardée tant que l'écran défile : rien n'est caché dessous, rien ne saute en bas de liste.
const below = () => {
  const long = body.scrollHeight - body.clientHeight - band.offsetHeight > 12;
  band.classList.toggle("quiz__down--on", long);
  down.classList.toggle("hidden", !long || body.scrollHeight - body.scrollTop - body.clientHeight < 12);
};
body.addEventListener("scroll", below, { passive: true });
body.addEventListener("load", below, true);
new ResizeObserver(below).observe(body);
new MutationObserver(below).observe(body, { childList: true, subtree: true });
down.addEventListener("click", () => {
  const still = matchMedia("(prefers-reduced-motion: reduce)").matches;
  body.scrollBy({ top: body.clientHeight * 0.8, behavior: still ? "auto" : "smooth" });
});

modal.addEventListener("sheet-dismiss", askQuit);
modal.addEventListener("cancel", askQuit);
modal.querySelector('.sheet__head button[value="cancel"]').addEventListener("click", askQuit);

// La fenêtre fermée, ce qui charge encore n'y écrit plus.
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
document.addEventListener("quiz-open", openQuiz);
document.getElementById("start-close").addEventListener("click", () => {
  savePreference("quiz_banner", "non");
  renderBanner();
});
// Pour essayer plusieurs fois (à supprimer ensuite) : jamais sur le vrai site, seulement sur les adresses de branche.
if (location.hostname.endsWith("-remanence-back.louchardantoine.workers.dev")) {
  const again = button("Refaire depuis le début (test)", () => {
    forget();
    feed = null;
    savePreference("quiz", "non");
    savePreference("quiz_banner", "oui");
    renderBanner();
    document.getElementById("modal-help").close();
    openQuiz();
  });
  again.id = "btn-quiz-again";
  document.getElementById("btn-quiz").after(again);
}
document.getElementById("btn-quiz").addEventListener("click", () => {
  document.getElementById("modal-help").close();
  openQuiz();
});
