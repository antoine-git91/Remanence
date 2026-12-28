// Comptes. Le propriétaire (mot de passe APP_PASSWORD) a l'identifiant "" : ses données, d'avant les
// comptes, restent telles quelles. Les tables existantes ne changent pas : l'appartenance est à côté.
const SCHEMA = [
  "CREATE TABLE IF NOT EXISTS users (id TEXT PRIMARY KEY, name TEXT NOT NULL UNIQUE, salt TEXT NOT NULL, hash TEXT NOT NULL)",
  // Une œuvre sans ligne ici est au propriétaire ; impressions et messages suivent leur œuvre.
  "CREATE TABLE IF NOT EXISTS owners (work_id TEXT PRIMARY KEY, user_id TEXT NOT NULL)",
  "CREATE TABLE IF NOT EXISTS user_dismissed (user_id TEXT NOT NULL, universe TEXT NOT NULL, title TEXT NOT NULL, PRIMARY KEY (user_id, universe, title))",
  "CREATE TABLE IF NOT EXISTS push_owners (endpoint TEXT PRIMARY KEY, user_id TEXT NOT NULL)",
  "CREATE TABLE IF NOT EXISTS user_settings (user_id TEXT NOT NULL, key TEXT NOT NULL, value TEXT NOT NULL, PRIMARY KEY (user_id, key))",
  // Connexion : l'empreinte du jeton (jamais le jeton), et les essais de mot de passe par adresse.
  "CREATE TABLE IF NOT EXISTS sessions (token TEXT PRIMARY KEY, user_id TEXT NOT NULL, name TEXT NOT NULL, proof TEXT NOT NULL, expires INTEGER NOT NULL)",
  "CREATE TABLE IF NOT EXISTS login_attempts (source TEXT PRIMARY KEY, count INTEGER NOT NULL, since INTEGER NOT NULL)",
  // Impressions gardées pour soi : jamais envoyées à l'IA.
  "CREATE TABLE IF NOT EXISTS private_reflections (id TEXT PRIMARY KEY)",
  "CREATE TABLE IF NOT EXISTS dismissed (universe TEXT NOT NULL, title TEXT NOT NULL, PRIMARY KEY (universe, title))",
];

// Une fois par instance du worker : D1 (offre gratuite) compte les requêtes.
const ready = new WeakSet();
export async function ensureSchema(env) {
  if (ready.has(env.DB)) return;
  for (const sql of SCHEMA) await env.DB.prepare(sql).run();
  ready.add(env.DB);
}

export async function sha256(text) {
  const bytes = new Uint8Array(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(text)));
  return [...bytes].map((b) => b.toString(16).padStart(2, "0")).join("");
}

// Condition SQL « cette œuvre est à ce compte » ; prend l'identifiant du compte en paramètre.
export const mine = (workId) => `COALESCE((SELECT user_id FROM owners WHERE owners.work_id = ${workId}), '') = ?`;

export async function ownsWork(env, user, workId) {
  return Boolean(
    await env.DB.prepare(`SELECT 1 AS ok FROM works WHERE id = ? AND ${mine("works.id")}`).bind(workId, user.id).first()
  );
}
