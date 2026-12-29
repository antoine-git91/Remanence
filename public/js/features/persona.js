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

// Tant qu'il n'y a pas de profil personnalisé : une ligne tirée des chiffres, sans IA.
function simple() {
  const titles = ["livre", "film"].map((universe) => readerProfile(state.allWorks, universe).title).filter(Boolean);
  const line = titles.join(" · ") || "Il se précise au fil des œuvres que tu termines.";
  return `<div class="type"><h3>Mon profil Rémanence</h3><p class="persona__line">${escapeHtml(line)}</p></div>`;
}

const why = (sentences) =>
  sentences?.length
    ? `<details class="persona__why"><summary>Pourquoi ce profil ?</summary><ul>${sentences
        .map((s) => `<li>${escapeHtml(s.text)}<span class="muted">D'après ${s.works.map((t) => `« ${escapeHtml(t)} »`).join(", ")}</span></li>`)
        .join("")}</ul></details>`
    : "";

async function fill(box) {
  const [stored, notes] = await Promise.all([fetchJson("/api/persona"), fetchJson("/api/reflections")]);
  const count = commented(state.allWorks, notes).length;
  const exists = Boolean(stored?.title);
  const ready = count >= PERSONA_MIN;
  const stale = exists && ready && finished(state.allWorks).length - stored.done >= PERSONA_EVERY;
  // La fonctionnalité a son propre bloc : ce qu'elle fait, ce qu'il lui faut, où l'on en est.
  const feature = `<div class="type persona__feature">
    <h3><svg class="ico ico--lead" aria-hidden="true"><use href="#i-sparkle"></use></svg> Profil personnalisé</h3>
    <p>L'IA dessine ton <strong>portrait</strong> à partir de tes impressions sur <strong>${PERSONA_MIN} œuvres</strong>.</p>
    ${
      ready
        ? ""
        : `<progress max="${PERSONA_MIN}" value="${count}"></progress>
           <p class="muted">${count} sur ${PERSONA_MIN} œuvres commentées.</p>`
    }
    <button type="button" class="btn btn--ai" data-write${ready ? "" : " disabled"}>Connaître mon profil personnalisé</button>
    ${ready ? `<p class="muted">Tes impressions sans cadenas sont alors envoyées à l'IA de Google.</p>` : ""}
    <details class="persona__why"><summary>En savoir plus</summary>
      <p>C'est un portrait de lecteur et de spectateur : un titre et quelques phrases sur tes goûts.</p>
      <p>Une œuvre est « commentée » quand elle est terminée et que tu y as écrit une impression de quelques phrases. En dessous de ${PERSONA_MIN}, le trait serait trop vague.</p>
      <p>Les impressions verrouillées ne sont jamais envoyées à l'IA.</p>
    </details>
  </div>`;

  box.innerHTML = exists
    ? `<div class="type"><h3>Mon profil Rémanence</h3>
       <p class="type__title">${escapeHtml(stored.title)}</p><p>${escapeHtml(stored.text)}</p>
       ${why(stored.sentences)}
       <p class="muted">Dessiné par l'IA le ${escapeHtml(formatDate(`${stored.date} 12:00:00`))}.</p>
       <div class="persona__actions">${stale ? '<button type="button" class="btn btn--ai" data-write>Mettre à jour</button>' : ""}
       <button type="button" class="btn btn--ghost" data-off>Désactiver</button></div></div>`
    : simple() + feature;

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
    if (!confirm("Désactiver le profil personnalisé ? Le texte sera effacé.")) return;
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
