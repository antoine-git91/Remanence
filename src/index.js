// Point d'entrée du worker : contrôle d'accès puis aiguillage vers les routes.
import { checkAccess } from "./auth.js";
import { account } from "./routes/account.js";
import { ensureSchema } from "./users.js";
import { isEveningInParis, sendNudge } from "./relances.js";
import { backup } from "./routes/backup.js";
import { booksByAuthor, findCover, searchBooks } from "./routes/books-search.js";
import { bookByIsbn } from "./routes/books-isbn.js";
import { coach } from "./routes/coach.js";
import { dismissed } from "./routes/dismissed.js";
import { gemini } from "./routes/gemini.js";
import { wiki } from "./routes/wiki.js";
import { persona } from "./routes/persona.js";
import { push } from "./routes/push.js";
import { recap } from "./routes/recap.js";
import { revisit } from "./routes/revisit.js";
import { reflections } from "./routes/reflections.js";
import { settings } from "./routes/settings.js";
import { tmdb } from "./routes/tmdb.js";
import { completeWork, markOwned, saveAbout, works, mergeWorks } from "./routes/works.js";

const DATA_ROUTES = {
  "/api/works": works,
  "/api/works/complete": completeWork,
  "/api/works/merge": mergeWorks,
  "/api/works/owned": markOwned,
  "/api/works/about": saveAbout,
  "/api/reflections": reflections,
  "/api/coach": coach,
  "/api/dismissed": dismissed,
  "/api/settings": settings,
  "/api/recap": recap,
  "/api/persona": persona,
  "/api/revisit": revisit,
};

export default {
  async scheduled(event, env) {
    if (isEveningInParis(event.scheduledTime)) await sendNudge(env);
  },

  async fetch(request, env) {
    return protect(request, await handle(request, env));
  },
};

const CSP_LOGIN =
  "default-src 'none'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self'; font-src 'self'; connect-src 'self'; manifest-src 'self'; form-action 'self'; base-uri 'none'; frame-ancestors 'none'";

// En-têtes de sécurité sur toutes les réponses.
function protect(request, response) {
  const safe = new Response(response.body, response);
  const { pathname } = new URL(request.url);
  safe.headers.set("X-Content-Type-Options", "nosniff");
  safe.headers.set("X-Frame-Options", "DENY");
  safe.headers.set("Strict-Transport-Security", "max-age=31536000");
  if (pathname.startsWith("/api/")) safe.headers.set("Cache-Control", "no-store");
  if (pathname === "/login") safe.headers.set("Content-Security-Policy", CSP_LOGIN);
  return safe;
}

async function handle(request, env) {
  const url = new URL(request.url);
  const path = url.pathname;

  // Jamais de mot de passe ni de cookie en clair.
  if (url.protocol === "http:" && url.hostname.includes(".")) {
    return Response.redirect(`https://${url.host}${url.pathname}${url.search}`, 301);
  }

  try {
    const { response: early, user } = await checkAccess(request, env);
    if (early) return early;

    if (path === "/api/me" || path === "/api/users") return await account(request, env, url, path, user);
    if (path === "/api/ping") return Response.json({ ok: true, worker: "remanence-back" });
    if (path.startsWith("/api/tmdb/")) return await tmdb(request, env, url, path);
    if (path === "/api/books/isbn" && request.method === "GET") return await bookByIsbn(url, env);
    if (path === "/api/books/cover" && request.method === "GET") return await findCover(url, env);
    if (path === "/api/books/search" && request.method === "GET") return await searchBooks(url, env);
    if (path === "/api/books/author" && request.method === "GET") return await booksByAuthor(url);
    if (path === "/api/wiki" && request.method === "GET") return await wiki(url);
    if (path === "/api/gemini" && request.method === "POST") return await gemini(request, env);

    if (path === "/api/export" || path === "/api/import") {
      await ensureSchema(env);
      const response = await backup(request, env, path, user);
      if (response) return response;
    }

    if (path === "/api/push" || path.startsWith("/api/push/")) {
      await ensureSchema(env);
      return await push(request, env, path, user);
    }

    if (Object.hasOwn(DATA_ROUTES, path)) {
      await ensureSchema(env);
      const response = await DATA_ROUTES[path](request, env, url, user);
      if (response) return response;
    }

    return env.ASSETS.fetch(request);
  } catch (err) {
    return Response.json({ error: err.message }, { status: 500 });
  }
}
