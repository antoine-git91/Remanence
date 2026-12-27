// Sauvegarde et restauration. La restauration ajoute ce qui manque : elle n'écrase et ne supprime rien.
import { dismissed } from "./dismissed.js";

const TABLES = {
  works: ["id", "universe", "title", "status", "tmdb_id", "tmdb_url", "poster_url", "progress", "total", "data_json", "updated_at"],
  reflections: ["id", "work_id", "content", "created_at"],
  coach_messages: ["id", "work_id", "role", "content", "created_at"],
  dismissed: ["universe", "title"],
};

// D1 (offre gratuite) limite le nombre de requêtes par appel : le navigateur envoie par paquets.
const MAX_ROWS = 40;

// La table des propositions refusées n'est créée qu'au premier usage.
const ensureDismissed = (env) => dismissed(new Request("https://local/"), env);

export async function backup(request, env, path) {
  await ensureDismissed(env);
  if (path === "/api/export" && request.method === "GET") {
    const data = { app: "remanence", version: 1, exportedAt: new Date().toISOString() };
    for (const table of Object.keys(TABLES)) {
      data[table] = (await env.DB.prepare(`SELECT * FROM ${table}`).all()).results;
    }
    return Response.json(data);
  }
  if (path === "/api/import" && request.method === "POST") {
    const { table, rows } = await request.json();
    if (!Object.hasOwn(TABLES, table) || !Array.isArray(rows) || rows.length > MAX_ROWS) {
      return Response.json({ error: "Sauvegarde invalide" }, { status: 400 });
    }
    const columns = TABLES[table];
    const sql = `INSERT OR IGNORE INTO ${table} (${columns.join(", ")}) VALUES (${columns.map(() => "?").join(", ")})`;
    let added = 0;
    for (const row of rows) {
      const result = await env.DB.prepare(sql)
        .bind(...columns.map((c) => row?.[c] ?? null))
        .run();
      added += result.meta?.changes || 0;
    }
    return Response.json({ added });
  }
}
