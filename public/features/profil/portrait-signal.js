// Signale qu'un portrait peut être dessiné : un bandeau une seule fois, puis un rappel dans la cloche.
import { fetchJson } from "../../js/data/api.js";
import { state } from "../../js/core/state.js";
import { PERSONA_EVERY, PERSONA_MIN, commented, finished } from "./persona-rules.js";
import { preferences } from "../app/preferences.js";
import { renderReminders } from "../notifications/reminders.js";
import { showPortrait } from "./stats.js";

const banner = document.getElementById("portrait-banner");

export function setSignal(value) {
  preferences.portrait_signal = value;
  fetchJson("/api/settings", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ key: "portrait_signal", value }) }).catch(() => {});
}

async function status() {
  // Sans dix œuvres terminées, inutile d'interroger le serveur.
  if (!preferences.portrait_signal || preferences.portrait_signal === "off" || finished(state.allWorks).length < PERSONA_MIN) return "";
  const [stored, notes] = await Promise.all([fetchJson("/api/persona"), fetchJson("/api/reflections")]);
  if (commented(state.allWorks, notes).length < PERSONA_MIN) return "";
  if (!stored?.title) return "ready";
  return finished(state.allWorks).length - stored.done >= PERSONA_EVERY ? "stale" : "";
}

export async function checkPortrait() {
  const now = await status().catch(() => "");
  state.portraitReminder = { ready: "Ton portrait peut être dessiné", stale: "Ton portrait peut être mis à jour" }[now] || "";
  renderReminders();
  if (now !== "ready") return banner.classList.add("hidden");
  if (preferences.portrait_signal === "non") {
    banner.classList.remove("hidden");
    setSignal("oui");
  }
}

document.getElementById("portrait-see").addEventListener("click", () => {
  banner.classList.add("hidden");
  showPortrait();
});
document.getElementById("portrait-close").addEventListener("click", () => banner.classList.add("hidden"));
document.addEventListener("portrait-see", showPortrait);
// Une fiche ou un formulaire refermé : une impression ou une fin de lecture a pu être enregistrée.
let timer;
document.addEventListener("close", () => {
  clearTimeout(timer);
  timer = setTimeout(checkPortrait, 600);
}, true);
document.addEventListener("portrait-changed", (e) => {
  setSignal(e.detail);
  checkPortrait();
});
