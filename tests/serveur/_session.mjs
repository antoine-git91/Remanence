// Aide des tests : se connecter comme le ferait la page, et garder le cookie.
const cache = new WeakMap();
export async function session(worker, env, who) {
  if (!cache.has(env)) cache.set(env, new Map());
  const known = cache.get(env);
  if (known.has(who)) return known.get(who);
  const colon = who.indexOf(":");
  const response = await worker.fetch(
    new Request("https://a.test/api/login", {
      method: "POST",
      headers: { "Content-Type": "application/json", Origin: "https://a.test" },
      body: JSON.stringify({ name: who.slice(0, colon), password: who.slice(colon + 1) }),
    }),
    env
  );
  const cookie = (response.headers.get("Set-Cookie") || "").split(";")[0];
  if (response.ok) known.set(who, cookie);
  return cookie;
}
