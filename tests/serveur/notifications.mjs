import { DatabaseSync } from "node:sqlite";
import { createECDH, randomBytes, webcrypto } from "node:crypto";
import * as ece from "http_ece";
import worker from "./src/index.js";
import { session } from "./_session.mjs";
import { sendNudge, isEveningInParis } from "./src/relances.js";
const db = new DatabaseSync(":memory:");
db.exec(`CREATE TABLE works (id TEXT PRIMARY KEY, universe TEXT, title TEXT, status TEXT, progress INTEGER, updated_at TEXT);
CREATE TABLE coach_messages (id TEXT, work_id TEXT, role TEXT CHECK(role IN ('user','model')), content TEXT, created_at TEXT DEFAULT CURRENT_TIMESTAMP)`);
const DB = { prepare(sql) { let args = []; const s = () => db.prepare(sql); const o = {
  bind: (...a) => ((args = a), o), run: async () => s().run(...args), first: async () => s().get(...args) ?? null, all: async () => ({ results: s().all(...args) }) }; return o; } };
const env = { DB, APP_PASSWORD: "x", ASSETS: { fetch: () => new Response("asset") } };
const call = async (path, method, body) => { const r = await worker.fetch(new Request("https://a.test" + path, { method, headers: { Cookie: await session(worker, env, "u:x"), Origin: "https://a.test" }, body: body && JSON.stringify(body) }), env); return [r.status, await r.json()]; };

const ua = createECDH("prime256v1"); ua.generateKeys(); const auth = randomBytes(16);
const [, key] = await call("/api/push/key", "GET");
console.log("clé stable", key.publicKey === (await call("/api/push/key", "GET"))[1].publicKey);
console.log("abonnement", (await call("/api/push", "POST", { endpoint: "https://push.test/abc", keys: { p256dh: ua.getPublicKey("base64url"), auth: auth.toString("base64url") } }))[0], "invalide", (await call("/api/push", "POST", { endpoint: "http://x" }))[0]);
let status = 201;
globalThis.fetch = async (url, o) => {
  const msg = ece.decrypt(Buffer.from(o.body), { version: "aes128gcm", privateKey: ua, authSecret: auth.toString("base64url") });
  const [, jwt, k] = o.headers.Authorization.match(/t=(.+), k=(.+)/); const [h, c, sig] = jwt.split(".");
  const pub = await webcrypto.subtle.importKey("raw", Buffer.from(k, "base64url"), { name: "ECDSA", namedCurve: "P-256" }, false, ["verify"]);
  const ok = await webcrypto.subtle.verify({ name: "ECDSA", hash: "SHA-256" }, pub, Buffer.from(sig, "base64url"), Buffer.from(`${h}.${c}`));
  console.log("  push signé", ok, Buffer.from(c, "base64url").toString().includes('"aud":"https://push.test"'), msg.toString());
  return new Response("", { status });
};
console.log("test", await call("/api/push/test", "POST"));
const DAY = 864e5, now = Date.parse("2027-01-10T18:00:00Z"), at = (d) => new Date(now - d * DAY).toISOString().slice(0, 19).replace("T", " ");
const add = db.prepare("INSERT INTO works VALUES (?,?,?,?,?,?)");
add.run("old", "livre", "Dune", "en_cours", 120, at(20)); add.run("new", "livre", "Récent", "en_cours", 5, at(2)); add.run("film", "film", "Film", "en_cours", 0, at(30)); add.run("fini", "livre", "Fini", "termine", 9, at(30));
console.log("soir 1", await sendNudge(env, now));
console.log("lendemain", await sendNudge(env, now + DAY));
console.log("semaine 2", await sendNudge(env, now + 7 * DAY));
console.log("semaine 3 (2 sans réponse, Dune exclu)", await sendNudge(env, now + 14 * DAY));
db.prepare("INSERT INTO coach_messages VALUES ('r','old','user','trop lent', ?)").run(at(-15));
status = 410; console.log("après réponse", await sendNudge(env, now + 23 * DAY));
console.log("abonnements restants", db.prepare("SELECT COUNT(*) n FROM push_subscriptions").get().n);
console.log("19h Paris", ["2027-01-10T17:00:00Z","2027-01-10T18:00:00Z","2027-07-10T17:00:00Z","2027-07-10T18:00:00Z"].map((d) => isEveningInParis(Date.parse(d))).join());
