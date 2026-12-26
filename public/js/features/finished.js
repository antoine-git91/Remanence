// Quand une œuvre vient d'être terminée, le coach propose d'en parler à chaud.
import { fetchJson } from "../api.js";
import { openDetail } from "./detail.js";
import { state } from "../state.js";
import { notify } from "../ui.js";

const banner = document.getElementById("finish-banner");
let finished = null;

const question = (work) =>
  `Tu viens de ${work.universe === "film" ? "voir" : "terminer"} « ${work.title} ». ` +
  "À chaud, qu'est-ce qui te reste : une scène, une idée, un personnage, ou une gêne ?";

document.addEventListener("work-finished", (e) => {
  finished = e.detail;
  document.getElementById("finish-title").textContent =
    `Tu viens de ${finished.universe === "film" ? "voir" : "terminer"} « ${finished.title} »`;
  banner.classList.remove("hidden");
});

document.getElementById("finish-close").addEventListener("click", () => banner.classList.add("hidden"));

// Ouvre le coach sur une œuvre. La question d'ouverture n'est ajoutée qu'à une discussion vide,
// sauf juste après la fin (`fresh`), où elle relance aussi une discussion en cours de lecture.
export async function talkAbout(work, fresh = false) {
  const opening = fresh
    ? question(work)
    : `Avec le recul, qu'est-ce qui te reste de « ${work.title} » : une scène, une idée, un personnage, ou une gêne ?`;
  try {
    const history = await fetchJson(`/api/coach?workId=${encodeURIComponent(work.id)}`);
    if (!history.length || (fresh && history.at(-1).content !== opening)) {
      await fetchJson("/api/coach", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ workId: work.id, role: "model", content: opening }),
      });
    }
    if (document.getElementById("modal-detail").open) document.getElementById("modal-detail").close();
    openDetail(work, "coach");
  } catch (err) {
    notify(err.message, true);
  }
}

document.getElementById("finish-talk").addEventListener("click", () => {
  const work = state.allWorks.find((w) => w.id === finished?.id);
  if (!work) return notify("Œuvre introuvable", true);
  banner.classList.add("hidden");
  talkAbout(work, true);
});
