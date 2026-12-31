// --- Connexion : le propriétaire (secret APP_PASSWORD) et les comptes créés dans l'app ---
// Le mot de passe n'est envoyé qu'à la connexion. Ensuite, un cookie porte un jeton aléatoire dont la base
// ne garde que l'empreinte. Une session tombe si elle expire, si le mot de passe change ou si le compte disparaît.
import { ensureSchema, sha256 } from "./users.js";

const COOKIE = "__Host-remanence"; // « __Host- » : HTTPS obligatoire, ce site seulement
const SESSION_SECONDS = 30 * 86400;
const MAX_FAILURES = 8; // par adresse, sur la fenêtre ci-dessous
const WINDOW_SECONDS = 15 * 60;
// Seuls fichiers servis sans session : de quoi afficher la page de connexion et l'icône de l'app.
const PUBLIC = new Set(["/login", "/js/login.js", "/js/figures.js", "/styles/tokens.css", "/fonts/crimson-semibold.ttf", "/icon-192.png", "/icon-512.png", "/manifest.webmanifest"]);

const now = () => Math.floor(Date.now() / 1000);

// On compare des empreintes, octet par octet, sans s'arrêter à la première différence.
function sameHash(a, b) {
  let diff = a.length ^ b.length;
  for (let i = 0; i < a.length; i++) diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return diff === 0;
}

