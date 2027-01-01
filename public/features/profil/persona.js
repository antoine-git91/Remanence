// Mon profil Rémanence : des lignes calculées sans IA, ou à la demande un texte de l'IA, désactivable.
import { confirmAction } from "../../ui/ask.js";
import { fetchJson } from "../../js/data/api.js";
import { state } from "../../js/core/state.js";
import { notify } from "../../ui/messages.js";
import { escapeHtml, formatDate, replyText } from "../../js/core/utils.js";
import { readerProfile } from "../ia/reader-profile.js";
import { PERSONA_EVERY, PERSONA_MIN, commented, finished, grounded, material, personaPrompt } from "./persona-rules.js";

const json = (method, body) => ({ method, headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });

async function write(notes) {
  const data = await fetchJson(
    "/api/gemini",
    json("POST", { contents: [{ role: "user", parts: [{ text: personaPrompt(material(state.allWorks, notes)) }] }], generationConfig: { responseMimeType: "application/json" } })
  );
  const answer = JSON.parse((replyText(data) || "").replace(/```json|```/gi, "").trim() || "null");
  const title = String(answer?.title || "").trim().slice(0, 80);
  const sentences = grounded(answer?.sentences, state.allWorks);
  const text = sentences.map((s) => s.text).join(" ");
  if (!title || !text) throw new Error("L'IA n'a pas rendu de profil : réessaie");
  const persona = { title, text, sentences, done: finished(state.allWorks).length, date: new Date().toISOString().slice(0, 10) };
  await fetchJson("/api/persona", json("PUT", persona));
  return persona;
}

// Tant qu'il n'y a pas de profil personnalisé : une ligne tirée des chiffres, sans IA.
function simple(extra) {
  const titles = ["livre", "film"].map((universe) => readerProfile(state.allWorks, universe).title).filter(Boolean);
  const line = titles.join(" · ") || "Il se précise au fil des œuvres que tu termines.";
  return `<div class="type"><h3>Mon profil Rémanence</h3><p class="persona__line">${escapeHtml(line)}</p>${extra}</div>`;
}

const why = (sentences) =>
  sentences?.length
    ? `<details class="persona__why"><summary>Pourquoi ce profil ?</summary><ul>${sentences
        .map((s) => `<li>${escapeHtml(s.text)}<span class="muted">D'après ${s.works.map((t) => `« ${escapeHtml(t)} »`).join(", ")}</span></li>`)
        .join("")}</ul></details>`
    : "";

// Une longue description tient en quelques lignes ; « Voir plus » n'apparaît que si elle dépasse.
function foldText(box) {
  const text = box.querySelector(".persona__text");
  const more = box.querySelector(".persona__more");
  if (!text) return;
  // La taille n'est connue qu'une fois le portrait à l'écran.
  new ResizeObserver(() => {
    if (text.classList.contains("persona__text--short")) more.classList.toggle("hidden", text.scrollHeight <= text.clientHeight + 1);
  }).observe(text);
  more.addEventListener("click", () => {
    const open = !text.classList.toggle("persona__text--short");
    more.textContent = open ? "Voir moins" : "Voir plus";
    more.setAttribute("aria-expanded", String(open));
  });
}

async function fill(box) {
  const [stored, notes] = await Promise.all([fetchJson("/api/persona"), fetchJson("/api/reflections")]);
  const count = commented(state.allWorks, notes).length;
  const exists = Boolean(stored?.title);
  const ready = count >= PERSONA_MIN;
  const stale = exists && ready && finished(state.allWorks).length - stored.done >= PERSONA_EVERY;
  // Sous la ligne calculée sans IA : seulement de quoi agir, le reste est à déplier.
  const feature = `<div class="persona__feature">
    <button type="button" class="btn btn--ai" data-write${ready ? "" : " disabled"}>Connaître mon profil personnalisé</button>
    ${
      ready
        ? ""
        : `<progress max="${PERSONA_MIN}" value="${count}"></progress>
           <p class="muted">${count} sur ${PERSONA_MIN} œuvres commentées.</p>`
    }
    ${ready ? `<p class="muted">Tes impressions sans cadenas sont alors envoyées à l'IA de Google.</p>` : ""}
    <details class="persona__why"><summary>En savoir plus</summary>
      <p>L'IA dessine ton portrait de lecteur et de spectateur à partir de tes impressions : un titre et quelques phrases sur tes goûts.</p>
      <p>Une œuvre est « commentée » quand elle est terminée et que tu y as écrit une impression de quelques phrases. En dessous de ${PERSONA_MIN}, le trait serait trop vague.</p>
      <p>Les impressions verrouillées ne sont jamais envoyées à l'IA.</p>
    </details>
  </div>`;

  box.innerHTML = exists
    ? `<div class="type"><h3>Mon profil Rémanence</h3>
       <p class="type__title">${escapeHtml(stored.title)}</p><p class="persona__text persona__text--short">${escapeHtml(stored.text)}</p>
       <button type="button" class="linkish persona__more hidden" aria-expanded="false">Voir plus</button>
       ${why(stored.sentences)}
       <p class="muted">Dessiné par l'IA le ${escapeHtml(formatDate(`${stored.date} 12:00:00`))}.</p>
       <div class="persona__actions">${stale ? '<button type="button" class="btn btn--ai" data-write>Mettre à jour</button>' : ""}
       <button type="button" class="btn btn--ghost" data-off>Désactiver</button></div></div>`
    : simple(feature);

  foldText(box);
  const button = box.querySelector("[data-write]");
  button?.addEventListener("click", async () => {
    const label = button.textContent;
    button.disabled = true;
    button.textContent = "L'IA rédige ton profil…";
    try {
      await write(notes);
      document.dispatchEvent(new CustomEvent("portrait-changed", { detail: "oui" }));
      await fill(box);
    } catch (err) {
      notify(err.message, true);
      button.disabled = false;
      button.textContent = label;
    }
  });
  box.querySelector("[data-off]")?.addEventListener("click", async () => {
    if (!(await confirmAction("Désactiver le profil personnalisé ?", "Désactiver", { text: "Le texte sera effacé.", danger: true }))) return;
    try {
      await fetchJson("/api/persona", { method: "DELETE" });
      document.dispatchEvent(new CustomEvent("portrait-changed", { detail: "off" }));
      await fill(box);
    } catch (err) {
      notify(err.message, true);
    }
  });
}

export function personaCard() {
  const box = document.createElement("div");
  box.className = "persona";
  // Sans réponse du serveur, les lignes calculées restent.
  fill(box).catch(() => (box.innerHTML = simple()));
  return box;
}
