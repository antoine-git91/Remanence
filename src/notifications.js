// Abonnements aux notifications, stockés dans D1, et envoi à tous les appareils.
import { createVapidKeys, sendPush } from "./webpush.js";

export async function ensureTables(env) {
  await env.DB.prepare("CREATE TABLE IF NOT EXISTS settings (name TEXT PRIMARY KEY, value TEXT NOT NULL)").run();
  await env.DB.prepare(
    "CREATE TABLE IF NOT EXISTS push_subscriptions (endpoint TEXT PRIMARY KEY, p256dh TEXT NOT NULL, auth TEXT NOT NULL)"
  ).run();
}

// Créées au premier besoin : aucune clé à configurer à la main.
export async function vapidKeys(env) {
  await ensureTables(env);
  const read = () => env.DB.prepare("SELECT value FROM settings WHERE name = 'vapid'").first();
  let row = await read();
  if (!row) {
    await env.DB.prepare("INSERT OR IGNORE INTO settings (name, value) VALUES ('vapid', ?)")
      .bind(JSON.stringify(await createVapidKeys()))
      .run();
    row = await read();
  }
  return JSON.parse(row.value);
}

// Aux appareils d'un compte ("" : le propriétaire). Renvoie le nombre d'appareils qui ont accepté.
export async function notifyDevices(env, message, userId = "") {
  const keys = await vapidKeys(env);
  const { results } = await env.DB.prepare(
    "SELECT * FROM push_subscriptions p WHERE COALESCE((SELECT user_id FROM push_owners o WHERE o.endpoint = p.endpoint), '') = ?"
  )
    .bind(userId)
    .all();
  let sent = 0;
  for (const subscription of results) {
    try {
      const res = await sendPush(subscription, keys, message);
      if (res.ok) sent += 1;
      else if (res.status === 404 || res.status === 410) {
        await env.DB.prepare("DELETE FROM push_subscriptions WHERE endpoint = ?").bind(subscription.endpoint).run();
      } else console.log("Notification refusée", res.status, await res.text());
    } catch (err) {
      console.log("Notification impossible", err.message);
    }
  }
  return sent;
}
