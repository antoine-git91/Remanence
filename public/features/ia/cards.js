// La carte d'une œuvre proposée, la même pour le coach, l'IA et « Me proposer ».
import { cover, noCover } from "../../ui/cover.js";
import { lineCard } from "../../ui/line-card.js";
import { escapeHtml } from "../../js/core/utils.js";

// `actions` : les boutons à poser sous le texte.
export function ideaCard({ universe, title, creator = "", year = "", posterUrl = "", reason = "", note = "", number }, actions = []) {
  const kind = universe === "film" ? "Film" : "Livre";
  const image = posterUrl
    ? `<button type="button" class="pcard__image" data-zoom="${escapeHtml(posterUrl)}" aria-label="Agrandir ${escapeHtml(title)}">${cover(posterUrl, { universe })}</button>`
    : noCover(universe, "pcard__image pcard__image--none");
  return lineCard({
    pic: `${image}<span class="pcard__num">${Number(number) || ""}</span>`,
    title,
    meta: [kind, creator, year].filter(Boolean).join(" · "),
    body: `${reason ? `<p>${escapeHtml(reason)}</p>` : ""}${note ? `<p class="muted">${escapeHtml(note)}</p>` : ""}`,
    actions,
    tone: universe,
  });
}
