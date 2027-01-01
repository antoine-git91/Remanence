// Coach Gemini : un ami de lecture ou de cinéma, qui débat sans spoil.
import { confirmAction } from "../../ui/ask.js";
import { setIcon } from "../../js/core/icons.js";
import { hello, signature } from "../../ui/ai-sign.js";
import { fetchJson, readJsonSafe } from "../../js/data/api.js";
import { coachMessagesEl } from "../../js/core/dom.js";
import { keepButton, pauseButtons, splitReply } from "./coach-actions.js";
import { buildCoachInstruction, goalOf } from "./coach-prompt.js";
import { linkTitles, setIdeas } from "./coach-ideas.js";
import { lookUp, searchLabel, searchRequest, sourceLine, sourceNote, splitSource } from "./coach-search.js";
import { showSynthesis, SYNTHESIS_RULES } from "./coach-synthesis.js";
import { showDetailTab } from "../fiche/detail.js";
import { preferences } from "../app/preferences.js";
import { loadReflections } from "../fiche/reflections.js";
import { state } from "../../js/core/state.js";
import { redact, shareable } from "./ai-notes.js";
import { notify } from "../../ui/messages.js";
import { replyText } from "../../js/core/utils.js";

// --- Coach Gemini cadré ---
export async function loadCoach(workId) {
  coachMessagesEl.innerHTML = "";
  setIdeas(null, []);
  document.getElementById("btn-synthesize").classList.add("hidden");
  showShortcuts();
  try {
    const res = await fetch(`/api/coach?workId=${encodeURIComponent(workId)}`);
    const messages = await readJsonSafe(res);
    if (!res.ok || !Array.isArray(messages)) {
      throw new Error(messages?.error || "Erreur chargement coach");
    }
    if (state.activeWork?.id !== workId) return;
    // Ce qui est déjà noté, pour ne pas proposer de le garder deux fois.
    const notes = await fetchJson(`/api/reflections?workId=${encodeURIComponent(workId)}`).catch(() => []);
    if (state.activeWork?.id !== workId) return;
    const kept = new Set(notes.map((n) => n.content));
    coachMessagesEl.innerHTML = "";
    document.getElementById("btn-synthesize").classList.toggle("hidden", !messages.some((m) => m.role === "user"));
    const ideas = messages.filter((m) => m.role === "model").flatMap((m) => splitReply(m.content).ideas);
    setIdeas(state.activeWork, ideas);
    for (const [index, m] of messages.entries()) {
      appendCoachBubble(m.role, m.content, kept, index === messages.length - 1);
    }
    if (!messages.length) greet();
    retryButton(messages);
    showThinking(workId);
  } catch (err) {
    notify(err.message, true);
  }
}

// Chaque raccourci dit avec quels statuts il a un sens (data-while).
function showShortcuts() {
  for (const button of document.querySelectorAll("[data-while]")) {
    button.classList.toggle("hidden", !button.dataset.while.split(" ").includes(state.activeWork?.status));
  }
}

// Ce que le coach promet sur les spoils ; rien à promettre quand l'œuvre est terminée.
const NO_SPOIL = {
  a_voir: "J’évite les spoils : je ne te raconte pas la suite.",
  en_cours: "J’évite les spoils : je m’arrête là où tu en es.",
};

// Un fil vide : le coach demande de quelle œuvre on parle.
function greet() {
  const work = state.activeWork;
  if (work) coachMessagesEl.replaceChildren(hello(`On parle de « ${work.title} » ?`, NO_SPOIL[work.status]));
}

// Le statut vient de changer dans la fiche : les raccourcis et l'accueil le suivent.
export function followStatus() {
  showShortcuts();
  if (coachMessagesEl.querySelector(".ai__hello")) greet();
}

function appendCoachBubble(role, content, kept, last = false) {
  const mine = role === "user";
  const { text: said, source } = mine ? { text: content } : splitSource(content);
  const { text, pause } = mine ? { text: said } : splitReply(said);
  const div = document.createElement("div");
  div.className = `msg msg--${mine ? "user" : "model"}`;
  div.textContent = text;
  if (!mine) linkTitles(div);
  if (source) div.appendChild(sourceNote(source));
  coachMessagesEl.querySelector(".ai__hello")?.remove();
  if (!mine) coachMessagesEl.appendChild(signature("Coach"));
  coachMessagesEl.appendChild(div);
  const work = state.activeWork;
  const actions = !kept || !work
    ? []
    : mine
      ? [keepButton(content, work, kept)].filter(Boolean)
      : pause && last
        ? pauseButtons(synthesize)
        : [];
  if (actions.length) {
    const row = document.createElement("div");
    row.className = `msg__actions${mine ? " msg__actions--user" : ""}`;
    row.append(...actions);
    coachMessagesEl.appendChild(row);
  }
  coachMessagesEl.scrollTop = coachMessagesEl.scrollHeight;
}

const COACH_HISTORY_LIMIT = 20;
const pendingCoach = new Set();
// Ce que le coach est en train de consulter, par œuvre.
const searching = new Map();

