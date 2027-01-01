// Rappels et notifications.
import { showBell } from "../../ui/menu.js";
import { noticeUnread, showAiNotice } from "../ia/ai-notice.js";
import { cover } from "../../ui/cover.js";
import { fetchJson } from "../../js/data/api.js";
import { icon } from "../../js/core/icons.js";
import { seriesSuggestions } from "../liste/series-finder.js";
import { notifBadgeEl, remindersListEl } from "../../js/core/dom.js";
import { state } from "../../js/core/state.js";
import { notify } from "../../ui/messages.js";
import { escapeHtml, statusLabel } from "../../js/core/utils.js";
import { forgetPush } from "../../js/core/session.js";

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

// Ce qu'on a écarté : un livre revient au bout d'une semaine, le portrait à sa prochaine nouveauté.
const read = (key, empty) => {
  try {
    return JSON.parse(localStorage.getItem(key) || "null") ?? empty;
  } catch {
    return empty;
  }
};
const write = (key, value) => {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // Sans stockage, le rappel reviendra.
  }
};
const SNOOZED = "reminders-snoozed";
const PORTRAIT = "portrait-dismissed";
const snoozed = (id) => Date.now() - (read(SNOOZED, {})[id] || 0) < 7 * DAY;

// Toute la ligne se touche ; la glisser de côté l'écarte.
function reminder({ text, sub, open, dismiss, restore }) {
  const li = document.createElement("li");
  li.className = "reminders__row";
  li.innerHTML = `<span class="reminders__under" aria-hidden="true">Écarter</span>
    <button type="button" class="reminders__item"><span>${escapeHtml(text)}<small class="muted">${escapeHtml(sub)}</small></span><span class="reminders__go" aria-hidden="true">›</span></button>`;
  const button = li.querySelector("button");
  button.addEventListener("click", open);
  const away = () => {
    dismiss();
    renderReminders();
    offerUndo(() => {
      restore();
      renderReminders();
    });
  };
  // Au clavier, « Suppr » fait de même.
  button.addEventListener("keydown", (e) => e.key === "Delete" && away());
  swipeAway(li, button, away);
  return li;
}

function swipeAway(li, button, away) {
  let drag = null;
  let moved = false;
  button.addEventListener("pointerdown", (e) => {
    moved = false;
    drag = { id: e.pointerId, x: e.clientX, y: e.clientY, dx: 0 };
  });
  button.addEventListener("pointermove", (e) => {
    if (!drag || e.pointerId !== drag.id) return;
    const dx = e.clientX - drag.x;
    if (!moved) {
      if (Math.abs(dx) < 12 || Math.abs(dx) < Math.abs(e.clientY - drag.y)) return;
      moved = true;
      button.setPointerCapture(e.pointerId);
      li.classList.add("reminders__row--drag");
    }
    drag.dx = dx;
    li.dataset.side = dx < 0 ? "right" : "left";
    button.style.translate = `${dx}px 0`;
  });
  const release = (e) => {
    if (!drag || e.pointerId !== drag.id) return;
    const { dx } = drag;
    drag = null;
    if (!moved) return;
    if (e.type === "pointerup" && Math.abs(dx) > button.offsetWidth / 3) return away();
    button.style.translate = "";
    li.classList.remove("reminders__row--drag");
  };
  button.addEventListener("pointerup", release);
  button.addEventListener("pointercancel", release);
  // Le doigt relevé après un glissement n'ouvre rien.
  button.addEventListener("click", (e) => moved && (e.stopImmediatePropagation(), (moved = false)), true);
}

// Un glissement part vite : quelques secondes pour revenir en arrière.
let undoTimer = 0;
function offerUndo(restore) {
  const bar = document.getElementById("reminders-undo");
  bar.classList.remove("hidden");
  clearTimeout(undoTimer);
  undoTimer = setTimeout(() => bar.classList.add("hidden"), 5000);
  bar.querySelector("button").onclick = () => {
    bar.classList.add("hidden");
    restore();
  };
}

// Le détail d'une série possible : ses titres, puis regrouper ou ne plus proposer.
function openSeries({ works, open, refuse }) {
  const sheet = document.getElementById("modal-serie");
  sheet.dataset.tone = works[0].universe;
  document.getElementById("serie-list").innerHTML = works
    .map(
      (w) => `<li>${cover(w.poster_url, { universe: w.universe, cls: "serie-list__none" })}
        <span>${escapeHtml(w.title)}<small class="muted">${escapeHtml(statusLabel(w.status))}</small></span></li>`
    )
    .join("");
  document.getElementById("serie-group").onclick = () => {
    sheet.close();
    open();
  };
  document.getElementById("serie-skip").onclick = () => {
    sheet.close();
    refuse();
    renderReminders();
  };
  sheet.showModal();
}

