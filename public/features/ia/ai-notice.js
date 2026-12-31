// Notice « Comment Rémanence utilise l'IA » : à la première ouverture, puis depuis les Réglages.
import { fetchJson } from "../../js/data/api.js";
import { preferences } from "../app/preferences.js";

const modal = document.getElementById("modal-ai");

export const showAiNotice = () => modal.showModal();

// Seulement si le serveur dit qu'elle n'a pas été lue ; se termine quand elle est fermée.
export function firstAiNotice() {
  if (preferences.ai_notice !== "non") return Promise.resolve();
  return new Promise((resolve) => {
    modal.addEventListener(
      "close",
      () => {
        preferences.ai_notice = "oui";
        fetchJson("/api/settings", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ key: "ai_notice", value: "oui" }) }).catch(() => {});
        resolve();
      },
      { once: true }
    );
    showAiNotice();
  });
}