// Tant que la réponse se prépare : trois points dans la discussion, envoi et raccourcis grisés.
function showThinking(workId) {
  if (state.activeWork?.id !== workId) return;
  const busy = pendingCoach.has(workId);
  for (const button of document.querySelectorAll("#form-coach button, #btn-synthesize, [data-ask]")) button.disabled = busy;
  coachMessagesEl.querySelector(".msg--typing")?.remove();
  if (!busy) return;
  const bubble = document.createElement("div");
  bubble.className = "msg msg--model msg--typing";
  bubble.setAttribute("role", "status");
  bubble.textContent = searching.get(workId) || "Je réfléchis";
  bubble.insertAdjacentHTML("beforeend", "<i></i><i></i><i></i>");
  coachMessagesEl.appendChild(bubble);
  coachMessagesEl.scrollTop = coachMessagesEl.scrollHeight;
}

// Gemini attend une conversation qui commence par l'utilisateur et alterne les rôles.
function buildCoachContents(history, text) {
  const messages = history
    .filter((m) => !(m.role === "model" && m.content.startsWith("Erreur : ")))
    .slice(-COACH_HISTORY_LIMIT)
    .map((m) => ({ ...m, content: splitSource(m.content).text }));
  messages.push({ role: "user", content: text });
  while (messages[0].role !== "user") messages.shift();

  const contents = [];
  for (const m of messages) {
    const role = m.role === "user" ? "user" : "model";
    const last = contents[contents.length - 1];
    if (last?.role === role) last.parts.push({ text: m.content });
    else contents.push({ role, parts: [{ text: m.content }] });
  }
  return contents;
}

function saveCoachMessage(workId, role, content) {
  return fetchJson("/api/coach", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ workId, role, content }),
  });
}

// Une réponse interrompue est redemandée une fois ; `reason` dit ce qui l'a arrêtée.
async function generate(body) {
  let text = "";
  let reason = "";
  for (let attempt = 0; attempt < 2; attempt++) {
    const data = await fetchJson("/api/gemini", { method: "POST", headers: { "Content-Type": "application/json" }, body });
    const found = replyText(data);
    reason = data?.candidates?.[0]?.finishReason || "";
    if (found.length > text.length) text = found;
    if (found && (!reason || reason === "STOP")) return { text: found, reason: "" };
  }
  if (!text) throw new Error(`Réponse vide du coach${reason ? ` (${reason})` : ""}`);
  return { text, reason };
}

// Le texte envoyé par chaque raccourci, et l'objectif qu'il donne à l'échange.
const shortcuts = () => new Map([...document.querySelectorAll("[data-goal]")].map((b) => [b.dataset.ask, b.dataset.goal]));

// Répond au message `text`. Avec `replaced`, la réponse précédente est refaite.
async function answer(work, text, replaced) {
  pendingCoach.add(work.id);
  showThinking(work.id);
  try {
    let history = await fetchJson(`/api/coach?workId=${encodeURIComponent(work.id)}`);
    // Pour refaire une réponse, on repart de ce qui précède la question.
    if (replaced) history = history.slice(0, history.map((m) => m.role).lastIndexOf("user"));
    const [every, dismissed] = await Promise.all([fetchJson("/api/reflections"), fetchJson("/api/dismissed").catch(() => [])]);
    const all = shareable(every);
    history = redact(history, every);
    const notes = all.filter((r) => r.work_id === work.id).slice(0, 15).map((r) => r.content);
    const elsewhere = all
      .filter((r) => r.work_id !== work.id)
      .slice(0, 20)
      .map((r) => ({ oeuvre: r.title, note: r.content.slice(0, 200) }));
    const opening = history.every((m) => m.role === "model") ? history.at(-1)?.content : "";
    if (!replaced) await saveCoachMessage(work.id, "user", text);

    const messages = [...history, { role: "user", content: text }];
    const goal = goalOf(messages, shortcuts());
    const contents = buildCoachContents(history, redact([{ content: text }], every)[0].content);
    const reach = (found) =>
      generate(
        JSON.stringify({
          systemInstruction: { parts: [{ text: buildCoachInstruction({ work, messages, goal, tone: preferences.coach, notes, elsewhere, opening, found, library: state.allWorks, dismissed: Array.isArray(dismissed) ? dismissed : [] }) }] },
          contents,
        })
      );

    let reply = await reach();
    const request = searchRequest(reply.text);
    if (request) {
      searching.set(work.id, searchLabel(request));
      showThinking(work.id);
      const found = await lookUp(request, work);
      reply = await reach(found);
      const said = splitSource(reply.text).text || "Je n'ai pas réussi à répondre : reformule ta question.";
      reply = { ...reply, text: said + sourceLine(found) };
    }
    await saveCoachMessage(work.id, "model", reply.text);
    // L'ancienne réponse ne disparaît qu'une fois la nouvelle enregistrée.
    if (replaced) await fetchJson(`/api/coach?id=${encodeURIComponent(replaced)}`, { method: "DELETE" });
    if (reply.reason) notify(`Réponse coupée par Gemini (${reply.reason}) : touche « Relancer »`, true);
    if (state.activeWork?.id === work.id) await loadCoach(work.id);
    return true;
  } catch (err) {
    notify(err.message, true);
    return false;
  } finally {
    pendingCoach.delete(work.id);
    searching.delete(work.id);
    showThinking(work.id);
  }
}