// La notice sur l'IA ne s'écarte pas : elle part quand on l'a lue.
function noticeRow() {
  const li = document.createElement("li");
  li.className = "reminders__row";
  li.innerHTML = `<button type="button" class="reminders__item" data-notice><span>Comment Rémanence utilise l'IA, à lire</span><span class="reminders__go" aria-hidden="true">›</span></button>`;
  li.querySelector("button").addEventListener("click", showAiNotice);
  return li;
}
document.addEventListener("notice-read", () => renderReminders());

export function renderReminders() {
  const items = computeReminders().filter((item) => !snoozed(item.id));
  const portrait = state.portraitReminder && read(PORTRAIT, "") !== state.portraitReminder ? state.portraitReminder : "";
  const series = seriesSuggestions();
  const notice = noticeUnread();
  notifBadgeEl.textContent = String(items.length + series.length + (portrait ? 1 : 0) + (notice ? 1 : 0));
  renderBell();
  const rows = items.map(({ id, text, time }) =>
    reminder({
      text,
      sub: Number.isNaN(time) ? "" : dated(time),
      open: () => document.dispatchEvent(new CustomEvent("reminder-open", { detail: id })),
      dismiss: () => write(SNOOZED, { ...read(SNOOZED, {}), [id]: Date.now() }),
      restore: () => {
        const all = read(SNOOZED, {});
        delete all[id];
        write(SNOOZED, all);
      },
    })
  );
  rows.push(
    ...series.map((s) =>
      reminder({ text: `« ${s.name} » forme peut-être une série`, sub: `${s.works.length} titres`, open: () => openSeries(s), dismiss: s.refuse, restore: s.restore })
    )
  );
  if (portrait) {
    const row = reminder({
      text: portrait,
      sub: dated(portraitSince(portrait)),
      open: () => document.dispatchEvent(new CustomEvent("portrait-see")),
      dismiss: () => write(PORTRAIT, portrait),
      restore: () => write(PORTRAIT, ""),
    });
    row.querySelector("button").dataset.portrait = "";
    rows.unshift(row);
  }
  if (notice) rows.unshift(noticeRow());
  if (!rows.length) rows.push(Object.assign(document.createElement("li"), { className: "muted", textContent: "Aucun rappel en attente." }));
  remindersListEl.replaceChildren(...rows);
  offerPush();
}

// La cloche ne se montre que s'il y a quelque chose, ou pour refermer sa page.
export function renderBell() {
  const waiting = Number(notifBadgeEl.textContent) > 0;
  showBell(state.page ? state.page === "notifications" : waiting);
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
const LATER = "push-later";

async function subscribed() {
  if (!supported()) return false;
  const registration = await navigator.serviceWorker.getRegistration();
  return Boolean(await registration?.pushManager.getSubscription());
}

// Tant que les relances ne sont pas activées ici, une ligne le propose en tête ; on peut l'écarter.
async function offerPush() {
  if (!supported() || read(LATER, false) || (await subscribed().catch(() => true))) return;
  if (remindersListEl.querySelector(".reminders__offer")) return;
  const li = document.createElement("li");
  li.className = "reminders__offer";
  li.innerHTML = `<button type="button" class="linkish" data-enable>Activer les relances sur ce téléphone</button>
    <button type="button" class="btn btn--ghost" data-later aria-label="Plus tard">${icon("close")}</button>`;
  li.querySelector("[data-enable]").addEventListener("click", () => turn(true));
  li.querySelector("[data-later]").addEventListener("click", () => {
    write(LATER, true);
    li.remove();
  });
  remindersListEl.prepend(li);
}

async function turn(on) {
  const box = document.getElementById("relances-on");
  try {
    if (on) {
      if (!supported()) throw new Error(UNSUPPORTED);
      if ((await Notification.requestPermission()) !== "granted") throw new Error("Permission refusée");
      await subscribe();
      notify("Relances du coach activées sur cet appareil");
      remindersListEl.querySelector(".reminders__offer")?.remove();
    } else {
      await forgetPush();
      notify("Relances arrêtées sur cet appareil");
    }
  } catch (err) {
    notify(on && err.message === UNSUPPORTED ? UNSUPPORTED : `Impossible : ${err.message}`, true);
  }
  box.checked = await subscribed().catch(() => false);
}

document.getElementById("btn-relances").addEventListener("click", async () => {
  const box = document.getElementById("relances-on");
  box.checked = await subscribed().catch(() => false);
  box.disabled = !supported();
  if (!supported()) document.getElementById("relances-note").textContent = UNSUPPORTED;
  document.getElementById("modal-relances").showModal();
});
document.getElementById("relances-on").addEventListener("change", (e) => turn(e.target.checked));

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
