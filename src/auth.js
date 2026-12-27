// --- Protection par mot de passe : le propriétaire (secret APP_PASSWORD) et les comptes créés dans l'app ---
import { ensureSchema, sha256 } from "./users.js";

// On compare des empreintes, octet par octet, sans s'arrêter à la première différence.
function sameHash(a, b) {
  let diff = a.length ^ b.length;
  for (let i = 0; i < a.length; i++) diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return diff === 0;
}

function readCredentials(request) {
  const [scheme, encoded] = (request.headers.get("Authorization") || "").split(" ");
  if (scheme !== "Basic" || !encoded) return null;
  try {
    const bytes = Uint8Array.from(atob(encoded), (c) => c.charCodeAt(0));
    const pair = new TextDecoder().decode(bytes);
    const colon = pair.indexOf(":");
    return colon < 0 ? null : { name: pair.slice(0, colon).trim().toLowerCase(), password: pair.slice(colon + 1) };
  } catch {
    return null;
  }
}

async function findUser({ name, password }, env) {
  // Propriétaire : l'identifiant est libre, comme avant.
  if (sameHash(await sha256(password), await sha256(env.APP_PASSWORD))) return { id: "", name, owner: true };
  await ensureSchema(env);
  const account = await env.DB.prepare("SELECT id, salt, hash FROM users WHERE name = ?").bind(name).first();
  if (!account || !sameHash(await sha256(account.salt + password), account.hash)) return null;
  return { id: account.id, name, owner: false };
}

// Renvoie { refusal } (réponse à retourner telle quelle) ou { user }.
export async function checkAccess(request, env) {
  // Sans secret, on ferme tout plutôt que de laisser le site ouvert.
  if (!env.APP_PASSWORD) {
    return { refusal: new Response("Accès fermé : le secret APP_PASSWORD n'est pas configuré.", { status: 503 }) };
  }

  const credentials = readCredentials(request);
  const user = credentials && (await findUser(credentials, env));
  if (!user) {
    return {
      refusal: new Response("Mot de passe requis.", {
        status: 401,
        headers: { "WWW-Authenticate": 'Basic realm="Remanence", charset="UTF-8"' },
      }),
    };
  }

  // Le navigateur joint le mot de passe tout seul : on refuse les écritures venues d'un autre site.
  const origin = request.headers.get("Origin");
  if (!["GET", "HEAD"].includes(request.method) && origin && origin !== new URL(request.url).origin) {
    return { refusal: new Response("Origine refusée.", { status: 403 }) };
  }
  return { user };
}
