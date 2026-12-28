// Qui est connecté, et gestion des comptes par le propriétaire.
import { ensureSchema, mine, sha256 } from "../users.js";

// Sans caractères qui se confondent (0 o 1 l i), facile à taper sur un téléphone.
const ALPHABET = "abcdefghjkmnpqrstuvwxyz23456789";
export function newPassword() {
  const letters = [...crypto.getRandomValues(new Uint8Array(12))].map((n) => ALPHABET[n % ALPHABET.length]);
  return [0, 4, 8].map((i) => letters.slice(i, i + 4).join("")).join("-");
}

async function forgetDevices(env, id) {
  // La table des abonnements n'existe qu'après la première activation des notifications.
  await env.DB.prepare("DELETE FROM push_subscriptions WHERE endpoint IN (SELECT endpoint FROM push_owners WHERE user_id = ?)")
    .bind(id)
    .run()
    .catch(() => {});
  await env.DB.prepare("DELETE FROM push_owners WHERE user_id = ?").bind(id).run();
}

async function remove(env, id) {
  const works = "(SELECT work_id FROM owners WHERE user_id = ?)";
  await env.DB.prepare(`DELETE FROM private_reflections WHERE id IN (SELECT id FROM reflections WHERE work_id IN ${works})`).bind(id).run();
  for (const table of ["reflections", "coach_messages"]) {
    await env.DB.prepare(`DELETE FROM ${table} WHERE work_id IN ${works}`).bind(id).run();
  }
  // La table des relances n'existe qu'après le premier passage du soir.
  await env.DB.prepare(`DELETE FROM nudges WHERE work_id IN ${works}`).bind(id).run().catch(() => {});
  await env.DB.prepare(`DELETE FROM works WHERE id IN ${works} AND ${mine("works.id")}`).bind(id, id).run();
  await forgetDevices(env, id);
  for (const table of ["owners", "user_dismissed", "user_settings", "sessions"]) {
    await env.DB.prepare(`DELETE FROM ${table} WHERE user_id = ?`).bind(id).run();
  }
  await env.DB.prepare("DELETE FROM users WHERE id = ?").bind(id).run();
}

export async function account(request, env, url, path, user) {
  if (path === "/api/me") return Response.json({ name: user.name, owner: user.owner });
  if (!user.owner) return Response.json({ error: "Réservé au propriétaire" }, { status: 403 });
  await ensureSchema(env);

  if (request.method === "GET") {
    const { results } = await env.DB.prepare("SELECT id, name FROM users ORDER BY name").all();
    return Response.json(results);
  }
  // Crée le compte, ou donne un nouveau mot de passe à un compte existant. Il n'est montré qu'ici.
  if (request.method === "POST") {
    const name = String((await request.json()).name || "").trim().toLowerCase();
    if (!/^[\p{L}\p{N}][\p{L}\p{N} _-]{1,29}$/u.test(name)) {
      return Response.json({ error: "Identifiant : 2 à 30 lettres ou chiffres" }, { status: 400 });
    }
    const existing = await env.DB.prepare("SELECT id FROM users WHERE name = ?").bind(name).first();
    if (existing) await forgetDevices(env, existing.id);
    const password = newPassword();
    const salt = crypto.randomUUID();
    await env.DB.prepare(
      "INSERT INTO users (id, name, salt, hash) VALUES (?, ?, ?, ?) ON CONFLICT(name) DO UPDATE SET salt=excluded.salt, hash=excluded.hash"
    )
      .bind(crypto.randomUUID(), name, salt, await sha256(salt + password))
      .run();
    return Response.json({ name, password });
  }
  if (request.method === "DELETE") {
    const id = url.searchParams.get("id");
    if (!id) return Response.json({ error: "id manquant" }, { status: 400 });
    await remove(env, id);
    return Response.json({ ok: true });
  }
  return Response.json({ error: "Méthode refusée" }, { status: 405 });
}
