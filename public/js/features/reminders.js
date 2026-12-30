// Rappels et notifications.
import { fetchJson } from "../api.js";
import { icon } from "../icons.js";
import { seriesSuggestions } from "./series-finder.js";
import { notifBadgeEl, remindersListEl } from "../dom.js";
import { state } from "../state.js";
import { notify } from "../ui.js";
import { escapeHtml } from "../utils.js";

// --- Rappels & notifications ---
const DAY = 86400 * 1000;
// La base écrit ses dates en temps universel, sans le préciser.
const stamp = (value) => Date.parse(String(value || "").replace(" ", "T").replace(/(T[\d:.]+)$/, "$1Z"));
const dated = (time) => new Intl.DateTimeFormat("fr-FR", { day: "numeric", month: "long" }).format(time);

// Un rappel naît sept jours après la dernière progression.
function computeReminders() {
  const now = Date.now();
  return state.allWorks
    .filter((w) => w.status === "en_cours")
    .filter((w) => Number.isNaN(stamp(w.updated_at)) || now - stamp(w.updated_at) > 7 * DAY)
    .map((w) => ({
      id: w.id,
      text: `Reprendre « ${w.title} » (${w.progress}/${w.total || "?"})`,
      time: stamp(w.updated_at) + 7 * DAY,
    }));
}

// Le portrait n'a pas de date en base : on retient le jour où cet appareil l'a signalé.
function portraitSince(text) {
  const key = "portrait-notice";
  try {
    const saved = JSON.parse(localStorage.getItem(key) || "null");
    if (saved?.text === text) return saved.time;
    localStorage.setItem(key, JSON.stringify({ text, time: Date.now() }));
  } catch {
    // Sans stockage, la date du jour.
  }
  return Date.now();
}

// Toute la ligne se touche.
function reminder(text, time, open, portrait = false) {
  const li = document.createElement("li");
  const button = Object.assign(document.createElement("button"), { type: "button", className: "reminders__item" });
  if (portrait) button.dataset.portrait = "";
  button.innerHTML = `<span>${escapeHtml(text)}${Number.isNaN(time) ? "" : `<small class="muted">${escapeHtml(dated(time))}</small>`}</span><span class="reminders__go" aria-hidden="true">›</span>`;
  button.addEventListener("click", open);
  li.append(button);
  return li;
}

// Une série possible : « Regrouper », ou l'écarter.
function seriesReminder({ name, text, open, refuse }) {
  const li = document.createElement("li");
  li.className = "reminders__series";
  li.innerHTML = `<span>${escapeHtml(text)}</span>
    <button type="button" class="btn" data-group>Regrouper</button>
    <button type="button" class="btn btn--ghost" data-skip aria-label="Ne pas regrouper ${escapeHtml(name)}">${icon("close")}</button>`;
  li.querySelector("[data-group]").addEventListener("click", open);
  li.querySelector("[data-skip]").addEventListener("click", () => {
    refuse();
    renderReminders();
  });
  return li;
}

export function renderReminders() {
  const items = computeReminders();
  const portrait = state.portraitReminder;
  const series = seriesSuggestions();
  notifBadgeEl.textContent = String(items.length + series.length + (portrait ? 1 : 0));
  renderBell();
  const rows = items.map(({ id, text, time }) =>
    reminder(text, time, () => document.dispatchEvent(new CustomEvent("reminder-open", { detail: id })))
  );
  rows.push(...series.map(seriesReminder));
  if (portrait) {
    rows.unshift(reminder(portrait, portraitSince(portrait), () => document.dispatchEvent(new CustomEvent("portrait-see")), true));
  }
  if (!rows.length) rows.push(Object.assign(document.createElement("li"), { className: "muted", textContent: "Aucun rappel en attente." }));
  remindersListEl.replaceChildren(...rows);
}

// La cloche ne se montre que s'il y a quelque chose, ou pour refermer sa page.
export function renderBell() {
  const bell = document.getElementById("btn-notifications");
  const waiting = Number(notifBadgeEl.textContent) > 0;
  bell.classList.toggle("hidden", state.page ? state.page !== "notifications" : !waiting);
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
