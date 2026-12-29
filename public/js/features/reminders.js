// Rappels et notifications.
import { fetchJson } from "../api.js";
import { notifBadgeEl, remindersListEl } from "../dom.js";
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
      return Number.isNaN(updated) || now - updated > 7 * 86400 * 1000;
    })
    .map((w) => `Reprendre « ${w.title} » (${w.progress}/${w.total || "?"})`);
}

export function renderReminders() {
  const items = computeReminders();
  const portrait = state.portraitReminder;
  notifBadgeEl.textContent = String(items.length + (portrait ? 1 : 0));
  remindersListEl.innerHTML =
    (portrait ? `<li class="reminders__item">${escapeHtml(portrait)} <button type="button" class="btn" data-portrait>Voir</button></li>` : "") +
    items.map((t) => `<li class="reminders__item">${escapeHtml(t)}</li>`).join("") || `<li class="muted">Aucun rappel en attente.</li>`;
  remindersListEl.querySelector("[data-portrait]")?.addEventListener("click", () => document.dispatchEvent(new CustomEvent("portrait-see")));
}

// Abonne cet appareil aux relances envoyées par le worker.
async function subscribe() {
  const { publicKey } = await fetchJson("/api/push/key");
  await navigator.serviceWorker.register("/sw.js");
  const registration = await navigator.serviceWorker.ready;
  const key = Uint8Array.from(atob(publicKey.replace(/-/g, "+").replace(/_/g, "/")), (c) => c.charCodeAt(0));
  const subscription =
    (await registration.pushManager.getSubscription()) ||
    (await registration.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: key }));
  await fetchJson("/api/push", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(subscription),
  });
}

const supported = () => "serviceWorker" in navigator && "PushManager" in window && "Notification" in window;
const UNSUPPORTED = "Notifications non disponibles ici. Sur iPhone, ajoute d'abord l'app à l'écran d'accueil.";

document.getElementById("btn-enable-push").addEventListener("click", async () => {
  if (!supported()) return notify(UNSUPPORTED, true);
  try {
    if ((await Notification.requestPermission()) !== "granted") return notify("Permission refusée", true);
    await subscribe();
    notify("Relances du coach activées sur cet appareil");
  } catch (err) {
    notify(`Activation impossible : ${err.message}`, true);
  }
});

document.getElementById("btn-trigger-reminders").addEventListener("click", async () => {
  if (!supported()) return notify(UNSUPPORTED, true);
  try {
    const { sent } = await fetchJson("/api/push/test", { method: "POST" });
    if (sent) notify("Notification d'essai envoyée");
    else notify("Aucun appareil abonné : active d'abord les relances", true);
  } catch (err) {
    notify(err.message, true);
  }
});
