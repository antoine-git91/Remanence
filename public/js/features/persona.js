// Mon profil Rémanence : à la demande, rédigé par l'IA, mis à jour ou désactivé par la personne.
import { fetchJson } from "../api.js";
import { state } from "../state.js";
import { notify } from "../ui.js";
import { escapeHtml, formatDate, replyText } from "../utils.js";
import { PERSONA_EVERY, PERSONA_MIN, commented, finished, material, personaPrompt } from "./persona-rules.js";

const json = (method, body) => ({ method, headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });

async function write(notes) {
  const data = await fetchJson(
    "/api/gemini",
    json("POST", { contents: [{ role: "user", parts: [{ text: personaPrompt(material(state.allWorks, notes)) }] }], generationConfig: { responseMimeType: "application/json" } })
  );
  const answer = JSON.parse((replyText(data) || "").replace(/```json|```/gi, "").trim() || "null");
  const title = String(answer?.title || "").trim().slice(0, 80);
  const text = String(answer?.text || "").trim().slice(0, 900);
  if (!title || !text) throw new Error("L'IA n'a pas rendu de profil : réessaie");
  const persona = { title, text, done: finished(state.allWorks).length, date: new Date().toISOString().slice(0, 10) };
  await fetchJson("/api/persona", json("PUT", persona));
  return persona;
}

async function fill(box) {
  const [stored, notes] = await Promise.all([fetchJson("/api/persona"), fetchJson("/api/reflections")]);
  const count = commented(state.allWorks, notes).length;
  const exists = Boolean(stored?.title);
  const ready = count >= PERSONA_MIN;
  const stale = exists && ready && finished(state.allWorks).length - stored.done >= PERSONA_EVERY;
  const missing = `<progress max="${PERSONA_MIN}" value="${count}"></progress>
    <p class="muted">${count} œuvre${count > 1 ? "s" : ""} commentée${count > 1 ? "s" : ""} sur ${PERSONA_MIN} : terminée${count > 1 ? "s" : ""}, avec une impression d'au moins quelques phrases.</p>`;

  box.innerHTML = `<h3>Mon profil Rémanence</h3><p class="muted">Tes goûts, films et livres réunis, racontés par l'IA.</p>${
    exists
      ? `<p class="type__title">${escapeHtml(stored.title)}</p><p>${escapeHtml(stored.text)}</p>
         <p class="muted">Rédigé par l'IA le ${escapeHtml(formatDate(`${stored.date} 12:00:00`))}.</p>
         <div class="persona__actions">${stale ? '<button type="button" class="btn btn--ai" data-write>Mettre à jour</button>' : ""}
         <button type="button" class="btn btn--ghost" data-off>Désactiver</button></div>`
      : ready
        ? `<button type="button" class="btn btn--ai" data-write>Connaître mon profil personnalisé</button>
           <p class="muted">Tes impressions sans cadenas sont alors envoyées à l'IA de Google.</p>`
        : missing
  }`;

  const button = box.querySelector("[data-write]");
  button?.addEventListener("click", async () => {
    const label = button.textContent;
    button.disabled = true;
    button.textContent = "L'IA rédige ton profil…";
    try {
      await write(notes);
      await fill(box);
    } catch (err) {
      notify(err.message, true);
      button.disabled = false;
      button.textContent = label;
    }
  });
  box.querySelector("[data-off]")?.addEventListener("click", async () => {
    if (!confirm("Désactiver le profil personnalisé ? Le texte sera effacé.")) return;
    try {
      await fetchJson("/api/persona", { method: "DELETE" });
      await fill(box);
    } catch (err) {
      notify(err.message, true);
    }
  });
}

export function personaCard() {
  const box = document.createElement("div");
  box.className = "type persona";
  fill(box).catch(() => box.remove());
  return box;
}