document.getElementById("form-coach").addEventListener("submit", async (e) => {
  e.preventDefault();
  const work = state.activeWork; // figé : l'utilisateur peut ouvrir une autre œuvre pendant l'attente
  if (!work || pendingCoach.has(work.id)) return;
  const input = document.getElementById("coach-input");
  const text = input.value.trim();
  if (!text) return;
  input.value = "";
  fitInput();
  appendCoachBubble("user", text);
  // Le message non traité revient dans la zone de saisie.
  if (!(await answer(work, text)) && state.activeWork?.id === work.id && !input.value) {
    input.value = text;
    fitInput();
  }
});

// La saisie grandit avec le texte ; la feuille de style borne sa hauteur, puis elle défile.
const coachInput = document.getElementById("coach-input");
function fitInput() {
  coachInput.style.height = "auto";
  if (coachInput.value) coachInput.style.height = `${coachInput.scrollHeight + 2}px`;
}
coachInput.addEventListener("input", fitInput);
// Au clavier d'ordinateur, Entrée envoie ; au doigt, elle va à la ligne.
coachInput.addEventListener("keydown", (e) => {
  if (e.key !== "Enter" || e.shiftKey || e.isComposing || !matchMedia("(pointer: fine)").matches) return;
  e.preventDefault();
  coachInput.form.requestSubmit();
});

// Sous la dernière réponse : la refaire si elle est coupée ou à côté.
function retryButton(messages) {
  const last = messages.at(-1);
  const question = messages.findLast((m) => m.role === "user");
  if (last?.role !== "model" || !question) return;
  const button = Object.assign(document.createElement("button"), { type: "button", className: "btn msg__action" });
  setIcon(button, "refresh", "Relancer");
  button.addEventListener("click", () => {
    const work = state.activeWork;
    if (!work || pendingCoach.has(work.id)) return;
    button.disabled = true;
    answer(work, question.content, last.id).then((done) => (button.disabled = done));
  });
  const row = document.createElement("div");
  row.className = "msg__actions";
  row.append(button);
  coachMessagesEl.appendChild(row);
}

async function synthesize() {
  const work = state.activeWork;
  if (!work || pendingCoach.has(work.id)) return;
  pendingCoach.add(work.id);
  showThinking(work.id);
  try {
    const history = await fetchJson(`/api/coach?workId=${encodeURIComponent(work.id)}`);
    const exchange = redact(history, await fetchJson("/api/reflections"))
      .filter((m) => !(m.role === "model" && m.content.startsWith("Erreur : ")))
      .slice(-COACH_HISTORY_LIMIT * 2)
      .map((m) => ({ qui: m.role === "user" ? "utilisateur" : "coach", message: m.role === "user" ? m.content : splitReply(splitSource(m.content).text).text }));
    if (!exchange.some((m) => m.qui === "utilisateur")) throw new Error("Écris d'abord au coach : il n'y a rien à synthétiser");
    const summary = await generate(
      JSON.stringify({
        systemInstruction: { parts: [{ text: SYNTHESIS_RULES }] },
        contents: [{ role: "user", parts: [{ text: JSON.stringify(exchange) }] }],
        generationConfig: { temperature: 0.2 },
      })
    );
    if (summary.reason) throw new Error("La synthèse a été coupée : réessaie");
    pendingCoach.delete(work.id);
    showThinking(work.id);
    if (state.activeWork?.id !== work.id) return;
    showSynthesis(coachMessagesEl, work, summary.text.trim(), async () => {
      if (state.activeWork?.id !== work.id) return;
      await loadReflections(work.id);
      await loadCoach(work.id);
    });
  } catch (err) {
    notify(err.message, true);
  } finally {
    pendingCoach.delete(work.id);
    showThinking(work.id);
  }
}

document.getElementById("btn-synthesize").addEventListener("click", synthesize);

export function askCoach(text) {
  if (!state.activeWork || pendingCoach.has(state.activeWork.id)) return;
  showDetailTab("coach");
  document.getElementById("coach-input").value = text;
  document.getElementById("form-coach").requestSubmit();
}

for (const button of document.querySelectorAll("[data-ask]")) {
  button.addEventListener("click", () => askCoach(button.dataset.ask));
}

document.getElementById("btn-clear-coach").addEventListener("click", async () => {
  const work = state.activeWork;
  const words = { text: "Toute la discussion avec le coach pour cette œuvre.", danger: true };
  if (!work || !(await confirmAction("Effacer la discussion ?", "Effacer", words))) return;
  await fetch(`/api/coach?workId=${encodeURIComponent(work.id)}`, { method: "DELETE" });
  greet();
  setIdeas(null, []);
  document.getElementById("btn-synthesize").classList.add("hidden");
  notify("Historique du coach effacé");
});
