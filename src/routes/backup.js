// Sauvegarde et restauration. La restauration ajoute ce qui manque : elle n'écrase et ne supprime rien.
import { mine } from "../users.js";

const TABLES = {
  works: ["id", "universe", "title", "status", "tmdb_id", "tmdb_url", "poster_url", "progress", "total", "data_json", "updated_at"],
  reflections: ["id", "work_id", "content", "created_at"],
  coach_messages: ["id", "work_id", "role", "content", "created_at"],
  dismissed: ["universe", "title"],
};

// D1 (offre gratuite) limite le nombre de requêtes par appel : le navigateur envoie par paquets.
const MAX_ROWS = 40;

// Chaque compte ne sauvegarde que ses données.
function exportQuery(env, table, user) {
  if (table === "works") return env.DB.prepare(`SELECT * FROM works WHERE ${mine("works.id")}`).bind(user.id);
  if (table === "reflections") {
    return env.DB.prepare(`SELECT *, EXISTS (SELECT 1 FROM private_reflections p WHERE p.id = reflections.id) AS private FROM reflections WHERE ${mine("reflections.work_id")}`).bind(user.id);
  }
  if (table !== "dismissed") return env.DB.prepare(`SELECT * FROM ${table} WHERE ${mine(`${table}.work_id`)}`).bind(user.id);
  if (user.owner) return env.DB.prepare("SELECT universe, title FROM dismissed");
  return env.DB.prepare("SELECT universe, title FROM user_dismissed WHERE user_id = ?").bind(user.id);
}

function importStatement(env, table, row, user) {
  let columns = TABLES[table];
  let values = columns.map((c) => row?.[c] ?? null);
  let target = table;
  if (table === "dismissed" && !user.owner) {
    target = "user_dismissed";
    columns = ["user_id", ...columns];
    values = [user.id, ...values];
  }
  let sql = `INSERT OR IGNORE INTO ${target} (${columns.join(", ")}) `;
  // Impressions et messages ne se rattachent qu'à une œuvre du compte.
  if (table === "reflections" || table === "coach_messages") {
    sql += `SELECT ${columns.map(() => "?").join(", ")} WHERE EXISTS (SELECT 1 FROM works WHERE works.id = ? AND ${mine("works.id")})`;
    values = [...values, row?.work_id ?? null, user.id];
  } else {
    sql += `VALUES (${columns.map(() => "?").join(", ")})`;
  }
  return env.DB.prepare(sql).bind(...values);
}

export async function backup(request, env, path, user) {
  if (path === "/api/export" && request.method === "GET") {
    const data = { app: "remanence", version: 1, exportedAt: new Date().toISOString() };
    for (const table of Object.keys(TABLES)) {
      data[table] = (await exportQuery(env, table, user).all()).results;
    }
    return Response.json(data);
  }
  if (path === "/api/import" && request.method === "POST") {
    const { table, rows } = await request.json();
    if (!Object.hasOwn(TABLES, table) || !Array.isArray(rows) || rows.length > MAX_ROWS) {
      return Response.json({ error: "Sauvegarde invalide" }, { status: 400 });
    }
    // Les œuvres réellement nouvelles sont attribuées au compte, en une seule requête.
    if (table === "works" && !user.owner) {
      await env.DB.prepare(
        "INSERT OR IGNORE INTO owners (work_id, user_id) SELECT value, ? FROM json_each(?) WHERE value IS NOT NULL AND value NOT IN (SELECT id FROM works)"
      )
        .bind(user.id, JSON.stringify(rows.map((row) => row?.id ?? null)))
        .run();
    }
    let added = 0;
    for (const row of rows) {
      const result = await importStatement(env, table, row, user).run();
      added += result.meta?.changes || 0;
    }
    // Les cadenas suivent la sauvegarde, en une seule requête.
    const locked = table === "reflections" ? rows.filter((row) => row?.private).map((row) => row.id) : [];
    if (locked.length) {
      await env.DB.prepare(
        `INSERT OR IGNORE INTO private_reflections (id) SELECT id FROM reflections WHERE id IN (SELECT value FROM json_each(?)) AND ${mine("reflections.work_id")}`
      )
        .bind(JSON.stringify(locked), user.id)
        .run();
    }
    return Response.json({ added });
  }
}
