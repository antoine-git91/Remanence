// La fenêtre « IA » : demander librement des films et des livres. Rien n'est enregistré : tout s'efface avec l'appli.
import "./ai-window.js";
import { add } from "../../js/actions/works.js";
import { actionsRow, bubble, composer, hello, showFrom, signature, typing } from "../../ui/chat.js";
import { setIcon } from "../../js/core/icons.js";
import { fetchJson } from "../../js/data/api.js";
import { redact, shareable } from "./ai-notes.js";
import { loadWorks } from "../liste/library.js";
import { state } from "../../js/core/state.js";
import { notify } from "../../ui/messages.js";
import { normalize, parseMeta, seen, statusLabel, replyText } from "../../js/core/utils.js";
import { article } from "./about.js";
import { readCover } from "./ai-photo.js";
import { namedWorks } from "./ai-titles.js";
import { choosePhoto } from "../../ui/photo-choice.js";
import { onMenu } from "../../ui/menu.js";
import { AI_HISTORY, aiInstruction, parseAnswer } from "./ai-rules.js";
import { libraryList } from "./shared-rules.js";
import { ideaCard, openable } from "./cards.js";
import { aboutFor } from "../fiche/about.js";
import { showList } from "./coach-ideas.js";
import { gone, remember } from "./added.js";
import { arrive, keepOnly, leave } from "../../ui/motion.js";
import { openDetail } from "../fiche/detail.js";
import { enrich } from "../ajout/enrich.js";
import { openPreview, verifySuggestion } from "./reco.js";
import { trailerButton } from "../fiche/trailer.js";

const modal = document.getElementById("modal-chat-ai");
const thread = document.getElementById("ai-thread");
const input = document.getElementById("ai-input");
// Les échanges de la séance : { asked, reply, discuss, items, dropped }.
let turns = [];
let busy = false;
// Les ajouts en cours : un nouvel affichage ne leur rend pas un bouton actif.
const adding = new Set();
// L'œuvre qu'il envisage d'ajouter, quand la question vient de la fenêtre d'ajout.
let subject = null;

// Tout ce qu'on sait d'elle ; de l'article, le début seulement.
async function sheetOf({ work, about }) {
  const meta = parseMeta(work);
  const by = meta.creators.director || meta.creators.author || "";
  const page = await article(work, by);
  return {
    titre: work.title, type: work.universe, par: by, annee: meta.year, genre: meta.genre, editeur: meta.publisher,
    longueur: work.total ? `${work.total} ${work.universe === "film" ? "minutes" : "pages"}` : "",
    serie: meta.series.name, tome: meta.series.number || "", resume: meta.synopsis.slice(0, 1200),
    a_savoir: about ? [about.histoire, about.ton, about.contexte].filter(Boolean).join(" ") : "",
    article: page?.text.slice(0, 3000) || "",
  };
}

const button = (text, run, className = "btn msg__action") => {
  const element = Object.assign(document.createElement("button"), { type: "button", className, textContent: text });
  element.addEventListener("click", () => run(element));
  return element;
};

// Ouvre la fiche sur le coach, le message déjà écrit : il ne reste qu'à l'envoyer.
function discuss(work, text) {
  ideasModal.close();
  modal.close();
  openDetail(work, "coach");
  const field = document.getElementById("coach-input");
  field.value = text;
  field.dispatchEvent(new Event("input"));
}

const listed = (item) => state.allWorks.find((w) => w.universe === item.universe && normalize(w.title) === normalize(item.title));

async function addSuggestion(item, element) {
  element.disabled = true;
  adding.add(item);
  try {
    // Un livre photographié : on garde la fiche du catalogue telle quelle.
    let saved;
    if (item.catalog) saved = await add({ ...item.catalog, about: aboutFor(item.catalog) });
    else {
      const creators = item.universe === "film" ? { director: item.creator } : { author: item.creator };
      const found = await enrich({ universe: item.universe, title: item.title, year: item.year, creators, tmdbId: item.tmdbId });
      const complete = found.tmdbId || found.tmdbUrl ? found : { ...found, posterUrl: item.posterUrl, total: item.total };
      saved = await add(complete, { why: item.reason, whyFrom: "Proposé par l'IA à ta demande.", about: aboutFor(complete) });
    }
    arrive(saved.work.id);
    const added = Object.assign(document.createElement("span"), { className: "owned fade-in", textContent: "✓ Ajouté" });
    const shownCard = element.closest(".pcard");
    element.replaceWith(added);
    if (shownCard) await leave(shownCard);
    remember(item, saved.work.id);
    await loadWorks();
    adding.delete(item);
    render();
  } catch (err) {
    adding.delete(item);
    element.disabled = false;
    notify(err.message, true);
  }
}

