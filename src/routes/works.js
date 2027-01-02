import { mine, ownsWork } from "../users.js";

// Date « Terminé le » : "" = inconnue et laissée ainsi ; non précisée = celle du passage en Terminé.
async function finishDate(env, work) {
  if (work.status !== "termine") return undefined;
  if (typeof work.finishedAt === "string") return work.finishedAt;
  const prior = work.id ? await env.DB.prepare("SELECT status, data_json FROM works WHERE id = ?").bind(work.id).first() : null;
  if (prior?.status === "termine") return JSON.parse(prior.data_json || "{}").finishedAt;
  return new Intl.DateTimeFormat("fr-CA", { timeZone: "Europe/Paris" }).format(new Date());
}

// Les listes gardées (fois précédentes, autres éditions) ne se perdent pas quand l'appli enregistre sans les citer.
async function keptList(env, work, name) {
  let list = work[name];
  if (!Array.isArray(list)) {
    const prior = work.id ? await env.DB.prepare("SELECT data_json FROM works WHERE id = ?").bind(work.id).first() : null;
    list = JSON.parse(prior?.data_json || "{}")[name];
  }
  return Array.isArray(list) && list.length ? list.slice(-20) : undefined;
}

// Une case cochée (« Chez moi », « J'ai aimé ») est gardée quand l'appli enregistre sans la citer.
async function keptFlag(env, work, name) {
  if (typeof work[name] === "boolean") return work[name] || undefined;
  const prior = work.id ? await env.DB.prepare("SELECT data_json FROM works WHERE id = ?").bind(work.id).first() : null;
  return JSON.parse(prior?.data_json || "{}")[name] || undefined;
}

// « Ce qu'il faut savoir », écrit par l'IA : gardé quand l'appli enregistre sans le citer.
async function keptAbout(env, work) {
  if (work.about) return work.about;
  const prior = work.id ? await env.DB.prepare("SELECT data_json FROM works WHERE id = ?").bind(work.id).first() : null;
  return JSON.parse(prior?.data_json || "{}").about;
}

// L'enregistre sans toucher à updated_at : lire une présentation ne retarde pas les relances.
export async function saveAbout(request, env, url, user) {
  if (request.method !== "POST") return undefined;
  const { id, about } = await request.json();
  if (!id || !(await ownsWork(env, user, id))) return Response.json({ error: "Œuvre introuvable" }, { status: 404 });
  const work = await env.DB.prepare("SELECT data_json FROM works WHERE id = ?").bind(id).first();
  if (!work) return Response.json({ error: "Œuvre introuvable" }, { status: 404 });
  const clean = {};
  for (const name of ["histoire", "ton", "contexte", "entrer", "key", "url"]) clean[name] = String(about?.[name] || "").slice(0, 900);
  const data = { ...JSON.parse(work.data_json || "{}"), about: clean };
  await env.DB.prepare("UPDATE works SET data_json = ? WHERE id = ?").bind(JSON.stringify(data), id).run();
  return Response.json({ ok: true });
}

// « Chez moi » ou non, pour une ou plusieurs œuvres. Sans toucher à updated_at : cocher ne retarde pas les relances.
export async function markOwned(request, env, url, user) {
  if (request.method !== "POST") return undefined;
  const { ids, owned } = await request.json();
  if (!Array.isArray(ids) || !ids.length || ids.length > 500 || typeof owned !== "boolean") {
    return Response.json({ error: "Demande refusée" }, { status: 400 });
  }
  for (const id of ids) {
    if (!(await ownsWork(env, user, id))) return Response.json({ error: "Œuvre introuvable" }, { status: 404 });
  }
  for (const id of ids) {
    const work = await env.DB.prepare("SELECT data_json FROM works WHERE id = ?").bind(id).first();
    if (!work) continue;
    const data = { ...JSON.parse(work.data_json || "{}"), owned: owned || undefined };
    await env.DB.prepare("UPDATE works SET data_json = ? WHERE id = ?").bind(JSON.stringify(data), id).run();
  }
  return Response.json({ ok: true });
}

// Ajoute synopsis et image manquants, sans rien écraser et sans toucher à updated_at
// (sinon une simple consultation retarderait les relances du coach).
export async function completeWork(request, env, url, user) {
  if (request.method !== "POST") return undefined;
  const { id, synopsis, posterUrl } = await request.json();
  if (!id || !(await ownsWork(env, user, id))) return Response.json({ error: "Œuvre introuvable" }, { status: 404 });
  const work = await env.DB.prepare("SELECT poster_url, data_json FROM works WHERE id = ?").bind(id).first();
  if (!work) return Response.json({ error: "Œuvre introuvable" }, { status: 404 });
  const data = JSON.parse(work.data_json || "{}");
  if (!data.synopsis && synopsis) data.synopsis = String(synopsis);
  await env.DB.prepare("UPDATE works SET poster_url = ?, data_json = ? WHERE id = ?")
    .bind(work.poster_url || posterUrl || null, JSON.stringify(data), id)
    .run();
  return Response.json({ ok: true });
}

