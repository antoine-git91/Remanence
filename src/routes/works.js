// Date « Terminé le » : "" = inconnue et laissée ainsi ; non précisée = celle du passage en Terminé.
async function finishDate(env, work) {
  if (work.status !== "termine") return undefined;
  if (typeof work.finishedAt === "string") return work.finishedAt;
  const prior = work.id ? await env.DB.prepare("SELECT status, data_json FROM works WHERE id = ?").bind(work.id).first() : null;
  if (prior?.status === "termine") return JSON.parse(prior.data_json || "{}").finishedAt;
  return new Intl.DateTimeFormat("fr-CA", { timeZone: "Europe/Paris" }).format(new Date());
}

// Œuvres. Renvoie undefined si la méthode n'est pas prise en charge.
export async function works(request, env, url) {
  if (request.method === "GET") {
    const universe = url.searchParams.get("universe");
    const stmt = universe
      ? env.DB.prepare("SELECT * FROM works WHERE universe = ? ORDER BY updated_at DESC").bind(universe)
      : env.DB.prepare("SELECT * FROM works ORDER BY updated_at DESC");
    const { results } = await stmt.all();
    return Response.json(results);
  }
  if (request.method === "POST") {
    const work = await request.json();
    const id = work.id || crypto.randomUUID();
    const finishedAt = await finishDate(env, work);
    await env.DB.prepare(
      `INSERT INTO works (id, universe, title, status, tmdb_id, tmdb_url, poster_url, progress, total, data_json, updated_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, CURRENT_TIMESTAMP)
       ON CONFLICT(id) DO UPDATE SET
         universe=excluded.universe, title=excluded.title, status=excluded.status,
         tmdb_id=excluded.tmdb_id, tmdb_url=excluded.tmdb_url, poster_url=excluded.poster_url,
         progress=excluded.progress, total=excluded.total, data_json=excluded.data_json,
         updated_at=CURRENT_TIMESTAMP`
    )
      .bind(
        id,
        work.universe || "livre",
        work.title,
        work.status || "en_cours",
        work.tmdbId || null,
        work.tmdbUrl || null,
        work.posterUrl || null,
        Number(work.progress) || 0,
        Number(work.total) || 0,
        JSON.stringify({ ...work, id, posterUrl: undefined, finishedAt })
      )
      .run();
    return Response.json({ ok: true, id });
  }
  if (request.method === "DELETE") {
    const id = url.searchParams.get("id");
    if (!id) return Response.json({ error: "id manquant" }, { status: 400 });
    await env.DB.prepare("DELETE FROM reflections WHERE work_id = ?").bind(id).run();
    await env.DB.prepare("DELETE FROM coach_messages WHERE work_id = ?").bind(id).run();
    await env.DB.prepare("DELETE FROM works WHERE id = ?").bind(id).run();
    return Response.json({ ok: true });
  }
}
