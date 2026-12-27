import { mine, ownsWork } from "../users.js";

const unknown = () => Response.json({ error: "Œuvre introuvable" }, { status: 404 });

// Réflexions et journal. Renvoie undefined si la méthode n'est pas prise en charge.
export async function reflections(request, env, url, user) {
  if (request.method === "GET") {
    const workId = url.searchParams.get("workId");
    if (!workId) {
      // Journal : toutes les réflexions, avec leur œuvre.
      const { results } = await env.DB.prepare(
        "SELECT r.id, r.work_id, r.content, r.created_at, w.title, w.universe FROM reflections r JOIN works w ON w.id = r.work_id WHERE " + mine("w.id") + " ORDER BY r.created_at DESC"
      ).bind(user.id).all();
      return Response.json(results);
    }
    if (!(await ownsWork(env, user, workId))) return Response.json([]);
    const { results } = await env.DB.prepare(
      "SELECT * FROM reflections WHERE work_id = ? ORDER BY created_at DESC"
    )
      .bind(workId)
      .all();
    return Response.json(results);
  }
  if (request.method === "POST") {
    const { id, workId, content } = await request.json();
    if (!workId || !content) return Response.json({ error: "workId et content requis" }, { status: 400 });
    if (!(await ownsWork(env, user, workId))) return unknown();
    const recordId = id || crypto.randomUUID();
    await env.DB.prepare("INSERT INTO reflections (id, work_id, content) VALUES (?, ?, ?)")
      .bind(recordId, workId, content)
      .run();
    return Response.json({ ok: true, id: recordId });
  }
  if (request.method === "DELETE") {
    const id = url.searchParams.get("id");
    if (!id) return Response.json({ error: "id manquant" }, { status: 400 });
    await env.DB.prepare(`DELETE FROM reflections WHERE id = ? AND ${mine("reflections.work_id")}`).bind(id, user.id).run();
    return Response.json({ ok: true });
  }
}
