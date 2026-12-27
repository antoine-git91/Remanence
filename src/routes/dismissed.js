// Propositions refusées. Renvoie undefined si la méthode n'est pas prise en charge.
export async function dismissed(request, env, url, user) {
  if (request.method === "GET") {
    const stmt = user.owner
      ? env.DB.prepare("SELECT universe, title FROM dismissed")
      : env.DB.prepare("SELECT universe, title FROM user_dismissed WHERE user_id = ?").bind(user.id);
    return Response.json((await stmt.all()).results);
  }
  if (request.method === "POST") {
    const { universe, title } = await request.json();
    if (!universe || !title) return Response.json({ error: "universe et title requis" }, { status: 400 });
    const stmt = user.owner
      ? env.DB.prepare("INSERT OR IGNORE INTO dismissed (universe, title) VALUES (?, ?)").bind(universe, title)
      : env.DB.prepare("INSERT OR IGNORE INTO user_dismissed (user_id, universe, title) VALUES (?, ?, ?)").bind(user.id, universe, title);
    await stmt.run();
    return Response.json({ ok: true });
  }
}
