// Sécurité de la connexion : rien sans session, sessions coupées à temps, essais limités.
import assert from "node:assert/strict";
import { DatabaseSync } from "node:sqlite";
import worker from "./src/index.js";

const db = new DatabaseSync(":memory:");
db.exec(`CREATE TABLE works (id TEXT PRIMARY KEY, universe TEXT, title TEXT, status TEXT, tmdb_id INTEGER, tmdb_url TEXT, poster_url TEXT, progress INTEGER, total INTEGER, data_json TEXT, updated_at TEXT);
CREATE TABLE reflections (id TEXT PRIMARY KEY, work_id TEXT, content TEXT, created_at TEXT DEFAULT CURRENT_TIMESTAMP);
CREATE TABLE coach_messages (id TEXT PRIMARY KEY, work_id TEXT, role TEXT, content TEXT, created_at TEXT DEFAULT CURRENT_TIMESTAMP);
INSERT INTO works VALUES ('w','livre','Secret du propriétaire','en_cours',null,null,null,1,10,'{}','x');`);
const DB = { prepare(sql) { let a = []; const q = () => db.prepare(sql); const o = { bind: (...x) => ((a = x), o), run: async () => ({ meta: { changes: q().run(...a).changes } }), first: async () => q().get(...a) ?? null, all: async () => ({ results: q().all(...a) }) }; return o; } };
const served = [];
const env = { DB, APP_PASSWORD: "mot-de-passe-de-test", ASSETS: { fetch: (r) => (served.push(new URL(r.url).pathname), new Response("fichier")) } };

const ORIGIN = "https://app.test";
const req = async (path, { method = "GET", cookie, origin = method === "GET" || method === "HEAD" ? undefined : ORIGIN, body, ip = "203.0.113.1", headers = {}, base = ORIGIN, e = env } = {}) => {
  const h = { "CF-Connecting-IP": ip, ...headers };
  if (cookie) h.Cookie = cookie;
  if (origin) h.Origin = origin;
  if (body !== undefined) h["Content-Type"] ??= "application/json";
  return worker.fetch(new Request(base + path, { method, headers: h, body: body === undefined ? undefined : typeof body === "string" ? body : JSON.stringify(body) }), e);
};
const login = async (name, password, options = {}) => {
  const res = await req("/api/login", { method: "POST", body: { name, password }, ...options });
  return { res, status: res.status, cookie: (res.headers.get("Set-Cookie") || "").split(";")[0] };
};

// 1. Sans session, rien : ni données, ni relais, ni fichiers de l'app.
const api = ["/api/me", "/api/users", "/api/works", "/api/works/complete", "/api/reflections", "/api/coach?workId=w", "/api/dismissed", "/api/settings", "/api/export", "/api/import", "/api/push", "/api/push/key", "/api/push/test", "/api/gemini", "/api/tmdb/search/movie?query=x", "/api/books/isbn?isbn=9782221252055", "/api/books/cover?title=x", "/api/books/search?q=x", "/api/books/author?author=x", "/api/ping", "/api/inconnue"];
for (const path of api) {
  for (const method of ["GET", "POST", "DELETE", "PUT"]) {
    const res = await req(path, { method, body: method === "GET" ? undefined : {} });
    assert.equal(res.status, 401, `${method} ${path} : ${res.status}`);
    assert.equal(res.headers.get("X-Session"), "absente");
  }
}
const pages = ["/", "/index.html", "/style.css", "/styles/tokens.css", "/sw.js", "/login.html", "/login/", "/LOGIN", "/js/main.js", "/features/ia/coach.js", "/js/login.js/../main.js", "/js%2Flogin.js", "/js/figures.js/x", "/fonts/LICENCE.txt", "/js/core/theme.js", "//api/works"];
for (const path of pages) {
  served.length = 0;
  const res = await req(path);
  assert.ok([302, 401].includes(res.status), `${path} : ${res.status}`);
  assert.equal(served.length, 0, `${path} servi sans session`);
}
assert.equal((await req("/?coach=abc&next=https://pirate.test")).headers.get("Location"), "/login?coach=abc", "redirection libre");
// Seuls ces fichiers sont publics.
for (const path of ["/login", "/js/login.js", "/js/figures.js", "/fonts/crimson-semibold.ttf", "/icon-192.png", "/icon-512.png", "/manifest.webmanifest"]) {
  assert.equal((await req(path)).status, 200, path);
}
const page = await req("/login");
assert.match(page.headers.get("Content-Security-Policy"), /default-src 'none'.*script-src 'self'.*frame-ancestors 'none'/);
assert.equal(page.headers.get("X-Frame-Options"), "DENY");

