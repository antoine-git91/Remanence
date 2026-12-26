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

document.getElementById("finish-talk").addEventListener("click", async () => {
  const work = state.allWorks.find((w) => w.id === finished?.id);
  if (!work) return notify("Œuvre introuvable", true);
  banner.classList.add("hidden");
  try {
    const history = await fetchJson(`/api/coach?workId=${encodeURIComponent(work.id)}`);
    if (history.at(-1)?.content !== question(work)) {
      await fetchJson("/api/coach", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ workId: work.id, role: "model", content: question(work) }),
      });
    }
    if (document.getElementById("modal-detail").open) document.getElementById("modal-detail").close();
    openDetail(work, "coach");
  } catch (err) {
    notify(err.message, true);
  }
});
