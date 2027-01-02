// Préférences du compte : ton des encouragements et ton du coach. La première valeur est celle par défaut.
const CHOICES = {
  cheer: ["sobre", "motivant", "aucun"],
  coach: ["complice", "contradicteur", "ecoute"],
  recap: ["6", "3", "12", "jamais"],
  ai_notice: ["non", "oui"],
  tour: ["non", "oui"],
  // La bienvenue, avec l'essentiel sur l'IA.
  welcome: ["non", "oui"],
  // Le questionnaire de démarrage fait jusqu'au bout ; son bandeau encore proposé ou fermé.
  quiz: ["non", "oui"],
  quiz_banner: ["oui", "non"],
  // Propositions à revoir ou à relire.
  revisit: ["oui", "non"],
  // Signal « portrait prêt » : pas encore montré, montré, ou coupé par la désactivation.
  portrait_signal: ["non", "oui", "off"],
};

// Genres et texte du questionnaire, gardés pour « Me proposer » : du JSON court, rien d'autre.
function validTastes(value) {
  try {
    const { genres, text, ...rest } = JSON.parse(value);
    const short = (t, max) => typeof t === "string" && t.length <= max;
    return !Object.keys(rest).length && Array.isArray(genres) && genres.length <= 5 && genres.every((g) => short(g, 40)) && short(text, 500);
  } catch {
    return false;
  }
}

// Renvoie undefined si la méthode n'est pas prise en charge.
export async function settings(request, env, url, user) {
  if (request.method === "GET") {
    const { results } = await env.DB.prepare("SELECT key, value FROM user_settings WHERE user_id = ?").bind(user.id).all();
    const saved = Object.fromEntries(results.map((r) => [r.key, r.value]));
    const chosen = Object.fromEntries(Object.entries(CHOICES).map(([key, values]) => [key, values.includes(saved[key]) ? saved[key] : values[0]]));
    // La dernière version dont les nouveautés ont été lues ; vide tant qu'aucune ne l'a été.
    return Response.json({ ...chosen, news_seen: saved.news_seen || "", tastes: saved.tastes || "" });
  }
  if (request.method === "POST") {
    const { key, value } = await request.json();
    const free = { news_seen: () => /^\d{1,3}\.\d{1,3}$/.test(value), tastes: () => validTastes(value) };
    const valid = Object.hasOwn(free, key) ? free[key]() : Object.hasOwn(CHOICES, key) && CHOICES[key].includes(value);
    if (!valid) {
      return Response.json({ error: "Préférence inconnue" }, { status: 400 });
    }
    await env.DB.prepare(
      "INSERT INTO user_settings (user_id, key, value) VALUES (?, ?, ?) ON CONFLICT(user_id, key) DO UPDATE SET value=excluded.value"
    )
      .bind(user.id, key, value)
      .run();
    return Response.json({ ok: true });
  }
}
