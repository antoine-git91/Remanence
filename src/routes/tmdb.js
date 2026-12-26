// Relais vers TMDb (la clé reste côté serveur).
export async function tmdb(request, env, url, path) {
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
