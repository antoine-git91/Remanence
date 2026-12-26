// Réflexions d'une œuvre.
import { readJsonSafe } from "../api.js";
import { reflectionsListEl } from "../dom.js";
import { askCoach } from "./coach.js";
import { state } from "../state.js";
import { notify } from "../ui.js";
import { escapeHtml, formatDate } from "../utils.js";

// --- Réflexions ---
export async function loadReflections(workId) {
  reflectionsListEl.innerHTML = "";
  try {
    const res = await fetch(`/api/reflections?workId=${encodeURIComponent(workId)}`);
    const notes = await readJsonSafe(res);
    if (!res.ok || !Array.isArray(notes)) {
      throw new Error(notes?.error || "Erreur chargement réflexions");
    }
    for (const note of notes) {
      const li = document.createElement("li");
      li.className = "note";
      li.innerHTML = `<span>${escapeHtml(note.content)}<small class="muted">${escapeHtml(formatDate(note.created_at))}</small></span>`;
      const btn = document.createElement("button");
      btn.className = "btn btn--ghost";
      btn.textContent = "✕";
      btn.addEventListener("click", async () => {
        await fetch(`/api/reflections?id=${encodeURIComponent(note.id)}`, { method: "DELETE" });
        await loadReflections(workId);
      });
      const debate = document.createElement("button");
      debate.className = "btn";
      debate.textContent = "Débattre";
      debate.addEventListener("click", () => askCoach(`Débattons de cette réflexion : « ${note.content} »`));
      li.append(debate, btn);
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
      body: JSON.stringify({ workId: state.activeWork.id, content }),
    });
    const data = await readJsonSafe(res);
    if (!res.ok) throw new Error(data?.error || "Erreur enregistrement note");
    input.value = "";
    notify("Réflexion enregistrée");
    await loadReflections(state.activeWork.id);
  } catch (err) {
    notify(err.message, true);
  }
});
