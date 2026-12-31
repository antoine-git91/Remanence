// La fenêtre « IA » : demander librement des films et des livres. Rien n'est enregistré : tout s'efface avec l'appli.
import { setIcon } from "../icons.js";
import { fetchJson, saveWork } from "../api.js";
import { redact, shareable } from "../ai-notes.js";
import { loadWorks } from "../library.js";
import { state } from "../state.js";
import { notify } from "../ui.js";
import { normalize, parseMeta, statusLabel, replyText } from "../utils.js";
import { AI_HISTORY, aiInstruction, parseAnswer } from "./ai-rules.js";
import { ideaCard } from "./cards.js";
import { openDetail } from "./detail.js";
import { enrich } from "./enrich.js";
import { verifySuggestion } from "./reco.js";
import { trailerButton } from "./trailer.js";

const modal = document.getElementById("modal-chat-ai");
const thread = document.getElementById("ai-thread");
const form = document.getElementById("form-ai");
const input = document.getElementById("ai-input");
// Les échanges de la séance : { asked, reply, discuss, items, dropped }.
let turns = [];
let busy = false;

const button = (text, run, className = "btn msg__action") => {
  const element = Object.assign(document.createElement("button"), { type: "button", className, textContent: text });
  element.addEventListener("click", () => run(element));
  return element;
};

// Ouvre la fiche sur le coach, le message déjà écrit : il ne reste qu'à l'envoyer.
function discuss(work, text) {
  modal.close();
  openDetail(work, "coach");
  const field = document.getElementById("coach-input");
  field.value = text;
  field.dispatchEvent(new Event("input"));
}

const listed = (item) => state.allWorks.find((w) => w.universe === item.universe && normalize(w.title) === normalize(item.title));

async function add(item, element) {
  element.disabled = true;
  try {
    const creators = item.universe === "film" ? { director: item.creator } : { author: item.creator };
    const found = await enrich({ universe: item.universe, title: item.title, year: item.year, creators, tmdbId: item.tmdbId });
    const complete = found.tmdbId || found.tmdbUrl ? found : { ...found, posterUrl: item.posterUrl, total: item.total };
    await saveWork({ ...complete, status: "a_voir", progress: 0, total: complete.total || 0, why: item.reason, whyFrom: "Proposé par l'IA à ta demande." });
    await loadWorks();
    render();
  } catch (err) {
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
    : [button("+ À découvrir", (element) => add(item, element))];
  if (!work) actions[0].classList.add("btn--go");
  if (item.universe === "film") {
    const trailer = trailerButton({ universe: "film", title: item.title, year: item.year, tmdbId: item.tmdbId });
    trailer.classList.add("msg__action");
    actions.push(trailer);
  }
  return ideaCard({ ...item, number: index + 1 }, actions);
}

function bubble(className, text) {
  return Object.assign(document.createElement("div"), { className, textContent: text });
}

const logo = '<svg class="ai-logo" viewBox="0 0 24 24" aria-hidden="true"><use href="#i-sparkle"></use></svg>';

// Avant la première demande : le signe de l'IA et une question.
function hello() {
  const box = bubble("ai__hello", "");
  box.innerHTML = `${logo}<p>Que veux-tu découvrir ?</p>`;
  return box;
}

function signature() {
  const line = bubble("ai__from", "");
  line.innerHTML = `${logo}IA`;
  return line;
}

function render() {
  thread.replaceChildren();
  if (!turns.length) thread.append(hello());
  for (const turn of turns) {
    thread.append(bubble("msg msg--user", turn.asked));
    if (turn.reply === undefined) continue;
    if (turn.reply) thread.append(signature(), bubble("msg msg--model", turn.reply));
    // Un livre et son adaptation peuvent porter le même titre : un bouton pour chacun.
    const works = turn.discuss ? state.allWorks.filter((w) => normalize(w.title) === normalize(turn.discuss)) : [];
    if (works.length) {
      const row = bubble("msg__actions", "");
      for (const work of works) {
        const kind = work.universe === "film" ? "le film" : "le livre";
        row.append(button(`En parler sur sa fiche : ${work.title} (${kind})`, () => discuss(work, turn.asked)));
      }
      thread.append(row);
    }
    if (turn.items.length) {
      const list = Object.assign(document.createElement("ul"), { className: "pcards" });
      list.append(...turn.items.map((item, index) => card(item, index, turn.asked)));
      thread.append(list);
    }
    if (turn.dropped) thread.append(bubble("muted", `${turn.dropped} titre(s) introuvable(s) dans les catalogues : écarté(s).`));
  }
  if (busy) {
    const typing = bubble("msg msg--model msg--typing", "");
    typing.setAttribute("role", "status");
    typing.innerHTML = "Je cherche<i></i><i></i><i></i>";
    thread.append(typing);
  }
  // Avant de commencer : des débuts de phrase. Ensuite : de quoi affiner d'un toucher.
  for (const chip of modal.querySelectorAll("[data-example]")) chip.classList.toggle("hidden", turns.length > 0);
  for (const chip of modal.querySelectorAll("[data-refine]")) chip.classList.toggle("hidden", !turns.length);
  document.getElementById("btn-ai-clear").classList.toggle("hidden", !turns.length);
  for (const element of modal.querySelectorAll("#form-ai button, .chips .btn")) element.disabled = busy;
}

async function ask(text) {
  const every = await fetchJson("/api/reflections");
  const reflections = shareable(every);
  const profile = state.allWorks.slice(0, 150).map((w) => ({
    type: w.universe,
    titre: w.title,
    statut: statusLabel(w.status),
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
      systemInstruction: { parts: [{ text: aiInstruction(profile, state.allWorks.map((w) => w.title)) }] },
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
  return { reply: answer.reply, discuss: answer.discuss, items, dropped: checked.length - items.length };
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
  } catch (err) {
    notify(err.message, true);
    // Le message non traité revient dans la zone de saisie.
    turns = turns.filter((t) => t !== turn);
    input.value = input.value || text;
  }
  busy = false;
  render();
  // La question reste en haut, la réponse se lit dessous.
  const asked = thread.querySelectorAll(".msg--user").item(turns.length - 1);
  if (asked) thread.scrollTop += asked.getBoundingClientRect().top - thread.getBoundingClientRect().top - 8;
}

form.addEventListener("submit", (e) => {
  e.preventDefault();
  const text = input.value.trim();
  if (!text || busy) return;
  input.value = "";
  send(text);
});

input.addEventListener("keydown", (e) => {
  if (e.key !== "Enter" || e.shiftKey || e.isComposing || !matchMedia("(pointer: fine)").matches) return;
  e.preventDefault();
  form.requestSubmit();
});

document.getElementById("btn-ai").addEventListener("click", () => modal.showModal());
for (const chip of modal.querySelectorAll("[data-refine]")) chip.addEventListener("click", () => send(chip.dataset.refine));

// Un exemple se complète avant d'être envoyé.
for (const example of document.querySelectorAll("[data-example]")) {
  example.addEventListener("click", () => {
    input.value = example.dataset.example;
    input.focus();
  });
}

document.getElementById("btn-ai-clear").addEventListener("click", () => {
  turns = [];
  render();
});

render();