function card(item, index, asked) {
  const work = listed(item);
  const actions = work
    ? [
        Object.assign(document.createElement("span"), { className: "owned", textContent: "✓ Dans ta liste" }),
        button("En parler", () => discuss(work, asked)),
      ]
    : [button("+ À découvrir", (element) => addSuggestion(item, element))];
  if (!work) {
    actions[0].classList.add("btn--go");
    actions[0].disabled = adding.has(item);
  }
  if (item.universe === "film") {
    const trailer = trailerButton({ universe: "film", title: item.title, year: item.year, tmdbId: item.tmdbId });
    trailer.classList.add("msg__action");
    actions.push(trailer);
  }
  if (work) actions[1].dataset.act = "talk";
  else actions[0].dataset.act = "add";
  const li = ideaCard({ ...item, number: index + 1 }, actions);
  const creators = item.universe === "film" ? { director: item.creator } : { author: item.creator };
  const seenWork = { ...item.catalog, universe: item.universe, title: item.title, creators: item.catalog?.creators || creators, year: item.year, posterUrl: item.posterUrl, tmdbId: item.tmdbId, reason: item.reason };
  return openable(li, () => openPreview(item.universe, seenWork, li));
}

// Une œuvre du catalogue devient celle dont on parle : sa fiche accompagne la suite de l'échange.
async function hold(found) {
  const detail = found.universe === "film" ? await enrich({ universe: "film", title: found.title, year: found.year, creators: {}, tmdbId: found.tmdbId }) : found.catalog;
  const creator = detail.creators?.director || detail.creators?.author || found.creator;
  const meta = { ...detail, creators: found.universe === "film" ? { director: creator } : { author: creator } };
  subject = { work: { universe: found.universe, title: found.title, total: detail.total || 0, data_json: JSON.stringify(meta) }, about: null };
  return creator;
}

// La réponse sur cette œuvre-là, sa carte en tête.
async function answerAbout(turn, found, creator) {
  Object.assign(turn, { reply: undefined, items: [], candidates: null, unsure: false, choose: null });
  Object.assign(turn, await ask(turn.asked));
  turn.items = [{ ...found, creator }, ...turn.items.filter((item) => normalize(item.title) !== normalize(found.title))];
}

// La couverture lue sur la photo : on demande si elle est pour lui.
async function about(turn, found) {
  const creator = await hold(found);
  turn.asked = question(found.title, [creator, found.year]);
  await answerAbout(turn, found, creator);
}

// Le titre qu'il a cité : plusieurs œuvres, on demande laquelle ; une que l'IA connaît mal, on la lui décrit.
async function checkNamed(turn, named, text) {
  if (named && listed(named)) return;
  const held = subject && { title: subject.work.title, year: parseMeta(subject.work).year };
  const found = await namedWorks(named, text, held).catch(() => []);
  if (found.length === 1) return answerAbout(turn, found[0], await hold(found[0]));
  if (!found.length) return;
  Object.assign(turn, {
    reply: `Plusieurs ${named.universe === "film" ? "films" : "livres"} s'appellent « ${named.title} ». Tu parles duquel ?`,
    items: [], dropped: [], discuss: "", candidates: found, unsure: true,
    choose: async (chosen) => answerAbout(turn, chosen, await hold(chosen)),
  });
}

// Un tour de conversation : l'attente, la réponse ou l'erreur, puis on remonte à la question.
async function run(turn, work) {
  busy = true;
  render();
  thread.scrollTop = thread.scrollHeight;
  try {
    await work();
  } catch (err) {
    notify(err.message, true);
    turns = turns.filter((t) => t !== turn);
  }
  busy = false;
  render();
  const asked = thread.querySelectorAll(".msg--user").item(turns.indexOf(turn));
  showFrom(thread, asked);
}

function sendPhoto(file) {
  if (busy) return;
  const turn = { asked: "J'ai photographié une couverture.", items: [] };
  turns.push(turn);
  subject = null;
  run(turn, async () => {
    const { image, title, sure, others } = await readCover(file);
    turn.photo = image;
    if (sure) return about(turn, sure);
    const reply = !title
      ? "Je n'arrive pas à lire le titre : reprends la photo bien à plat, de face."
      : others.length ? `J'ai lu « ${title} ». C'est lequel ?` : `J'ai lu « ${title} », mais je ne le trouve pas dans les catalogues.`;
    Object.assign(turn, { reply, candidates: others, unsure: true });
  });
}

