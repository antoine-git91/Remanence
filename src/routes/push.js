// Abonnement de l'appareil et notification d'essai.
import { ensureTables, notifyDevices, vapidKeys } from "../notifications.js";

export async function push(request, env, path, user) {
  if (path === "/api/push/key" && request.method === "GET") {
    return Response.json({ publicKey: (await vapidKeys(env)).publicKey });
  }
  if (path === "/api/push/test" && request.method === "POST") {
    const sent = await notifyDevices(env, { title: "Rémanence", body: "Les relances du coach sont bien activées." }, user.id);
    return Response.json({ sent });
  }
  // Déconnexion : cet appareil ne doit plus recevoir les relances du compte.
  if (path === "/api/push" && request.method === "DELETE") {
    const { endpoint } = await request.json();
    await ensureTables(env);
    const mine = "SELECT endpoint FROM push_owners WHERE endpoint = ? AND user_id = ?";
    await env.DB.prepare(`DELETE FROM push_subscriptions WHERE endpoint IN (${mine})`).bind(String(endpoint), user.id).run();
    await env.DB.prepare("DELETE FROM push_owners WHERE endpoint = ? AND user_id = ?").bind(String(endpoint), user.id).run();
    return Response.json({ ok: true });
  }
  if (path === "/api/push" && request.method === "POST") {
    const { endpoint, keys } = await request.json();
    if (!String(endpoint).startsWith("https://") || !keys?.p256dh || !keys?.auth) {
      return Response.json({ error: "Abonnement invalide" }, { status: 400 });
    }
    await ensureTables(env);
    await env.DB.prepare("INSERT OR REPLACE INTO push_subscriptions (endpoint, p256dh, auth) VALUES (?, ?, ?)")
      .bind(endpoint, keys.p256dh, keys.auth)
      .run();
    // L'appareil reçoit les relances du compte qui vient de l'activer.
    await env.DB.prepare("INSERT OR REPLACE INTO push_owners (endpoint, user_id) VALUES (?, ?)").bind(endpoint, user.id).run();
    return Response.json({ ok: true });
  }
  return Response.json({ error: "Route inconnue" }, { status: 404 });
}