// 2. L'ancien mot de passe envoyé par le navigateur n'ouvre plus rien (il contournerait la limite d'essais).
const basic = { Authorization: "Basic " + btoa("u:mot-de-passe-de-test") };
assert.equal((await req("/api/works", { headers: basic })).status, 401);

// 3. Connexion : format, origine, cookie.
assert.equal((await login("a", "mot-de-passe-de-test", { origin: "https://pirate.test" })).status, 403, "connexion depuis un autre site");
assert.equal((await login("a", "mot-de-passe-de-test", { origin: "" })).status, 403, "connexion sans origine");
assert.equal((await req("/api/login", { method: "POST", body: "name=a&password=b", headers: { "Content-Type": "application/x-www-form-urlencoded" } })).status, 415);
for (const body of ["{", "null", "[]", { name: "a" }, { name: 1, password: ["mot-de-passe-de-test"] }, { name: "a", password: "x".repeat(2000) }]) {
  assert.equal((await req("/api/login", { method: "POST", body })).status, 400, JSON.stringify(body).slice(0, 40));
}
const owner = await login("Antoine", "mot-de-passe-de-test");
assert.equal(owner.status, 200);
const header = owner.res.headers.get("Set-Cookie");
for (const flag of ["__Host-remanence=", "Path=/", "HttpOnly", "Secure", "SameSite=Lax", "Max-Age=2592000"]) assert.ok(header.includes(flag), flag);
assert.ok(!header.includes("Domain="));
assert.deepEqual(await (await req("/api/me", { cookie: owner.cookie })).json(), { name: "antoine", owner: true });
assert.equal((await req("/api/works", { cookie: owner.cookie })).headers.get("Cache-Control"), "no-store");

// 4. La base ne contient ni jeton, ni mot de passe.
const token = owner.cookie.split("=")[1];
const stored = JSON.stringify(db.prepare("SELECT * FROM sessions").all());
assert.ok(!stored.includes(token) && !stored.includes("mot-de-passe-de-test"));

// 5. Cookies inventés ou modifiés.
const name = "__Host-remanence=";
for (const cookie of [name + "0".repeat(64), name + token.slice(0, -1) + (token.endsWith("a") ? "b" : "a"), name + token.toUpperCase(), name + "' OR 1=1 --", name, "remanence=" + token, name + stored.match(/"token":"([0-9a-f]{64})"/)[1]]) {
  assert.equal((await req("/api/works", { cookie })).status, 401, cookie.slice(0, 40));
}
assert.equal((await login("x", "' OR 1=1 --")).status, 401);

// 6. Écritures venues d'un autre site, même avec le cookie.
for (const origin of ["https://pirate.test", "null", ""]) {
  assert.equal((await req("/api/works?id=w", { method: "DELETE", cookie: owner.cookie, origin })).status, 403, `origine « ${origin} »`);
}
assert.equal(db.prepare("SELECT COUNT(*) n FROM works").get().n, 1);

