// Relais vers Gemini. En cas de saturation, on réessaie puis on passe à un modèle de secours.
const DEFAULT_MODEL = "gemini-3.5-flash-lite";
const FALLBACK_MODEL = "gemini-3.1-flash-lite";
const TEMPORARY = [429, 500, 503];

export async function gemini(request, env, wait = 1500) {
  const body = await request.text();
  const model = env.GEMINI_MODEL || DEFAULT_MODEL;
  let res;
  let saturated = false;
  for (const [attempt, name] of [model, model, FALLBACK_MODEL].entries()) {
    if (attempt) await new Promise((resolve) => setTimeout(resolve, wait));
    res = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models/${name}:generateContent?key=${env.GEMINI_API_KEY}`,
      { method: "POST", headers: { "Content-Type": "application/json" }, body }
    );
    if (!TEMPORARY.includes(res.status)) break;
    saturated = true;
  }

  // Couvre aussi un modèle de secours indisponible après une saturation.
  if (saturated && !res.ok) {
    const error = { message: "Gemini est saturé ou le quota est atteint. Réessaie dans quelques minutes." };
    return Response.json({ error }, { status: 503 });
  }
  return new Response(await res.text(), { status: res.status, headers: { "Content-Type": "application/json" } });
}
