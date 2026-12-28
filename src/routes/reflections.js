import { mine, ownsWork } from "../users.js";

const LOCKED = (id) => `EXISTS (SELECT 1 FROM private_reflections p WHERE p.id = ${id}) AS private`;
const unknown = () => Response.json({ error: "Œuvre introuvable" }, { status: 404 });

// Impressions et journal. Renvoie undefined si la méthode n'est pas prise en charge.
export async function reflections(request, env, url, user) {
  if (request.method === "GET") {
    const workId = url.searchParams.get("workId");
    if (!workId) {
      // Journal : toutes les impressions, avec leur œuvre.
      const { results } = await env.DB.prepare(
        "SELECT r.id, r.work_id, r.content, r.created_at, w.title, w.universe, " + LOCKED("r.id") + " FROM reflections r JOIN works w ON w.id = r.work_id WHERE " + mine("w.id") + " ORDER BY r.created_at DESC"
      ).bind(user.id).all();
      return Response.json(results);
    }
    if (!(await ownsWork(env, user, workId))) return Response.json([]);
    const { results } = await env.DB.prepare(
      `SELECT *, ${LOCKED("reflections.id")} FROM reflections WHERE work_id = ? ORDER BY created_at DESC`
    )
      .bind(workId)
      .all();
    return Response.json(results);
  }
  if (request.method === "POST") {
    const { id, workId, content, private: locked } = await request.json();
    if (!workId || !content) return Response.json({ error: "workId et content requis" }, { status: 400 });
    if (!(await ownsWork(env, user, workId))) return unknown();
    const recordId = id || crypto.randomUUID();
    await env.DB.prepare("INSERT INTO reflections (id, work_id, content) VALUES (?, ?, ?)")
      .bind(recordId, workId, content)
      .run();
    if (locked) await env.DB.prepare("INSERT OR IGNORE INTO private_reflections (id) VALUES (?)").bind(recordId).run();
    return Response.json({ ok: true, id: recordId });
  }
  // Poser ou retirer le cadenas, seulement sur ses propres impressions.
  if (request.method === "PATCH") {
    const { id, private: locked } = await request.json();
    const own = await env.DB.prepare(`SELECT 1 AS ok FROM reflections WHERE id = ? AND ${mine("reflections.work_id")}`).bind(String(id), user.id).first();
    if (!own) return Response.json({ error: "Impression introuvable" }, { status: 404 });
    await env.DB.prepare(locked ? "INSERT OR IGNORE INTO private_reflections (id) VALUES (?)" : "DELETE FROM private_reflections WHERE id = ?")
      .bind(String(id))
      .run();
    return Response.json({ ok: true });
  }
  if (request.method === "DELETE") {
    await env.DB.prepare(`DELETE FROM private_reflections WHERE id IN (SELECT id FROM reflections WHERE id = ? AND ${mine("reflections.work_id")})`).bind(url.searchParams.get("id"), user.id).run();
    const id = url.searchParams.get("id");
    if (!id) return Response.json({ error: "id manquant" }, { status: 400 });
    await env.DB.prepare(`DELETE FROM reflections WHERE id = ? AND ${mine("reflections.work_id")}`).bind(id, user.id).run();
    return Response.json({ ok: true });
  }
}
