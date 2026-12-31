// La fenêtre « Et si tu y revenais ? » : après une impression, ou quand rien n'a été terminé depuis un moment.
import { fetchJson, saveWork } from "../../js/data/api.js";
import { loadWorks } from "../liste/library.js";
import { icon } from "../../js/core/icons.js";
import { state } from "../../js/core/state.js";
import { notify } from "../../ui/messages.js";
import { escapeHtml, finishedText, lastRating, parseMeta, replyText, seen, stars, toPayload } from "../../js/core/utils.js";
import { commented } from "../profil/persona-rules.js";
import { preferences } from "../app/preferences.js";
import { REVISIT_MIN, SNOOZE_DAYS, candidates, check, due, idle, later, ownNotes, references, revisitPrompt, sources } from "./revisit-rules.js";

const modal = document.getElementById("modal-revisit");
const el = (id) => document.getElementById(id);
const today = () => new Intl.DateTimeFormat("fr-CA").format(new Date());
const json = (method, body) => ({ method, headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
let known = null; // impressions déjà là à l'ouverture
let running = false;
let shown = null;
let memory = {};

const save = () => fetchJson("/api/revisit", json("PUT", memory)).catch(() => {});

async function propose(notes, just) {
  if (preferences.revisit !== "oui" || running || commented(state.allWorks, notes).length < REVISIT_MIN) return;
  running = true;
  try {
    memory = (await fetchJson("/api/revisit")) || {};
    if (!due(memory, today())) return;
    const olds = references(candidates(state.allWorks, notes, memory, today()).filter((c) => c.work.id !== just?.id), "a");
    const recents = references(sources(state.allWorks, notes, just), "b");
    if (!olds.size || !recents.size) return;
    memory.tried = today(); // un seul essai par jour, même sans lien trouvé
    await save();
    const data = await fetchJson("/api/gemini", json("POST", { contents: [{ role: "user", parts: [{ text: revisitPrompt(olds, recents) }] }], generationConfig: { responseMimeType: "application/json" } }));
    const found = check(JSON.parse((replyText(data) || "").replace(/```json|```/gi, "").trim() || "null"), olds, recents);
    // Une autre fenêtre ouverte entre-temps passe avant.
    if (found && !document.querySelector("dialog[open]")) show(found);
  } catch {
    // Une proposition manquée ne dérange personne.
  } finally {
    running = false;
  }
}

const when = (value) => (finishedText(String(value || "").slice(0, 10)) || "date inconnue");

function quote(label, note) {
  if (!note) return "";
  return `<figure class="revisit__quote"><figcaption class="muted">${escapeHtml(label)}</figcaption>
    <blockquote>« ${escapeHtml(note.content)} »</blockquote><button type="button" class="linkish hidden">Lire la suite</button></figure>`;
}

function show(found) {
  shown = found;
  const { work, kind, link, oldNote, recent, recentNote } = found;
  const film = work.universe === "film";
  const meta = parseMeta(work);
  el("revisit-title").textContent = kind === "chance" ? "Une deuxième chance ?" : "Et si tu y revenais ?";
  const noteDay = (note) => String(note?.created_at || "").slice(0, 10);
  el("revisit-body").innerHTML = `
    <div class="revisit__work">
      ${work.poster_url ? `<img src="${escapeHtml(work.poster_url)}" alt="" />` : `<div class="revisit__cover">${escapeHtml(work.title)}</div>`}
      <div>
        <p class="revisit__type" data-tone="${film ? "film" : "livre"}">${icon(film ? "film" : "book")} ${film ? "Film" : "Livre"}</p>
        <p><strong>${escapeHtml(work.title)}</strong></p>
        <p class="muted">${film ? "Vu" : "Lu"} en ${escapeHtml(when(meta.finishedAt))} <span class="revisit__stars">${stars(lastRating(work))}</span></p>
      </div>
    </div>
    <p><strong>Pourquoi :</strong> ${escapeHtml(link)}</p>
    ${quote(noteDay(recentNote) === today() ? `Aujourd'hui, sur « ${recent.title} »` : `En ${when(noteDay(recentNote))}, sur « ${recent.title} »`, recentNote)}
    ${recentNote ? "" : `<p class="muted">Depuis, tu as noté « ${escapeHtml(recent.title)} » <span class="revisit__stars">${stars(lastRating(recent))}</span></p>`}
    ${quote(`En ${when(noteDay(oldNote))}, sur ${film ? "ce film" : "ce livre"}`, oldNote)}
    <button type="button" class="btn btn--primary" data-again>Ajouter à ${film ? "revoir" : "relire"}</button>
    <button type="button" class="btn" data-later>Pas maintenant</button>
    <button type="button" class="linkish" data-never>${kind === "chance" ? "Non, c'est tout vu" : `Ne plus proposer ce ${film ? "film" : "livre"}`}</button>`;
  modal.showModal();
  for (const figure of el("revisit-body").querySelectorAll(".revisit__quote")) {
    const [text, more] = [figure.querySelector("blockquote"), figure.querySelector("button")];
    more.classList.toggle("hidden", text.scrollHeight <= text.clientHeight + 1);
    more.addEventListener("click", () => {
      text.classList.add("is-open");
      more.classList.add("hidden");
    });
  }
  memory.last = today();
  memory.kinds = [...(memory.kinds || []), kind].slice(-5);
  // Montrée, elle ne revient pas avant plusieurs mois.
  memory.snoozed = { ...memory.snoozed, [work.id]: later(today(), SNOOZE_DAYS) };
  save();
}

// La première fois garde sa date et sa note ; l'œuvre repart dans « À découvrir ».
async function again() {
  const { work } = shown;
  const meta = parseMeta(work);
  await saveWork({ ...toPayload(work), status: "a_voir", progress: 0, rating: 0, finishedAt: undefined, history: [...meta.history, { finishedAt: meta.finishedAt || "", rating: meta.rating }] });
  await loadWorks();
  notify(`Ajouté à ${work.universe === "film" ? "revoir" : "relire"}, dans « À découvrir »`);
}

el("revisit-body").addEventListener("click", async (e) => {
  if (e.target.closest("[data-again]")) {
    modal.close();
    await again().catch((err) => notify(err.message, true));
  } else if (e.target.closest("[data-later]")) {
    modal.close();
  } else if (e.target.closest("[data-never]")) {
    memory.never = [...(memory.never || []), shown.work.id].slice(-200);
    save();
    modal.close();
  }
});

async function afterDialog() {
  if (!known || document.querySelector("dialog[open]") || preferences.revisit !== "oui") return;
  const notes = await fetchJson("/api/reflections").catch(() => null);
  if (!Array.isArray(notes)) return;
  const fresh = ownNotes(notes).filter((n) => !known.has(n.id));
  known = new Set(notes.map((n) => n.id));
  const just = state.allWorks.find((w) => seen(w) && fresh.some((n) => n.work_id === w.id));
  if (just) await propose(notes, just);
}

export async function checkRevisit() {
  if (preferences.revisit !== "oui") return;
  const notes = await fetchJson("/api/reflections").catch(() => null);
  if (!Array.isArray(notes)) return;
  known = new Set(notes.map((n) => n.id));
  if (idle(state.allWorks, today()) && !document.querySelector("dialog[open]")) await propose(notes);
}

let timer;
document.addEventListener("close", () => {
  clearTimeout(timer);
  timer = setTimeout(afterDialog, 900);
}, true);
