// Abonnement de l'appareil et notification d'essai.
import { ensureTables, notifyDevices, vapidKeys } from "../notifications.js";

export async function push(request, env, path) {
  if (path === "/api/push/key" && request.method === "GET") {
    return Response.json({ publicKey: (await vapidKeys(env)).publicKey });
  }
  if (path === "/api/push/test" && request.method === "POST") {
    const sent = await notifyDevices(env, { title: "Rémanence", body: "Les relances du coach sont bien activées." });
    return Response.json({ sent });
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
    return Response.json({ ok: true });
  }
  return Response.json({ error: "Route inconnue" }, { status: 404 });
}
