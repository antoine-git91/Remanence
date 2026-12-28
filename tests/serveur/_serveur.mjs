// Aide des tests d'écran : le vrai worker derrière un serveur HTTPS local, avec une base en mémoire.
import { createServer } from "node:https";
import { readFileSync, existsSync } from "node:fs";
import { DatabaseSync } from "node:sqlite";
import worker from "./src/index.js";

const [racine, cle, certificat] = process.argv.slice(2);
const db = new DatabaseSync(":memory:");
db.exec(`CREATE TABLE works (id TEXT PRIMARY KEY, universe TEXT, title TEXT, status TEXT, tmdb_id INTEGER, tmdb_url TEXT, poster_url TEXT, progress INTEGER, total INTEGER, data_json TEXT, updated_at TEXT);
CREATE TABLE reflections (id TEXT PRIMARY KEY, work_id TEXT, content TEXT, created_at TEXT DEFAULT CURRENT_TIMESTAMP);
CREATE TABLE coach_messages (id TEXT PRIMARY KEY, work_id TEXT, role TEXT, content TEXT, created_at TEXT DEFAULT CURRENT_TIMESTAMP);
INSERT INTO works VALUES ('w1','livre','Dune','en_cours',null,null,null,10,300,'{}','2026-12-01 10:00:00');`);
const DB = { prepare(sql) { let a = []; const q = () => db.prepare(sql); const o = { bind: (...x) => ((a = x), o), run: async () => ({ meta: { changes: q().run(...a).changes } }), first: async () => q().get(...a) ?? null, all: async () => ({ results: q().all(...a) }) }; return o; } };
const TYPES = { html: "text/html; charset=utf-8", js: "text/javascript", css: "text/css", png: "image/png", webmanifest: "application/manifest+json" };
const ASSETS = {
  fetch(request) {
    let path = new URL(request.url).pathname;
    path = path === "/" ? "/index.html" : path === "/login" ? "/login.html" : path;
    if (!existsSync(racine + path)) return new Response("absent", { status: 404 });
    return new Response(readFileSync(racine + path), { headers: { "Content-Type": TYPES[path.split(".").pop()] } });
  },
};
const env = { DB, ASSETS, APP_PASSWORD: "mot-de-passe-de-test" };

const server = createServer({ key: readFileSync(cle), cert: readFileSync(certificat) }, async (req, res) => {
  const chunks = [];
  for await (const chunk of req) chunks.push(chunk);
  const headers = Object.fromEntries(Object.entries(req.headers).filter(([name]) => !name.startsWith(":")));
  const body = ["GET", "HEAD"].includes(req.method) ? undefined : Buffer.concat(chunks);
  const response = await worker.fetch(new Request(`https://${req.headers.host}${req.url}`, { method: req.method, headers, body }), env);
  res.writeHead(response.status, Object.fromEntries(response.headers));
  res.end(Buffer.from(await response.arrayBuffer()));
});
server.listen(0, "127.0.0.1", () => console.log(server.address().port));
