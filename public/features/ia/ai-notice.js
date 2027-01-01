// Notice « Comment Rémanence utilise l'IA » : elle attend dans la cloche, et reste dans les Réglages.
// Elle est lue quand on touche « J'ai compris » ; la baisser ne suffit pas.
import { preferences, savePreference } from "../app/preferences.js";

const modal = document.getElementById("modal-ai");

export const noticeUnread = () => preferences.ai_notice === "non";
export const showAiNotice = () => modal.showModal();

document.getElementById("btn-ai-read").addEventListener("click", () => {
  if (!noticeUnread()) return;
  savePreference("ai_notice", "oui");
  document.dispatchEvent(new Event("notice-read"));
});
