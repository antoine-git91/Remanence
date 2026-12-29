// Mon profil Rémanence : des lignes calculées sans IA, ou à la demande un texte de l'IA, désactivable.
import { fetchJson } from "../api.js";
import { state } from "../state.js";
import { notify } from "../ui.js";
import { escapeHtml, formatDate, replyText } from "../utils.js";
import { readerProfile } from "./reader-profile.js";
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

// Tant qu'il n'y a pas de profil personnalisé : un titre par univers, tiré des chiffres.
const simple = () =>
  ["livre", "film"]
    .map((universe) => readerProfile(state.allWorks, universe).title)
    .filter(Boolean)
    .map((title) => `<p class="type__title">${escapeHtml(title)}</p>`)
    .join("");

const why = (sentences) =>
  sentences?.length
    ? `<details class="persona__why"><summary>Pourquoi ce profil ?</summary><ul>${sentences
        .map((s) => `<li>${escapeHtml(s.text)}<span class="muted">D'après ${s.works.map((t) => `« ${escapeHtml(t)} »`).join(", ")}</span></li>`)
        .join("")}</ul></details>`
    : "";

const head = (about) => `<h3>Mon profil Rémanence</h3><p class="muted">${about}</p>`;

async function fill(box) {
  const [stored, notes] = await Promise.all([fetchJson("/api/persona"), fetchJson("/api/reflections")]);
  const count = commented(state.allWorks, notes).length;
  const exists = Boolean(stored?.title);
  const ready = count >= PERSONA_MIN;
  const stale = exists && ready && finished(state.allWorks).length - stored.done >= PERSONA_EVERY;
  const missing = `<progress max="${PERSONA_MIN}" value="${count}"></progress>
    <p class="muted">${count} œuvre${count > 1 ? "s" : ""} commentée${count > 1 ? "s" : ""} sur ${PERSONA_MIN} : terminée${count > 1 ? "s" : ""}, avec une impression d'au moins quelques phrases.</p>`;

  box.innerHTML = exists
    ? `${head("Tes goûts, films et livres réunis, racontés par l'IA.")}
       <p class="type__title">${escapeHtml(stored.title)}</p><p>${escapeHtml(stored.text)}</p>
       ${why(stored.sentences)}
       <p class="muted">Rédigé le ${escapeHtml(formatDate(`${stored.date} 12:00:00`))}.</p>
       <div class="persona__actions">${stale ? '<button type="button" class="btn btn--ai" data-write>Mettre à jour</button>' : ""}
       <button type="button" class="btn btn--ghost" data-off>Désactiver</button></div>`
    : `${head("Tes goûts, films et livres réunis.")}${simple()}${
        ready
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
  // Sans réponse du serveur, les lignes calculées restent.
  fill(box).catch(() => (box.innerHTML = head("Tes goûts, films et livres réunis.") + simple()));
  return box;
}
