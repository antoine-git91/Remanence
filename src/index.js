// Open Library fournit des sujets libres en anglais : on les ramène à quelques genres.
const FICTION_GENRES = [
  ["Bande dessinée", /comic|graphic novel|bandes dessinées|manga/i],
  ["Science-fiction", /science fiction|science-fiction|dystopia/i],
  ["Fantasy", /fantasy/i],
  ["Policier", /detective|mystery|crime fiction|police/i],
  ["Thriller", /thriller|suspense/i],
  ["Horreur", /horror/i],
  ["Romance", /love stories|romance fiction|fiction, romance/i],
  ["Roman historique", /historical fiction|fiction, historical/i],
  ["Poésie", /poetry|poésie/i],
  ["Théâtre", /^drama$|plays|théâtre/i],
];
const NONFICTION_GENRES = [
  ["Biographie", /biography|autobiography|memoirs/i],
  ["Philosophie", /philosophy|philosophie/i],
  ["Psychologie", /psychology|psychologie/i],
  ["Histoire", /^history|histoire/i],
  ["Sciences", /^science$|physics|biology|mathematics|astronomy/i],
];

function bookGenre(subjects = []) {
  const rank = (genres) =>
    genres
      .map(([name, re]) => [name, subjects.filter((s) => re.test(s)).length])
      .filter(([, hits]) => hits > 0)
      .sort((a, b) => b[1] - a[1])
      .slice(0, 2)
      .map(([name]) => name);
  let found = rank(FICTION_GENRES);
  if (!found.length && !subjects.some((s) => /(^|[^-])\bfiction\b/i.test(s) && !/non-?fiction/i.test(s))) {
    found = rank(NONFICTION_GENRES);
  }
  if (!found.length && subjects.some((s) => /^fiction/i.test(s))) return "Roman";
  return found.join(", ");
}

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
async function checkAccess(request, env) {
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

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    const path = url.pathname;

    try {
      const refusal = await checkAccess(request, env);
      if (refusal) return refusal;

      // --- Test ---
      if (path === "/api/ping") {
        return Response.json({ ok: true, worker: "remanence-back" });
      }

      // --- /api/tmdb/* ---
      if (path.startsWith("/api/tmdb/")) {
        const tmdbPath = path.replace("/api/tmdb", "");
        const tmdbUrl = new URL(`https://api.themoviedb.org/3${tmdbPath}`);
        url.searchParams.forEach((v, k) => tmdbUrl.searchParams.set(k, v));
        tmdbUrl.searchParams.set("api_key", env.TMDB_API_KEY);
        if (!tmdbUrl.searchParams.has("language")) {
          tmdbUrl.searchParams.set("language", "fr-FR");
        }
        const res = await fetch(tmdbUrl.toString());
        return new Response(await res.text(), {
          status: res.status,
          headers: { "Content-Type": "application/json" },
        });
      }

      // --- /api/books/isbn (édition précise) ---
      if (path === "/api/books/isbn" && request.method === "GET") {
        const isbn = (url.searchParams.get("isbn") || "").replace(/[^0-9Xx]/g, "");
        if (![10, 13].includes(isbn.length)) return Response.json({ error: "ISBN invalide (10 ou 13 chiffres)" }, { status: 400 });

        const res = await fetch(`https://openlibrary.org/api/books?bibkeys=ISBN:${isbn}&format=json&jscmd=data`, {
          headers: { "User-Agent": "Remanence/1.0 (https://remanence-back.louchardantoine.workers.dev)" },
        });
        if (!res.ok) return Response.json({ error: "Erreur Open Library" }, { status: res.status });

        const book = (await res.json())[`ISBN:${isbn}`];
        if (!book) return Response.json({ error: "Édition inconnue d'Open Library" }, { status: 404 });
        return Response.json({
          isbn,
          title: book.title || "",
          author: (book.authors || []).map((a) => a.name).join(", "),
          publisher: (book.publishers || []).map((p) => p.name).join(", "),
          year: String(book.publish_date || "").match(/\d{4}/)?.[0] || "",
          pages: book.number_of_pages || 0,
          posterUrl: book.cover?.large || book.cover?.medium || "",
          sourceUrl: book.url || "",
          genre: bookGenre((book.subjects || []).map((s) => s.name)),
        });
      }

      // --- /api/books/search (Open Library) ---
      if (path === "/api/books/search" && request.method === "GET") {
        const q = url.searchParams.get("q");
        if (!q) return Response.json({ error: "Paramètre q manquant" }, { status: 400 });

        const olUrl = new URL("https://openlibrary.org/search.json");
        olUrl.searchParams.set("q", q);
        olUrl.searchParams.set("limit", "6");
        olUrl.searchParams.set(
          "fields",
          "key,title,author_name,first_publish_year,number_of_pages_median,cover_i,subject"
        );

        const res = await fetch(olUrl.toString(), {
          headers: {
            "User-Agent": "Remanence/1.0 (https://remanence-back.louchardantoine.workers.dev)",
          },
        });

        if (!res.ok) {
          return Response.json({ error: "Erreur Open Library" }, { status: res.status });
        }

        const data = await res.json();
        const items = (data.docs || []).map((doc) => ({
          key: doc.key,
          title: doc.title || "",
          author: (doc.author_name || []).join(", "),
          year: doc.first_publish_year || "",
          pages: doc.number_of_pages_median || 0,
          posterUrl: doc.cover_i
            ? `https://covers.openlibrary.org/b/id/${doc.cover_i}-L.jpg`
            : "",
          sourceUrl: doc.key ? `https://openlibrary.org${doc.key}` : "",
          genre: bookGenre(doc.subject),
        }));

        return Response.json({ results: items });
      }

      // --- /api/gemini ---
      if (path === "/api/gemini" && request.method === "POST") {
        const body = await request.text();
        const model = env.GEMINI_MODEL || "gemini-3.5-flash-lite";
        const geminiUrl = `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${env.GEMINI_API_KEY}`;
        const res = await fetch(geminiUrl, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body,
        });
        return new Response(await res.text(), {
          status: res.status,
          headers: { "Content-Type": "application/json" },
        });
      }

      // --- /api/works ---
      if (path === "/api/works") {
        if (request.method === "GET") {
          const universe = url.searchParams.get("universe");
          const stmt = universe
            ? env.DB.prepare("SELECT * FROM works WHERE universe = ? ORDER BY updated_at DESC").bind(universe)
            : env.DB.prepare("SELECT * FROM works ORDER BY updated_at DESC");
          const { results } = await stmt.all();
          return Response.json(results);
        }
        if (request.method === "POST") {
          const work = await request.json();
          const id = work.id || crypto.randomUUID();
          await env.DB.prepare(
            `INSERT INTO works (id, universe, title, status, tmdb_id, tmdb_url, poster_url, progress, total, data_json, updated_at)
             VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, CURRENT_TIMESTAMP)
             ON CONFLICT(id) DO UPDATE SET
               universe=excluded.universe, title=excluded.title, status=excluded.status,
               tmdb_id=excluded.tmdb_id, tmdb_url=excluded.tmdb_url, poster_url=excluded.poster_url,
               progress=excluded.progress, total=excluded.total, data_json=excluded.data_json,
               updated_at=CURRENT_TIMESTAMP`
          )
            .bind(
              id,
              work.universe || "livre",
              work.title,
              work.status || "en_cours",
              work.tmdbId || null,
              work.tmdbUrl || null,
              work.posterUrl || null,
              Number(work.progress) || 0,
              Number(work.total) || 0,
              JSON.stringify({ ...work, id, posterUrl: undefined })
            )
            .run();
          return Response.json({ ok: true, id });
        }
        if (request.method === "DELETE") {
          const id = url.searchParams.get("id");
          if (!id) return Response.json({ error: "id manquant" }, { status: 400 });
          await env.DB.prepare("DELETE FROM reflections WHERE work_id = ?").bind(id).run();
          await env.DB.prepare("DELETE FROM coach_messages WHERE work_id = ?").bind(id).run();
          await env.DB.prepare("DELETE FROM works WHERE id = ?").bind(id).run();
          return Response.json({ ok: true });
        }
      }

      // --- /api/dismissed (propositions refusées) ---
      if (path === "/api/dismissed") {
        await env.DB.prepare(
          "CREATE TABLE IF NOT EXISTS dismissed (universe TEXT NOT NULL, title TEXT NOT NULL, PRIMARY KEY (universe, title))"
        ).run();
        if (request.method === "GET") {
          const { results } = await env.DB.prepare("SELECT universe, title FROM dismissed").all();
          return Response.json(results);
        }
        if (request.method === "POST") {
          const { universe, title } = await request.json();
          if (!universe || !title) return Response.json({ error: "universe et title requis" }, { status: 400 });
          await env.DB.prepare("INSERT OR IGNORE INTO dismissed (universe, title) VALUES (?, ?)").bind(universe, title).run();
          return Response.json({ ok: true });
        }
      }

      // --- /api/reflections ---
      if (path === "/api/reflections") {
        if (request.method === "GET") {
          const workId = url.searchParams.get("workId");
          if (!workId) {
            // Journal : toutes les réflexions, avec leur œuvre.
            const { results } = await env.DB.prepare(
              "SELECT r.id, r.work_id, r.content, r.created_at, w.title, w.universe FROM reflections r JOIN works w ON w.id = r.work_id ORDER BY r.created_at DESC"
            ).all();
            return Response.json(results);
          }
          const { results } = await env.DB.prepare(
            "SELECT * FROM reflections WHERE work_id = ? ORDER BY created_at DESC"
          )
            .bind(workId)
            .all();
          return Response.json(results);
        }
        if (request.method === "POST") {
          const { id, workId, content } = await request.json();
          if (!workId || !content) return Response.json({ error: "workId et content requis" }, { status: 400 });
          const recordId = id || crypto.randomUUID();
          await env.DB.prepare("INSERT INTO reflections (id, work_id, content) VALUES (?, ?, ?)")
            .bind(recordId, workId, content)
            .run();
          return Response.json({ ok: true, id: recordId });
        }
        if (request.method === "DELETE") {
          const id = url.searchParams.get("id");
          if (!id) return Response.json({ error: "id manquant" }, { status: 400 });
          await env.DB.prepare("DELETE FROM reflections WHERE id = ?").bind(id).run();
          return Response.json({ ok: true });
        }
      }

      // --- /api/coach ---
      if (path === "/api/coach") {
        if (request.method === "GET") {
          const workId = url.searchParams.get("workId");
          if (!workId) return Response.json({ error: "workId manquant" }, { status: 400 });
          const { results } = await env.DB.prepare(
            "SELECT * FROM coach_messages WHERE work_id = ? ORDER BY created_at ASC"
          )
            .bind(workId)
            .all();
          return Response.json(results);
        }
        if (request.method === "POST") {
          const { id, workId, role, content } = await request.json();
          if (!workId || !role || !content) {
            return Response.json({ error: "workId, role et content requis" }, { status: 400 });
          }
          const recordId = id || crypto.randomUUID();
          await env.DB.prepare("INSERT INTO coach_messages (id, work_id, role, content) VALUES (?, ?, ?, ?)")
            .bind(recordId, workId, role, content)
            .run();
          return Response.json({ ok: true, id: recordId });
        }
        if (request.method === "DELETE") {
          const workId = url.searchParams.get("workId");
          if (!workId) return Response.json({ error: "workId manquant" }, { status: 400 });
          await env.DB.prepare("DELETE FROM coach_messages WHERE work_id = ?").bind(workId).run();
          return Response.json({ ok: true });
        }
      }

      // --- Assets statiques ---
      return env.ASSETS.fetch(request);
    } catch (err) {
      return Response.json({ error: err.message }, { status: 500 });
    }
  },
};