const question = (title, by) => {
  const who = by.filter(Boolean).join(", ");
  return `Est-ce que « ${title} »${who ? ` (${who})` : ""} est pour moi ? Compare avec ce que j'ai aimé, sans rien me révéler.`;
};

function choice(turn, found, index) {
  const pick = button("C'est celui-ci", async (element) => {
    if (busy) return;
    busy = true;
    const chosen = element.closest(".pcard");
    await keepOnly(chosen);
    turn.candidates = [found];
    turn.chosen = true;
    run(turn, async () => {
      await (turn.choose ? turn.choose(found) : about(turn, found));
      // La réponse arrive : elle apparaît en fondu, la carte retenue s'éclaire.
      turn.fresh = true;
    });
  }, "btn msg__action btn--go");
  return ideaCard({ ...found, number: index + 1 }, turn.chosen ? [] : [pick]);
}

// Les œuvres de la discussion qui ne sont dans aucune liste, réunies : la discussion peut être longue.
function proposals() {
  const all = turns.flatMap((turn) => (turn.items || []).map((item) => ({ item, asked: turn.asked })));
  const unique = new Map(all.map((one) => [`${one.item.universe}:${normalize(one.item.title)}:${one.item.year || ""}`, one]));
  return [...unique.values()].filter((one) => !listed(one.item) && !gone(one.item));
}

// La fenêtre ouverte : ce qu'on y ajoute la quitte ; vide, elle se ferme.
let shown = [];
const ideasModal = document.getElementById("modal-ideas");
const fill = () => showList(`Propositions (${shown.length})`, shown.map((one, index) => card(one.item, index, one.asked)));

function render() {
  thread.replaceChildren();
  if (!turns.length) thread.append(hello("Que veux-tu découvrir ?"));
  for (const turn of turns) {
    const asked = bubble(true, turn.asked);
    if (turn.photo) asked.prepend(Object.assign(document.createElement("img"), { className: "msg__photo", src: turn.photo, alt: "Ta photo" }));
    thread.append(asked);
    if (turn.reply === undefined) continue;
    if (turn.reply) {
      const reply = bubble(false, turn.reply);
      if (turn.fresh) reply.classList.add("fade-in");
      thread.append(signature("IA"), reply);
    }
    // Un livre et son adaptation peuvent porter le même titre : un bouton pour chacun.
    const works = turn.discuss ? state.allWorks.filter((w) => normalize(w.title) === normalize(turn.discuss)) : [];
    if (works.length) {
      const buttons = works.map((work) => {
        const kind = work.universe === "film" ? "le film" : "le livre";
        return button(`En parler sur sa fiche : ${work.title} (${kind})`, () => discuss(work, turn.asked));
      });
      thread.append(actionsRow(buttons));
    }
    if (turn.candidates?.length) {
      const list = Object.assign(document.createElement("ul"), { className: "pcards" });
      list.append(...turn.candidates.map((found, index) => choice(turn, found, index)));
      thread.append(list);
    }
    const items = turn.items.filter((item) => !gone(item));
    if (items.length) {
      const list = Object.assign(document.createElement("ul"), { className: "pcards" });
      list.append(...items.map((item, index) => card(item, index, turn.asked)));
      if (turn.fresh) list.firstElementChild.classList.add("glow");
      thread.append(list);
    }
    // La lueur ne joue qu'une fois.
    if (!busy) turn.fresh = false;
    if (turn.dropped?.length) thread.append(Object.assign(document.createElement("div"), { className: "muted", textContent: `Introuvable dans les catalogues, donc écarté : ${turn.dropped.join(", ")}.` }));
  }
  if (busy) thread.append(typing("Je cherche"));
  const count = proposals().length;
  document.getElementById("ai-ideas").classList.toggle("hidden", !count);
  document.getElementById("ai-ideas-count").textContent = count;
  if (shown.length && ideasModal.open) {
    shown = shown.filter((one) => !gone(one.item));
    if (shown.length) fill();
    else ideasModal.close();
  }
  // Avant de commencer : des débuts de phrase. Ensuite : de quoi affiner d'un toucher.
  for (const chip of modal.querySelectorAll("[data-example]")) chip.classList.toggle("hidden", turns.length > 0);
  for (const chip of modal.querySelectorAll("[data-refine]")) chip.classList.toggle("hidden", !turns.length || Boolean(turns.at(-1).unsure) || Boolean(subject));
  for (const chip of modal.querySelectorAll("[data-about]")) chip.classList.toggle("hidden", !turns.length || Boolean(turns.at(-1).unsure) || !subject);
  document.getElementById("btn-ai-clear").classList.toggle("hidden", !turns.length);
  for (const element of modal.querySelectorAll("#form-ai button, .chips .btn")) element.disabled = busy;
}