// 7. Déconnexion, expiration, changement du secret.
const second = await login("antoine", "mot-de-passe-de-test");
const out = await req("/api/logout", { method: "POST", cookie: owner.cookie });
assert.match(out.headers.get("Set-Cookie"), /Max-Age=0/);
assert.equal((await req("/api/works", { cookie: owner.cookie })).status, 401, "cookie réutilisable après déconnexion");
assert.equal((await req("/api/works", { cookie: second.cookie })).status, 200, "l'autre appareil reste connecté");
assert.equal((await req("/api/works", { cookie: second.cookie, e: { ...env, APP_PASSWORD: "nouveau" } })).status, 401, "secret changé");
db.exec("UPDATE sessions SET expires = 0");
assert.equal((await req("/api/works", { cookie: second.cookie })).status, 401, "session expirée");

// 8. Comptes : séparés, coupés au nouveau mot de passe et à la suppression.
const chef = (await login("antoine", "mot-de-passe-de-test")).cookie;
const account = await (await req("/api/users", { method: "POST", cookie: chef, body: { name: "marie" } })).json();
const marie = await login("Marie", account.password);
assert.equal(marie.status, 200);
assert.deepEqual(await (await req("/api/works", { cookie: marie.cookie })).json(), []);
assert.equal((await req("/api/users", { cookie: marie.cookie })).status, 403);
assert.equal((await login("paul", account.password)).status, 401);
const renewed = await (await req("/api/users", { method: "POST", cookie: chef, body: { name: "marie" } })).json();
assert.equal((await req("/api/works", { cookie: marie.cookie })).status, 401, "ancienne session après nouveau mot de passe");
assert.equal((await login("marie", account.password)).status, 401, "ancien mot de passe");
const again = await login("marie", renewed.password);
const [{ id }] = await (await req("/api/users", { cookie: chef })).json();
await req(`/api/users?id=${id}`, { method: "DELETE", cookie: chef });
assert.equal((await req("/api/works", { cookie: again.cookie })).status, 401, "session d'un compte supprimé");

// 9. Limite d'essais : au-delà, même le bon mot de passe est refusé, pour cette adresse seulement.
const ip = "198.51.100.7";
for (let i = 0; i < 8; i++) assert.equal((await login("a", "faux" + i, { ip })).status, 401);
const blocked = await login("a", "mot-de-passe-de-test", { ip });
assert.equal(blocked.status, 429);
assert.ok(Number(blocked.res.headers.get("Retry-After")) > 0 && !blocked.cookie);
assert.equal((await login("a", "mot-de-passe-de-test", { ip: "198.51.100.8" })).status, 200);
db.exec("UPDATE login_attempts SET since = since - 1000");
assert.equal((await login("a", "mot-de-passe-de-test", { ip })).status, 200, "après la fenêtre");
// Des essais simultanés comptent tous.
const burst = await Promise.all(Array.from({ length: 30 }, () => login("a", "faux", { ip: "198.51.100.9" })));
assert.equal(burst.filter((r) => r.status === 401).length, 8);
// Changer d'adresse dans le même /64 IPv6 ne remet pas le compteur à zéro.
for (let i = 1; i <= 8; i++) await login("a", "faux", { ip: `2001:db8:1:2::${i}` });
assert.equal((await login("a", "faux", { ip: "2001:0db8:0001:0002:ffff:ffff:ffff:ffff" })).status, 429);
assert.equal((await login("a", "faux", { ip: "2001:db8:1:3::1" })).status, 401);
// Réussir avec un compte ne permet pas de repartir à zéro pour deviner un autre mot de passe.
const friend = await (await req("/api/users", { method: "POST", cookie: (await login("antoine", "mot-de-passe-de-test")).cookie, body: { name: "ami" } })).json();
for (let i = 0; i < 8; i++) {
  await login("a", "faux", { ip: "192.0.2.5" });
  if (i < 7) assert.equal((await login("ami", friend.password, { ip: "192.0.2.5" })).status, 200);
}
assert.equal((await login("a", "faux", { ip: "192.0.2.5" })).status, 429);

// 10. Sans HTTPS ou sans secret, rien.
const clear = await req("/api/login", { method: "POST", body: {}, base: "http://app.test" });
assert.equal(clear.status, 301);
assert.equal((await req("/login", { e: { ...env, APP_PASSWORD: "" } })).status, 503);
console.log("connexion : vérifiée");
