// La carte d'une œuvre proposée, la même pour le coach, l'IA et « Me proposer ».
import { cover, noCover } from "../../ui/cover.js";
import { escapeHtml } from "../../js/core/utils.js";

// `actions` : les boutons à poser sous le texte.
export function ideaCard({ universe, title, creator = "", year = "", posterUrl = "", reason = "", note = "", number }, actions = []) {
  const li = document.createElement("li");
  li.className = "pcard";
  li.dataset.tone = universe;
  const kind = universe === "film" ? "Film" : "Livre";
  const image = posterUrl
    ? `<button type="button" class="pcard__image" data-zoom="${escapeHtml(posterUrl)}" aria-label="Agrandir ${escapeHtml(title)}">${cover(posterUrl, { universe })}</button>`
    : noCover(universe, "pcard__image pcard__image--none");
  li.innerHTML = `
    <div class="pcard__pic">${image}<span class="pcard__num">${Number(number) || ""}</span></div>
    <div class="pcard__body">
      <strong>${escapeHtml(title)}</strong>
      <span class="muted">${escapeHtml([kind, creator, year].filter(Boolean).join(" · "))}</span>
      ${reason ? `<p>${escapeHtml(reason)}</p>` : ""}
      ${note ? `<p class="muted">${escapeHtml(note)}</p>` : ""}
      <div class="pcard__actions"></div>
    </div>`;
  li.querySelector(".pcard__actions").append(...actions.filter(Boolean));
  return li;
}
