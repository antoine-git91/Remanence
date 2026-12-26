// Messages du coach. Renvoie undefined si la méthode n'est pas prise en charge.
export async function coach(request, env, url) {
  if (request.method === "GET") {
    const workId = url.searchParams.get("workId");
    if (!workId) return Response.json({ error: "workId manquant" }, { status: 400 });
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
    const recordId = id || crypto.randomUUID();
    await env.DB.prepare("INSERT INTO coach_messages (id, work_id, role, content) VALUES (?, ?, ?, ?)")
      .bind(recordId, workId, role, content)
      .run();
    return Response.json({ ok: true, id: recordId });
  }
  if (request.method === "DELETE") {
    const workId = url.searchParams.get("workId");
    if (!workId) return Response.json({ error: "workId manquant" }, { status: 400 });
    await env.DB.prepare("DELETE FROM coach_messages WHERE work_id = ?").bind(workId).run();
    return Response.json({ ok: true });
  }
}
