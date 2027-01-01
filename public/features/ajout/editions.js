// Les éditions d'une œuvre, dans sa fiche : toucher une couverture l'affiche sur la carte.
import { confirmAction } from "../../ui/ask.js";
import { save } from "../../js/actions/works.js";
import { loadWorks } from "../liste/library.js";
import { state } from "../../js/core/state.js";
import { notify } from "../../ui/messages.js";
import { escapeHtml, parseMeta, toPayload } from "../../js/core/utils.js";
import { editionOf, showEdition } from "./match-rules.js";
import { loupe } from "../../ui/zoom.js";

export function editionsBlock(work, reopen) {
  const { editions } = parseMeta(work);
  const block = document.createElement("div");
  block.className = "editions";
  const all = [editionOf(toPayload(work)), ...editions];
  block.innerHTML = `<strong>${all.length} éditions</strong><div class="props">${all
    .map(
      (e, i) => `<div class="prop-box"><button type="button" class="prop" data-show="${i - 1}" aria-pressed="${i === 0}">
        ${e.posterUrl ? `<img src="${escapeHtml(e.posterUrl)}" alt="" />` : '<span class="prop__none">Sans image</span>'}
        <span>${escapeHtml(e.publisher || e.format || "Édition")}</span><small class="muted">${escapeHtml(e.year || "")}</small></button>
        ${loupe(e.posterUrl)}${i ? `<button type="button" class="linkish" data-drop="${i - 1}">Retirer</button>` : '<small class="muted">Affichée</small>'}</div>`
    )
    .join("")}</div>`;
  block.addEventListener("click", async (e) => {
    const show = e.target.closest("[data-show]");
    const drop = e.target.closest("[data-drop]");
    let next;
    if (show && Number(show.dataset.show) >= 0) next = showEdition(toPayload(work), Number(show.dataset.show));
    else if (drop && (await confirmAction("Retirer cette édition ?", "Retirer", { danger: true }))) next = { ...toPayload(work), editions: editions.filter((_, i) => i !== Number(drop.dataset.drop)) };
    if (!next) return;
    try {
      await save(next, work);
      await loadWorks();
      reopen(state.allWorks.find((w) => w.id === work.id));
    } catch (err) {
      notify(err.message, true);
    }
  });
  return block;
}
