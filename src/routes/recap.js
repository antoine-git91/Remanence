// Mémoire du bilan de période (date, synthèse, cadeau) : un petit état par compte, écrit par l'application.
const KEY = "recap_state";
const MAX = 8000;

// Renvoie undefined si la méthode n'est pas prise en charge.
export async function recap(request, env, url, user) {
  if (request.method === "GET") {
    const row = await env.DB.prepare("SELECT value FROM user_settings WHERE user_id = ? AND key = ?").bind(user.id, KEY).first();
    try {
      return Response.json(JSON.parse(row?.value || "{}"));
    } catch {
      return Response.json({});
    }
  }
  if (request.method === "PUT") {
    const body = await request.json().catch(() => null);
    const value = JSON.stringify(body);
    if (!body || typeof body !== "object" || Array.isArray(body) || value.length > MAX) {
      return Response.json({ error: "Bilan refusé" }, { status: 400 });
    }
    await env.DB.prepare(
      "INSERT INTO user_settings (user_id, key, value) VALUES (?, ?, ?) ON CONFLICT(user_id, key) DO UPDATE SET value=excluded.value"
    )
      .bind(user.id, KEY, value)
      .run();
    return Response.json({ ok: true });
  }
}
