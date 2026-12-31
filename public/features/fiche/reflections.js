// Impressions d'une œuvre.
import { confirmAction } from "../../ui/ask.js";
import { icon as glyph, setIcon } from "../../js/core/icons.js";
import { readJsonSafe } from "../../js/data/api.js";
import { reflectionsListEl } from "../../js/core/dom.js";
import { askCoach } from "../ia/coach.js";
import { state } from "../../js/core/state.js";
import { notify } from "../../ui/messages.js";
import { escapeHtml, formatDate } from "../../js/core/utils.js";

// --- Impressions ---
export async function loadReflections(workId) {
  reflectionsListEl.innerHTML = "";
  try {
    const res = await fetch(`/api/reflections?workId=${encodeURIComponent(workId)}`);
    const notes = await readJsonSafe(res);
    if (!res.ok || !Array.isArray(notes)) {
      throw new Error(notes?.error || "Erreur chargement impressions");
    }
    for (const note of notes) {
      const li = document.createElement("li");
      li.className = "note";
      li.innerHTML = `<p class="note__text">${escapeHtml(note.content)}</p>
        <div class="note__foot"><small class="muted">${escapeHtml(formatDate(note.created_at))}</small></div>`;
      const icon = (symbol, label, onClick) => {
        const button = document.createElement("button");
        button.type = "button";
        button.className = "btn btn--ghost note__icon";
        setIcon(button, symbol);
        button.title = label;
        button.setAttribute("aria-label", label);
        button.addEventListener("click", onClick);
        return button;
      };
      const lock = () => {
        const button = icon("lock", note.private ? "Permettre l'envoi à l'IA" : "Garder pour moi (jamais envoyée à l'IA)", async () => {
          try {
            const res = await fetch("/api/reflections", {
              method: "PATCH",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify({ id: note.id, private: !note.private }),
            });
            if (!res.ok) throw new Error("Le cadenas n'a pas été enregistré");
            notify(note.private ? "Cette impression peut de nouveau être envoyée à l'IA" : "Gardée pour toi : elle ne sera plus envoyée à l'IA");
            await loadReflections(workId);
          } catch (err) {
            notify(err.message, true);
          }
        });
        button.classList.toggle("note__lock--on", Boolean(note.private));
        button.setAttribute("aria-pressed", String(Boolean(note.private)));
        return button;
      };
      if (note.private) {
        li.classList.add("note--private");
        li.insertAdjacentHTML("afterbegin", `<p class="note__locked">${glyph("lock")} Gardée pour moi</p>`);
      }
      li.querySelector(".note__foot").append(
        lock(),
        ...(note.private ? [] : [icon("sparkle", "Débattre avec le coach", () => askCoach(`Débattons de cette impression : « ${note.content} »`))]),
        icon("trash", "Supprimer l'impression", async () => {
          const start = note.content.length > 80 ? `${note.content.slice(0, 80)}…` : note.content;
          if (!(await confirmAction("Supprimer cette impression ?", "Supprimer", { text: `« ${start} »`, danger: true }))) return;
          try {
            const res = await fetch(`/api/reflections?id=${encodeURIComponent(note.id)}`, { method: "DELETE" });
            if (!res.ok) throw new Error("L'impression n'a pas été supprimée");
            await loadReflections(workId);
          } catch (err) {
            notify(err.message, true);
          }
        })
      );
      reflectionsListEl.appendChild(li);
    }
  } catch (err) {
    notify(err.message, true);
  }
}

document.getElementById("form-reflection").addEventListener("submit", async (e) => {
  e.preventDefault();
  if (!state.activeWork) return;
  const input = document.getElementById("reflection-content");
  const content = input.value.trim();
  if (!content) return;
  try {
    const res = await fetch("/api/reflections", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ workId: state.activeWork.id, content, private: document.getElementById("reflection-private").checked }),
    });
    const data = await readJsonSafe(res);
    if (!res.ok) throw new Error(data?.error || "Erreur enregistrement note");
    input.value = "";
    document.getElementById("reflection-private").checked = false;
    notify("Impression enregistrée");
    await loadReflections(state.activeWork.id);
  } catch (err) {
    notify(err.message, true);
  }
});
