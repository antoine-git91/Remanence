// La carte en ligne : une image à gauche, du texte, et au besoin des boutons. Elle ne connaît pas les œuvres :
// `pic` et `body` sont du HTML déjà échappé par l'appelant ; `title` et `meta` sont du texte.
const text = (value) => String(value).replace(/&/g, "&amp;").replace(/</g, "&lt;");

export function lineCard({ pic = "", title, meta = "", body = "", actions = [], tone = "", className = "" }) {
  const li = document.createElement("li");
  li.className = `pcard ${className}`.trim();
  if (tone) li.dataset.tone = tone;
  li.innerHTML = `<div class="pcard__pic">${pic}</div>
    <div class="pcard__body">
      <strong>${text(title)}</strong>
      ${meta ? `<span class="muted">${text(meta)}</span>` : ""}
      ${body}
    </div>`;
  const row = actions.filter(Boolean);
  if (row.length) {
    const box = Object.assign(document.createElement("div"), { className: "pcard__actions" });
    box.append(...row);
    li.querySelector(".pcard__body").append(box);
  }
  return li;
}
