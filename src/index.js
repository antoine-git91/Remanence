export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    const path = url.pathname;

    try {
      // --- Route de test ---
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

      // --- /api/gemini ---
      if (path === "/api/gemini" && request.method === "POST") {
        const body = await request.text();
        const model = env.GEMINI_MODEL || "gemini-2.5-flash";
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
          ).bind(
            id,
            work.universe || "livre",
            work.title,
            work.status || "en_cours",
            work.tmdbId || null,
            work.tmdbUrl || null,
            work.posterUrl || null,
            Number(work.progress) || 0,
            Number(work.total) || 0,
            JSON.stringify({ ...work, id })
          ).run();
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

      // --- /api/reflections ---
      if (path === "/api/reflections") {
        if (request.method === "GET") {
          const workId = url.searchParams.get("workId");
          if (!workId) return Response.json({ error: "workId manquant" }, { status: 400 });
          const { results } = await env.DB.prepare(
            "SELECT * FROM reflections WHERE work_id = ? ORDER BY created_at DESC"
          ).bind(workId).all();
          return Response.json(results);
        }
        if (request.method === "POST") {
          const { id, workId, content } = await request.json();
          if (!workId || !content) return Response.json({ error: "workId et content requis" }, { status: 400 });
          const recordId = id || crypto.randomUUID();
          await env.DB.prepare("INSERT INTO reflections (id, work_id, content) VALUES (?, ?, ?)")
            .bind(recordId, workId, content).run();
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
          ).bind(workId).all();
          return Response.json(results);
        }
        if (request.method === "POST") {
          const { id, workId, role, content } = await request.json();
          if (!workId || !role || !content) {
            return Response.json({ error: "workId, role et content requis" }, { status: 400 });
          }
          const recordId = id || crypto.randomUUID();
          await env.DB.prepare("INSERT INTO coach_messages (id, work_id, role, content) VALUES (?, ?, ?, ?)")
            .bind(recordId, workId, role, content).run();
          return Response.json({ ok: true, id: recordId });
        }
        if (request.method === "DELETE") {
          const workId = url.searchParams.get("workId");
          if (!workId) return Response.json({ error: "workId manquant" }, { status: 400 });
          await env.DB.prepare("DELETE FROM coach_messages WHERE work_id = ?").bind(workId).run();
          return Response.json({ ok: true });
        }
      }

      // --- Tout le reste : fichiers statiques dans public/ ---
      return env.ASSETS.fetch(request);
    } catch (err) {
      return Response.json({ error: err.message }, { status: 500 });
    }
  },
};