async function ask(text) {
  const sheet = subject ? await sheetOf(subject) : null;
  const [every, dismissed] = await Promise.all([fetchJson("/api/reflections"), fetchJson("/api/dismissed").catch(() => [])]);
  const reflections = shareable(every);
  const profile = state.allWorks.slice(0, 150).map((w) => ({
    type: w.universe,
    titre: w.title,
    statut: statusLabel(w.status),
    déjà_finie: seen(w) || undefined,
    note: parseMeta(w).rating || undefined,
    impressions: reflections.filter((r) => r.work_id === w.id).slice(0, 3).map((r) => r.content.slice(0, 200)),
  }));
  const said = turns.slice(-AI_HISTORY).flatMap((turn) => {
    const asked = redact([{ content: turn.asked }], every)[0].content;
    if (turn.reply === undefined) return [{ role: "user", parts: [{ text: asked }] }];
    const titles = turn.items.map((item) => item.title);
    return [
      { role: "user", parts: [{ text: asked }] },
      { role: "model", parts: [{ text: JSON.stringify({ reply: turn.reply, ideas: titles }) }] },
    ];
  });
  const data = await fetchJson("/api/gemini", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      systemInstruction: { parts: [{ text: aiInstruction(profile, libraryList(state.allWorks), (Array.isArray(dismissed) ? dismissed : []).map((d) => d.title), sheet) }] },
      contents: said,
      generationConfig: { responseMimeType: "application/json" },
    }),
  });
  const answer = parseAnswer(replyText(data) || "");
  if (!answer) throw new Error("Réponse illisible de l'IA : réessaie");
  // Seul ce qui existe dans un catalogue (ou est déjà dans la liste) est montré.
  const checked = await Promise.all(
    answer.ideas.map(async (idea) => {
      const match = await verifySuggestion(idea, idea.universe, "").catch(() => null);
      if (match) return { ...idea, ...match, creator: idea.creator, reason: idea.reason };
      return listed(idea) ? idea : null;
    })
  );
  const items = checked.filter(Boolean);
  // Un titre écarté est nommé, avec son année : de quoi le chercher soi-même.
  const dropped = answer.ideas.filter((_, i) => !checked[i]).map((idea) => (idea.year ? `${idea.title} (${idea.year})` : idea.title));
  return { reply: answer.reply, discuss: answer.discuss, items, dropped, named: answer.named };
}

// Depuis la fenêtre d'ajout : « est-ce pour moi ? », sans rien enregistrer ni reproposer cette œuvre.
export function askBeforeAdding(work, about) {
  const { creators, year } = parseMeta(work);
  subject = { work, about };
  modal.showModal();
  const text = question(work.title, [creators.director || creators.author, year]);
  if (turns.at(-1)?.asked !== text) send(text);
  else render();
}

async function send(text) {
  if (busy) return;
  busy = true;
  const turn = { asked: text };
  turns.push(turn);
  render();
  thread.scrollTop = thread.scrollHeight;
  try {
    Object.assign(turn, await ask(text));
    // L'œuvre en question ne se repropose pas : elle s'ajoute depuis la fenêtre restée dessous.
    if (subject) turn.items = turn.items.filter((item) => normalize(item.title) !== normalize(subject.work.title));
    await checkNamed(turn, turn.named, text);
  } catch (err) {
    notify(err.message, true);
    // Le message non traité revient dans la zone de saisie.
    turns = turns.filter((t) => t !== turn);
    box.restore(text);
  }
  busy = false;
  render();
  // La question reste en haut, la réponse se lit dessous.
  const asked = thread.querySelectorAll(".msg--user").item(turns.length - 1);
  showFrom(thread, asked);
}

const box = composer(document.getElementById("form-ai"), send, () => !busy);

onMenu({
  ai() {
    subject = null;
    render();
    modal.showModal();
  },
});
for (const chip of modal.querySelectorAll("[data-refine], [data-about]")) chip.addEventListener("click", () => send(chip.dataset.refine || chip.dataset.about));

// Un exemple se complète avant d'être envoyé.
for (const example of document.querySelectorAll("[data-example]")) {
  example.addEventListener("click", () => {
    box.set(example.dataset.example);
    input.focus();
  });
}

document.getElementById("ai-ideas").addEventListener("click", () => {
  shown = proposals();
  fill();
});
ideasModal.addEventListener("close", () => (shown = []));

document.getElementById("btn-ai-photo").addEventListener("click", () => choosePhoto("Photographier une couverture", sendPhoto));

document.getElementById("btn-ai-clear").addEventListener("click", () => {
  turns = [];
  subject = null;
  render();
});

render();