// Preuve que la session du propriétaire date du mot de passe actuel. Sans le jeton (absent de la base),
// elle ne permet pas d'essayer des mots de passe.
async function ownerProof(secret, token) {
  const key = await crypto.subtle.importKey("raw", new TextEncoder().encode(secret), { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
  const bytes = new Uint8Array(await crypto.subtle.sign("HMAC", key, new TextEncoder().encode(token)));
  return [...bytes].map((b) => b.toString(16).padStart(2, "0")).join("");
}

function readToken(request) {
  const found = (request.headers.get("Cookie") || "")
    .split(";")
    .map((part) => part.trim())
    .find((part) => part.startsWith(`${COOKIE}=`));
  const token = found?.slice(COOKIE.length + 1) || "";
  return /^[0-9a-f]{64}$/.test(token) ? token : "";
}

const setCookie = (token, maxAge) => `${COOKIE}=${token}; Path=/; Max-Age=${maxAge}; HttpOnly; Secure; SameSite=Lax`;

async function sessionUser(request, env) {
  const token = readToken(request);
  if (!token) return null;
  await ensureSchema(env);
  const session = await env.DB.prepare(
    "SELECT s.user_id, s.name, s.proof, u.hash FROM sessions s LEFT JOIN users u ON u.id = s.user_id WHERE s.token = ? AND s.expires > ?"
  )
    .bind(await sha256(token), now())
    .first();
  if (!session) return null;
  const expected = session.user_id ? session.hash : await ownerProof(env.APP_PASSWORD, token);
  if (!expected || !sameHash(session.proof, expected)) return null;
  return { id: session.user_id, name: session.name, owner: !session.user_id };
}

async function findUser(name, password, env) {
  // Propriétaire : l'identifiant est libre.
  if (sameHash(await sha256(password), await sha256(env.APP_PASSWORD))) return { id: "" };
  const account = await env.DB.prepare("SELECT id, salt, hash FROM users WHERE name = ?").bind(name).first();
  if (!account || !sameHash(await sha256(account.salt + password), account.hash)) return null;
  return { id: account.id, hash: account.hash };
}

// L'adresse de l'appelant, fournie par Cloudflare. En IPv6 un abonné dispose de tout un /64 : on le compte entier.
function sourceOf(request) {
  const ip = request.headers.get("CF-Connecting-IP") || "inconnue";
  if (!ip.includes(":")) return ip;
  const [head, tail = ""] = ip.split("::");
  const left = head ? head.split(":") : [];
  const right = tail ? tail.split(":") : [];
  const all = ip.includes("::") ? [...left, ...Array(Math.max(0, 8 - left.length - right.length)).fill("0"), ...right] : left;
  return all.slice(0, 4).map((part) => parseInt(part, 16).toString(16)).join(":");
}

const refuse = (status, error, headers = {}) => Response.json({ error }, { status, headers });

async function login(request, env) {
  if (!(request.headers.get("Content-Type") || "").startsWith("application/json")) return refuse(415, "Format refusé");
  const text = await request.text();
  let body;
  try {
    body = text.length <= 1000 && JSON.parse(text);
  } catch {
    body = null;
  }
  const name = typeof body?.name === "string" ? body.name.trim().toLowerCase() : "";
  const password = typeof body?.password === "string" ? body.password : "";
  if (!name || name.length > 60 || !password || password.length > 200) return refuse(400, "Identifiant et mot de passe requis");

  await ensureSchema(env);
  const time = now();
  const old = time - WINDOW_SECONDS;
  const source = sourceOf(request);
  // L'essai est compté AVANT la vérification, en une seule requête : des essais simultanés comptent tous.
  const attempt = await env.DB.prepare(
    `INSERT INTO login_attempts (source, count, since) VALUES (?, 1, ?)
     ON CONFLICT(source) DO UPDATE SET
       count = CASE WHEN since <= ? THEN 1 ELSE count + 1 END,
       since = CASE WHEN since <= ? THEN ? ELSE since END
     RETURNING count, since`
  )
    .bind(source, time, old, old, time)
    .first();
  if (attempt.count > MAX_FAILURES) {
    const wait = Math.max(60, attempt.since + WINDOW_SECONDS - time);
    return refuse(429, `Trop d'essais. Réessaie dans ${Math.ceil(wait / 60)} min.`, { "Retry-After": String(wait) });
  }

  const found = await findUser(name, password, env);
  if (!found) return refuse(401, "Identifiant ou mot de passe incorrect");

  // Une réussite ne remet pas le compteur à zéro : un compte familial ne doit pas servir à essayer sans limite.
  await env.DB.prepare("UPDATE login_attempts SET count = count - 1 WHERE source = ?").bind(source).run();
  await env.DB.prepare("DELETE FROM sessions WHERE expires <= ?").bind(time).run();
  await env.DB.prepare("DELETE FROM login_attempts WHERE since <= ?").bind(old).run();

  const token = [...crypto.getRandomValues(new Uint8Array(32))].map((b) => b.toString(16).padStart(2, "0")).join("");
  const proof = found.id ? found.hash : await ownerProof(env.APP_PASSWORD, token);
  await env.DB.prepare("INSERT INTO sessions (token, user_id, name, proof, expires) VALUES (?, ?, ?, ?, ?)")
    .bind(await sha256(token), found.id, name, proof, time + SESSION_SECONDS)
    .run();
  return Response.json({ ok: true }, { headers: { "Set-Cookie": setCookie(token, SESSION_SECONDS) } });
}

async function logout(request, env) {
  const token = readToken(request);
  if (token) {
    await ensureSchema(env);
    await env.DB.prepare("DELETE FROM sessions WHERE token = ?").bind(await sha256(token)).run();
  }
  return Response.json({ ok: true }, { headers: { "Set-Cookie": setCookie("", 0) } });
}

// Renvoie { response } (à retourner telle quelle) ou { user }. Tout ce qui n'est pas permis ici est refusé.
export async function checkAccess(request, env) {
  // Sans secret, on ferme tout plutôt que de laisser le site ouvert.
  if (!env.APP_PASSWORD) {
    return { response: new Response("Accès fermé : le secret APP_PASSWORD n'est pas configuré.", { status: 503 }) };
  }
  const url = new URL(request.url);
  const read = request.method === "GET" || request.method === "HEAD";

  // Le navigateur joint le cookie tout seul : toute écriture doit venir d'une page de ce site.
  if (!read && request.headers.get("Origin") !== url.origin) return { response: refuse(403, "Origine refusée") };

  if (url.pathname === "/api/login" && request.method === "POST") return { response: await login(request, env) };
  if (url.pathname === "/api/logout" && request.method === "POST") return { response: await logout(request, env) };
  if (read && PUBLIC.has(url.pathname)) return { response: await env.ASSETS.fetch(request) };

  const user = await sessionUser(request, env);
  if (user) return { user };

  if (url.pathname.startsWith("/api/") || !read) {
    // L'en-tête distingue cette réponse d'un 401 venu d'un service externe relayé (TMDb, Gemini).
    return { response: refuse(401, "Connexion requise", { "X-Session": "absente" }) };
  }
  // Seul « coach » (ouverture depuis une notification) est conservé : pas de redirection libre.
  const coach = url.searchParams.get("coach");
  const location = `/login${coach ? `?coach=${encodeURIComponent(coach)}` : ""}`;
  return { response: new Response(null, { status: 302, headers: { Location: location } }) };
}
