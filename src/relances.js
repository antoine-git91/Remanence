// Relance du coach pour un livre en cours qui n'avance plus. Lancée chaque soir par le cron.
import { ensureTables, notifyDevices } from "./notifications.js";
import { ensureSchema } from "./users.js";

const DAY = 24 * 3600 * 1000;
export const STALLED_DAYS = 7;
const MAX_UNANSWERED = 2;

// D1 enregistre les dates en UTC, sans fuseau : « 2026-12-27 18:00:00 ».
const time = (value) => Date.parse(`${String(value || "").replace(" ", "T")}Z`);

export function nudgeMessage(work, count) {
  const at = Number(work.progress) > 0 ? `à la page ${work.progress}` : "au début";
  if (count === 0) {
    return `Coucou ! « ${work.title} » fait une pause depuis une semaine, et tu en es ${at}. C'est le rythme, les personnages, ou juste le temps qui manque ?`;
  }
  return `Je repense à « ${work.title} », toujours ${at}. Si quelque chose coince, raconte-moi. Et s'il ne te plaît pas, tu as le droit de le dire, et même d'arrêter.`;
}

// Une seule relance par soir et par compte, pour le livre à l'arrêt depuis le plus longtemps.
export async function sendNudge(env, now = Date.now()) {
  await ensureSchema(env);
  await ensureTables(env);
  await env.DB.prepare(
    "CREATE TABLE IF NOT EXISTS nudges (work_id TEXT PRIMARY KEY, count INTEGER NOT NULL, last_sent TEXT NOT NULL)"
  ).run();
  const { results } = await env.DB.prepare(
    `SELECT w.id, w.title, w.progress, w.updated_at, n.count, n.last_sent,
       (SELECT MAX(created_at) FROM coach_messages c WHERE c.work_id = w.id AND c.role = 'user') AS last_reply,
       COALESCE((SELECT user_id FROM owners o WHERE o.work_id = w.id), '') AS user_id
     FROM works w LEFT JOIN nudges n ON n.work_id = w.id
     WHERE w.universe = 'livre' AND w.status = 'en_cours'
     ORDER BY w.updated_at ASC`
  ).all();

  // Une marge d'une heure évite de repousser au lendemain une échéance tombée juste.
  const due = (value) => now - time(value) >= STALLED_DAYS * DAY - 3600 * 1000;

  const served = new Map(); // compte → œuvre relancée
  for (const work of results) {
    if (served.has(work.user_id)) continue;
    if (!due(work.updated_at)) continue;
    // Une réponse au coach ou une progression depuis la dernière relance remet le compteur à zéro.
    const answered = [work.updated_at, work.last_reply].some((date) => time(date) > time(work.last_sent));
    const count = answered ? 0 : work.count || 0;
    if (count >= MAX_UNANSWERED || (work.last_sent && !due(work.last_sent))) continue;

    const body = nudgeMessage(work, count);
    await env.DB.prepare("INSERT INTO coach_messages (id, work_id, role, content) VALUES (?, ?, 'model', ?)")
      .bind(crypto.randomUUID(), work.id, body)
      .run();
    const sentAt = new Date(now).toISOString().slice(0, 19).replace("T", " ");
    await env.DB.prepare("INSERT OR REPLACE INTO nudges (work_id, count, last_sent) VALUES (?, ?, ?)")
      .bind(work.id, count + 1, sentAt)
      .run();
    await notifyDevices(env, { title: "Ton coach", body, workId: work.id }, work.user_id);
    served.set(work.user_id, work.id);
  }
  return [...served.values()];
}

// Le cron tourne à 17 h et 18 h UTC : on ne garde que celui qui tombe à 19 h à Paris (été comme hiver).
export function isEveningInParis(timestamp) {
  const hour = new Intl.DateTimeFormat("fr-FR", { timeZone: "Europe/Paris", hour: "2-digit", hourCycle: "h23" });
  return parseInt(hour.format(timestamp), 10) === 19;
}
