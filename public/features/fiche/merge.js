// « Même livre » / « Même film » : réunir des fiches en une seule, après avoir choisi celle qui s'affiche.
import { cover } from "../../ui/cover.js";
import { save } from "../../js/actions/works.js";
import { fetchJson } from "../../js/data/api.js";
import { loadWorks } from "../liste/library.js";
import { notify } from "../../ui/messages.js";
import { escapeHtml, parseMeta, statusLabel, toPayload } from "../../js/core/utils.js";
import { mergeWorks } from "../ajout/match-rules.js";

const modal = document.getElementById("modal-merge");
const list = document.getElementById("merge-list");

export function openMerge(works, done) {
  const by = (w) => parseMeta(w).creators.author || parseMeta(w).creators.director || "";
  list.innerHTML = works
    .map(
      (w, i) => `<label class="merge__item"><input type="radio" name="keep" value="${i}" ${i ? "" : "checked"} />
        ${cover(w.poster_url, { universe: w.universe, cls: "prop__none" })}
        <span><strong>${escapeHtml(w.title)}</strong><small class="muted">${escapeHtml([by(w), statusLabel(w.status)].filter(Boolean).join(" · "))}</small></span></label>`
    )
    .join("");
  modal.returnValue = "";
  modal.onclose = async () => {
    if (modal.returnValue !== "merge") return;
    const kept = works[Number(list.querySelector("input:checked").value)];
    const others = works.filter((w) => w !== kept);
    try {
      // L'œuvre gardée est complétée d'abord : en cas d'échec ensuite, rien n'est perdu.
      await save(mergeWorks(toPayload(kept), others.map(toPayload)), kept);
      await fetchJson("/api/works/merge", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ keep: kept.id, others: others.map((w) => w.id) }),
      });
      done();
      notify("Fiches fusionnées");
    } catch (err) {
      notify(err.message, true);
    }
    await loadWorks();
  };
  modal.showModal();
}
