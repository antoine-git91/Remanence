import { mine, ownsWork } from "../users.js";

const unknown = () => Response.json({ error: "Œuvre introuvable" }, { status: 404 });

// Messages du coach. Renvoie undefined si la méthode n'est pas prise en charge.
export async function coach(request, env, url, user) {
  if (request.method === "GET") {
    const workId = url.searchParams.get("workId");
    if (!workId) return Response.json({ error: "workId manquant" }, { status: 400 });
    if (!(await ownsWork(env, user, workId))) return Response.json([]);
    const { results } = await env.DB.prepare(
      "SELECT * FROM coach_messages WHERE work_id = ? ORDER BY created_at ASC"
    )
      .bind(workId)
      .all();
    return Response.json(results);
  }
  if (request.method === "POST") {
    const { id, workId, role, content } = await request.json();
    if (!workId || !role || !content) {
      return Response.json({ error: "workId, role et content requis" }, { status: 400 });
    }
    if (!(await ownsWork(env, user, workId))) return unknown();
    const recordId = id || crypto.randomUUID();
    await env.DB.prepare("INSERT INTO coach_messages (id, work_id, role, content) VALUES (?, ?, ?, ?)")
      .bind(recordId, workId, role, content)
      .run();
    return Response.json({ ok: true, id: recordId });
  }
  if (request.method === "DELETE") {
    // Un seul message (réponse relancée).
    const id = url.searchParams.get("id");
    if (id) {
      await env.DB.prepare(`DELETE FROM coach_messages WHERE id = ? AND ${mine("coach_messages.work_id")}`).bind(id, user.id).run();
      return Response.json({ ok: true });
    }
    const workId = url.searchParams.get("workId");
    if (!workId) return Response.json({ error: "workId manquant" }, { status: 400 });
    if (!(await ownsWork(env, user, workId))) return unknown();
    await env.DB.prepare("DELETE FROM coach_messages WHERE work_id = ?").bind(workId).run();
    return Response.json({ ok: true });
  }
}