// Fusion de fiches : les impressions et les échanges rejoignent l'œuvre gardée, les autres fiches disparaissent.
export async function mergeWorks(request, env, url, user) {
  if (request.method !== "POST") return undefined;
  const { keep, others } = await request.json();
  if (!keep || !Array.isArray(others) || !others.length || others.length > 10 || others.includes(keep)) {
    return Response.json({ error: "Fusion refusée" }, { status: 400 });
  }
  for (const id of [keep, ...others]) {
    if (!(await ownsWork(env, user, id))) return Response.json({ error: "Œuvre introuvable" }, { status: 404 });
  }
  for (const id of others) {
    await env.DB.prepare("UPDATE reflections SET work_id = ? WHERE work_id = ?").bind(keep, id).run();
    await env.DB.prepare("UPDATE coach_messages SET work_id = ? WHERE work_id = ?").bind(keep, id).run();
    await env.DB.prepare("DELETE FROM works WHERE id = ?").bind(id).run();
    await env.DB.prepare("DELETE FROM owners WHERE work_id = ?").bind(id).run();
  }
  return Response.json({ ok: true });
}

// Date d'ajout : fixée à la création. Une œuvre d'avant cette date garde, à sa première modification,
// celle de sa dernière modification : c'est aussi ce que la liste affiche en attendant.
function addedDate(existing, work) {
  if (!existing) return work.addedAt || new Date().toISOString().slice(0, 19).replace("T", " ");
  let meta = {};
  try {
    meta = JSON.parse(existing.data_json || "{}");
  } catch {
    // Données illisibles : on repart de la date de modification.
  }
  return meta.addedAt || existing.updated_at;
}

// Œuvres. Renvoie undefined si la méthode n'est pas prise en charge.
export async function works(request, env, url, user) {
  if (request.method === "GET") {
    const universe = url.searchParams.get("universe");
    const stmt = universe
      ? env.DB.prepare(`SELECT * FROM works WHERE universe = ? AND ${mine("works.id")} ORDER BY updated_at DESC`).bind(universe, user.id)
      : env.DB.prepare(`SELECT * FROM works WHERE ${mine("works.id")} ORDER BY updated_at DESC`).bind(user.id);
    const { results } = await stmt.all();
    return Response.json(results);
  }
  if (request.method === "POST") {
    const work = await request.json();
    const id = work.id || crypto.randomUUID();
    const existing = work.id ? await env.DB.prepare("SELECT data_json, updated_at FROM works WHERE id = ?").bind(id).first() : null;
    if (existing && !(await ownsWork(env, user, id))) return Response.json({ error: "Œuvre introuvable" }, { status: 404 });
    // Nouvelle œuvre d'un autre compte : son appartenance est notée avant qu'elle n'existe.
    if (!existing && !user.owner) {
      await env.DB.prepare("INSERT OR REPLACE INTO owners (work_id, user_id) VALUES (?, ?)").bind(id, user.id).run();
    }
    const finishedAt = await finishDate(env, work);
    const history = await keptList(env, work, "history");
    const editions = await keptList(env, work, "editions");
    const owned = await keptFlag(env, work, "owned");
    const liked = await keptFlag(env, work, "liked");
    const about = await keptAbout(env, work);
    const addedAt = addedDate(existing, work);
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
        JSON.stringify({ ...work, id, posterUrl: undefined, finishedAt, history, editions, owned, liked, about, addedAt })
      )
      .run();
    return Response.json({ ok: true, id });
  }
  if (request.method === "DELETE") {
    const id = url.searchParams.get("id");
    if (!id) return Response.json({ error: "id manquant" }, { status: 400 });
    if (!(await ownsWork(env, user, id))) return Response.json({ error: "Œuvre introuvable" }, { status: 404 });
    await env.DB.prepare("DELETE FROM private_reflections WHERE id IN (SELECT id FROM reflections WHERE work_id = ?)").bind(id).run();
    await env.DB.prepare("DELETE FROM reflections WHERE work_id = ?").bind(id).run();
    await env.DB.prepare("DELETE FROM coach_messages WHERE work_id = ?").bind(id).run();
    await env.DB.prepare("DELETE FROM works WHERE id = ?").bind(id).run();
    await env.DB.prepare("DELETE FROM owners WHERE work_id = ?").bind(id).run();
    return Response.json({ ok: true });
  }
}
