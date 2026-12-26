// Propositions refusées. Renvoie undefined si la méthode n'est pas prise en charge.
export async function dismissed(request, env) {
  await env.DB.prepare(
    "CREATE TABLE IF NOT EXISTS dismissed (universe TEXT NOT NULL, title TEXT NOT NULL, PRIMARY KEY (universe, title))"
  ).run();
  if (request.method === "GET") {
    const { results } = await env.DB.prepare("SELECT universe, title FROM dismissed").all();
    return Response.json(results);
  }
  if (request.method === "POST") {
    const { universe, title } = await request.json();
    if (!universe || !title) return Response.json({ error: "universe et title requis" }, { status: 400 });
    await env.DB.prepare("INSERT OR IGNORE INTO dismissed (universe, title) VALUES (?, ?)").bind(universe, title).run();
    return Response.json({ ok: true });
  }
}
