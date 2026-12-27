// Point d'entrée du worker : contrôle d'accès puis aiguillage vers les routes.
import { checkAccess } from "./auth.js";
import { isEveningInParis, sendNudge } from "./relances.js";
import { backup } from "./routes/backup.js";
import { booksByAuthor, searchBooks } from "./routes/books-search.js";
import { bookByIsbn } from "./routes/books-isbn.js";
import { coach } from "./routes/coach.js";
import { dismissed } from "./routes/dismissed.js";
import { gemini } from "./routes/gemini.js";
import { push } from "./routes/push.js";
import { reflections } from "./routes/reflections.js";
import { tmdb } from "./routes/tmdb.js";
import { works } from "./routes/works.js";

const DATA_ROUTES = {
  "/api/works": works,
  "/api/reflections": reflections,
  "/api/coach": coach,
  "/api/dismissed": dismissed,
};

export default {
  async scheduled(event, env) {
    if (isEveningInParis(event.scheduledTime)) await sendNudge(env);
  },

  async fetch(request, env) {
    const url = new URL(request.url);
    const path = url.pathname;

    try {
      const refusal = await checkAccess(request, env);
      if (refusal) return refusal;

      if (path === "/api/ping") return Response.json({ ok: true, worker: "remanence-back" });
      if (path.startsWith("/api/tmdb/")) return await tmdb(request, env, url, path);
      if (path === "/api/books/isbn" && request.method === "GET") return await bookByIsbn(url);
      if (path === "/api/books/search" && request.method === "GET") return await searchBooks(url);
      if (path === "/api/books/author" && request.method === "GET") return await booksByAuthor(url);
      if (path === "/api/gemini" && request.method === "POST") return await gemini(request, env);

      if (path === "/api/export" || path === "/api/import") {
        const response = await backup(request, env, path);
        if (response) return response;
      }

      if (path === "/api/push" || path.startsWith("/api/push/")) return await push(request, env, path);

      if (Object.hasOwn(DATA_ROUTES, path)) {
        const response = await DATA_ROUTES[path](request, env, url);
        if (response) return response;
      }

      return env.ASSETS.fetch(request);
    } catch (err) {
      return Response.json({ error: err.message }, { status: 500 });
    }
  },
};
