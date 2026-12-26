// --- Protection par mot de passe (secret APP_PASSWORD) ---
async function samePassword(given, expected) {
  const hash = async (value) =>
    new Uint8Array(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(value)));
  const [a, b] = await Promise.all([hash(given), hash(expected)]);
  return a.reduce((diff, byte, i) => diff | (byte ^ b[i]), 0) === 0;
}

function readPassword(request) {
  const [scheme, encoded] = (request.headers.get("Authorization") || "").split(" ");
  if (scheme !== "Basic" || !encoded) return null;
  try {
    const bytes = Uint8Array.from(atob(encoded), (c) => c.charCodeAt(0));
    const pair = new TextDecoder().decode(bytes);
    const colon = pair.indexOf(":");
    return colon < 0 ? null : pair.slice(colon + 1); // l'identifiant est libre
  } catch {
    return null;
  }
}

// Renvoie une réponse de refus, ou null si la requête peut passer.
export async function checkAccess(request, env) {
  // Sans secret, on ferme tout plutôt que de laisser le site ouvert.
  if (!env.APP_PASSWORD) return new Response("Accès fermé : le secret APP_PASSWORD n'est pas configuré.", { status: 503 });

  const password = readPassword(request);
  if (password === null || !(await samePassword(password, env.APP_PASSWORD))) {
    return new Response("Mot de passe requis.", {
      status: 401,
      headers: { "WWW-Authenticate": 'Basic realm="Remanence", charset="UTF-8"' },
    });
  }

  // Le navigateur joint le mot de passe tout seul : on refuse les écritures venues d'un autre site.
  const origin = request.headers.get("Origin");
  if (!["GET", "HEAD"].includes(request.method) && origin && origin !== new URL(request.url).origin) {
    return new Response("Origine refusée.", { status: 403 });
  }
  return null;
}
