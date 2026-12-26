// Rappels et notifications.
import { notifBadgeEl, remindersListEl, remindersPanel } from "../dom.js";
import { state } from "../state.js";
import { notify } from "../ui.js";
import { escapeHtml } from "../utils.js";

// --- Rappels & notifications ---
function computeReminders() {
  const now = Date.now();
  return state.allWorks
    .filter((w) => w.status === "en_cours")
    .filter((w) => {
      const updated = Date.parse(w.updated_at || "");
      return Number.isNaN(updated) || now - updated > 3 * 86400 * 1000;
    })
    .map((w) => `Reprendre « ${w.title} » (${w.progress}/${w.total || "?"})`);
}

export function renderReminders() {
  const items = computeReminders();
  notifBadgeEl.textContent = String(items.length);
  remindersListEl.innerHTML = items.length
    ? items.map((t) => `<li class="reminders__item">${escapeHtml(t)}</li>`).join("")
    : `<li class="muted">Aucun rappel en attente.</li>`;
}

document.getElementById("btn-notifications").addEventListener("click", () => {
  remindersPanel.classList.toggle("hidden");
});

document.getElementById("btn-enable-push").addEventListener("click", async () => {
  if (!("Notification" in window)) return notify("Notifications non supportées ici", true);
  const perm = await Notification.requestPermission();
  notify(perm === "granted" ? "Alertes navigateur activées" : "Permission refusée", perm !== "granted");
});

async function showSystemNotification(title, body) {
  // Chrome Android refuse "new Notification" : il faut passer par le service worker.
  if ("serviceWorker" in navigator) {
    await navigator.serviceWorker.register("/sw.js");
    const registration = await navigator.serviceWorker.ready;
    await registration.showNotification(title, { body });
  } else {
    new Notification(title, { body });
  }
}

document.getElementById("btn-trigger-reminders").addEventListener("click", async () => {
  const items = computeReminders();
  if (!items.length) return notify("Rien à notifier pour l'instant");
  if ("Notification" in window && Notification.permission === "granted") {
    try {
      await showSystemNotification("Rémanence — Rappels", items.join("\n"));
    } catch {
      return notify("Impossible d'afficher la notification sur cet appareil", true);
    }
  }
  notify(`${items.length} rappel(s) affiché(s)`);
});
