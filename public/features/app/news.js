// « Quoi de neuf ? » : une fois par version et par compte, et toujours dans l'Aide.
import { NEWS } from "./news-list.js";
import { preferences } from "./preferences.js";
import { fetchJson } from "../../js/data/api.js";
import { icon } from "../../js/core/icons.js";

const el = (id) => document.getElementById(id);
const modal = el("modal-news");
export const VERSION = NEWS[0].version;

const parts = (version) => String(version || "0").split(".").map(Number);
const newer = (a, b) => parts(a)[0] - parts(b)[0] || parts(a)[1] - parts(b)[1];

const remember = () => {
  preferences.news_seen = VERSION;
  fetchJson("/api/settings", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ key: "news_seen", value: VERSION }) }).catch(() => {});
};

function show(versions) {
  el("news-sub").textContent = `Version ${versions[0].version} · ${versions[0].date}`;
  el("news-list").replaceChildren(
    ...versions.map((release, i) => {
      const part = document.createElement("section");
      if (i) part.append(Object.assign(document.createElement("h3"), { textContent: `Version ${release.version} · ${release.date}` }));
      const list = document.createElement("ul");
      list.innerHTML = release.items.map(([name, title, text]) => `<li><span class="news__ico">${icon(name)}</span><span><strong>${title}</strong><span class="muted">${text}</span></span></li>`).join("");
      part.append(list);
      return part;
    })
  );
  modal.showModal();
}

// Un nouveau compte n'a rien manqué : il est noté à la version du jour, sans fenêtre.
// Rend une promesse tenue à la fermeture, vraie si la fenêtre a été montrée.
export async function showNews({ newcomer }) {
  const seen = preferences.news_seen;
  if (typeof seen !== "string") return false;
  if (newcomer) {
    remember();
    return false;
  }
  const missed = NEWS.filter((release) => newer(release.version, seen) > 0);
  if (!missed.length) return false;
  show(missed);
  await new Promise((resolve) => modal.addEventListener("close", resolve, { once: true }));
  remember();
  return true;
}

el("app-version").textContent = `Version ${VERSION}`;
el("btn-news").addEventListener("click", () => {
  el("modal-help").close();
  show(NEWS);
});
